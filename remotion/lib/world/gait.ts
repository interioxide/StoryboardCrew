/** Where a walker's feet come down. Worked out from the distance covered, not the time, so a planted foot cannot slide. Pure. */
import { smooth } from "./terrain.ts";

/** `lift` is the height above the ground, in metres; `pitch` is toes up and `yaw` the way it points, in radians. */
export type Foot = {
  x: number; z: number; lift: number; pitch: number; yaw: number;
  /** On its way: the places it left and is going to, and how far it has got, so it can step up or down between them. */
  between?: { a: readonly [number, number]; b: readonly [number, number]; k: number };
};
export type Feet = readonly [Foot, Foot];
export type Line = { from: readonly [number, number]; to: readonly [number, number] };

/** Length of a step and half the gap between the feet, for someone one metre tall. */
const STEP = 0.42, APART = 0.06;
const RAMP_S = 0.35;

/** Speeds up, holds one speed and slows down: how far along at `p` of a walk taking `seconds`. */
export function walkEase(p: number, seconds: number): number {
  const a = Math.min(0.5, RAMP_S / Math.max(0.01, seconds));
  const v = 1 / (1 - a);
  if (p < a) return (v * p * p) / (2 * a);
  if (p > 1 - a) return 1 - (v * (1 - p) * (1 - p)) / (2 * a);
  return v * (p - a / 2);
}

export const turnTo = (from: number, to: number, k: number): number => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

/** Feet side by side, or one ahead of the other by `stagger` metres. */
export function standAt(x: number, z: number, yaw: number, height: number, stagger = 0): Feet {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const foot = (side: 1 | -1): Foot => {
    const [ahead, right] = [(-side * stagger) / 2, side * APART * height];
    return { x: x + c * ahead + s * right, z: z - s * ahead + c * right, lift: 0, pitch: 0, yaw };
  };
  return [foot(1), foot(-1)];
}

function swing(a: Foot, b: Foot, u: number, height: number): Foot {
  const k = smooth(0.04, 0.96, u);
  const far = Math.min(1, Math.hypot(b.x - a.x, b.z - a.z) / (STEP * height));
  const up = Math.sin(k * Math.PI);
  if (k >= 1) return b;
  if (k <= 0) return a;
  return {
    between: { a: [a.x, a.z], b: [b.x, b.z], k },
    x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, yaw: turnTo(a.yaw, b.yaw, k),
    lift: a.lift * (1 - k) + up * height * (0.02 + 0.035 * far), pitch: a.pitch * (1 - k) + up * far * (0.35 * k - 0.6 * (1 - k)),
  };
}

/** One foot and then the other to new places, `p` from 0 to 1. */
export const shuffle = (start: Feet, end: Feet, p: number, height: number): Feet =>
  [swing(start[0], end[0], Math.min(1, p * 2), height), swing(start[1], end[1], Math.max(0, p * 2 - 1), height)];

export const stepCount = (distance: number, height: number): number => Math.max(1, Math.round(distance / (STEP * height)));

/** Both feet after `done` metres of a straight walk that began with them at `start`. */
export function feetAt(start: Feet, line: Line, done: number, height: number): Feet {
  const [dx, dz] = [line.to[0] - line.from[0], line.to[1] - line.from[1]];
  const distance = Math.hypot(dx, dz);
  if (distance < 1e-4) return start;
  const yaw = Math.atan2(-dz, dx);
  const n = stepCount(distance, height);
  const h = distance / n;
  const place = (i: 0 | 1, along: number): Foot => standAt(line.from[0] + (dx / distance) * along, line.from[1] + (dz / distance) * along, yaw, height)[i];
  // The foot that is behind goes first.
  const along = (f: Foot) => ((f.x - line.from[0]) * dx + (f.z - line.from[1]) * dz) / distance;
  const first = along(start[1]) < along(start[0]) - 0.01 ? 1 : 0;
  const foot = (i: 0 | 1): Foot => {
    let at = start[i];
    // Move m sets down at (m + 1) steps, while the body goes from half a step behind the other foot to half a step past it.
    for (let m = i === first ? 0 : 1; m <= n; m += 2) {
      const [a, b] = [Math.max(0, (m - 0.5) * h), Math.min(distance, (m + 0.5) * h)];
      if (done <= a) break;
      at = swing(at, place(i, Math.min(n, m + 1) * h), Math.min(1, (done - a) / (b - a)), height);
    }
    return at;
  };
  return [foot(0), foot(1)];
}
