/**
 * A worker's body, worked out from where the hips, hands and feet are. The body's own frame: x forward, y up from the
 * ground, z to the right hand; metres for someone HEIGHT tall. Side 0 is the right, 1 the left. Pure.
 */
import { solveTwoBoneIK } from "../ik2d.ts";
import type { P3 } from "./types.ts";

export const HEIGHT = 1.75;
export const BONES = { thigh: 0.42, shin: 0.41, upperArm: 0.28, foreArm: 0.27 } as const;
const HIP = { apart: 0.088 }, SHOULDER = { up: 0.458, apart: 0.172 }, NECK_UP = 0.57;
export const ANKLE = 0.085;

export type Pair<T> = readonly [T, T];
export type Limb = { root: P3; mid: P3; end: P3 };
export type Pose = {
  /** Middle of the hips. */
  hips: P3;
  /** Lean forward at the hips, and turn of the shoulders to the left, in radians. */
  lean: number;
  twist: number;
  /** Head: up and to the left, in radians. */
  nod: number;
  turn: number;
  /** Ankles and wrists. */
  feet: Pair<P3>;
  hands: Pair<P3>;
  /** Each foot's toes up, and its turn to the left of the body, in radians. */
  pitch: Pair<number>;
  yaw: Pair<number>;
  /** Right hip ahead of the left, in metres. */
  swivel: number;
};

export const STANDING: Pose = {
  hips: [0, 0.911, 0], lean: 0.02, twist: 0, nod: 0, turn: 0,
  feet: [[0.01, ANKLE, 0.105], [0.01, ANKLE, -0.105]],
  hands: [[0.07, 0.853, 0.25], [0.07, 0.853, -0.25]],
  pitch: [0, 0], yaw: [0, 0], swivel: 0,
};

const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: P3, b: P3, k = 1): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a: P3, b: P3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const length = (a: P3): number => Math.hypot(...a);

/** Two bones from `root` towards `target`, bending to the side of `pole`. Out of reach, the limb is straight. */
export function reach3d(root: P3, target: P3, upper: number, lower: number, pole: P3): Limb {
  const to = sub(target, root);
  const far = length(to);
  const u: P3 = far < 1e-6 ? [0, -1, 0] : [to[0] / far, to[1] / far, to[2] / far];
  const across = (p: P3): P3 => add(p, u, -dot(p, u));
  // Any direction square to the limb will do when the pole lies along it.
  const side = [pole, [1, 0, 0] as P3, [0, 0, 1] as P3].map(across).find(p => length(p) > 1e-4)!;
  const v: P3 = [side[0] / length(side), side[1] / length(side), side[2] / length(side)];
  const flat = solveTwoBoneIK([0, 0], [0, -far], upper, lower, -1);
  const back = ([x, y]: readonly [number, number]): P3 => add(add(root, v, x), u, -y);
  return { root, mid: back(flat.mid), end: back(flat.end) };
}

/** A point given from the hips in the upright chest, once the body leans and twists. */
export function onChest(pose: Pose, [x, y, z]: P3): P3 {
  const [cy, sy] = [Math.cos(pose.twist), Math.sin(pose.twist)];
  const [tx, tz] = [x * cy + z * sy, z * cy - x * sy];
  const [cl, sl] = [Math.cos(pose.lean), Math.sin(pose.lean)];
  return add(pose.hips, [tx * cl + y * sl, y * cl - tx * sl, tz]);
}

