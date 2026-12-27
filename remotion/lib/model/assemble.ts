/**
 * Turns a model into placed parts with their motion: parts are positioned by walking connections out from the fixed
 * parts, and motion is walked out from the drives. No solver and no state, so any frame can be drawn on its own.
 */
import type { Model, ModelPart, SizeRef } from "../../../src/script/modelFile.js";
import { meshPhase, ownTwist } from "./gears.ts";
import { press } from "./hydraulics.ts";
import "./parts.ts";
import { solveSpeeds, type Relation, type Term } from "./speeds.ts";
import {
  add, connectionKind, connectionKinds, length, partKind, partKinds, scale, sub, turnAbout, unit,
  type Axis, type ConnectionKind, type Mate, type Numbers, type PartContext, type PartKind, type Vec,
} from "./registry.ts";

/** Placing tolerance in millimetres, and speed tolerance in rpm. */
const PLACE_TOL = 0.01;
const SPEED_TOL = 1e-6;

export type Instance = {
  id: string;
  /** The model part it is a copy of. */
  part: string;
  kind: PartKind;
  context: PartContext;
  material: string;
  position: Vec;
};

export type Motion = {
  /** Turns per minute at full speed, about the line through `pivot` along `axis`. */
  rpm: number;
  axis: Vec;
  pivot: Vec;
  /** How far a driven slide moves, at full travel. */
  slide: Vec;
  /** The drive and connections that give the motion, for messages. */
  path: string;
  /** A carried part also goes round its carrier, on top of its own spin. */
  orbit?: { rpm: number; axis: Vec; pivot: Vec };
};

export type Assembly = {
  instances: Instance[];
  motion: Record<string, Motion>;
  touching: [string, string][];
  /** Pairs that pass turning force between them in this state. */
  carries: [string, string][];
  errors: string[];
  /** For a model with fluid: where pressing the brake takes things. */
  hydraulics?: Hydraulics;
};

export type Hydraulics = {
  /** How far each moving part travels when pressed. */
  travel: Record<string, Vec>;
  /** Parts on the fluid's far side, which wait while air in the line is squeezed. */
  outputs: string[];
  /** The discs that stop, and what is fixed to them. */
  braked: string[];
};

export function sizeOf(ref: SizeRef, values: Numbers): number {
  if (typeof ref === "number") return ref;
  if (typeof ref === "string") return values[ref] ?? NaN;
  return (values[ref.ref] ?? NaN) * ref.times;
}

const numbers = (sizes: Record<string, SizeRef>, values: Numbers): Numbers =>
  Object.fromEntries(Object.entries(sizes).map(([k, ref]) => [k, sizeOf(ref, values)]));

/** `tower[1].saddle` → instance id `tower[1]`, point `saddle`. */
function split(point: string): [string, string] {
  const i = point.lastIndexOf(".");
  return [point.slice(0, i), point.slice(i + 1)];
}

const copiesOf = (p: ModelPart, values: Numbers) =>
  p.repeat === undefined ? 0 : Math.floor(typeof p.repeat === "number" ? p.repeat : values[p.repeat] ?? 0);

