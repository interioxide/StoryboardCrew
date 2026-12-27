/**
 * The forces in a model's structure at one moment: framed members and their supports, or a suspension bridge's
 * cables, hangers, towers and anchorages, with whatever vehicle is standing on them. Pure, and solved afresh for
 * each position of the load, so nothing is stored.
 */
import type { Assembly, Instance } from "./assemble.ts";
import { solveFrame, type FrameResult, type Load, type Member, type Support } from "./frame.ts";
import { partKind } from "./registry.ts";
import { GRAVITY, hangerShare, horizontalTension, peakTension } from "./suspension.ts";

export type Structure = {
  /** Newtons in each part: above zero pulled, below zero pushed. */
  force: Record<string, number>;
  /** How strongly to colour each part, 0 to 1. */
  strength: Record<string, number>;
  /** Framed members as they bend, in millimetres. */
  shape: FrameResult["shape"];
  unstable: boolean;
};

/** A stiff deck spreads a vehicle's weight this many hanger spacings either way. Illustrative. */
const REACH_SPACINGS = 4;

const of = (assembly: Assembly, kind: string) => assembly.instances.filter(i => i.kind === partKind(kind));

export function hasStructure(assembly: Assembly): boolean {
  return of(assembly, "beam").length > 0 || of(assembly, "main-cable").length > 0;
}

/** `shift` is how far each moving part has travelled, in millimetres. */
export function structureAt(assembly: Assembly, shift: (i: Instance) => number = () => 0): Structure {
  const force: Record<string, number> = {};
  const strength: Record<string, number> = {};
  const vehicles = of(assembly, "truck").map(t => ({ x: t.position[0] + shift(t), y: t.position[1], weight: t.context.values.mass! * GRAVITY }));
  let shape: FrameResult["shape"] = {};
  let unstable = false;

  const beams = of(assembly, "beam");
  if (beams.length) {
    const members: Member[] = beams.map(i => {
      const [a, b] = i.context.ends!;
      const [depth, width, e] = [i.context.size.depth! / 1000, i.context.size.width! / 1000, i.context.values.modulus!];
      return {
        id: i.id, from: [a[0] / 1000, a[1] / 1000], to: [b[0] / 1000, b[1] / 1000], pinned: i.context.options.joint === "pinned",
        ea: e * depth * width, ei: (e * width * depth ** 3) / 12,
      };
    });
    const supports: Support[] = of(assembly, "joint").flatMap(j => {
      const kind = j.context.options.support;
      return kind && kind !== "none" ? [{ at: [j.position[0] / 1000, j.position[1] / 1000], kind: kind as Support["kind"] }] : [];
    });
    // A vehicle stands on the highest level member under it.
    const loads: Load[] = vehicles.flatMap(v => {
      const under = members.filter(m => Math.abs(m.from[1] - m.to[1]) < 1e-3 && m.from[1] <= v.y / 1000
        && v.x / 1000 >= Math.min(m.from[0], m.to[0]) - 1e-6 && v.x / 1000 <= Math.max(m.from[0], m.to[0]) + 1e-6);
      const on = under.sort((a, b) => b.from[1] - a.from[1])[0];
      return on ? [{ member: on.id, along: (v.x / 1000 - on.from[0]) / (on.to[0] - on.from[0]), force: v.weight }] : [];
    });
    const solved = solveFrame(members, supports, loads);
    unstable = solved.unstable;
    const most = Math.max(1, ...Object.values(solved.axial).map(Math.abs));
    for (const [id, n] of Object.entries(solved.axial)) {
      force[id] = n;
      strength[id] = Math.abs(n) < most * 0.02 ? 0 : 0.45 + 0.55 * (Math.abs(n) / most);
    }
    shape = Object.fromEntries(Object.entries(solved.shape).map(([id, points]) => [id, points.map(p => ({
      at: [p.at[0] * 1000, p.at[1] * 1000] as [number, number], move: [p.move[0] * 1000, p.move[1] * 1000] as [number, number],
    }))]));
  }

  const cables = of(assembly, "main-cable");
  if (cables.length) {
    const spanOf = (c: Instance) => Math.abs(c.context.ends![1][0] - c.context.ends![0][0]) / 1000;
    const span = Math.max(...cables.map(spanOf));
    const mains = cables.filter(c => spanOf(c) > span - 1e-6);
    const main = mains[0]!;
    // The sheet gives the whole deck's weight for each metre; the cables share it.
    const perCable = (main.context.values.load! * GRAVITY) / mains.length;
    const sag = main.context.size.sag! / 1000;
    const h = horizontalTension(perCable, span, sag);
    for (const c of cables) {
      const [a, b] = c.context.ends!;
      force[c.id] = peakTension(h, spanOf(c), c.context.size.sag! / 1000, (b[1] - a[1]) / 1000);
      strength[c.id] = 1;
    }
    const hangers = of(assembly, "hanger");
    const xs = [...new Set(hangers.map(x => x.context.ends![0][0]))].sort((a, b) => a - b);
    const spacing = xs.length > 1 ? Math.min(...xs.slice(1).map((x, k) => x - xs[k]!)) : span * 1000;
    const rows = Math.max(1, hangers.length / Math.max(1, xs.length));
    for (const hanger of hangers) {
      const x = hanger.context.ends![0][0];
      const extra = vehicles.reduce((sum, v) => {
        const share = hangerShare(x - v.x, spacing * REACH_SPACINGS);
        const total = xs.reduce((s, at) => s + hangerShare(at - v.x, spacing * REACH_SPACINGS), 0);
        return sum + (total ? (v.weight * share) / total / rows : 0);
      }, 0);
      force[hanger.id] = perCable * (spacing / 1000) + extra;
      const nearest = vehicles.length ? Math.max(...vehicles.map(v => hangerShare(x - v.x, spacing * REACH_SPACINGS))) : 0;
      strength[hanger.id] = 0.35 + 0.65 * nearest;
    }
    // Each tower holds half of every span that rests on it; each anchorage pulls back the sideways tension.
    const towers = of(assembly, "bridge-tower");
    const resting = cables.reduce((sum, c) => sum + perCable * spanOf(c), 0);
    for (const t of towers) { force[t.id] = -resting / towers.length; strength[t.id] = 1; }
    for (const a of of(assembly, "anchorage")) { force[a.id] = h * mains.length; strength[a.id] = 1; }
  }
  return { force, strength, shape, unstable };
}
