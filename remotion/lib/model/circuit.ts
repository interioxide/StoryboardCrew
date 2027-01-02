/**
 * Solves a model's circuit for one state: nodal analysis on complex numbers, so steady alternating current with coils
 * in it works too. Parts have two terminals, and a `wire` joins whatever its two ends name. Pure.
 */
import type { Model } from "../../../src/script/modelFile.js";
import type { Assembly, Instance } from "./assemble.ts";

export type Complex = [re: number, im: number];
/** Settings a state switches, `<part>.<setting>`. */
type Settings = Record<string, string | boolean | number>;

export type Trip = { part: string; /** Real seconds after the current started. */ afterS: number };
export type Circuit = {
  /** Current through each wire and device, amps, from its first terminal to its second. */
  current: Record<string, Complex>;
  /** Voltage across each load and source. */
  volts: Record<string, number>;
  /** How brightly each load runs: its power as a share of its rated power. */
  power: Record<string, number>;
  /** Switches and breakers standing open. */
  open: string[];
  /** Breakers carrying more than their rating, soonest first. */
  trips: Trip[];
  /** Hertz; 0 for direct current. */
  frequency: number;
  errors: string[];
};

/** Wires and closed contacts, in ohms: small enough not to matter, and their current can still be read. */
const LEAD = 1e-6;

const SOURCES = new Set(["supply", "cell"]);
const LINKS = new Set(["wire", "switch", "breaker", "transistor"]);
const LOADS = new Set(["lamp", "appliance"]);
export const CIRCUIT_KINDS = new Set(["supply", "wire", "switch", "breaker", "lamp", "appliance", "fault", "transformer", "line", "cell", "transistor"]);

const mul = ([a, b]: Complex, [c, d]: Complex): Complex => [a * c - b * d, a * d + b * c];
const inv = ([a, b]: Complex): Complex => [a / (a * a + b * b), -b / (a * a + b * b)];
export const magnitude = (z: Complex) => Math.hypot(z[0], z[1]);

/** Gaussian elimination with partial pivoting; null when the equations do not decide every unknown. */
function solve(a: Complex[][], b: Complex[]): Complex[] | null {
  const n = b.length;
  for (let col = 0; col < n; col++) {
    let best = col;
    for (let r = col + 1; r < n; r++) if (magnitude(a[r]![col]!) > magnitude(a[best]![col]!)) best = r;
    if (magnitude(a[best]![col]!) < 1e-12) return null;
    [a[col], a[best]] = [a[best]!, a[col]!];
    [b[col], b[best]] = [b[best]!, b[col]!];
    const lead = inv(a[col]![col]!);
    for (let r = 0; r < n; r++) {
      if (r === col || magnitude(a[r]![col]!) === 0) continue;
      const k = mul(a[r]![col]!, lead);
      for (let c = col; c < n; c++) {
        const d = mul(k, a[col]![c]!);
        a[r]![c] = [a[r]![c]![0] - d[0], a[r]![c]![1] - d[1]];
      }
      const d = mul(k, b[col]!);
      b[r] = [b[r]![0] - d[0], b[r]![1] - d[1]];
    }
  }
  return b.map((v, i) => mul(v, inv(a[i]![i]!)));
}

const on = (v: unknown) => v === true || v === "true";

/** A breaker's time to trip at `times` its rating: at once past `instant`, else quicker the greater the overload. */
export function tripTime(times: number, instant: number, atDoubleS: number): number | null {
  if (times <= 1) return null;
  return times >= instant ? 0.01 : (atDoubleS * 3) / (times * times - 1);
}

