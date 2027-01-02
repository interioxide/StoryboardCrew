import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkSheetValues, MachineSheetSchema } from "../../src/script/machineSheet.js";

describe.each(["geo-fault", "geo-boundary"])("%s fact sheet", name => {
  it("is valid and every sourced value is in the research", () => {
    const read = (file: string) => readFileSync(`tests/fixtures/${name}/${file}`, "utf8");
    const sheet = MachineSheetSchema.parse(JSON.parse(read("machine-sheet.json")));
    expect(checkSheetValues(sheet, read("research.md"))).toEqual([]);
  });
});
