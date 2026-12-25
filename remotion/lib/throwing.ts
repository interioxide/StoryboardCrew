/**
 * The overhand throw: how the arms move, when the object leaves the hand, and where it flies.
 * Angles are for a throw toward +x (0 = arm hanging, PI/2 = straight ahead, PI = overhead).
 */
export const THROW_CYCLE_SEC = 1.6;
/** Part of the cycle at which the hand opens. */
export const THROW_RELEASE = 0.48;
export const THROW_FLIGHT_SEC = 0.8;

type Key = [at: number, armR: number, elbowR: number, armL: number, tilt: number, drop: number];
/** Wind up, whip forward, follow through, recover. */
const KEYS: Key[] = [
  [0, 0.3, 0.1, -0.2, 0, 0],
  // Cocked: elbow bent, hand up beside the ear, clear of the face.
  [0.34, 1.9, 1.45, 1.1, 0.16, 0],
  [0.4, 1.95, 1.5, 1.15, 0.17, 0],
  [0.52, 1.5, 0.05, -0.35, -0.2, -0.06],
  [0.68, 0.75, 0.15, -0.6, -0.24, -0.05],
  [1, 0.3, 0.1, -0.2, 0, 0],
];

const ease = (t: number) => t * t * (3 - 2 * t);

export function throwPose(elapsedSec: number): { armR: number; elbowR: number; armL: number; tilt: number; drop: number } {
  const u = ((Math.max(0, elapsedSec) % THROW_CYCLE_SEC) + THROW_CYCLE_SEC) % THROW_CYCLE_SEC / THROW_CYCLE_SEC;
  let i = 1;
  while (i < KEYS.length - 1 && KEYS[i]![0] < u) i++;
  const a = KEYS[i - 1]!;
  const b = KEYS[i]!;
  const k = ease(Math.min(1, (u - a[0]) / (b[0] - a[0])));
  const m = (n: 1 | 2 | 3 | 4 | 5) => a[n] + (b[n] - a[n]) * k;
  return { armR: m(1), elbowR: m(2), armL: m(3), tilt: m(4), drop: m(5) };
}

export type ThrowPhase =
  | { kind: "held" }
  | { kind: "flying"; u: number }
  | { kind: "landed" };

/**
 * Where the objects are `elapsedSec` after the throwing began: the one in the hand (if it has not left yet)
 * and the last one thrown (in the air or on the ground). A new one is taken up after each recovery.
 */
export function throwObjects(elapsedSec: number): ThrowPhase[] {
  const t = Math.max(0, elapsedSec);
  const cycle = Math.floor(t / THROW_CYCLE_SEC);
  const u = t / THROW_CYCLE_SEC - cycle;
  const since = (u - THROW_RELEASE) * THROW_CYCLE_SEC;
  const thrown = (age: number): ThrowPhase => (age < THROW_FLIGHT_SEC ? { kind: "flying", u: age / THROW_FLIGHT_SEC } : { kind: "landed" });
  if (since >= 0) return [thrown(since)];
  return cycle > 0 ? [{ kind: "held" }, thrown(since + THROW_CYCLE_SEC)] : [{ kind: "held" }];
}

/** A point `u` (0..1) along the arc from the hand to the landing spot, rising `rise` above the straight line. */
export function throwArc(from: [number, number], to: [number, number], u: number, rise: number): [number, number] {
  const c = Math.max(0, Math.min(1, u));
  return [from[0] + (to[0] - from[0]) * c, from[1] + (to[1] - from[1]) * c + 4 * rise * c * (1 - c)];
}