export function solveCircuit(model: Model, assembly: Assembly, settings: Settings): Circuit | null {
  const parts = new Map(assembly.instances.map(i => [i.id, i]));
  const devices = assembly.instances.filter(i => CIRCUIT_KINDS.has(model.parts.find(p => p.id === i.part)!.kind));
  if (!devices.length) return null;
  const kindOf = (i: Instance) => model.parts.find(p => p.id === i.part)!.kind;
  const terminals = (i: Instance): [string, string] => {
    if (kindOf(i) === "wire" || kindOf(i) === "line") return model.parts.find(p => p.id === i.part)!.ends!;
    if (kindOf(i) === "transformer") return [`${i.id}.p1`, `${i.id}.p2`];
    return kindOf(i) === "supply" || kindOf(i) === "cell" ? [`${i.id}.live`, `${i.id}.neutral`] : [`${i.id}.a`, `${i.id}.b`];
  };

  const open = devices.filter(i => (kindOf(i) === "switch" && on(settings[`${i.id}.open`] ?? i.context.options.open))
    || (kindOf(i) === "breaker" && on(settings[`${i.id}.tripped`]) && !on(settings[`${i.id}.reset`]))).map(i => i.id);
  // A transistor is a switch its gate works: an n type passes with the gate on, a p type with it off.
  for (const i of devices.filter(d => kindOf(d) === "transistor")) {
    const gateOn = String(settings[`${i.id}.gate`] ?? "off") === "on";
    if (gateOn === (i.context.options.type === "p")) open.push(i.id);
  }
  const branches = devices.filter(i => {
    if (SOURCES.has(kindOf(i)) || open.includes(i.id)) return false;
    return kindOf(i) !== "fault" || on(settings[`${i.id}.active`] ?? i.context.options.active);
  });
  const sources = devices.filter(i => SOURCES.has(kindOf(i)));
  const frequency = sources[0]?.context.values.frequency ?? 0;
  const out: Circuit = { current: {}, volts: {}, power: {}, open, trips: [], frequency, errors: [] };
  if (sources.length !== 1) {
    out.errors.push(`a circuit needs one supply, not ${sources.length}`);
    return out;
  }
  const supply = sources[0]!;

  // A supply joined to itself by wires and closed contacts alone has no current that can be worked out.
  const group = new Map<string, string>();
  const find = (n: string): string => (group.has(n) && group.get(n) !== n ? find(group.get(n)!) : n);
  const through: string[] = [];
  for (const i of branches.filter(b => LINKS.has(kindOf(b)))) {
    const [a, b] = terminals(i).map(find) as [string, string];
    group.set(a, b);
    through.push(i.id);
  }
  const [live, neutral] = terminals(supply);
  if (find(live) === find(neutral)) {
    out.errors.push(`${supply.id} is shorted by wires alone (${through.join(", ")}): put a load or a \`fault\` with a resistance in the path`);
    return out;
  }

  // Nodes: every terminal a branch names; the supply's neutral is the zero of voltage.
  const node = new Map<string, number>();
  const at = (t: string) => {
    if (t === neutral) return -1;
    if (!node.has(t)) node.set(t, node.size);
    return node.get(t)!;
  };
  at(live);
  // A changing current is passed on by the turns ratio; a steady one is not.
  const coupled = frequency ? branches.filter(i => kindOf(i) === "transformer").map(i => ({
    i, ratio: i.context.values.primaryTurns! / i.context.values.secondaryTurns!,
    p: terminals(i).map(at) as [number, number], s: [at(`${i.id}.s1`), at(`${i.id}.s2`)] as [number, number],
  })) : [];
  // Steady current: the secondary is only named, so that its wires are part of the circuit.
  if (!frequency) for (const i of branches.filter(b => kindOf(b) === "transformer")) [at(`${i.id}.s1`), at(`${i.id}.s2`)];
  const list = branches.filter(i => !(frequency && kindOf(i) === "transformer")).map(i => {
    const [a, b] = terminals(i).map(at) as [number, number];
    const { values } = i.context;
    let z: Complex = [LEAD, 0];
    if (kindOf(i) === "fault" || kindOf(i) === "line") z = [values.resistance!, 0];
    // Steady current meets only the primary's own resistance.
    if (kindOf(i) === "transformer") z = [values.resistance!, 0];
    if (LOADS.has(kindOf(i))) z = [values.voltage! ** 2 / values.power!, values.reactance ?? 0];
    return { i, a, b, y: inv(z), z };
  });
  const n = node.size + 1 + coupled.length;
  const m: Complex[][] = Array.from({ length: n }, () => Array.from({ length: n }, (): Complex => [0, 0]));
  const rhs: Complex[] = Array.from({ length: n }, (): Complex => [0, 0]);
  const add = (r: number, c: number, v: Complex) => {
    if (r >= 0 && c >= 0) m[r]![c] = [m[r]![c]![0] + v[0], m[r]![c]![1] + v[1]];
  };
  for (const { a, b, y } of list) {
    add(a, a, y);
    add(b, b, y);
    add(a, b, [-y[0], -y[1]]);
    add(b, a, [-y[0], -y[1]]);
  }
  // A node that nothing reaches (behind an open switch) is tied faintly to zero so it still has an answer.
  for (let k = 0; k < node.size; k++) add(k, k, [1e-9, 0]);
  const s = node.size;
  add(s, at(live), [1, 0]);
  add(at(live), s, [1, 0]);
  rhs[s] = [supply.context.values.voltage!, 0];
  // The primary's current is one more unknown: it sets the voltages' ratio and feeds the secondary.
  coupled.forEach(({ ratio, p, s: sec }, k) => {
    const col = node.size + 1 + k;
    for (const [at_, v] of [[p[0], 1], [p[1], -1], [sec[0], -ratio], [sec[1], ratio]] as const) {
      add(at_, col, [v, 0]);
      add(col, at_, [v, 0]);
    }
  });
  const x = solve(m, rhs);
  if (!x) {
    out.errors.push("the circuit cannot be solved: check that every part is wired at both ends");
    return out;
  }
  const volt = (k: number): Complex => (k < 0 ? [0, 0] : x[k]!);
  for (const { i, a, b, y, z } of list) {
    const across: Complex = [volt(a)[0] - volt(b)[0], volt(a)[1] - volt(b)[1]];
    const current = mul(across, y);
    out.current[i.id] = current;
    const kind = kindOf(i);
    if (LOADS.has(kind)) {
      out.volts[i.id] = magnitude(across);
      out.power[i.id] = (magnitude(current) ** 2 * z[0]) / i.context.values.power!;
    }
    if (kind === "breaker") {
      const t = tripTime(magnitude(current) / i.context.values.rating!, i.context.values.instant!, i.context.values.trip!);
      if (t !== null) out.trips.push({ part: i.id, afterS: t });
    }
  }
  coupled.forEach(({ i, p }, k) => {
    out.current[i.id] = x[node.size + 1 + k]!;
    out.volts[i.id] = magnitude([volt(p[0])[0] - volt(p[1])[0], volt(p[0])[1] - volt(p[1])[1]]);
  });
  // The supply's own current is what leaves its live terminal.
  out.current[supply.id] = [-x[s]![0], -x[s]![1]];
  out.volts[supply.id] = supply.context.values.voltage!;
  for (const id of open) out.current[id] = [0, 0];
  out.trips.sort((p, q) => p.afterS - q.afterS);
  return parts.size ? out : null;
}
