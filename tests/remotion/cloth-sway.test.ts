import { describe, expect, test } from "vitest";
import { clothSway, MAX_SWAY } from "../../remotion/lib/clothSway.js";
import { CharacterSpecSchema } from "../../src/script/scriptJson.js";

const N = 150;
const still = CharacterSpecSchema.parse({ role: "citizen", x: 0, z: 1 });
const sprint = CharacterSpecSchema.parse({ role: "citizen", x: -4, z: 1, choreography: [{ atPct: 0.2, x: -4, z: 1 }, { atPct: 0.5, x: 4, z: 1, mode: "sprint" }] });
const zigzag = CharacterSpecSchema.parse({
  role: "citizen", x: -4, z: 1,
  choreography: [{ atPct: 0.1, x: -4, z: 1 }, { atPct: 0.3, x: 4, z: 1, mode: "sprint" }, { atPct: 0.5, x: -4, z: 1, mode: "sprint" }],
});
const at = (spec: typeof still, frame: number, over: Partial<Parameters<typeof clothSway>[1]> = {}) =>
  clothSway(spec, { frame, durationFrames: N, fps: 30, strength: 1, indoors: true, seed: "ana", ...over });

describe("cloth sway", () => {
  test("the hem trails behind a running character, then settles", () => {
    expect(at(sprint, 60)).toBeLessThan(-0.05);
    expect(at(sprint, 149)).toBeCloseTo(0, 5);
  });

  test.each([["sprint and sudden stop", sprint], ["turning back", zigzag], ["standing", still]])("%s stays small and smooth", (_, spec) => {
    for (const indoors of [true, false]) {
      let prev: number | undefined;
      for (let f = 0; f < N; f++) {
        const s = at(spec, f, { indoors });
        expect(Math.abs(s)).toBeLessThanOrEqual(MAX_SWAY);
        if (prev !== undefined) expect(Math.abs(s - prev), `frame ${f}`).toBeLessThan(0.03);
        prev = s;
      }
    }
  });

  test("standing indoors is at rest; outdoors there is a breeze, different for each character", () => {
    expect(at(still, 40)).toBeCloseTo(0, 5);
    const outdoors = Array.from({ length: 60 }, (_, f) => at(still, f, { indoors: false }));
    expect(Math.max(...outdoors) - Math.min(...outdoors)).toBeGreaterThan(0.01);
    expect(at(still, 40, { indoors: false })).not.toBe(at(still, 40, { indoors: false, seed: "ben" }));
  });

  test("a frame is the same whatever order frames are drawn in", () => {
    const forward = [50, 60, 80].map(f => at(sprint, f));
    expect([80, 60, 50].map(f => at(sprint, f)).reverse()).toEqual(forward);
  });

  test("strength 0 turns it off", () => {
    expect(at(sprint, 60, { strength: 0, indoors: false })).toBe(0);
  });
});
