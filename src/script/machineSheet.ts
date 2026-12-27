/**
 * The machine fact sheet (videos/<channel>/<slug>/machine-sheet.json): the only source of numbers for a machine.
 * Each value says where it comes from, so nothing illustrative or typical is ever shown as a fact.
 */
import { z } from "zod";
import { CAR_ENGINE_PARTS, ENGINE_PARTS, ENGINEERING_MATERIALS } from "../../remotion/lib/engineering/parts.js";
import { firingError } from "../../remotion/lib/engineering/carEngine.js";
import { hydroPower, pressureAt, totalPush } from "../../remotion/lib/model/dam.js";
import { arrival, energyRatio } from "../../remotion/lib/model/terrain.js";
import { soilRemoved } from "../../remotion/lib/model/tbm.js";
import { GRAVITY, horizontalTension } from "../../remotion/lib/model/suspension.js";
import { convert, SHEET_UNITS, unitKind, UNITS, type SheetUnit, type UnitKind } from "./units.js";
import { normalizeUrl, urlsIn } from "./urls.js";

export const MACHINE_SHEET_FILE = "machine-sheet.json";

export { SHEET_UNITS, type SheetUnit };

export const SHEET_FORMULAS = ["displacement", "crankRadius", "linePressure", "clampForce", "stopTime", "windPower", "fieldSpeed", "inductionSpeed", "supplyFrequency", "lineCurrent", "lineLoss", "chargeUsed", "packVoltage", "packCapacity", "cableTension", "buildingHeight", "waterPush", "bottomPressure", "hydroPower", "soilVolume", "energyRatio", "waveGap"] as const;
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

export const INSULATION = ["brown", "blue", "black", "white", "red", "green", "green-yellow"] as const;

