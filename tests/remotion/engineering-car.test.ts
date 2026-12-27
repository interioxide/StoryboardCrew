import { describe, expect, it } from "vitest";
import { combustion, cylinderAngle, cylinders, firingError, type CarEngine } from "../../remotion/lib/engineering/carEngine.js";
import { enginePose, valveLift, valvePistonContact, type EngineDims } from "../../remotion/lib/engineering/kinematics.js";

const four: CarEngine = { layout: "inline", cylinders: 4, firingOrder: [1, 3, 4, 2], valves: 4, fuel: "petrol" };

/** Cylinders in the order their power strokes start over one cycle. */
const starts = (e: CarEngine) => {
  const list = cylinders(e);
  return Array.from({ length: 720 }, (_, deg) => list.filter(c => cylinderAngle(c, deg) === 0).map(c => `${deg}:${c.n}`)).flat();
};

describe("car engine", () => {
  it("fires 1-3-4-2, one cylinder every half turn", () => {
    expect(firingError(four)).toBeNull();
    expect(starts(four)).toEqual(["0:1", "180:3", "360:4", "540:2"]);
  });

  it("names the first cylinder an order cannot suit", () => {
    expect(firingError({ ...four, firingOrder: [1, 2, 3, 4] })).toMatch(/cylinder 3/);
  });

  it.each([
    ["inline 2", { layout: "inline", cylinders: 2, firingOrder: [1, 2] }],
    ["inline 3", { layout: "inline", cylinders: 3, firingOrder: [1, 3, 2] }],
    ["inline 5", { layout: "inline", cylinders: 5, firingOrder: [1, 2, 4, 5, 3] }],
    ["inline 6", { layout: "inline", cylinders: 6, firingOrder: [1, 5, 3, 6, 2, 4] }],
    ["V6 at 60°", { layout: "v", cylinders: 6, bankAngle: 60, firingOrder: [1, 2, 3, 4, 5, 6] }],
    ["cross-plane V8", { layout: "v", cylinders: 8, bankAngle: 90, firingOrder: [1, 8, 4, 3, 6, 5, 7, 2] }],
  ] as const)("allows a real %s", (_, e) => {
    expect(firingError({ ...four, ...e, firingOrder: [...e.firingOrder] })).toBeNull();
  });

  const d: EngineDims = { bore: 81, stroke: 95.5, rodLength: 143, compressionRatio: 16.5, ivoBtdc: 10, ivcAbdc: 50, evoBbdc: 40, evcAtdc: 12, sparkBtdc: 12, valveLift: 7, intakeValveDiameter: 29, exhaustValveDiameter: 26 };

  it("keeps every cylinder's valves clear of its piston through the whole cycle", () => {
    expect(valvePistonContact(d)).toBeNull();
    for (const c of cylinders(four)) {
      for (let deg = 0; deg < 720; deg++) {
        const a = cylinderAngle(c, deg);
        const gap = d.stroke / (d.compressionRatio - 1) + d.rodLength + d.stroke / 2 - enginePose(d, a).pistonPinY;
        expect(Math.max(valveLift(d, "intake", a), valveLift(d, "exhaust", a))).toBeLessThan(gap);
      }
    }
  });

  it("gives a diesel air alone, no spark, and fuel just before the top of compression", () => {
    const diesel: CarEngine = { ...four, fuel: "diesel" };
    const all = Array.from({ length: 720 }, (_, a) => combustion(d, diesel, a));
    expect(all.some(x => x.sparking || x.gas === "fresh")).toBe(false);
    expect(all.findIndex(x => x.spraying)).toBe(0);
    expect(combustion(d, diesel, 708).spraying).toBe(true);
    expect(combustion(d, diesel, 600).gas).toBe("air");
    expect(combustion(d, diesel, 600).spraying).toBe(false);
    expect(combustion(d, four, 709).sparking).toBe(true);
  });

  it("rejects layouts it cannot draw", () => {
    expect(firingError({ ...four, cylinders: 12 })).toMatch(/inline with 2 to 6/);
    expect(firingError({ ...four, layout: "v", cylinders: 4 })).toMatch(/V with 6 or 8/);
  });

  it("puts every V8 piston at the top where its own cycle says", () => {
    const e: CarEngine = { ...four, layout: "v", cylinders: 8, bankAngle: 90, firingOrder: [1, 8, 4, 3, 6, 5, 7, 2] };
    const list = cylinders(e);
    const first = list[0]!;
    // The shaft angle that puts cylinder 1's pin along its bore; every other pin must agree with its own cycle.
    const shaft = (deg: number) => deg + first.bank - first.pin;
    for (const c of list) {
      const relative = shaft(c.offset) + c.pin - c.bank;
      expect(((relative % 360) + 360) % 360).toBeCloseTo(0);
    }
    const d: EngineDims = { bore: 100, stroke: 90, rodLength: 150, compressionRatio: 10, ivoBtdc: 10, ivcAbdc: 50, evoBbdc: 50, evcAtdc: 10, sparkBtdc: 10, valveLift: 10, intakeValveDiameter: 38, exhaustValveDiameter: 32 };
    expect(enginePose(d, cylinderAngle(list[7]!, list[7]!.offset)).crankPin[0]).toBeCloseTo(0);
  });
});
