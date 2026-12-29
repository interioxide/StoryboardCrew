import { describe, expect, it } from "vitest";
import { layoutLabels, overlaps } from "../../remotion/lib/engineering/labelLayout.js";
import { burstLight, GLOW, mayFlash } from "../../remotion/lib/model/fireworksBurst.js";
import {
  fireworksSite, flightOf, fuseAt, labelPoint, laidOut, launchClock, shellAt, SLOW, type FireworkEvent,
} from "../../remotion/lib/model/fireworksSite.js";
import { burstSmoke, launchSmoke, muzzleFlame, muzzleLight, muzzleSparks, starFlame, starLight } from "../../remotion/lib/model/fireworksSmoke.js";

const plan = fireworksSite({ shell: 0.146, bore: 0.154, tube: 0.9, height: 180, width: 130 });
const show = (...events: [FireworkEvent, number?][]) => events.map(([item, atPct]) => ({ item, ...(atPct === undefined ? {} : { atPct }) }));

describe("lift-off", () => {
  it("shows nothing before its word, and the same thing every time after it", () => {
    for (const make of [(t: number) => launchSmoke(plan, t), (t: number) => muzzleFlame(plan, t, 2), (t: number) => muzzleSparks(plan, t)]) {
      expect(make(-1)).toEqual([]);
      expect(make(0)).toEqual([]);
      expect(make(0.03).length).toBeGreaterThan(5);
      expect(make(0.03)).toEqual(make(0.03));
    }
    expect(muzzleLight(0)).toBe(0);
    expect(muzzleLight(0.5)).toBeLessThan(0.01);
  });
  it("runs slowly in a close shot, long enough to see the shell leave, and catches up with the burst", () => {
    const shots = [{ look: "mortar", atPct: 0 }, { look: "sky", atPct: 0.6 }] as const;
    const flight = flightOf(show(["lift", 0.2], ["burst", 0.9]), 10, shots);
    expect(flight.slowTo).toBeCloseTo(6);
    expect(launchClock(flight, 3)).toBeCloseTo(SLOW);
    const out = Array.from({ length: 300 }, (_, f) => shellAt(plan, flight, 2 + f / 30)[1]).filter(y => y > plan.tube && y < plan.tube * 2.2);
    expect(out.length).toBeGreaterThan(5);
    expect(shellAt(plan, flight, 9)[1]).toBeCloseTo(plan.height);
    expect(launchClock(flight, 6 + 1e-7)).toBeCloseTo(launchClock(flight, 6), 4);
  });
  it("runs at its true speed in every other shot", () => {
    const flight = flightOf(show(["lift", 0.2]), 10, [{ look: "site", atPct: 0 }]);
    expect(launchClock(flight, 3)).toBeCloseTo(1);
  });
  it("keeps the shell ahead of the thick of the smoke", () => {
    const flight = flightOf(show(["lift", 0]), 10, [{ look: "mortar", atPct: 0 }]);
    for (const t of [0.6, 1, 1.5]) {
      const [, y] = shellAt(plan, flight, t);
      const smoke = launchSmoke(plan, launchClock(flight, t));
      expect(smoke.filter(s => s.at[1] > y).length).toBeLessThan(smoke.length * 0.1);
    }
  });
});

describe("the delay fuse", () => {
  it("burns from its word up to the burst", () => {
    const events = show(["fuse", 0.2], ["burst", 0.8]);
    const at = (t: number) => fuseAt(events, flightOf(events, 10), 10, t);
    expect(at(1.9)).toEqual({ burnt: 0, alight: false });
    expect(at(5).burnt).toBeCloseTo(0.5);
    expect(at(8)).toEqual({ burnt: 1, alight: false });
  });
  it("is lit by the launch when it has no word of its own", () => {
    const events = show(["lift", 0.3]);
    expect(fuseAt(events, flightOf(events, 10), 10, 2.9).alight).toBe(false);
    expect(fuseAt(events, flightOf(events, 10), 10, 4).alight).toBe(true);
  });
});

describe("burning stars", () => {
  it("washes out blue and nothing else", () => {
    expect(starLight("blue", 0)).toEqual(GLOW.blue);
    expect(Math.min(...starLight("blue", 1))).toBeGreaterThan(0.7);
    for (const c of ["red", "green", "yellow"] as const) expect(starLight(c, 1)).toEqual(GLOW[c]);
  });
  it("has no flame before its word", () => {
    expect(starFlame([0, 0, 0], 0.01, GLOW.red, -0.1, 0)).toEqual([]);
    expect(starFlame([0, 0, 0], 0.01, GLOW.red, 1, 0).length).toBeGreaterThan(5);
  });
});

describe("flashes", () => {
  it("shows no more than three in any one second, and counts ones together as one", () => {
    const starts = Array.from({ length: 40 }, (_, i) => (i * 0.17) % 5);
    const shown = starts.filter((_, i) => mayFlash(starts)[i]).sort((a, b) => a - b);
    shown.forEach(t => expect(new Set(shown.filter(s => s >= t && s < t + 1).map(s => Math.round(s / 0.04))).size).toBeLessThanOrEqual(3));
    expect(mayFlash([1, 1.01, 1.02, 1.03, 1.3])).toEqual([true, true, true, true, true]);
    expect(mayFlash([0, 0.2, 0.4, 0.6, 1.1])).toEqual([true, true, true, false, true]);
  });
  it("brings a burst without a flash up gently", () => {
    expect(burstLight("peony", 0.05, false)).toBeLessThan(burstLight("peony", 0.05) / 5);
  });
  it("leaves smoke that spreads and thins", () => {
    const [a, b] = [0.5, 4].map(t => burstSmoke([0, 180, 0], 65, t, 0));
    expect(Math.max(...b!.map(s => s.size))).toBeGreaterThan(Math.max(...a!.map(s => s.size)));
    expect(Math.max(...b!.map(s => s.alpha))).toBeLessThan(Math.max(...a!.map(s => s.alpha)));
  });
});

describe("labels", () => {
  it("point at the shell wherever it is, and each at its own star", () => {
    for (const role of ["casing", "fuse", "charge", "stars"] as const) {
      const [low, high] = [[0, 0.2, 0], [0, 90, 0]].map(s => labelPoint(plan, role, s as [number, number, number], 2, true));
      expect(high![1] - low![1]).toBeCloseTo(89.8);
    }
    laidOut(plan, 4).forEach((p, i) => expect(labelPoint(plan, `star-${i + 1}` as "star-1", [0, 0, 0], 4, false)).toEqual(p));
  });
  it("stand clear of what they name when there is room", () => {
    const keep = { x: 300, y: 300, w: 200, h: 200 };
    const [box] = layoutLabels([{ anchor: [400, 400], w: 120, h: 40, from: 0, to: 1, keep }], { x: 0, y: 0, w: 1000, h: 1000 }, [], { x: 0, y: 0, w: 1000, h: 1000 });
    expect(overlaps(box!, keep)).toBe(false);
  });
});
