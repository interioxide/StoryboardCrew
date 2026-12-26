/**
 * The machine fact sheet (videos/<channel>/<slug>/machine-sheet.json): the only source of numbers for a machine.
 * Each value says where it comes from, so nothing illustrative or typical is ever shown as a fact.
 */
import { z } from "zod";
import { ENGINE_PARTS, ENGINEERING_MATERIALS } from "../../remotion/lib/engineering/parts.js";
import { normalizeUrl, urlsIn } from "./urls.js";

export const MACHINE_SHEET_FILE = "machine-sheet.json";

export const SHEET_UNITS = ["mm", "cm3", "deg", "rpm", "ratio", "degC", "kPa", "N", "Nm", "kW", "m/s"] as const;
export type SheetUnit = (typeof SHEET_UNITS)[number];

export const SHEET_FORMULAS = ["displacement", "crankRadius"] as const;
export type SheetFormula = (typeof SHEET_FORMULAS)[number];

export const SheetValueSchema = z.object({
  value: z.number().finite().optional(),
  unit: z.enum(SHEET_UNITS),
  basis: z.enum(["sourced", "derived", "typical", "illustrative"]),
  /** Plain name used in messages and labels. */
  label: z.string().min(1).max(40),
  /** Full page URL, also listed in research.md. Required for `sourced` and `typical`. */
  source: z.string().url().optional(),
  /** For `typical`: why it is not this machine's own figure. */
  note: z.string().min(1).max(200).optional(),
  formula: z.enum(SHEET_FORMULAS).optional(),
  /** A published value to compare with a formula; more than 1% apart fails. */
  crossCheck: z.enum(SHEET_FORMULAS).optional(),
  /** Significant figures of the source, when trailing zeros matter (50.000 has 5). */
  sigFigs: z.number().int().min(1).max(7).optional(),
});

export const MachineSheetSchema = z.object({
  version: z.literal(1),
  machine: z.enum(["four-stroke-engine"]),
  name: z.string().min(1).max(60),
  values: z.record(z.string(), SheetValueSchema),
  materials: z.record(z.string(), z.enum(ENGINEERING_MATERIALS)),
});

export type SheetValue = z.infer<typeof SheetValueSchema>;
export type MachineSheet = z.infer<typeof MachineSheetSchema>;
export type ResolvedValue = SheetValue & { value: number };

/** Values only a published source may give, and values a general figure may stand in for. */
const PUBLISHED_ONLY = ["bore", "stroke"];
const TYPICAL_ALLOWED = ["rodLength", "ivoBtdc", "ivcAbdc", "evoBbdc", "evcAtdc", "sparkBtdc"];
export const ENGINE_REQUIRED_VALUES = [
  ...PUBLISHED_ONLY, ...TYPICAL_ALLOWED, "speed", "intakeValveDiameter", "exhaustValveDiameter", "valveLift",
];

function compute(formula: SheetFormula, sheet: MachineSheet): number | undefined {
  const bore = sheet.values.bore?.value;
  const stroke = sheet.values.stroke?.value;
  if (formula === "crankRadius") return stroke === undefined ? undefined : stroke / 2;
  if (bore === undefined || stroke === undefined) return undefined;
  return (Math.PI / 4) * (bore / 10) ** 2 * (stroke / 10);
}

/** Every value with a number: derived ones are computed here. Values that cannot be computed are left out. */
export function resolveSheet(sheet: MachineSheet): Record<string, ResolvedValue> {
  const out: Record<string, ResolvedValue> = {};
  for (const [id, v] of Object.entries(sheet.values)) {
    const value = v.basis === "derived" ? (v.formula ? compute(v.formula, sheet) : undefined) : v.value;
    if (value !== undefined) out[id] = { ...v, value };
  }
  return out;
}

const isFullPage = (url: string) => new URL(url).pathname.replace(/\/+$/, "") !== "";

