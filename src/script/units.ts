/** Every unit a fact sheet may use: what kind of quantity it is, how to convert it, and how it reads on screen. */

/** `to` is the size of one of this unit in the kind's base unit; `imperial` converts a value written in this unit. */
type Unit = { kind: string; to: number; text: string; imperial?: [text: string, convert: (v: number) => number] };

const inches = (mm: number) => mm / 25.4;
const feet = (m: number) => m / 0.3048;
const psi = (kPa: number) => kPa / 6.894757;
const pounds = (kg: number) => kg / 0.45359237;

export const UNITS = {
  nm: { kind: "length", to: 1e-9, text: " nm" },
  um: { kind: "length", to: 1e-6, text: " µm" },
  mm: { kind: "length", to: 1e-3, text: " mm", imperial: [" in", inches] },
  cm: { kind: "length", to: 1e-2, text: " cm", imperial: [" in", v => inches(v * 10)] },
  m: { kind: "length", to: 1, text: " m", imperial: [" ft", feet] },
  km: { kind: "length", to: 1000, text: " km", imperial: [" mi", v => v / 1.609344] },
  cm3: { kind: "volume", to: 1e-6, text: " cm³", imperial: [" cu in", v => v / 16.387064] },
  L: { kind: "volume", to: 1e-3, text: " L", imperial: [" gal", v => v / 3.785412] },
  m2: { kind: "area", to: 1, text: " m²", imperial: [" sq ft", v => v / 0.09290304] },
  m3: { kind: "volume", to: 1, text: " m³", imperial: [" cu ft", v => v / 0.028316847] },
  deg: { kind: "angle", to: 1, text: "°" },
  ratio: { kind: "ratio", to: 1, text: ":1" },
  count: { kind: "count", to: 1, text: "" },
  percent: { kind: "fraction", to: 0.01, text: "%" },
  rpm: { kind: "rotation", to: 1, text: " rpm" },
  ms: { kind: "time", to: 1e-3, text: " ms" },
  s: { kind: "time", to: 1, text: " s" },
  min: { kind: "time", to: 60, text: " min" },
  h: { kind: "time", to: 3600, text: " h" },
  day: { kind: "time", to: 86_400, text: " days" },
  year: { kind: "time", to: 31_557_600, text: " years" },
  g: { kind: "mass", to: 1e-3, text: " g", imperial: [" oz", v => v / 28.349523] },
  kg: { kind: "mass", to: 1, text: " kg", imperial: [" lb", pounds] },
  t: { kind: "mass", to: 1000, text: " t", imperial: [" lb", v => pounds(v * 1000)] },
  "kg/m": { kind: "massPerLength", to: 1, text: " kg/m", imperial: [" lb/ft", v => v / 1.488164] },
  "kg/m3": { kind: "density", to: 1, text: " kg/m³", imperial: [" lb/cu ft", v => v / 16.018463] },
  "m/s": { kind: "speed", to: 1, text: " m/s", imperial: [" ft/s", feet] },
  "km/h": { kind: "speed", to: 1 / 3.6, text: " km/h", imperial: [" mph", v => v / 1.609344] },
  "mm/year": { kind: "speed", to: 1e-3 / 31_557_600, text: " mm a year", imperial: [" in a year", inches] },
  "m3/s": { kind: "flow", to: 1, text: " m³/s", imperial: [" cu ft/s", v => v / 0.028316847] },
  N: { kind: "force", to: 1, text: " N", imperial: [" lbf", v => v / 4.448222] },
  kN: { kind: "force", to: 1000, text: " kN", imperial: [" lbf", v => (v * 1000) / 4.448222] },
  MN: { kind: "force", to: 1e6, text: " MN", imperial: [" lbf", v => (v * 1e6) / 4.448222] },
  kgm2: { kind: "inertia", to: 1, text: " kg·m²" },
  Nm: { kind: "torque", to: 1, text: " N·m", imperial: [" lbf·ft", v => v / 1.355818] },
  Pa: { kind: "pressure", to: 1, text: " Pa", imperial: [" psi", v => psi(v / 1000)] },
  kPa: { kind: "pressure", to: 1000, text: " kPa", imperial: [" psi", psi] },
  MPa: { kind: "pressure", to: 1e6, text: " MPa", imperial: [" psi", v => psi(v * 1000)] },
  GPa: { kind: "pressure", to: 1e9, text: " GPa", imperial: [" psi", v => psi(v * 1e6)] },
  bar: { kind: "pressure", to: 1e5, text: " bar", imperial: [" psi", v => psi(v * 100)] },
  W: { kind: "power", to: 1, text: " W" },
  kW: { kind: "power", to: 1000, text: " kW", imperial: [" hp", v => v / 0.7456999] },
  MW: { kind: "power", to: 1e6, text: " MW" },
  GW: { kind: "power", to: 1e9, text: " GW" },
  J: { kind: "energy", to: 1, text: " J" },
  kJ: { kind: "energy", to: 1000, text: " kJ" },
  MJ: { kind: "energy", to: 1e6, text: " MJ" },
  kWh: { kind: "energy", to: 3.6e6, text: " kWh" },
  degC: { kind: "temperature", to: 1, text: " °C", imperial: [" °F", v => (v * 9) / 5 + 32] },
  V: { kind: "voltage", to: 1, text: " V" },
  kV: { kind: "voltage", to: 1000, text: " kV" },
  mA: { kind: "current", to: 1e-3, text: " mA" },
  A: { kind: "current", to: 1, text: " A" },
  kA: { kind: "current", to: 1000, text: " kA" },
  mohm: { kind: "resistance", to: 1e-3, text: " mΩ" },
  ohm: { kind: "resistance", to: 1, text: " Ω" },
  C: { kind: "charge", to: 1, text: " C" },
  mAh: { kind: "charge", to: 3.6, text: " mAh" },
  Ah: { kind: "charge", to: 3600, text: " Ah" },
  "GB/s": { kind: "dataRate", to: 1, text: " GB/s" },
  Hz: { kind: "frequency", to: 1, text: " Hz" },
  kHz: { kind: "frequency", to: 1e3, text: " kHz" },
  MHz: { kind: "frequency", to: 1e6, text: " MHz" },
  GHz: { kind: "frequency", to: 1e9, text: " GHz" },
} satisfies Record<string, Unit>;

export type SheetUnit = keyof typeof UNITS;
export type UnitKind = (typeof UNITS)[SheetUnit]["kind"];
export const SHEET_UNITS = Object.keys(UNITS) as [SheetUnit, ...SheetUnit[]];

export const unitKind = (unit: SheetUnit): UnitKind => UNITS[unit].kind;

/** A value in another unit of the same kind. */
export function convert(value: number, from: SheetUnit, to: SheetUnit): number {
  if (unitKind(from) !== unitKind(to)) throw new Error(`cannot convert ${from} (${unitKind(from)}) to ${to} (${unitKind(to)})`);
  return from === to ? value : (value * UNITS[from].to) / UNITS[to].to;
}
