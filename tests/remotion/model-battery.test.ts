import { describe, expect, it } from "vitest";
import { LAYERS } from "../../remotion/lib/model/batteryParts.js";
import { magnitude } from "../../remotion/lib/model/circuit.js";
import { IONS, ions } from "../../remotion/lib/model/ions.js";
import { selection } from "../../remotion/lib/model/selection.js";
import { resolveSheet } from "../../src/script/machineSheet.js";
import { modelValues } from "../../src/script/modelChecks.js";
import { readReadyMade } from "../../src/script/modelLibrary.js";

describe("cell layers", () => {
  it("run copper, anode, separator, cathode, aluminium", () => {
    const order = Object.entries(LAYERS).sort((a, b) => a[1][0] - b[1][0]).map(([name]) => name);
    expect(order).toEqual(["copper", "anode", "separator", "cathode", "aluminium"]);
  });
});

describe("ions", () => {
  const places = [0, 0.37, 1.2, 9.9];

  it("never change in number", () => {
    for (const level of [0, 0.4, 1]) for (const t of places) {
      for (const flowing of [true, false]) expect(ions(level, flowing, false, t)).toHaveLength(IONS);
    }
  });

  it("cross from the anode on discharge and back on charge", () => {
    const x = (charging: boolean, t: number) => ions(0.5, true, charging, t).find(i => i.where === "moving")!.x;
    expect(x(false, 0.2)).toBeGreaterThan(x(false, 0.1));
    expect(x(true, 0.2)).toBeLessThan(x(true, 0.1));
  });

  it("rest more in the cathode as the cell empties", () => {
    const inCathode = (level: number) => ions(level, false, false, 0).filter(i => i.where === "cathode").length;
    expect(inCathode(0.2)).toBeGreaterThan(inCathode(0.8));
  });
});

describe("cell circuit", () => {
  const ready = readReadyMade("battery-cell");
  const values = modelValues(resolveSheet(ready.example));

  it("sends current round the outside circuit only, so no wire crosses the separator", () => {
    const wires = ready.model.parts.filter(p => p.kind === "wire").flatMap(p => p.ends!);
    expect(wires.some(end => end.startsWith("separator"))).toBe(false);
    const c = selection(ready.model, values, {}).circuit!;
    expect(magnitude(c.current.cell!)).toBeCloseTo(5 / 3.7, 3);
  });
});

describe("charge and packs", () => {
  const ready = readReadyMade("battery-pack");
  const sheet = resolveSheet(ready.example);

  it("loses 50 percentage points when a 5 Ah cell gives 2.5 A for an hour", () => {
    expect(sheet.used!.value).toBeCloseTo(50, 9);
  });

  it("multiplies voltage by the cells in series and capacity by those in parallel", () => {
    expect(sheet.packVolts!.value).toBeCloseTo(96 * 3.7, 9);
    expect(sheet.packAh!.value).toBeCloseTo(10, 9);
    expect(modelValues(sheet).series).toBe(96);
  });
});