export function skeleton(pose: Pose): { legs: Pair<Limb>; arms: Pair<Limb>; neck: P3 } {
  const leg = (i: 0 | 1): Limb => {
    const s = i ? -1 : 1;
    return reach3d(add(pose.hips, [(pose.swivel * s) / 2, 0, HIP.apart * s]), pose.feet[i], BONES.thigh, BONES.shin, [Math.cos(pose.yaw[i]), 0, 0.12 * s - Math.sin(pose.yaw[i])]);
  };
  const arm = (i: 0 | 1): Limb => {
    const s = i ? -1 : 1;
    return reach3d(onChest(pose, [0, SHOULDER.up, SHOULDER.apart * s]), pose.hands[i], BONES.upperArm, BONES.foreArm, [-0.8, -0.5, 0.3 * s]);
  };
  return { legs: [leg(0), leg(1)], arms: [arm(0), arm(1)], neck: onChest(pose, [0, NECK_UP, 0]) };
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mix3 = (a: P3, b: P3, k: number): P3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

/** The upper body goes from one pose towards another; the feet stay with the first. */
export function mixPose(a: Pose, b: Omit<Pose, "feet" | "pitch" | "yaw" | "swivel">, k: number): Pose {
  return {
    ...a, hips: mix3(a.hips, b.hips, k), lean: mix(a.lean, b.lean, k), twist: mix(a.twist, b.twist, k), nod: mix(a.nod, b.nod, k), turn: mix(a.turn, b.turn, k),
    hands: [mix3(a.hands[0], b.hands[0], k), mix3(a.hands[1], b.hands[1], k)],
  };
}

const ARM = BONES.upperArm + BONES.foreArm;
const LEG = BONES.thigh + BONES.shin - 0.005;
/** Longest gap from shoulder to wrist that still looks easy. */
const EASY = ARM - 0.02;

/** Hips and lean bent just enough, from upright (0) to a deep crouch (1), for both hands to get there. `least` is where to begin,
 * and `most` how far a deep crouch goes. */
export function bendTo(hands: Pair<P3>, twist = 0, least = 0, most = { drop: 0.55, lean: 1.2 }): { hips: P3; lean: number; reaches: boolean } {
  const body = (b: number) => ({ hips: [-0.1 * b, STANDING.hips[1] - most.drop * b, 0] as P3, lean: STANDING.lean + most.lean * b });
  const over = (b: number) => {
    const pose = { ...STANDING, ...body(b), twist };
    return Math.max(...hands.map((h, i) => length(sub(h, onChest(pose, [0, SHOULDER.up, SHOULDER.apart * (i ? -1 : 1)]))))) - EASY;
  };
  if (over(least) <= 0) return { ...body(least), reaches: true };
  // Bending brings low things nearer and high ones no nearer, so look for the first bend that will do.
  const tries = Array.from({ length: 41 }, (_, i) => least + ((1 - least) * i) / 40);
  const first = tries.findIndex(b => over(b) <= 0);
  if (first < 0) {
    const best = tries.reduce((a, b) => (over(b) < over(a) ? b : a));
    return { ...body(best), reaches: over(best) < 0.015 };
  }
  let [lo, hi] = [tries[first - 1]!, tries[first]!];
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (over(m) > 0) lo = m; else hi = m; }
  return { ...body(hi), reaches: true };
}

/**
 * A walking or standing body over its feet, which are given in the body's frame. Only the feet decide it, so it moves as
 * smoothly as they do. A foot left behind rolls up on its toes when the leg gets too short.
 */
export function overFeet(feet: Pair<P3>, pitch: Pair<number>, yaw: Pair<number>): Pose {
  const gap = feet[0][0] - feet[1][0];
  const pace = Math.min(1, Math.abs(gap) / 0.735);
  const swivel = Math.max(-0.08, Math.min(0.08, gap * 0.11));
  let hip = STANDING.hips[1] - 0.012 * pace;
  for (const [i, f] of feet.entries()) {
    const ahead = f[0] - (swivel / 2) * (i ? -1 : 1);
    if (ahead > -0.02) hip = Math.min(hip, f[1] + Math.sqrt(Math.max(0.04, LEG * LEG - ahead * ahead)));
  }
  // The same drop on either side of a step, or the body would jerk as the weight changes feet.
  const half = Math.max(0, Math.abs(gap) / 2 - Math.abs(swivel) / 2);
  hip = Math.min(hip, ANKLE + Math.sqrt(LEG * LEG - Math.min(0.6, half) ** 2));
  const hips: P3 = [0, hip, 0];
  const pitches = [...pitch] as [number, number], ankles = [...feet] as [P3, P3];
  for (const i of [0, 1] as const) {
    const root: P3 = [(swivel / 2) * (i ? -1 : 1), hip, HIP.apart * (i ? -1 : 1)];
    const f = feet[i];
    const rolled = (r: number): P3 => [f[0] + 0.1 - 0.1 * Math.cos(r) + ANKLE * Math.sin(r), f[1] - ANKLE + ANKLE * Math.cos(r) + 0.1 * Math.sin(r), f[2]];
    if (f[0] > root[0] || length(sub(f, root)) <= LEG) continue;
    let [lo, hi] = [0, 1.1];
    for (let n = 0; n < 20; n++) { const m = (lo + hi) / 2; if (length(sub(rolled(m), root)) > LEG) lo = m; else hi = m; }
    ankles[i] = rolled(hi);
    pitches[i] = f[1] > ANKLE + 0.001 ? Math.min(pitch[i], -hi) : pitch[i] - hi;
  }
  const hand = (i: 0 | 1): P3 => {
    const s = i ? -1 : 1;
    const fore = -s * gap * 0.42;
    return [STANDING.hands[i][0] + fore, STANDING.hands[i][1] - STANDING.hips[1] + hip + 0.35 * fore * fore + (fore > 0 ? 0.1 * fore : 0), STANDING.hands[i][2] - s * 0.02 * pace];
  };
  return { hips, lean: STANDING.lean + 0.05 * pace, twist: gap * 0.22, nod: 0, turn: 0, feet: ankles, pitch: pitches, yaw, swivel, hands: [hand(0), hand(1)] };
}
