import { describe, expect, it } from "vitest";
import { camLobeRadius, enginePose, rockerAngleRad, springLength, strokeName, valveLift, valvePistonContact, type EngineDims } from "../../remotion/lib/engineering/kinematics.js";
import { crankAngleAt, maxShownRpm, slowedFactor, type MotionSpec } from "../../remotion/lib/engineering/motion.js";

const d: EngineDims = {
  bore: 50, stroke: 55.6, rodLength: 83.4, compressionRatio: 9,
  ivoBtdc: 10, ivcAbdc: 50, evoBbdc: 40, evcAtdc: 12, sparkBtdc: 25,
  valveLift: 6, intakeValveDiameter: 24, exhaustValveDiameter: 21,
};
const DEGREES = Array.from({ length: 721 }, (_, i) => i);
const tolerance = d.stroke * 0.001;

describe("crank, rod, piston and camshaft", () => {
  it("matches the crank-slider formula and keeps both rod joints at every degree", () => {
    const r = d.stroke / 2;
    for (const deg of DEGREES) {
      const p = enginePose(d, deg);
      const a = (deg * Math.PI) / 180;
      expect(Math.abs(p.pistonPinY - (r * Math.cos(a) + Math.sqrt(d.rodLength ** 2 - (r * Math.sin(a)) ** 2)))).toBeLessThan(tolerance);
      expect(Math.abs(Math.hypot(...p.crankPin) - r)).toBeLessThan(tolerance);
      expect(Math.abs(Math.hypot(p.crankPin[0], p.pistonPinY - p.crankPin[1]) - d.rodLength)).toBeLessThan(tolerance);
      // The rod drawn from the crank pin at rodAngleRad lands on the piston pin.
      expect(Math.abs(p.crankPin[0] - d.rodLength * Math.sin(p.rodAngleRad))).toBeLessThan(tolerance);
      expect(Math.abs(p.crankPin[1] + d.rodLength * Math.cos(p.rodAngleRad) - p.pistonPinY)).toBeLessThan(tolerance);
    }
  });

  it("is past mid-stroke at 90 degrees, and turns the camshaft at half speed", () => {
    const top = d.rodLength + d.stroke / 2;
    expect(top - enginePose(d, 90).pistonPinY).toBeGreaterThan(d.stroke / 2);
    expect(enginePose(d, 500).camDeg).toBe(250);
  });

  it("gives the same pose for any angle one cycle apart or in any order", () => {
    const forward = DEGREES.map(deg => enginePose(d, deg));
    const backward = [...DEGREES].reverse().map(deg => enginePose(d, deg)).reverse();
    expect(backward).toEqual(forward);
    expect(enginePose(d, 830)).toEqual(enginePose(d, 110));
  });
});

describe("valves, cams, spark and strokes", () => {
  it("opens and closes each valve at the sheet's angles", () => {
    for (const [valve, open, close] of [["exhaust", 140, 372], ["intake", 350, 590]] as const) {
      expect(valveLift(d, valve, open)).toBeCloseTo(0, 6);
      expect(valveLift(d, valve, close)).toBeCloseTo(0, 6);
      expect(valveLift(d, valve, (open + close) / 2)).toBeCloseTo(d.valveLift, 6);
      expect(valveLift(d, valve, open - 5)).toBe(0);
      expect(valveLift(d, valve, close + 5)).toBe(0);
    }
  });

  it("has both valves partly open during overlap", () => {
    expect(valveLift(d, "intake", 362)).toBeGreaterThan(0);
    expect(valveLift(d, "exhaust", 362)).toBeGreaterThan(0);
  });

  it("keeps the cam on its rocker and the rocker on its valve at every degree", () => {
    const base = 12, follower = 90, camArm = 18, valveArm = 24;
    for (const valve of ["intake", "exhaust"] as const) {
      for (const deg of DEGREES) {
        const tip = Math.sin(rockerAngleRad(d, valve, deg, valveArm));
        // The valve end of the rocker is where the valve is.
        expect(valveArm * tip).toBeCloseTo(valveLift(d, valve, deg), 9);
        // The cam has turned deg/2, so the lobe point under the pad is at follower - deg/2.
        const radius = camLobeRadius(d, valve, follower - deg / 2, base, follower, camArm / valveArm);
        expect(radius).toBeCloseTo(base + camArm * tip, 6);
      }
    }
  });

  it("keeps each spring between its fixed seat and the moving retainer", () => {
    const installed = 30;
    for (const valve of ["intake", "exhaust"] as const) {
      for (const deg of DEGREES) {
        const length = springLength(d, valve, deg, installed);
        expect(length + valveLift(d, valve, deg)).toBeCloseTo(installed, 9);
        expect(length).toBeGreaterThanOrEqual(installed - d.valveLift - 1e-9);
      }
    }
  });

  it("sparks once per cycle, before top dead centre of compression", () => {
    const on = DEGREES.slice(0, 720).filter(deg => enginePose(d, deg).sparking);
    expect(on[0]).toBe(695);
    expect(on.every((deg, i) => i === 0 || deg === on[i - 1]! + 1)).toBe(true);
  });

  it("names the stroke from the angle", () => {
    expect([0, 179, 180, 360, 540, 719].map(strokeName)).toEqual(["power", "power", "exhaust", "intake", "compression", "compression"]);
  });

  it("finds a valve that would hit the piston", () => {
    expect(valvePistonContact(d)).toBeNull();
    const hit = valvePistonContact({ ...d, valveLift: 24, ivoBtdc: 60, evcAtdc: 60 });
    expect(hit).toMatchObject({ valve: expect.stringMatching(/intake|exhaust/) });
    expect(hit!.deg).toBeGreaterThan(300);
  });
});

describe("shown motion", () => {
  const spin: MotionSpec = { startDeg: 0, shownRpm: 20, startS: 0 };

  it("stands still before its start word, then turns at the shown speed", () => {
    const m = { ...spin, startS: 2 };
    expect(crankAngleAt(m, 1.9)).toBe(0);
    expect(crankAngleAt(m, 6) - crankAngleAt(m, 5)).toBeCloseTo(120, 6);
  });

  it("never jumps or runs backwards", () => {
    const m = { ...spin, startS: 1, holdS: 4, holdAtDeg: 450 };
    let last = crankAngleAt(m, 0);
    for (let f = 1; f < 600; f++) {
      const now = crankAngleAt(m, f / 30);
      expect(now - last).toBeGreaterThanOrEqual(-1e-9);
      expect(now - last).toBeLessThan(4.01);
      last = now;
    }
  });

  it.each([0, 90, 360, 450, 719])("rests exactly at %i degrees when held", deg => {
    const m = { ...spin, holdS: 2, holdAtDeg: deg };
    expect(crankAngleAt(m, 60) % 720).toBeCloseTo(deg, 6);
    expect(crankAngleAt(m, 61)).toBe(crankAngleAt(m, 60));
  });

  it("stops smoothly on a hold word without an angle", () => {
    const m = { ...spin, holdS: 3 };
    expect(crankAngleAt(m, 20)).toBe(crankAngleAt(m, 30));
    expect(crankAngleAt(m, 3.6) - crankAngleAt(m, 3)).toBeCloseTo((20 * 6 * 0.6) / 2, 6);
  });

  it("states how much motion is slowed, and the fastest readable speed", () => {
    expect(slowedFactor(3000, 30)).toBe(100);
    expect(slowedFactor(1400, 20)).toBe(70);
    expect(slowedFactor(1400, 0)).toBeNull();
    expect(maxShownRpm(30)).toBe(42);
  });
});
