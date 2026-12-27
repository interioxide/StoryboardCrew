import { describe, expect, it } from "vitest";
import { assemble } from "../../remotion/lib/model/assemble.js";
import { gravityCheck, hydroPower, levelAfter, pressureAt, totalPush, type Reservoir } from "../../remotion/lib/model/dam.js";
import { instanceBounds } from "../../remotion/lib/model/view.js";
import { resolveSheet } from "../../src/script/machineSheet.js";
import { damErrors, expandModelFile, modelValues } from "../../src/script/modelChecks.js";
import { readReadyMade } from "../../src/script/modelLibrary.js";

const built = (name: string) => {
  const sheet = resolveSheet(readReadyMade(name).example);
  const model = expandModelFile({ version: 1, models: { m: { use: name } } }).file!.models.m!;
  return { model, sheet, values: modelValues(sheet), assembly: assemble(model, modelValues(sheet)) };
};

describe("water against a dam", () => {
  it("doubles the pressure and quadruples the push at twice the depth", () => {
    expect(pressureAt(20)).toBeCloseTo(2 * pressureAt(10), 6);
    expect(totalPush(20, 5)).toBeCloseTo(4 * totalPush(10, 5), 6);
  });

  it("fails a gravity dam too light for its water, giving both forces", () => {
    const dam = built("gravity-dam");
    expect(damErrors(dam.model, dam.values)).toEqual([]);
    const [error] = damErrors(dam.model, { ...dam.values, base: 25_000 });
    expect(error).toMatch(/weight of [\d,]+ MN cannot resist the water's push of [\d,]+ MN/);
  });

  it("takes a published weight in place of the section's", () => {
    const d = { base: 75, crest: 14, height: 84, depth: 90, width: 60 };
    expect(gravityCheck({ ...d, weight: 1e9 }).sliding).toBeLessThan(1);
  });

  const pool: Reservoir = { depth: 90, height: 96, sill: 84, area: 2_000_000, inflow: 400, gateFlow: 3000, turbineFlow: 400 };

  it("moves the level with inflow and outflow", () => {
    expect(levelAfter(pool, 3600, null, false)).toBeGreaterThan(90);
    expect(levelAfter(pool, 3600, null, true)).toBeCloseTo(90, 6);
    expect(levelAfter(pool, 3600, 0, true)).toBeLessThan(90);
  });

  it("passes no water through a gate above the water", () => {
    // Held at the sill: never drained further than the gate can reach, give or take one step.
    expect(levelAfter(pool, 36_000, 0, true)).toBeGreaterThan(83.8);
  });

  it("computes hydropower from flow, drop and efficiency", () => {
    expect(hydroPower(400, 85, 0.9) / 1e6).toBeCloseTo(300.2, 1);
    expect(built("gravity-dam").sheet.power!.value).toBeCloseTo(300.2, 0);
  });
});

describe("dam types", () => {
  it("shows an embankment's core and outer fill as separate parts of different material", () => {
    const { assembly } = built("embankment-dam");
    const core = assembly.instances.find(i => i.part === "core")!;
    const shell = assembly.instances.find(i => i.part === "shell")!;
    expect(core.material).not.toBe(shell.material);
    expect(instanceBounds(core).max[1]).toBeCloseTo(instanceBounds(shell).max[1], 3);
  });

  it("keeps the water on the upstream side of an arch dam", () => {
    const { assembly } = built("arch-dam");
    const part = (id: string) => assembly.instances.find(i => i.part === id)!;
    const water = part("reservoir");
    const [shape] = water.kind.shapes(water.context);
    if (shape?.type !== "extrude") throw new Error("expected a drawn-out outline");
    // At the crown, mid-valley, the water stops where the dam's wet face begins.
    const crown = shape.outline.find(([z]) => Math.abs(z) < 1)!;
    const dam = part("dam");
    expect(water.position[0] + crown[1]).toBeCloseTo(dam.position[0] - dam.context.size.rise!, 3);
  });

  it("measures a long dam section by its outline, not its longest side", () => {
    const shell = built("embankment-dam").assembly.instances.find(i => i.part === "shell")!;
    const bounds = instanceBounds(shell);
    expect(bounds.max[1] - bounds.min[1]).toBeCloseTo(98_000, 3);
  });
});
