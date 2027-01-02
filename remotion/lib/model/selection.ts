/**
 * Gear selection: a model state engages or releases clutches and collars. Each selection is solved as its own assembly;
 * a change between two is blended in closed form, so angles never jump. Pure.
 */
import type { Model } from "../../../src/script/modelFile.js";
import { assemble, type Assembly } from "./assemble.ts";
import { solveCircuit, type Circuit } from "./circuit.ts";
import { sub, unit, type Numbers, type Vec } from "./registry.ts";

export type Settings = Record<string, string | boolean | number>;

/** The model with a state's settings applied, `<part>.<setting>`, to the connections from that part. */
export function withSettings(model: Model, settings: Settings): Model {
  return {
    ...model,
    connect: model.connect.map(c => {
      const part = c.from.slice(0, c.from.lastIndexOf("."));
      const changed = (["engaged", "ratio", "pressed", "air"] as const).flatMap(name => {
        const value = settings[`${part}.${name}`];
        // A hydraulic link's `ratio` is its pedal's lever, which no state changes.
        return value === undefined || (c.kind === "hydraulic" && name === "ratio") ? [] : [[name, String(value)]];
      });
      return changed.length ? { ...c, options: { ...c.options, ...Object.fromEntries(changed) } } : c;
    }),
  };
}

export type Selection = {
  rpm: Record<string, number>;
  orbit: Record<string, number>;
  /** How far each sliding collar sleeve stands from where it was placed. */
  shift: Record<string, Vec>;
  /** The parts that carry the drive to the part asked about. */
  path: string[];
  /** The machine is being turned by its load and is generating. */
  braking?: boolean;
  /** The solved circuit, when the model has one. */
  circuit?: Circuit;
  /** Each battery cell: charge from 0 to 1, whether it is charging, and whether its separator has failed. */
  cells?: Record<string, { level: number; charging: boolean; failing: boolean }>;
  /** Data routes carrying markers now. */
  data?: string[];
  /** The brake pedal is down. */
  pressed?: boolean;
  /** Air in the line: these parts wait while it is squeezed. */
  late?: string[];
};

/** How much further the pedal goes with air in the line. Illustrative. */
export const AIR_TRAVEL = 1.6;

/** Where an engaged collar's sleeve has to slide to for its face to meet the gear's. */
function sleeves(model: Model, assembly: Assembly): Record<string, Vec> {
  const out: Record<string, Vec> = {};
  const byId = new Map(assembly.instances.map(i => [i.id, i]));
  for (const c of model.connect) {
    const sleeve = byId.get(c.options?.sleeve ?? "");
    const gear = byId.get(c.from.slice(0, c.from.lastIndexOf(".")));
    if (!sleeve || !gear || c.options?.engaged === "false") continue;
    const axis = unit(sleeve.context.axis);
    const gap = sub(gear.position, sleeve.position).reduce((sum, v, k) => sum + v * axis[k]!, 0);
    const reach = (gear.context.size.width ?? 0) / 2 + (sleeve.context.size.length ?? 0) / 2;
    const travel = Math.sign(gap) * Math.max(0, Math.abs(gap) - reach);
    out[sleeve.id] = [axis[0] * travel, axis[1] * travel, axis[2] * travel];
  }
  return out;
}

/** The shortest chain of load-carrying connections from a driven part to `target`. */
function loadPath(model: Model, assembly: Assembly, target: string): string[] {
  const links = assembly.carries;
  const from = new Map<string, string>(model.drives.filter(d => d.action === "turn").map(d => [d.part, ""]));
  for (const [id] of from) {
    for (const [a, b] of links) {
      const next = a === id ? b : b === id ? a : undefined;
      if (next !== undefined && !from.has(next)) from.set(next, id);
    }
  }
  if (!from.has(target)) return [];
  const path: string[] = [];
  for (let id = target; id; id = from.get(id)!) path.push(id);
  // The sleeve of a collar that is carrying the drive is part of the chain too.
  const sleeves = model.connect.flatMap(c => {
    const gear = c.from.slice(0, c.from.lastIndexOf("."));
    return c.options?.sleeve && c.options.engaged !== "false" && path.includes(gear) ? [c.options.sleeve] : [];
  });
  return [...path.reverse(), ...sleeves];
}