/** `values` holds lengths in millimetres and everything else in its base unit. */
export function assemble(model: Model, values: Numbers): Assembly {
  const errors: string[] = [];
  const instances: Instance[] = [];
  const copies = new Map<string, string[]>();

  for (const p of model.parts) {
    const kind = partKind(p.kind);
    if (!kind) {
      errors.push(`part ${p.id}: there is no part kind "${p.kind}" (kinds: ${partKinds().join(", ")})`);
      continue;
    }
    for (const name of kind.sizes) if (!(name in p.size)) errors.push(`part ${p.id}: a ${p.kind} needs the size "${name}"`);
    for (const name of Object.keys(p.size)) if (!kind.sizes.includes(name)) errors.push(`part ${p.id}: a ${p.kind} has no size "${name}" (sizes: ${kind.sizes.join(", ")})`);
    for (const name of Object.keys(kind.values ?? {})) if (!(name in p.values)) errors.push(`part ${p.id}: a ${p.kind} needs the value "${name}"`);
    for (const [name, choice] of Object.entries(p.options)) {
      // An option with no listed choices names another part.
      if (!kind.options?.[name] || (kind.options[name].length && !kind.options[name].includes(choice))) errors.push(`part ${p.id}: a ${p.kind} has no option ${name} "${choice}"`);
    }
    if (kind.spans && !p.ends) errors.push(`part ${p.id}: a ${p.kind} needs \`ends\``);
    if (!kind.spans && p.ends) errors.push(`part ${p.id}: a ${p.kind} is placed by connections, not \`ends\``);
    const context: PartContext = {
      size: numbers(p.size, values),
      values: numbers(p.values, values),
      options: p.options,
      axis: (p.options.axis as Axis | undefined) ?? kind.axis ?? "x",
    };
    for (const [name, v] of Object.entries(context.size)) if (!(v > 0)) errors.push(`part ${p.id}: size "${name}" must be more than zero`);
    const count = copiesOf(p, values);
    const ids = count ? Array.from({ length: count }, (_, i) => `${p.id}[${i}]`) : [p.id];
    copies.set(p.id, ids);
    for (const id of ids) {
      instances.push({ id, part: p.id, kind, context: { ...context }, material: p.material ?? kind.material, position: [0, 0, 0] });
    }
  }
  if (errors.length) return { instances: [], motion: {}, touching: [], carries: [], errors };

  const byId = new Map(instances.map(i => [i.id, i]));
  const resolve = (point: string): { ids: string[]; name: string } => {
    const [owner, name] = split(point);
    return { ids: copies.get(owner) ?? (byId.has(owner) ? [owner] : []), name };
  };

  // Every connection between particular instances: a repeated part takes each copy in turn.
  type Link = { kind: ConnectionKind; name: string; from: Instance; fromPoint: string; to: Instance; toPoint: string; shift: Vec; options: Record<string, string>; mate?: Mate; seat?: Vec; amount: number };
  const links: Link[] = [];
  for (const c of model.connect) {
    const kind = connectionKind(c.kind);
    if (!kind) {
      errors.push(`there is no connection "${c.kind}" (connections: ${connectionKinds().join(", ")})`);
      continue;
    }
    const a = resolve(c.from);
    const b = resolve(c.to);
    const n = Math.max(a.ids.length, b.ids.length);
    if (!a.ids.length || !b.ids.length) {
      errors.push(`${c.kind} connection ${c.from} to ${c.to}: no such part`);
      continue;
    }
    if (a.ids.length > 1 && b.ids.length > 1 && a.ids.length !== b.ids.length) {
      errors.push(`${c.kind} connection ${c.from} to ${c.to}: the two sides have different numbers of copies`);
      continue;
    }
    const offset = c.offset === undefined ? 0 : sizeOf(c.offset, values);
    const rise = c.rise === undefined ? 0 : sizeOf(c.rise, values);
    const forward = c.forward === undefined ? 0 : sizeOf(c.forward, values);
    for (let i = 0; i < n; i++) {
      const from = byId.get(a.ids[Math.min(i, a.ids.length - 1)]!)!;
      const to = byId.get(b.ids[Math.min(i, b.ids.length - 1)]!)!;
      // Copies are spread `offset` apart, centred; a single part sits `offset` along the axis of what holds it.
      const along = n > 1 ? offset * (i - (n - 1) / 2) : offset;
      // Repeated meshing parts, as planets are, sit evenly round what they mesh with.
      const options = kind.mate && n > 1 ? { ...c.options, angle: String(Number(c.options?.angle ?? 0) + (360 * i) / n) } : c.options ?? {};
      const link: Link = { kind, name: c.kind, from, fromPoint: a.name, to, toPoint: b.name, shift: add(scale(unit(from.context.axis), along), [0, rise, forward]), options, amount: offset };
      if (kind.seat) link.seat = kind.seat(from.context, to.context, options, offset);
      if (kind.mate) {
        const mate = kind.mate(from.context, to.context, options);
        if (typeof mate === "string") {
          errors.push(`${c.kind} connection ${from.id} to ${to.id}: the two ${mate}`);
          continue;
        }
        link.mate = mate;
      }
      links.push(link);
    }
  }

  const spanning = (i: Instance) => Boolean(i.kind.spans);
  const fixed = new Set(model.parts.filter(p => p.fixed || p.separate).flatMap(p => copies.get(p.id) ?? []));
  const placed = new Set(fixed);
  const pointOf = (i: Instance, name: string, how: string): Vec | null => {
    const points = i.kind.points(i.context);
    const local = points[name];
    if (!local) {
      errors.push(`${how}: ${i.part} has no point "${name}" (points: ${Object.keys(points).join(", ")})`);
      return null;
    }
    return add(i.position, local);
  };

  for (let again = true; again;) {
    again = false;
    for (const l of links) {
      if (!l.kind.places || spanning(l.from) || spanning(l.to)) continue;
      const how = `${l.name} connection ${l.from.id}.${l.fromPoint} to ${l.to.id}.${l.toPoint}`;
      const forward = placed.has(l.from.id);
      if (!forward && !placed.has(l.to.id)) continue;
      const [known, knownPoint, other, otherPoint, sign] = forward
        ? [l.from, l.fromPoint, l.to, l.toPoint, 1] as const
        : [l.to, l.toPoint, l.from, l.fromPoint, -1] as const;
      // Meshing parts are placed centre to centre; others point to point.
      const centred = l.mate?.offset ?? l.seat;
      const at = centred ? add(known.position, centred.map(v => v * sign) as Vec) : pointOf(known, knownPoint, how);
      const local = centred ? [0, 0, 0] as Vec : other.kind.points(other.context)[otherPoint];
      if (!at || !local) {
        if (!local) pointOf(other, otherPoint, how);
        return { instances: [], motion: {}, touching: [], carries: [], errors };
      }
      const position = centred ? at : sub(add(at, scale(l.shift, sign)), local);
      if (!placed.has(other.id)) {
        other.position = position;
        placed.add(other.id);
        again = true;
      } else if (length(sub(position, other.position)) > PLACE_TOL) {
        errors.push(`${how}: two connection paths put ${other.id} in different places`);
        return { instances: [], motion: {}, touching: [], carries: [], errors };
      }
    }
  }

  // Teeth: each meshed gear starts where its gaps take its partner's teeth, spreading out from the first of a train.
  const phased = new Set<string>();
  const meshes = links.filter(l => l.mate);
  const phase = (i: Instance, turn: number, twist: number) => {
    i.context.turn = turn;
    i.context.twist = twist;
    phased.add(i.id);
  };
  for (const start of meshes) {
    if (!phased.has(start.from.id) && !phased.has(start.to.id)) phase(start.from, 0, ownTwist(start.from.context));
    for (let again = true; again;) {
      again = false;
      for (const l of meshes) {
        const forward = phased.has(l.from.id);
        if (forward === phased.has(l.to.id)) continue;
        const [a, b, ca, cb] = forward
          ? [l.from, l.to, l.mate!.contact[0], l.mate!.contact[1]] as const
          : [l.to, l.from, l.mate!.contact[1], l.mate!.contact[0]] as const;
        const next = meshPhase(
          { turn: a.context.turn!, twist: a.context.twist!, teeth: a.context.values.teeth!, contact: ca },
          { teeth: b.context.values.teeth!, contact: cb }, l.mate!.sense,
        );
        phase(b, next.turn, next.twist);
        again = true;
      }
    }
  }
  for (const l of meshes) {
    if (l.mate!.apex) [l.from.context.apex, l.to.context.apex] = l.mate!.apex;
  }

  // Stretched parts take their ends from the placed parts.
  for (const i of instances.filter(spanning)) {
    const spec = model.parts.find(p => p.id === i.part)!;
    const index = copies.get(i.part)!.indexOf(i.id);
    const n = copies.get(i.part)!.length;
    const ends = spec.ends!.map(end => {
      const { ids, name } = resolve(end);
      const other = byId.get(ids[Math.min(index, ids.length - 1)] ?? "");
      if (!other || !placed.has(other.id)) return null;
      // `under` stands on top of the other part, straight below this part's first end.
      if (name === "under") {
        const first = resolve(spec.ends![0]);
        const above = byId.get(first.ids[Math.min(index, first.ids.length - 1)] ?? "");
        const top = other.kind.points(other.context).top;
        if (!above?.kind.along || !top) return null;
        const at = add(above.position, above.kind.along(above.context, (index + 1) / (n + 1)));
        return [at[0], other.position[1] + top[1], at[2]] as Vec;
      }
      if (name !== "along") return pointOf(other, name, `part ${i.id}`);
      // `along` spreads the copies evenly over the other part's length.
      if (other.kind.along) return add(other.position, other.kind.along(other.context, (index + 1) / (n + 1)));
      const span = other.context.size.length ?? 0;
      return add(other.position, scale(unit(other.context.axis), span * ((index + 1) / (n + 1) - 0.5)));
    });
    if (!ends[0] || !ends[1]) {
      errors.push(`part ${i.id}: both ends must be on parts that have a place`);
      continue;
    }
    i.context.ends = [ends[0], ends[1]];
    placed.add(i.id);
  }
  for (const i of instances) if (!placed.has(i.id)) errors.push(`part ${i.id}: nothing places it; connect it with a placing connection`);
  if (errors.length) return { instances: [], motion: {}, touching: [], carries: [], errors };

  const touching: [string, string][] = [
    ...links.map(l => [l.from.id, l.to.id] as [string, string]),
    ...instances.filter(spanning).flatMap(i => model.parts.find(p => p.id === i.part)!.ends!.flatMap(end => resolve(end).ids.map(id => [i.id, id] as [string, string]))),
  ];

  // Motion: fixed parts stand still; drives set speeds; the connections' relations give the rest.
  const axisOf = (i: Instance) => unit(i.context.axis);
  const motion: Record<string, Motion> = {};
  const still = (i: Instance, path: string): Motion => ({ rpm: 0, axis: axisOf(i), pivot: i.position, slide: [0, 0, 0], path });
  const known: Record<string, { rpm: number; path: string }> = {};
  const anchored = model.parts.filter(p => p.fixed).flatMap(p => copies.get(p.id) ?? []);
  for (const id of anchored) known[id] = { rpm: 0, path: `fixed ${id}` };
  const driven: string[] = [];
  const slides: Record<string, Vec> = {};
  for (const d of model.drives) {
    const amount = sizeOf(d.value, values);
    for (const id of copies.get(d.part) ?? []) {
      if (d.action !== "turn") slides[id] = scale(axisOf(byId.get(id)!), amount);
      else if (known[id] && Math.abs(known[id]!.rpm - amount) > SPEED_TOL) {
        errors.push(`drive ${d.id} turns ${id}, but ${known[id]!.path} already holds it at ${known[id]!.rpm} rpm`);
        continue;
      } else known[id] = { rpm: amount, path: `drive ${d.id}` };
      driven.push(id);
    }
  }

  const carrier = new Map(links.filter(l => l.kind.turn === "carried").map(l => [l.to.id, l.from]));
  const relations: Relation[] = [];
  for (const l of links) {
    const rule = l.kind.turn;
    if (rule === "free" || rule === "carried") continue;
    const factor = typeof rule === "function" ? rule({ from: l.from.context, to: l.to.context, options: l.options }) : 1;
    if (factor === null) continue;
    if (rule === "shaft" && axisOf(l.from).join() !== axisOf(l.to).join()) {
      errors.push(`${l.name} connection ${l.from.id} to ${l.to.id}: joined shafts must lie along the same axis`);
      continue;
    }
    // Teeth carried on an arm meet at speeds measured against that arm.
    const arm = carrier.get(l.from.id) ?? carrier.get(l.to.id);
    const relative = (i: Instance, c: number): Term[] => (!arm || carrier.has(i.id) ? [[i.id, c]] : [[i.id, c], [arm.id, -c]]);
    relations.push({
      terms: [...relative(l.to, 1), ...relative(l.from, -factor)],
      from: l.from.id, to: l.to.id, name: l.name, geared: typeof rule === "function",
    });
  }
  const speeds = solveSpeeds(instances.map(i => i.id), relations, known);
  errors.push(...speeds.errors);

  // What hangs rigidly on a turning or sliding part goes round the same line and along with it.
  const queue = [...anchored, ...driven];
  for (const id of queue) {
    const i = byId.get(id)!;
    motion[id] = { ...still(i, speeds.path[id] ?? "not driven"), rpm: speeds.rpm[id] ?? 0, slide: slides[id] ?? [0, 0, 0] };
  }
  while (queue.length) {
    const id = queue.shift()!;
    const here = motion[id]!;
    for (const l of links) {
      const forward = l.from.id === id;
      const rule = l.kind.turn;
      if ((!forward && l.to.id !== id) || rule === "free" || rule === "carried") continue;
      if (typeof rule === "function" && rule({ from: l.from.context, to: l.to.context, options: l.options }) === null) continue;
      const other = forward ? l.to : l.from;
      if (motion[other.id]) continue;
      // A slider does not drag its guide.
      motion[other.id] = rule === "rigid"
        ? { ...here, path: speeds.path[other.id] ?? here.path, ...(!forward && l.name === "slider" ? { slide: [0, 0, 0] as Vec } : {}) }
        : { ...still(other, speeds.path[other.id] ?? here.path), rpm: speeds.rpm[other.id] ?? 0 };
      queue.push(other.id);
    }
  }
  for (const i of instances) motion[i.id] ??= { ...still(i, speeds.path[i.id] ?? "not driven"), rpm: speeds.rpm[i.id] ?? 0 };
  for (const [id, arm] of carrier) {
    const round = motion[arm.id]!;
    if (round.rpm) motion[id] = { ...motion[id]!, orbit: { rpm: round.rpm, axis: round.axis, pivot: round.pivot } };
  }
  // A part held in a bearing is still carried along when what holds it slides.
  for (let again = true; again;) {
    again = false;
    for (const l of links) {
      if (!l.kind.places || l.kind.turn === "rigid") continue;
      const [from, to] = [motion[l.from.id]!, motion[l.to.id]!];
      if (length(from.slide) && !length(to.slide)) {
        to.slide = from.slide;
        again = true;
      }
    }
  }
  const carries = links
    .filter(l => l.kind.turn !== "free" && l.kind.turn !== "carried"
      && (typeof l.kind.turn !== "function" || l.kind.turn({ from: l.from.context, to: l.to.context, options: l.options }) !== null))
    .map(l => [l.from.id, l.to.id] as [string, string]);
  const fluid = links.filter(l => l.name === "hydraulic");
  let hydraulics: Hydraulics | undefined;
  if (fluid.length) {
    const travel: Record<string, Vec> = {};
    const outputs: string[] = [];
    const braked = new Set<string>();
    const supplied = new Map<Instance, { diameter: number; travel: number }[]>();
    const along = (id: string, dx: number) => { travel[id] = [dx, 0, 0]; };
    for (const l of fluid) {
      const how = `hydraulic connection ${l.from.id} to ${l.to.id}`;
      if (l.from.kind !== partKind("piston") || l.to.kind !== partKind("piston")) {
        errors.push(`${how}: fluid joins two pistons`);
        continue;
      }
      const named = (key: string) => {
        const id = l.options[key];
        const found = id === undefined ? undefined : byId.get(id);
        if (id !== undefined && !found) errors.push(`${how}: options.${key} names "${id}", which is not a part`);
        return found;
      };
      const [pad, far, body, disc] = ["pad", "far", "body", "disc"].map(named);
      const gap = l.amount;
      if (!(gap > 0)) errors.push(`${how}: give the pad gap as its \`offset\``);
      const way = Math.sign((pad ? pad.position[0] : l.to.position[0] + 1) - l.to.position[0]) || 1;
      along(l.to.id, way * gap);
      if (pad) along(pad.id, way * gap);
      // A sliding caliper pulls its own side in the other way, so its piston takes twice the fluid.
      if (far) along(far.id, -way * gap);
      if (body) along(body.id, -way * gap);
      outputs.push(...[l.to, pad, far, body].flatMap(i => (i ? [i.id] : [])));
      if (disc) {
        braked.add(disc.id);
        for (const k of links) {
          if (k.kind.turn === "rigid" && k.from === disc) braked.add(k.to.id);
          if (k.kind.turn === "rigid" && k.to === disc) braked.add(k.from.id);
        }
      }
      supplied.set(l.from, [...(supplied.get(l.from) ?? []), { diameter: l.to.context.size.diameter!, travel: gap * (far || body ? 2 : 1) }]);
    }
    for (const [master, taken] of supplied) {
      const links = fluid.filter(l => l.from === master);
      const pedalId = links.map(l => l.options.pedal).find(Boolean);
      const pedal = pedalId ? byId.get(pedalId) : undefined;
      if (pedalId && !pedal) errors.push(`hydraulic connection from ${master.id}: options.pedal names "${pedalId}", which is not a part`);
      const ratioName = links.map(l => l.options.ratio).find(Boolean);
      const ratio = ratioName ? values[ratioName] : 1;
      if (ratio === undefined) errors.push(`hydraulic connection from ${master.id}: options.ratio names "${ratioName}", which the machine sheet does not have`);
      const moved = press(master.context.size.diameter!, taken, 0).inputTravel;
      // Away from the pedal, into the line.
      const way = pedal ? Math.sign(master.position[0] - pedal.position[0]) || 1 : 1;
      along(master.id, way * moved);
      const rod = links.map(l => l.options.rod).find(Boolean);
      if (rod) along(rod, way * moved);
      if (pedal) along(pedal.id, way * moved * (ratio ?? 1));
    }
    hydraulics = { travel, outputs, braked: [...braked] };
  }
  return { instances, motion, touching, carries, errors, ...(hydraulics ? { hydraulics } : {}) };
}

/** Where a point of a part is after `turns` minutes of motion and a fraction `travel` of its slide. */
export function movedPoint(p: Vec, m: Motion, minutes: number, travel: number): Vec {
  const spun = turnAbout(p, m.axis, m.pivot, m.rpm * minutes * 2 * Math.PI);
  const round = m.orbit ? turnAbout(spun, m.orbit.axis, m.orbit.pivot, m.orbit.rpm * minutes * 2 * Math.PI) : spun;
  return add(round, scale(m.slide, travel));
}
