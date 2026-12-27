import { describe, expect, it } from "vitest";
import { assemble } from "../../remotion/lib/model/assemble.js";
import { magnitude } from "../../remotion/lib/model/circuit.js";
import { ATX, DIMM, M2 } from "../../remotion/lib/model/computerParts.js";
import { explodeOffsetOf, explodeSteps } from "../../remotion/lib/model/explode.js";
import { selection } from "../../remotion/lib/model/selection.js";
import { resolveSheet } from "../../src/script/machineSheet.js";
import { modelValues } from "../../src/script/modelChecks.js";
import { readReadyMade } from "../../src/script/modelLibrary.js";

const load = (name: string) => {
  const ready = readReadyMade(name);
  return { model: ready.model, values: modelValues(resolveSheet(ready.example)) };
};

describe("ATX board", () => {
  it("has the standard's outline and its nine holes, in inches from the rear left corner", () => {
    expect([ATX.width, ATX.depth]).toEqual([expect.closeTo(304.8, 6), expect.closeTo(243.84, 6)]);
    expect(ATX.holes).toHaveLength(9);
    const inches = ATX.holes.map(([x, y]) => [Math.round((x / 25.4) * 1000) / 1000, Math.round((y / 25.4) * 1000) / 1000]);
    expect(inches[0]).toEqual([0.65, 0.4]);
    expect(inches).toContainEqual([11.75, 1.3]);
    expect(inches).toContainEqual([11.75, 9.35]);
  });

  it("uses the standard module sizes", () => {
    expect([DIMM.length, DIMM.height, M2.width, M2.length]).toEqual([133.35, 31.25, 22, 80]);
  });
});

describe("teardown", () => {
  const { model, values } = load("desktop-computer");
  const steps = explodeSteps(assemble(model, values));

  it("lifts the cooler away before the processor moves", () => {
    const moved = (id: string, amount: number) => Math.hypot(...explodeOffsetOf(steps, id, amount));
    const first = Array.from({ length: 101 }, (_, n) => n / 100);
    const starts = (id: string) => first.find(u => moved(id, u) > 0.5)!;
    expect(steps.cooler!.depth).toBeGreaterThan(steps.processor!.depth);
    expect(starts("cooler")).toBeLessThan(starts("processor"));
  });

  it("moves data from the drive to memory, then to the processor", () => {
    expect(selection(model, values, { "load.active": true }).data).toEqual(["load"]);
    expect(selection(model, values, { "fetch.active": true }).data).toEqual(["fetch"]);
    expect(model.parts.find(p => p.id === "load")!.ends).toEqual(["drive.data", "memory.data"]);
  });
});

describe("transistor", () => {
  const { model, values } = load("transistor");
  const current = (gate: string, type = "n") => {
    const changed = { ...model, parts: model.parts.map(p => (p.id === "transistor" ? { ...p, options: { type } } : p)) };
    return magnitude(selection(changed, values, { "transistor.gate": gate }).circuit!.current.lamp!);
  };

  it("passes current only with its gate on, for an n type, and only with it off for a p type", () => {
    expect(current("on")).toBeGreaterThan(0.005);
    expect(current("off")).toBeLessThan(1e-6);
    expect(current("off", "p")).toBeGreaterThan(0.005);
    expect(current("on", "p")).toBeLessThan(1e-6);
  });
});
