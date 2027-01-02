/**
 * The exploded view of any model: each part comes away from the part that holds it, along the line between them,
 * far enough to be clear; the outermost parts leave first. A pure function of how far the view has opened.
 */
import type { Assembly } from "./assemble.ts";
import { add, scale, sub, unit, type Vec } from "./registry.ts";
import { instanceBounds, type Bounds } from "./view.ts";

export type ExplodeStep = { parent: string | null; own: Vec; depth: number };

const centre = (b: Bounds): Vec => scale(add(b.min, b.max), 0.5);
const half = (b: Bounds): Vec => scale(sub(b.max, b.min), 0.5);
const hits = (a: Bounds, b: Bounds) => [0, 1, 2].every(k => a.min[k]! < b.max[k]! - 0.01 && b.min[k]! < a.max[k]! - 0.01);
const shifted = (b: Bounds, by: Vec): Bounds => ({ min: add(b.min, by), max: add(b.max, by) });

export function explodeSteps(assembly: Assembly): Record<string, ExplodeStep> {
  const boxes = new Map(assembly.instances.map(i => [i.id, instanceBounds(i)]));
  const axes = new Map(assembly.instances.map(i => [i.id, i.context.axis]));
  const next = new Map<string, string[]>();
  for (const [a, b] of assembly.touching) {
    next.set(a, [...(next.get(a) ?? []), b]);
    next.set(b, [...(next.get(b) ?? []), a]);
  }
  // Only the parts the model itself fixes stay put; what is joined to them still comes away.
  const roots = assembly.instances.filter(i => assembly.motion[i.id]?.path === `fixed ${i.id}`).map(i => i.id);
  const steps: Record<string, ExplodeStep> = Object.fromEntries(roots.map(id => [id, { parent: null, own: [0, 0, 0] as Vec, depth: 0 }]));
  const total: Record<string, Vec> = Object.fromEntries(roots.map(id => [id, [0, 0, 0] as Vec]));
  const size = [...boxes.values()].reduce((m, b) => Math.max(m, ...half(b)), 0);
  const margin = size * 0.15;

  const queue = [...roots];
  while (queue.length) {
    const parent = queue.shift()!;
    for (const id of next.get(parent) ?? []) {
      if (steps[id]) continue;
      const [p, c] = [boxes.get(parent)!, boxes.get(id)!];
      const apart = sub(centre(c), centre(p));
      const reach = add(half(p), half(c));
      // The direction the two already differ most in; parts that share a centre slide out along their own axis.
      const ratios = apart.map((d, k) => Math.abs(d) / (reach[k]! || 1));
      const k = Math.max(...ratios) > 0.05 ? ratios.indexOf(Math.max(...ratios)) : ["x", "y", "z"].indexOf(axes.get(id)!);
      const sign = apart[k]! < 0 ? -1 : 1;
      const way = unit((["x", "y", "z"] as const)[k]!).map(v => v * sign) as Vec;
      let distance = Math.max(margin, reach[k]! - Math.abs(apart[k]!) + margin);
      // Push on past anything already set down there.
      const landing = () => shifted(c, add(total[parent]!, scale(way, distance)));
      for (let guard = 0; guard < 50; guard++) {
        const blocker = Object.keys(total).find(other => hits(landing(), shifted(boxes.get(other)!, total[other]!)));
        if (!blocker) break;
        // Just past it, and no further, so the parts stay large on screen.
        const there = shifted(boxes.get(blocker)!, total[blocker]!);
        const here = landing();
        distance += (sign > 0 ? there.max[k]! - here.min[k]! : here.max[k]! - there.min[k]!) + margin;
      }
      const own = scale(way, distance);
      steps[id] = { parent, own, depth: steps[parent]!.depth + 1 };
      total[id] = add(total[parent]!, own);
      queue.push(id);
    }
  }
  return steps;
}

const ease = (u: number) => {
  const t = Math.min(1, Math.max(0, u));
  return t * t * (3 - 2 * t);
};

/** Where a part sits, relative to its assembled place. `only` names the parts that come away; what they hold comes too. */
export function explodeOffsetOf(steps: Record<string, ExplodeStep>, id: string, amount: number, only?: readonly string[]): Vec {
  const deepest = Math.max(1, ...Object.values(steps).map(s => s.depth));
  const named = (key: string): boolean => !only || only.includes(key) || only.includes(key.replace(/\[\d+\]$/, ""));
  const moves = (key: string): boolean => {
    for (let at: string | null = key; at; at = steps[at]?.parent ?? null) if (named(at)) return true;
    return false;
  };
  let out: Vec = [0, 0, 0];
  for (let at: string | null = id; at; at = steps[at]?.parent ?? null) {
    const s: ExplodeStep | undefined = steps[at];
    if (!s || !moves(at)) continue;
    const from = ((deepest - s.depth) / deepest) * 0.5;
    out = add(out, scale(s.own, ease((amount - from) / 0.5)));
  }
  return [out[0] + 0, out[1] + 0, out[2] + 0];
}