export const MachineSheetSchema = z.object({
  /** Home wiring: the named region, its insulation colours, and the standard that gives them. */
  wiring: z.strictObject({
    region: z.string().min(1).max(40),
    live: z.enum(INSULATION),
    neutral: z.enum(INSULATION),
    earth: z.enum(INSULATION).optional(),
    source: z.string().url(),
  }).optional(),
  version: z.literal(1),
  /** Set for the four-stroke engine; left out when the sheet serves models only. */
  machine: z.enum(["four-stroke-engine", "car-engine"]).optional(),
  /** What a car engine is, beyond its numbers. */
  engine: z.strictObject({
    layout: z.enum(["inline", "v"]),
    cylinders: z.number().int().min(1).max(16),
    bankAngle: z.number().min(10).max(120).optional(),
    firingOrder: z.array(z.number().int().min(1).max(16)).max(16),
    valves: z.union([z.literal(2), z.literal(4)]),
    fuel: z.enum(["petrol", "diesel"]),
    /** The page giving layout and firing order, also listed in research.md. */
    source: z.string().url(),
  }).optional(),
  name: z.string().min(1).max(60),
  values: z.record(z.string(), SheetValueSchema),
  materials: z.record(z.string(), z.enum(ENGINEERING_MATERIALS)).default({}),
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

/** The kind of unit each engine value must be written in. */
const ENGINE_KINDS: Record<string, UnitKind> = {
  bore: "length", stroke: "length", rodLength: "length", valveLift: "length",
  intakeValveDiameter: "length", exhaustValveDiameter: "length", compressionRatio: "ratio", speed: "rotation",
  ivoBtdc: "angle", ivcAbdc: "angle", evoBbdc: "angle", evcAtdc: "angle", sparkBtdc: "angle", injectionBtdc: "angle",
};

/** The unit the engine's own calculations work in, for each kind they use. */
export const ENGINE_UNITS: Partial<Record<UnitKind, SheetUnit>> = { length: "mm", volume: "cm3" };

type BrakeFormula = "linePressure" | "clampForce" | "stopTime" | "windPower" | "fieldSpeed" | "inductionSpeed" | "supplyFrequency" | "lineCurrent" | "lineLoss" | "chargeUsed" | "packVoltage" | "packCapacity" | "cableTension" | "buildingHeight" | "waterPush" | "bottomPressure" | "hydroPower" | "soilVolume" | "energyRatio" | "waveGap";

/** The sheet values each brake or wind figure is worked out from. */
const BRAKE_INPUTS: Record<BrakeFormula, readonly string[]> = {
  linePressure: ["pedalForce", "pedalRatio", "boosterGain", "masterBore"],
  clampForce: ["linePressure", "caliperBore"],
  stopTime: ["discInertia", "discSpeed", "padFriction", "clampForce", "padRadius"],
  windPower: ["airDensity", "rotorDiameter", "windSpeed"],
  fieldSpeed: ["frequency", "poles"],
  inductionSpeed: ["frequency", "poles", "slip"],
  supplyFrequency: ["shownSpeed", "poles"],
  lineCurrent: ["linePower", "lineVoltage"],
  chargeUsed: ["loadCurrent", "hours", "cellCapacity"],
  packVoltage: ["cellVoltage", "series"],
  packCapacity: ["cellCapacity", "parallel"],
  lineLoss: ["linePower", "lineVoltage", "lineResistance"],
  cableTension: ["deadLoad", "mainSpan", "sag"],
  buildingHeight: ["storeys", "storeyHeight"],
  waterPush: ["waterDepth", "damWidth"],
  bottomPressure: ["waterDepth"],
  hydroPower: ["turbineFlow", "head", "efficiency"],
  soilVolume: ["boreDiameter", "ringWidth", "loosening"],
  energyRatio: ["magnitude", "comparedMagnitude"],
  waveGap: ["stationDistance", "pSpeed", "sSpeed"],
};
const BRAKE_RESULT: Record<BrakeFormula, UnitKind> = { linePressure: "pressure", clampForce: "force", stopTime: "time", windPower: "power", fieldSpeed: "rotation", inductionSpeed: "rotation", supplyFrequency: "frequency", lineCurrent: "current", lineLoss: "power", chargeUsed: "fraction", packVoltage: "voltage", packCapacity: "charge", cableTension: "force", buildingHeight: "length", waterPush: "force", bottomPressure: "pressure", hydroPower: "power", soilVolume: "volume", energyRatio: "ratio", waveGap: "time" };

/** Each value in its kind's base unit (metres, newtons, seconds), worked out if it is itself a brake figure. */
function brake(formula: BrakeFormula, sheet: MachineSheet, unit: SheetUnit): number | undefined {
  if (unitKind(unit) !== BRAKE_RESULT[formula]) return undefined;
  const base = (id: string) => {
    const v = sheet.values[id];
    if (!v) return undefined;
    const value = v.basis === "derived" ? (v.formula ? compute(v.formula, sheet, v.unit) : undefined) : v.value;
    return value === undefined ? undefined : value * UNITS[v.unit].to;
  };
  const inputs = BRAKE_INPUTS[formula].map(base);
  if (inputs.some(v => v === undefined)) return undefined;
  const [a, b, c, d, e] = inputs as number[];
  const area = (diameter: number) => (Math.PI / 4) * diameter ** 2;
  // Both pads rub the disc; its spin is in rpm.
  const out = formula === "linePressure" ? (a! * b! * c!) / area(d!)
    : formula === "clampForce" ? a! * area(b!)
      : formula === "windPower" ? 0.5 * a! * area(b!) * c! ** 3
      // A field goes round once for each pair of poles in a cycle of the supply; an induction rotor slips behind it.
      : formula === "fieldSpeed" ? (120 * a!) / b!
      : formula === "inductionSpeed" ? ((120 * a!) / b!) * (1 - c!)
      : formula === "supplyFrequency" ? (a! * b!) / 120
      // What a line carries for the power it delivers, and what its resistance wastes.
      // Charge drawn as a share of what the cell holds; cells in series add volts, rows in parallel add charge.
      : formula === "chargeUsed" ? (a! * b!) / c!
      : formula === "packVoltage" || formula === "packCapacity" || formula === "buildingHeight" ? a! * b!
      : formula === "lineCurrent" ? a! / b!
      // The sideways pull of all the main cables: w·L²/(8d).
      : formula === "waterPush" ? totalPush(a!, b!)
      : formula === "bottomPressure" ? pressureAt(a!)
      : formula === "hydroPower" ? hydroPower(a!, b!, c!)
      : formula === "energyRatio" ? energyRatio(a!, b!)
      : formula === "waveGap" ? arrival(a!, c!) - arrival(a!, b!)
      : formula === "soilVolume" ? soilRemoved(a!, b!, c!)
      : formula === "cableTension" ? horizontalTension(a! * GRAVITY, b!, c!)
      : formula === "lineLoss" ? (a! / b!) ** 2 * c!
        : (a! * b! * (Math.PI / 30)) / (2 * c! * d! * e!);
  return out / UNITS[unit].to;
}

/** A formula's result, in `unit`. */
function compute(formula: SheetFormula, sheet: MachineSheet, unit: SheetUnit): number | undefined {
  const mm = (id: string) => {
    const v = sheet.values[id];
    return v?.value === undefined || unitKind(v.unit) !== "length" ? undefined : convert(v.value, v.unit, "mm");
  };
  if (formula in BRAKE_INPUTS) return brake(formula as BrakeFormula, sheet, unit);
  const bore = mm("bore");
  const stroke = mm("stroke");
  if (formula === "crankRadius") return stroke === undefined || unitKind(unit) !== "length" ? undefined : convert(stroke / 2, "mm", unit);
  if (bore === undefined || stroke === undefined || unitKind(unit) !== "volume") return undefined;
  // A car engine's displacement counts every cylinder.
  return convert((Math.PI / 4) * (bore / 10) ** 2 * (stroke / 10) * (sheet.engine?.cylinders ?? 1), "cm3", unit);
}

/** How solid each figure behind a formula is. */
function inputsOf(formula: SheetFormula, sheet: MachineSheet): (string | undefined)[] {
  if (!(formula in BRAKE_INPUTS)) return ["bore", "stroke"].map(k => sheet.values[k]?.basis);
  return BRAKE_INPUTS[formula as BrakeFormula].flatMap(id => {
    const v = sheet.values[id];
    return v?.basis === "derived" && v.formula ? inputsOf(v.formula, sheet) : [v?.basis];
  });
}

/** Every value with a number: derived ones are computed here. Values that cannot be computed are left out. */
export function resolveSheet(sheet: MachineSheet): Record<string, ResolvedValue> {
  const out: Record<string, ResolvedValue> = {};
  for (const [id, v] of Object.entries(sheet.values)) {
    const value = v.basis === "derived" ? (v.formula ? compute(v.formula, sheet, v.unit) : undefined) : v.value;
    if (value === undefined) continue;
    // A result is only as solid as its inputs: one worked out from a typical figure may not be shown either.
    const weak = v.basis === "derived" && inputsOf(v.formula!, sheet).find(basis => basis === "typical" || basis === "illustrative");
    out[id] = { ...v, value, ...(weak ? { basis: weak } : {}) };
  }
  return out;
}

const isFullPage = (url: string) => new URL(url).pathname.replace(/\/+$/, "") !== "";

/** Everything wrong with a sheet, as messages; an empty list means it may drive a render. */
export function checkMachineSheet(sheet: MachineSheet, research: string): string[] {
  const out = checkSheetValues(sheet, research);
  if (!sheet.machine) return out;
  const car = sheet.machine === "car-engine";
  if (car) {
    const e = sheet.engine;
    if (!e) out.push("machine sheet: a car engine needs its `engine` block: layout, cylinders, firingOrder, valves, fuel and source");
    else {
      const problem = firingError(e);
      if (problem) out.push(`machine sheet: ${problem}`);
      if (!urlsIn(research).has(normalizeUrl(e.source))) out.push(`machine sheet: engine cites a page that research.md does not list: ${e.source}`);
    }
  } else if (sheet.engine) out.push("machine sheet: only a car-engine takes an `engine` block");
  const diesel = car && sheet.engine?.fuel === "diesel";
  // A diesel has no spark; it has an injection instead.
  const required = diesel ? [...ENGINE_REQUIRED_VALUES.filter(id => id !== "sparkBtdc"), "injectionBtdc"] : ENGINE_REQUIRED_VALUES;
  for (const id of required) {
    if (!sheet.values[id]) out.push(`machine sheet: missing value "${id}"`);
  }
  for (const [id, v] of Object.entries(sheet.values)) {
    const kind = ENGINE_KINDS[id];
    if (kind && unitKind(v.unit) !== kind) out.push(`machine sheet: "${id}" is in ${v.unit}; it needs a unit of ${kind}`);
    if (PUBLISHED_ONLY.includes(id) && v.basis !== "sourced" && v.basis !== "derived") out.push(`machine sheet: "${id}" needs a published source, not "${v.basis}"`);
    if (v.basis === "typical" && !PUBLISHED_ONLY.includes(id) && !TYPICAL_ALLOWED.includes(id) && !(diesel && id === "injectionBtdc")) {
      out.push(`machine sheet: "${id}" may not be typical; only rod length and timing may`);
    }
  }
  for (const part of Object.keys(sheet.materials)) {
    if (!((car ? CAR_ENGINE_PARTS : ENGINE_PARTS) as readonly string[]).includes(part)) out.push(`machine sheet: materials names unknown part "${part}"`);
  }
  return out;
}

/** Rules every value follows, whatever it describes: where it comes from and whether it may be computed. */
export function checkSheetValues(sheet: MachineSheet, research: string): string[] {
  const out: string[] = [];
  const cited = urlsIn(research);

  // No turbine can take more than 16/27 of the power in the wind (Betz).
  const rated = sheet.values.ratedPower;
  const wind = BRAKE_INPUTS.windPower.every(id => sheet.values[id]) ? brake("windPower", sheet, "kW") : undefined;
  if (rated?.value !== undefined && wind !== undefined) {
    const output = (rated.value * UNITS[rated.unit].to) / 1000;
    if (output > (16 / 27) * wind) {
      out.push(`machine sheet: rated power ${Math.round(output)} kW is more than 59.3% of the ${Math.round(wind)} kW in that wind`);
    }
  }

  for (const [id, v] of Object.entries(sheet.values)) {
    const at = `machine sheet: "${id}"`;
    if (v.basis === "derived") {
      if (!v.formula) out.push(`${at} is derived but names no formula`);
      else if (v.value !== undefined) out.push(`${at} is derived, so it must not have a typed value`);
      continue;
    }
    if (v.value === undefined) out.push(`${at} has no value`);
    if (v.basis === "typical" && !v.note) out.push(`${at} is typical and needs a note saying it is not this machine's figure`);
    if (v.basis === "sourced" || v.basis === "typical") {
      if (!v.source) out.push(`${at} needs a source URL`);
      else if (!isFullPage(v.source)) out.push(`${at} cites a homepage; give the full page URL`);
      else if (!cited.has(normalizeUrl(v.source))) out.push(`${at} cites a page that research.md does not list: ${v.source}`);
    }
    if (v.crossCheck && v.value !== undefined) {
      const computed = compute(v.crossCheck, sheet, v.unit);
      if (computed !== undefined && Math.abs(computed - v.value) / computed > 0.01) {
        out.push(`${at} is ${v.value} ${v.unit}, but ${v.crossCheck} computes to ${computed.toFixed(1)} ${v.unit}`);
      }
    }
  }
  if (sheet.wiring && !urlsIn(research).has(normalizeUrl(sheet.wiring.source))) {
    out.push(`machine sheet: wiring cites a page that research.md does not list: ${sheet.wiring.source}`);
  }
  return out;
}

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
  const unit: { text: string; imperial?: [string, (n: number) => number] } = UNITS[v.unit];
  const metric = `${round(v.value, figures)}${unit.text}`;
  if (!opts.imperial || !unit.imperial) return metric;
  const [text, toImperial] = unit.imperial;
  return `${metric} (${round(toImperial(v.value), figures)}${text})`;
}
