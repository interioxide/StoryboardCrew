/** Where each part is at one moment: computed motion from drives, plus authored illustrative motion. Pure. */
import type { Motion } from "./assemble.ts";
import { add, scale, unit, type Axis, type Vec } from "./registry.ts";

export type Authored = {
  part: string;
  action: "turn" | "move" | "slide";
  /** The full movement: degrees for a turn, millimetres otherwise. */
  full: number;
  keys: { at: number; amount: number }[];
};

/** A turn of `angle` radians about the line through `pivot`, then a `shift`. */
export type Pose = { angle: number; axis: Vec; pivot: Vec; shift: Vec; orbit?: { angle: number; axis: Vec; pivot: Vec } };

export function keyed(keys: Authored["keys"], u: number): number {
  const next = keys.findIndex(k => k.at > u);
  if (next === 0) return keys[0]!.amount;
  if (next < 0) return keys[keys.length - 1]!.amount;
  const [a, b] = [keys[next - 1]!, keys[next]!];
  const t = (u - a.at) / (b.at - a.at);
  return a.amount + (b.amount - a.amount) * t * t * (3 - 2 * t);
}

/**
 * `minutes` of turning at full speed, `travel` (0–1) of any driven slide, and `u`, the fraction of the scene
 * that authored motion follows.
 */
export function poseOf(
  m: Motion, authored: Authored[], at: { minutes: number; travel: number; u: number }, own: { axis: Axis; position: Vec },
  /** Turns already made, when speeds have changed during the scene. */
  turned?: { spin: number; orbit: number },
): Pose {
  let angle = (turned?.spin ?? m.rpm * at.minutes) * 2 * Math.PI;
  let { axis, pivot } = m;
  let shift = scale(m.slide, at.travel);
  for (const a of authored) {
    const done = a.full * keyed(a.keys, at.u);
    if (a.action === "turn") {
      angle = (done * Math.PI) / 180;
      axis = unit(own.axis);
      pivot = own.position;
    } else shift = add(shift, scale(unit(own.axis), done));
  }
  const orbit = m.orbit && { angle: (turned?.orbit ?? m.orbit.rpm * at.minutes) * 2 * Math.PI, axis: m.orbit.axis, pivot: m.orbit.pivot };
  return { angle, axis, pivot, shift, ...(orbit ? { orbit } : {}) };
}