/** Everything wrong with a sheet, as messages; an empty list means it may drive a render. */
export function checkMachineSheet(sheet: MachineSheet, research: string): string[] {
  const out: string[] = [];
  const cited = urlsIn(research);

  for (const id of ENGINE_REQUIRED_VALUES) {
    if (!sheet.values[id]) out.push(`machine sheet: missing value "${id}"`);
  }

  for (const [id, v] of Object.entries(sheet.values)) {
    const at = `machine sheet: "${id}"`;
    if (v.basis === "derived") {
      if (!v.formula) out.push(`${at} is derived but names no formula`);
      else if (v.value !== undefined) out.push(`${at} is derived, so it must not have a typed value`);
      continue;
    }
    if (v.value === undefined) out.push(`${at} has no value`);
    if (PUBLISHED_ONLY.includes(id) && v.basis !== "sourced") out.push(`${at} needs a published source, not "${v.basis}"`);
    if (v.basis === "typical") {
      if (!PUBLISHED_ONLY.includes(id) && !TYPICAL_ALLOWED.includes(id)) out.push(`${at} may not be typical; only rod length and timing may`);
      if (!v.note) out.push(`${at} is typical and needs a note saying it is not this machine's figure`);
    }
    if (v.basis === "sourced" || v.basis === "typical") {
      if (!v.source) out.push(`${at} needs a source URL`);
      else if (!isFullPage(v.source)) out.push(`${at} cites a homepage; give the full page URL`);
      else if (!cited.has(normalizeUrl(v.source))) out.push(`${at} cites a page that research.md does not list: ${v.source}`);
    }
    if (v.crossCheck && v.value !== undefined) {
      const computed = compute(v.crossCheck, sheet);
      if (computed !== undefined && Math.abs(computed - v.value) / computed > 0.01) {
        out.push(`${at} is ${v.value} ${v.unit}, but ${v.crossCheck} computes to ${computed.toFixed(1)} ${v.unit}`);
      }
    }
  }

  for (const part of Object.keys(sheet.materials)) {
    if (!(ENGINE_PARTS as readonly string[]).includes(part)) out.push(`machine sheet: materials names unknown part "${part}"`);
  }
  return out;
}

const UNIT_TEXT: Record<SheetUnit, string> = {
  mm: " mm", cm3: " cm³", deg: "°", rpm: " rpm", ratio: ":1", degC: " °C", kPa: " kPa", N: " N", Nm: " N·m", kW: " kW", "m/s": " m/s",
};

const IMPERIAL: Partial<Record<SheetUnit, { unit: string; convert: (v: number) => number }>> = {
  mm: { unit: " in", convert: v => v / 25.4 },
  cm3: { unit: " cu in", convert: v => v / 16.387064 },
  degC: { unit: " °F", convert: v => (v * 9) / 5 + 32 },
  kPa: { unit: " psi", convert: v => v / 6.894757 },
  N: { unit: " lbf", convert: v => v / 4.448222 },
  Nm: { unit: " lbf·ft", convert: v => v / 1.355818 },
  kW: { unit: " hp", convert: v => v / 0.7456999 },
  "m/s": { unit: " ft/s", convert: v => v / 0.3048 },
};

/** Significant figures in a number as written, at least 2. */
function figuresOf(v: ResolvedValue): number {
  if (v.sigFigs) return v.sigFigs;
  if (v.basis === "derived") return 3;
  return Math.max(2, String(Math.abs(v.value)).replace(".", "").replace(/^0+/, "").replace(/0+$/, "").length);
}

const round = (n: number, figures: number) => Number(n.toPrecision(figures)).toLocaleString("en-US", { maximumFractionDigits: 6 });

/** The on-screen text of a value. Typical and illustrative values are never shown, so asking is a bug. */
export function formatSheetValue(v: ResolvedValue, opts: { imperial: boolean }): string {
  if (v.basis === "typical" || v.basis === "illustrative") {
    throw new Error(`"${v.label}" is ${v.basis} and may not be shown as a number`);
  }
  const figures = figuresOf(v);
  const metric = `${round(v.value, figures)}${UNIT_TEXT[v.unit]}`;
  const imperial = opts.imperial ? IMPERIAL[v.unit] : undefined;
  return imperial ? `${metric} (${round(imperial.convert(v.value), figures)}${imperial.unit})` : metric;
}
