/** Water behind a dam: how hard it pushes, whether a gravity dam's weight holds it, how the level moves, and what the turbines make. Pure; SI units. */
import { GRAVITY } from "./suspension.ts";

export const WATER = 1000;
export const DAM_CONCRETE = 2400;
/** Friction between a concrete dam and rock. Typical design figure, used only to catch impossible sheets. */
const FRICTION = 0.75;

export const pressureAt = (depth: number) => WATER * GRAVITY * Math.max(0, depth);
/** The whole sideways push on a face `width` wide holding water `depth` deep. */
export const totalPush = (depth: number, width: number) => (pressureAt(depth) * Math.max(0, depth) * width) / 2;
export const hydroPower = (flow: number, head: number, efficiency: number) => efficiency * WATER * GRAVITY * flow * head;

/** A vertical upstream face and a sloping downstream one, per metre of crest and then for the whole width. */
export function gravityCheck(d: { base: number; crest: number; height: number; depth: number; width: number; weight?: number | undefined }) {
  const triangle = ((d.base - d.crest) * d.height) / 2;
  const rectangle = d.crest * d.height;
  const weight = d.weight ?? (triangle + rectangle) * d.width * DAM_CONCRETE * GRAVITY;
  const push = totalPush(d.depth, d.width);
  // Water seeping under the dam lifts it, most at the heel and not at all at the toe.
  const uplift = (pressureAt(d.depth) * d.base * d.width) / 2;
  // Distance of the weight's centre from the toe.
  const arm = (rectangle * (d.base - d.crest / 2) + triangle * ((2 * (d.base - d.crest)) / 3)) / (rectangle + triangle);
  return {
    weight, push, uplift,
    sliding: (FRICTION * (weight - uplift)) / push,
    tipping: (weight * arm) / ((push * d.depth) / 3 + (uplift * 2 * d.base) / 3),
  };
}

export type Reservoir = { depth: number; height: number; sill: number; area: number; inflow: number; gateFlow: number; turbineFlow: number };

/** The water's depth after `seconds` of real time; gates pass water only while it stands above their sill. */
export function levelAfter(r: Reservoir, seconds: number, gatesAt: number | null, turbines: boolean): number {
  const step = Math.max(1, seconds / 600);
  let level = r.depth;
  for (let t = 0; t < seconds; t += step) {
    const spilling = gatesAt !== null && t >= gatesAt && level > r.sill ? r.gateFlow : 0;
    level += ((r.inflow - spilling - (turbines ? r.turbineFlow : 0)) / r.area) * Math.min(step, seconds - t);
    level = Math.max(0, Math.min(r.height, level));
  }
  return level;
}