export function selection(model: Model, values: Numbers, settings: Settings, target?: string): Selection & { errors: string[] } {
  const set = withSettings(model, settings);
  const assembly = assemble(set, values);
  const speeds = Object.entries(assembly.motion);
  const has = (name: "pressed" | "air") => set.connect.some(c => c.kind === "hydraulic" && c.options?.[name] === "true");
  const fluid = assembly.hydraulics;
  const [pressed, air] = [Boolean(fluid) && has("pressed"), Boolean(fluid) && has("air")];
  const travel = pressed ? Object.fromEntries(Object.entries(fluid!.travel).map(([id, v]) =>
    // Air is squeezed before the pads move, so the pedal's side goes further.
    [id, air && !fluid!.outputs.includes(id) ? (v.map(x => x * AIR_TRAVEL) as Vec) : v])) : {};
  const braked = new Set(pressed ? fluid!.braked : []);
  const circuit = assembly.errors.length ? null : solveCircuit(set, assembly, settings);
  // An open switch or a tripped breaker lifts its blade.
  const lifted = Object.fromEntries(assembly.instances.filter(i => circuit?.open.includes(i.id) && i.context.options.blade)
    .map(i => [i.context.options.blade!, [0, (i.context.size.width ?? 0) * 0.3, 0] as Vec]));
  // A casing lifted off shows what is wound inside it.
  for (const i of assembly.instances) {
    if (String(settings[`${i.id}.open`]) === "true" && i.context.options.form) lifted[i.id] = [0, (i.context.size.height ?? 0) * 1.25, 0];
  }
  // A gauge's needle: more demand than supply drags the frequency down.
  for (const i of assembly.instances) {
    const demand = settings[`${i.id}.demand`];
    const needle = i.context.options.needle;
    if (needle && demand !== undefined) lifted[needle] = [((demand === "more" ? -1 : demand === "less" ? 1 : 0) * (i.context.size.width ?? 0)) * 0.3, 0, 0];
  }
  const cells = Object.fromEntries(assembly.instances.filter(i => set.parts.find(p => p.id === i.part)!.kind === "cell").map(i => [i.id, {
    level: Number(settings[`${i.id}.level`] ?? 0.8),
    charging: String(settings[`${i.id}.charging`] ?? i.context.options.charging) === "true",
    failing: String(settings[`${i.id}.failing`]) === "true",
  }]));
  return {
    errors: [...assembly.errors, ...(circuit?.errors ?? [])],
    rpm: Object.fromEntries(speeds.map(([id, m]) => [id, braked.has(id) ? 0 : m.rpm])),
    orbit: Object.fromEntries(speeds.map(([id, m]) => [id, m.orbit?.rpm ?? 0])),
    shift: { ...sleeves(set, assembly), ...travel, ...lifted },
    ...(circuit ? { circuit } : {}),
    ...(Object.keys(cells).length ? { cells } : {}),
    ...(assembly.instances.some(i => i.kind.values?.rate) ? { data: assembly.instances.filter(i => i.kind.values?.rate && String(settings[`${i.id}.active`]) === "true").map(i => i.id) } : {}),
    path: target ? loadPath(set, assembly, target) : [],
    ...(Object.entries(settings).some(([key, value]) => key.endsWith(".braking") && String(value) === "true") ? { braking: true } : {}),
    ...(pressed ? { pressed } : {}),
    ...(air ? { late: fluid!.outputs } : {}),
  };
}

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
/** The area under `smooth` from 0 to `x`. */
const area = (x: number) => (x <= 0 ? 0 : x <= 1 ? x ** 3 - x ** 4 / 2 : x - 0.5);

export type Change<T> = { at: number; to: T; length?: number };

/** Turns made by time `t` at `first` rpm, then at each change's speed, blended over `length` (times in minutes). */
export function turnsAt(first: number, changes: Change<number>[], length: number, t: number): number {
  let turns = first * t;
  let rpm = first;
  for (const c of changes) {
    const long = c.length ?? length;
    turns += (c.to - rpm) * long * area((t - c.at) / long);
    rpm = c.to;
  }
  return turns;
}

/** A blended quantity (a sleeve's shift) at time `t`. */
export function blendAt(first: number, changes: Change<number>[], length: number, t: number): number {
  return changes.reduce((v, c) => v + (c.to - v) * smooth((t - c.at) / (c.length ?? length)), first);
}
