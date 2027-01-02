import { describe, expect, it } from "vitest";
import { blendAt, selection, turnsAt } from "../../remotion/lib/model/selection.js";
import { ModelSchema } from "../../src/script/modelFile.js";

const values = { m: 3, w: 20, pa: 20, l: 60, sl: 12, d: 12, wall: 3, n20: 20, n30: 30, n36: 36, n40: 40, speed: 120, cd: 90 };
const gear = (id: string, teeth: string, extra: object = {}) =>
  ({ id, kind: "gear", size: { module: "m", width: "w" }, values: { teeth, pressureAngle: "pa" }, ...extra });

/** Two pairs on a layshaft; a sleeve between the mainshaft gears picks one. Both pairs have 60 teeth, so one centre distance. */
const box = ModelSchema.parse({
  parts: [
    { id: "lay", kind: "shaft", size: { diameter: "d", length: "l" }, separate: true },
    { id: "main", kind: "shaft", size: { diameter: "d", length: "l" } },
    gear("layA", "n20"), gear("layB", "n30", {}), gear("a", "n40"), gear("b", "n30"),
    { id: "sleeve", kind: "housing", size: { diameter: "w", length: "sl", wall: "wall" } },
  ],
  connect: [
    { kind: "bearing", from: "lay.middle", to: "main.middle", rise: "cd" },
    { kind: "bearing", from: "main.middle", to: "a.middle", offset: { ref: "w", times: -1 } },
    { kind: "bearing", from: "main.middle", to: "b.middle", offset: "w" },
    { kind: "fixed", from: "lay.middle", to: "layA.middle", offset: { ref: "w", times: -1 } },
    { kind: "fixed", from: "lay.middle", to: "layB.middle", offset: "w" },
    { kind: "mesh", from: "layA.middle", to: "a.middle" },
    { kind: "mesh", from: "layB.middle", to: "b.middle" },
    { kind: "fixed", from: "main.middle", to: "sleeve.axis" },
    { kind: "collar", from: "a.middle", to: "main.middle", options: { sleeve: "sleeve", engaged: "false" } },
    { kind: "collar", from: "b.middle", to: "main.middle", options: { sleeve: "sleeve", engaged: "false" } },
  ],
  drives: [{ id: "engine", part: "lay", action: "turn", value: "speed" }],
});

describe("gear selection", () => {
  it("changes the output speed and the load path with the gear", () => {
    const first = selection(box, values, { "a.engaged": true }, "main");
    const second = selection(box, values, { "b.engaged": true }, "main");
    expect(first.errors).toEqual([]);
    expect(first.rpm.main).toBeCloseTo(-60);
    expect(second.rpm.main).toBeCloseTo(-120);
    expect(first.path).toEqual(["lay", "layA", "a", "main", "sleeve"]);
    expect(second.path).toEqual(["lay", "layB", "b", "main", "sleeve"]);
    expect(first.shift.sleeve![0]).toBeLessThan(0);
    expect(second.shift.sleeve![0]).toBeGreaterThan(0);
  });

  it("has no load path in neutral", () => {
    const neutral = selection(box, values, {}, "main");
    expect(neutral.rpm.main).toBe(0);
    expect(neutral.path).toEqual([]);
    expect(neutral.shift).toEqual({});
  });

  it("refuses two gears at once and names both", () => {
    const both = selection(box, values, { "a.engaged": true, "b.engaged": true });
    expect(both.errors[0]).toMatch(/given two speeds/);
    expect(both.errors[0]).toMatch(/ a /);
    expect(both.errors[0]).toMatch(/ b /);
  });

  it("blends a change without a jump in angle", () => {
    const changes = [{ at: 1, to: 120 }];
    const step = 1e-4;
    let biggest = 0;
    for (let t = 0; t < 3; t += step) biggest = Math.max(biggest, Math.abs(turnsAt(60, changes, 0.5, t + step) - turnsAt(60, changes, 0.5, t)));
    expect(biggest).toBeLessThanOrEqual(120 * step * 1.001);
    expect(turnsAt(60, changes, 0.5, 1)).toBeCloseTo(60);
    expect(turnsAt(60, changes, 0.5, 3) - turnsAt(60, changes, 0.5, 2)).toBeCloseTo(120);
    expect(blendAt(0, changes, 0.5, 1.25)).toBeCloseTo(60);
  });
});
