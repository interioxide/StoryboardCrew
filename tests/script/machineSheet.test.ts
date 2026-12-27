import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkMachineSheet, formatSheetValue, MachineSheetSchema, resolveSheet } from "../../src/script/machineSheet.js";

const DIR = "tests/fixtures/machine-sheet";
const raw = () => JSON.parse(readFileSync(`${DIR}/machine-sheet.json`, "utf8"));
const research = readFileSync(`${DIR}/research.md`, "utf8");
const errors = (edit: (s: any) => void) => {
  const s = raw();
  edit(s);
  return checkMachineSheet(MachineSheetSchema.parse(s), research);
};

describe("machine fact sheet", () => {
  it("accepts the sample engine sheet", () => {
    expect(errors(() => {})).toEqual([]);
  });

  it("computes displacement from bore and stroke", () => {
    const d = resolveSheet(MachineSheetSchema.parse(raw())).displacement!;
    expect(d.value).toBeCloseTo((Math.PI / 4) * 5 ** 2 * 5.56, 6);
  });

  it("names a missing engine value", () => {
    expect(errors(s => delete s.values.rodLength).join()).toContain("rodLength");
  });

  it.each([
    ["no URL", undefined],
    ["a homepage", "https://2rom-prd-data.hondamotopub.com/"],
    ["a page missing from research", "https://example.org/engines/wave"],
  ])("rejects a sourced value with %s", (_name, url) => {
    expect(errors(s => (s.values.bore.source = url)).join()).toContain("bore");
  });

  it("rejects a published value more than 1% from the formula", () => {
    const out = errors(s => (s.values.publishedDisplacement.value = 125)).join();
    expect(out).toContain("125");
    expect(out).toContain("109.2");
  });

  it("requires a note and a source on a typical value", () => {
    expect(errors(s => delete s.values.ivoBtdc.note).join()).toContain("ivoBtdc");
    expect(errors(s => delete s.values.ivoBtdc.source).join()).toContain("ivoBtdc");
  });

  it("allows typical only for rod length and timing", () => {
    expect(errors(s => Object.assign(s.values.bore, { basis: "typical", note: "guess" })).join()).toMatch(/bore.*published/);
  });

  it("rejects an illustrative bore", () => {
    expect(errors(s => (s.values.bore.basis = "illustrative")).join()).toContain("bore");
  });

  it("rejects an unknown part material", () => {
    expect(errors(s => (s.materials["flux-capacitor"] = "brass")).join()).toContain("flux-capacitor");
  });

  it("shows metric, with imperial only when the channel asks", () => {
    const v = resolveSheet(MachineSheetSchema.parse(raw()));
    expect(formatSheetValue(v.bore!, { imperial: false })).toBe("50 mm");
    expect(formatSheetValue(v.bore!, { imperial: true })).toBe("50 mm (1.9685 in)");
    expect(formatSheetValue(v.speed!, { imperial: true })).toBe("1,400 rpm");
    expect(formatSheetValue(v.compressionRatio!, { imperial: true })).toBe("9:1");
    expect(formatSheetValue(v.displacement!, { imperial: true })).toBe("109 cm³ (6.66 cu in)");
  });

  it("refuses to show typical and illustrative values", () => {
    const v = resolveSheet(MachineSheetSchema.parse(raw()));
    expect(() => formatSheetValue(v.rodLength!, { imperial: false })).toThrow(/typical/);
    expect(() => formatSheetValue(v.valveLift!, { imperial: false })).toThrow(/illustrative/);
  });
});

describe("results from weak inputs", () => {
  it("may not be shown as a number", () => {
    const sheet = MachineSheetSchema.parse({
      version: 1, name: "Pump", values: {
        bore: { value: 50, unit: "mm", basis: "typical", source: "https://example.com/a/b", note: "general", label: "Bore" },
        stroke: { value: 5, unit: "cm", basis: "sourced", source: "https://example.com/a/b", label: "Stroke" },
        swept: { unit: "cm3", basis: "derived", formula: "displacement", label: "Swept volume" },
      },
    });
    const swept = resolveSheet(sheet).swept!;
    expect(swept.value).toBeCloseTo(98.17, 2);
    expect(() => formatSheetValue(swept, { imperial: false })).toThrow(/typical/);
  });
});
