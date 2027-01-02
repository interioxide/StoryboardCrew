/**
 * The exploded view: each part slides out along its real assembly axis (engine millimetres), in assembly order, and
 * returns by the same path. A pure function of how far the view has opened (0 = assembled, 1 = fully apart).
 */
import type { EnginePart } from "./parts.ts";

/** `layer` is how far out a part sits in the stack: nothing can leave before the layers outside it. */
type Step = { offset: [number, number, number]; from: number; to: number; layer: number };

const HEAD_LIFT = 260;

/** Along the bore from the outside in; shafts, pins and the chain leave along the crankshaft axis. */
export const EXPLODE_STEPS: Record<EnginePart, Step> = {
  "timing-drive": { offset: [0, 0, -120], from: 0, to: 0.2, layer: 9 },
  "spark-plug": { offset: [0, 0, 90], from: 0, to: 0.2, layer: 9 },
  "head-cover": { offset: [0, 520, 0], from: 0, to: 0.4, layer: 8.5 },
  camshaft: { offset: [0, 470, 0], from: 0, to: 0.45, layer: 8 },
  "intake-rocker": { offset: [-55, 420, 0], from: 0.05, to: 0.5, layer: 7 },
  "exhaust-rocker": { offset: [55, 420, 0], from: 0.05, to: 0.5, layer: 7 },
  "valve-springs": { offset: [0, 385, 0], from: 0.1, to: 0.55, layer: 6 },
  "intake-valve": { offset: [-28, 345, 0], from: 0.15, to: 0.6, layer: 5 },
  "exhaust-valve": { offset: [28, 345, 0], from: 0.15, to: 0.6, layer: 5 },
  "cylinder-head": { offset: [0, HEAD_LIFT, 0], from: 0.2, to: 0.65, layer: 4 },
  "intake-port": { offset: [0, HEAD_LIFT, 0], from: 0.2, to: 0.65, layer: 4 },
  "exhaust-port": { offset: [0, HEAD_LIFT, 0], from: 0.2, to: 0.65, layer: 4 },
  "cylinder-block": { offset: [0, 190, 0], from: 0.3, to: 0.75, layer: 3 },
  crankcase: { offset: [0, -200, 0], from: 0.4, to: 0.8, layer: 2.5 },
  "piston-rings": { offset: [0, 100, 0], from: 0.5, to: 0.85, layer: 2 },
  piston: { offset: [0, 50, 0], from: 0.65, to: 0.9, layer: 1 },
  "piston-pin": { offset: [0, 50, 70], from: 0.65, to: 1, layer: 1 },
  "connecting-rod": { offset: [0, 0, 0], from: 0, to: 1, layer: 0 },
  crankshaft: { offset: [0, -60, 0], from: 0.7, to: 1, layer: 0 },
};

const ease = (u: number) => {
  const t = Math.min(1, Math.max(0, u));
  return t * t * (3 - 2 * t);
};

/** Whether a part moves: it is named, or it sits outside a named part and has to come off first. */
function moves(part: EnginePart, parts?: readonly string[]): boolean {
  if (!parts || parts.includes(part)) return true;
  // The plug, the chain and the two shafts' own axes block nothing, so naming them drags nothing along.
  const inmost = Math.min(9, ...parts.map(p => EXPLODE_STEPS[p as EnginePart]?.layer ?? 9));
  return inmost < 9 && EXPLODE_STEPS[part].layer > inmost;
}

/** Where a part sits, relative to its assembled place. */
export function explodeOffset(part: EnginePart, amount: number, parts?: readonly string[]): [number, number, number] {
  if (!moves(part, parts)) return [0, 0, 0];
  const s = EXPLODE_STEPS[part];
  const k = ease((amount - s.from) / (s.to - s.from));
  // The plug is screwed into the head, so it travels with it before being drawn out.
  const carried = part === "spark-plug" && moves("cylinder-head", parts)
    ? explodeOffset("cylinder-head", amount, parts)[1]
    : 0;
  // Adding 0 turns -0 into 0.
  return [s.offset[0] * k + 0, s.offset[1] * k + carried, s.offset[2] * k + 0];
}
