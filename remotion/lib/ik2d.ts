/**
 * Analytical two-bone inverse kinematics for the 2D character rig (arms and legs).
 *
 * Rig convention (same as hoseLimb.ts and actor3d.ts): angle 0 hangs straight down (-y) and
 * positive angles rotate counter-clockwise. A bone at angle `a` from `p` ends at
 * `p + L * [sin a, -cos a]`. `lowerRot` is relative to the upper bone, so the forearm/shin's
 * absolute angle is `upperRot + lowerRot`.
 *
 * Pure and frame-deterministic: no React, no browser globals, no state.
 * Law-of-cosines formulation adapted from doorlessai/stickman-video-director (MIT).
 */

export type Vec2 = [number, number];

export type TwoBoneSolution = {
  root: Vec2;
  /** Elbow or knee. */
  mid: Vec2;
  /** Wrist or ankle: the target, pulled inside the reach envelope when it could not be reached. */
  end: Vec2;
  /** Absolute angle of the upper bone, wrapped to (-π, π]. */
  upperRot: number;
  /** Bend of the lower bone relative to the upper bone; its sign is the bend pole. */
  lowerRot: number;
  /** Absolute angle of the lower bone (`upperRot + lowerRot`). */
  foreAngle: number;
  /** False when the target was outside [|L1 − L2|, L1 + L2] and had to be clamped. */
  reached: boolean;
};

/** Keeps a limb a hair short of full extension / full fold so acos never sees ±1 exactly. */
export const IK_EPS = 0.004;

export const wrapAngle = (a: number): number => {
  let w = a;
  while (w > Math.PI) w -= 2 * Math.PI;
  while (w <= -Math.PI) w += 2 * Math.PI;
  return w;
};

/** Absolute rig angle of the direction (dx, dy): 0 = straight down, CCW positive. */
export const rigAngle = (dx: number, dy: number): number => Math.atan2(dx, -dy);

/** Point at `len` along rig angle `a` from `p`. */
export const boneEnd = (p: Vec2, a: number, len: number): Vec2 => [p[0] + len * Math.sin(a), p[1] - len * Math.cos(a)];

/**
 * Solves shoulder→elbow→wrist (or hip→knee→ankle) so the end lands on `target`.
 *
 * `bendDir` picks which of the two mirror solutions to use: it is the sign of `lowerRot`
 * (+1 bends the lower bone counter-clockwise relative to the upper one). Targets farther than
 * `len1 + len2` or closer than `|len1 − len2|` are pulled onto the envelope along the same ray,
 * so bone lengths are always preserved and every output is finite. A target on the root
 * (zero distance) uses the hanging-down direction.
 */
export function solveTwoBoneIK(root: Vec2, target: Vec2, len1: number, len2: number, bendDir: 1 | -1 = 1): TwoBoneSolution {
  const dx = target[0] - root[0];
  const dy = target[1] - root[1];
  const raw = Math.hypot(dx, dy);
  const minD = Math.abs(len1 - len2) + IK_EPS;
  const maxD = Math.max(minD, len1 + len2 - IK_EPS);
  const dist = Math.min(maxD, Math.max(minD, raw));
  const reached = raw >= minD - 1e-9 && raw <= maxD + 1e-9;
  const toAng = raw < 1e-9 ? 0 : rigAngle(dx, dy);
  const cosE = (dist * dist - len1 * len1 - len2 * len2) / (2 * len1 * len2);
  const e = Math.acos(Math.max(-1, Math.min(1, cosE)));
  const lowerRot = bendDir * e;
  const upperRot = wrapAngle(toAng - Math.atan2(len2 * Math.sin(lowerRot), len1 + len2 * Math.cos(lowerRot)));
  const mid = boneEnd(root, upperRot, len1);
  const foreAngle = upperRot + lowerRot;
  const end = boneEnd(mid, foreAngle, len2);
  return { root: [root[0], root[1]], mid, end, upperRot, lowerRot, foreAngle, reached };
}

/** Forward kinematics for the same rig convention (used by tests and the continuity checker). */
export function forwardTwoBone(root: Vec2, upperRot: number, lowerRot: number, len1: number, len2: number): { mid: Vec2; end: Vec2 } {
  const mid = boneEnd(root, upperRot, len1);
  return { mid, end: boneEnd(mid, upperRot + lowerRot, len2) };
}
