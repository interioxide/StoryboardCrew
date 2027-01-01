import { describe, expect, it } from "vitest";
import { along, BODY, bowlAt, CREST, DIP_Y, RINGS, S_FLOOR, S_OUTLET, S_SEEN } from "../../remotion/lib/toilet/shape.js";
import { flowAt, runAt, STAGE, TOILET_STAGES, type Flow } from "../../remotion/lib/toilet/stages.js";
import { toiletCamera, TOILET_LOOKS } from "../../remotion/lib/toilet/camera.js";
import { project } from "../../remotion/lib/model/aim.js";
import { toiletErrors } from "../../src/script/toiletChecks.js";
import type { Scene } from "../../src/script/scriptJson.js";

const LENS = { fovDeg: 27, aspect: 9 / 16, clear: { left: 0.04, right: 0.9, top: 0.08, bottom: 0.6 } };

describe("the cutaway toilet's shape", () => {
  it("holds 50 mm of water above the dip, level with the crest", () => {
    expect((CREST.y - DIP_Y) * 1000).toBeGreaterThan(45);
    expect((CREST.y - DIP_Y) * 1000).toBeLessThan(55);
    expect(STAGE.rest.level).toBe(CREST.y);
  });
  it("has a bend 50 to 64 mm across all the way to the floor", () => {
    for (const r of RINGS.filter(q => q.s > S_OUTLET && q.s < S_FLOOR - 0.02)) {
      const wide = Math.hypot(r.f[0] - r.b[0], r.f[1] - r.b[1]) * 1000;
      expect(wide).toBeGreaterThan(50);
      expect(wide).toBeLessThan(64);
    }
  });
  it("runs one way, without a gap", () => {
    for (let i = 1; i < RINGS.length; i++) {
      expect(RINGS[i]!.s).toBeGreaterThanOrEqual(RINGS[i - 1]!.s);
      expect(RINGS[i]!.s - RINGS[i - 1]!.s).toBeLessThan(0.02);
    }
  });
  it("keeps the bowl and the bend inside the body", () => {
    for (const r of RINGS.filter(q => q.s < S_FLOOR - 0.03)) {
      const y = Math.min(r.b[1], r.f[1]), b = BODY.reduce((n, q) => (Math.abs(q.y - y) < Math.abs(n.y - y) ? q : n));
      expect(Math.min(r.b[0], r.f[0])).toBeGreaterThan(b.back);
      expect(Math.max(r.b[0], r.f[0])).toBeLessThan(b.front);
    }
  });
});

describe("its stages", () => {
  it("lets no water past the crest at rest, and fills bend and leg as a siphon", () => {
    for (const s of ["rest", "sealed", "glass"] as const) expect(STAGE[s].front - STAGE[s].tail).toBe(0);
    for (const s of ["fill", "siphon", "lift", "swallow", "pour"] as const) {
      expect(STAGE[s].tail).toBeLessThanOrEqual(S_OUTLET);
      expect(STAGE[s].front).toBeGreaterThanOrEqual(S_SEEN);
    }
  });
  it("leaves the waste where it is when water is poured slowly", () => {
    expect(STAGE.trickle.waste).toBe(STAGE.rest.waste);
    expect(STAGE.trickle.film).toBeGreaterThan(0);
    expect(STAGE.trickle.front).toBe(STAGE.trickle.tail);
  });
  it("carries the waste up before it goes down", () => {
    const heights = (["rest", "siphon", "lift"] as const).map(s => along(STAGE[s].waste).at[1]);
    expect(heights[2]).toBeGreaterThan(heights[0]!);
    expect(along(STAGE.swallow.waste).at[1]).toBeLessThan(0);
  });
  it("lets air in only once the bowl is below the dip", () => {
    expect(STAGE.gulp.level).toBeLessThan(DIP_Y);
    for (const s of ["siphon", "lift", "swallow", "empty"] as const) expect(STAGE[s].level).toBeGreaterThan(DIP_Y);
  });
  it("moves without jumps and always the same", () => {
    const steps = [{ to: "flush", atPct: 0.1 }, { to: "fill", atPct: 0.3 }, { to: "siphon", atPct: 0.5 }, { to: "gulp", atPct: 0.8 }] as const;
    let last: Flow = flowAt("rest", steps, 0, 8);
    for (let f = 1; f <= 240; f++) {
      const now = flowAt("rest", steps, f / 30, 8);
      expect(Math.abs(now.level - last.level)).toBeLessThan(0.012);
      expect(Math.abs(now.tank - last.tank)).toBeLessThan(0.02);
      last = now;
    }
    expect(flowAt("rest", steps, 3.3, 8)).toEqual(flowAt("rest", steps, 3.3, 8));
    expect(runAt("rest", steps, 6, 8).bend).toBeGreaterThan(runAt("rest", steps, 4, 8).bend);
  });
  it("keeps every level inside the bowl", () => {
    for (const s of TOILET_STAGES) expect(bowlAt(STAGE[s].level).front).toBeGreaterThan(bowlAt(STAGE[s].level).back);
  });
});

describe("its camera", () => {
  it("keeps each place in the clear part of the picture", () => {
    for (const look of TOILET_LOOKS) {
      const seen = toiletCamera([{ look }], LENS, 0, 5, 0);
      const [x, y] = project(seen, LENS, look === "crest" ? [CREST.x, CREST.y, 0] : seen.lookAt);
      expect(x).toBeGreaterThan(0.04); expect(x).toBeLessThan(0.96);
      expect(y).toBeGreaterThan(0.04); expect(y).toBeLessThan(0.75);
    }
  });
  it("carries on smoothly from one scene to the next", () => {
    const end = toiletCamera([{ look: "whole" }, { look: "bend", atPct: 0.3 }], LENS, 5, 5, 20), start = toiletCamera([{ look: "bend" }], LENS, 0, 5, 20);
    expect(Math.hypot(...end.pos.map((v, i) => v - start.pos[i]!))).toBeLessThan(1e-6);
  });
});

describe("its rules", () => {
  const scene = (id: string, toilet: object, more: object = {}) => ({ id, narration: "one two three four five six", characters: [], scene3d: { toilet: { from: "rest", steps: [], shots: [{ look: "whole" }], marks: [], ...toilet } }, ...more }) as unknown as Scene;
  it("accepts scenes that join", () => {
    expect(toiletErrors([scene("a", { steps: [{ to: "flush", atWord: 2 }] }), scene("b", { from: "flush" }), scene("c", { from: "glass", restart: true })])).toEqual([]);
  });
  it("names what does not join, and refuses people, late words and steps out of order", () => {
    expect(toiletErrors([scene("a", { steps: [{ to: "flush" }] }), scene("b", {})])[0]).toContain('opens in "rest", but scene a ended in "flush"');
    expect(toiletErrors([scene("a", {}, { characters: [{}] })])[0]).toContain("no people");
    expect(toiletErrors([scene("a", { steps: [{ to: "flush", atWord: 9 }] })])[0]).toContain("has 6 words");
    expect(toiletErrors([scene("a", { steps: [{ to: "flush", atWord: 3 }, { to: "fill", atWord: 1 }] })])[0]).toContain("follow each other");
  });
});

describe("its drift", () => {
  it("never stands still, even on one look", () => {
    const at = (s: number) => toiletCamera([{ look: "whole" }], LENS, 0, 5, s);
    for (let s = 0; s < 80; s += 0.1) {
      const [a, b] = [at(s), at(s + 0.1)];
      expect(Math.hypot(...a.pos.map((v, i) => v - b.pos[i]!)) / a.distance).toBeGreaterThan(0.002);
    }
  });
});
