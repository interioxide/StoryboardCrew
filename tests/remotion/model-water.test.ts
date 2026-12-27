import { describe, expect, it } from "vitest";
import { assemble } from "../../remotion/lib/model/assemble.js";
import { climbs, collapsed, eroded, undercut, wedge } from "../../remotion/lib/model/water.js";
import { fallOutline } from "../../remotion/lib/model/waterParts.js";
import { resolveSheet } from "../../src/script/machineSheet.js";
import { expandModelFile, modelValues, waterErrors } from "../../src/script/modelChecks.js";
import { readReadyMade } from "../../src/script/modelLibrary.js";

const built = (name: string) => {
  const values = modelValues(resolveSheet(readReadyMade(name).example));
  const model = expandModelFile({ version: 1, models: { m: { use: name } } }).file!.models.m!;
  const assembly = assemble(model, values);
  expect(assembly.errors).toEqual([]);
  expect(waterErrors(model, values)).toEqual([]);
  return { model, values, assembly };
};

describe("rivers", () => {
  it("fails a river that climbs, and names where", () => {
    expect(climbs([5, 4, 4, 1])).toBeNull();
    const river = built("river-valley");
    expect(waterErrors(river.model, { ...river.values, h3: river.values.h1! })[0]).toMatch(/climbs from station h2 to h3/);
  });

  it("cuts soft reaches faster than hard ones, and keeps all it removes", () => {
    const before = [30, 20, 10, 0];
    const soft = eroded(before, [1, 1, 1], 100, 3);
    const hard = eroded(before, [1, 3, 1], 100, 3);
    expect(before[1]! - soft.heights[1]!).toBeGreaterThan(before[1]! - hard.heights[1]!);
    expect(climbs(soft.heights)).toBeNull();
    expect((wedge(soft.removed, 100) * 100) / 2).toBeCloseTo(soft.removed);
  });

  it("scoops out soft rock under a hard cap, and not the other way about", () => {
    expect(undercut(50, 5, 1)).toBeCloseTo(20);
    expect(undercut(50, 1, 5)).toBe(0);
    const fall = built("waterfall").assembly.instances[0]!.context;
    expect(Math.min(...fallOutline(fall).filter(p => p[1] > 0 && p[1] < fall.values.height!).map(p => p[0]).filter(x => x > fall.values.from!))).toBeLessThan(fall.values.lip!);
  });
});

describe("caves and sinkholes", () => {
  it("fails a cave dissolved in granite, and names the rock", () => {
    const karst = built("limestone-cave");
    const granite = { ...karst.model, parts: karst.model.parts.map(p => (p.id === "layer1" ? { ...p, options: { ...p.options, rock: "granite" } } : p)) };
    expect(waterErrors(granite, karst.values)[0]).toMatch(/cannot dissolve out of granite/);
  });

  it("drops what lies over a cave by the cave's height, and nothing else", () => {
    const cave = { x: 0, y: -10, width: 40, height: 16 };
    expect(collapsed(cave, 0, 10, 1)).toBe(-6);
    expect(collapsed(cave, 30, 10, 1)).toBe(10);
    expect(collapsed(cave, 0, -30, 1)).toBe(-30);
  });
});
