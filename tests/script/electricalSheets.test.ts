import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkSheetValues, MachineSheetSchema } from "../../src/script/machineSheet.js";

const read = (name: string) => {
  const dir = `tests/fixtures/${name}`;
  return { sheet: MachineSheetSchema.parse(JSON.parse(readFileSync(`${dir}/machine-sheet.json`, "utf8"))), research: readFileSync(`${dir}/research.md`, "utf8") };
};

describe("electrical fact sheets", () => {
  it.each(["elec-motor"])("%s passes the sheet check", name => {
    const { sheet, research } = read(name);
    expect(checkSheetValues(sheet, research)).toEqual([]);
  });
});
