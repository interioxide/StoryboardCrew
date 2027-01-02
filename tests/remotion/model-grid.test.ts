import { describe, expect, it } from "vitest";
import { magnitude } from "../../remotion/lib/model/circuit.js";
import { selection } from "../../remotion/lib/model/selection.js";
import { resolveSheet } from "../../src/script/machineSheet.js";
import { modelValues } from "../../src/script/modelChecks.js";
import { readReadyMade } from "../../src/script/modelLibrary.js";

const load = (name: string) => {
  const ready = readReadyMade(name);
  return { model: ready.model, values: modelValues(resolveSheet(ready.example)), example: ready.example };
};

describe("transformer", () => {
  const { model, values } = load("transformer");

  it("gives a tenth of the voltage and ten times the current with a tenth of the turns", () => {
    const c = selection(model, values, {}).circuit!;
    expect(c.volts.lamp).toBeCloseTo(10, 3);
    expect(magnitude(c.current.lamp!) / magnitude(c.current.source!)).toBeCloseTo(10, 3);
  });

  it("passes no steady current", () => {
    const c = selection(model, { ...values, frequency: 0 }, {}).circuit!;
    expect(c.volts.lamp).toBeLessThan(1e-3);
    expect(c.power.lamp).toBeLessThan(1e-6);
  });
});

describe("power grid", () => {
  const { model, values, example } = load("power-grid");

  it("steps the voltage up to 400 kV and down to the home's", () => {
    const c = selection(model, values, {}).circuit!;
    expect(c.volts.substation! / 1000).toBeCloseTo(400, 0);
    // A little is dropped along the lines.
    expect(c.volts.load).toBeGreaterThan(225);
    expect(c.volts.load).toBeLessThan(230);
    expect(c.trips).toEqual([]);
  });

  it("wastes a hundredth as much in the line at ten times the voltage", () => {
    const loss = (lineVoltage: number) => {
      const sheet = structuredClone(example);
      sheet.values.lineVoltage!.value = lineVoltage;
      return resolveSheet(sheet).lineWaste!.value!;
    };
    expect(loss(400_000) / loss(40_000)).toBeCloseTo(0.01, 9);
    expect(loss(400_000)).toBeCloseTo((1_000_000 / 400_000) ** 2 * 10, 6);
  });

  it("drops the frequency needle when demand passes supply, and raises it the other way", () => {
    const needle = (demand: string) => selection(model, values, { "meter.demand": demand }).shift.pointer![0];
    expect(needle("more")).toBeLessThan(0);
    expect(needle("less")).toBeGreaterThan(0);
    expect(needle("matched")).toBeCloseTo(0, 9);
  });
});
