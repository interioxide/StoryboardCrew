import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkMachineSheet, checkSheetValues, MachineSheetSchema, resolveSheet } from "../../src/script/machineSheet.js";

const read = (name: string) => ({
  sheet: MachineSheetSchema.parse(JSON.parse(readFileSync(`tests/fixtures/${name}/machine-sheet.json`, "utf8"))),
  research: readFileSync(`tests/fixtures/${name}/research.md`, "utf8"),
});

describe("mechanical fact sheets", () => {
  it.each(["mech-gearbox", "mech-differential", "mech-brakes", "mech-turbofan", "mech-wind", "mech-steam"])("%s passes the sheet check", name => {
    const { sheet, research } = read(name);
    expect(checkSheetValues(sheet, research)).toEqual([]);
  });

  it.each(["car-petrol", "car-diesel"])("%s is a complete car engine", name => {
    const { sheet, research } = read(name);
    expect(checkMachineSheet(sheet, research)).toEqual([]);
  });

  it("counts every cylinder in the displacement", () => {
    const { sheet } = read("car-petrol");
    const values = resolveSheet({ ...sheet, values: { ...sheet.values, displacement: { unit: "cm3", basis: "derived", formula: "displacement", label: "Displacement" } } });
    expect(values.displacement!.value).toBeCloseTo(1798, 0);
  });

  it("names the cylinder a firing order cannot suit", () => {
    const { sheet, research } = read("car-petrol");
    expect(checkMachineSheet({ ...sheet, engine: { ...sheet.engine!, firingOrder: [1, 2, 3, 4] } }, research).join()).toMatch(/cylinder 3/);
  });

  it("has typical gearbox teeth that give the published ratios", () => {
    const v = Object.fromEntries(Object.entries(read("mech-gearbox").sheet.values).map(([k, x]) => [k, x.value!]));
    const drive = v.counterDriveTeeth! / v.inputTeeth!;
    for (const [gear, name] of [["first", "ratio1"], ["second", "ratio2"], ["third", "ratio3"]] as const) {
      const ratio = drive * (v[`${gear}Teeth`]! / v[`${gear}CounterTeeth`]!);
      expect(Math.abs(ratio / v[name]! - 1)).toBeLessThan(0.016);
    }
  });

  it("has differential teeth that give the published axle ratio", () => {
    const v = read("mech-differential").sheet.values;
    expect(v.ringTeeth!.value! / v.pinionTeeth!.value!).toBeCloseTo(v.axleRatio!.value!, 2);
  });
});
