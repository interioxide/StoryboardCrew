/**
 * Keyframe tracks, phase-segmented arm clips and joint envelopes for the 2D character rig.
 *
 * Rig convention (as in hoseLimb.ts / actor3d.ts): 0 hangs straight down, positive rotates
 * counter-clockwise. Arm poses are written for the canonical RIGHT arm (raising it swings it
 * out to +x); the left arm uses the mirror `[-upper, -elbow]`.
 *
 * Pure and frame-deterministic: every value comes from the inputs, so frames can render in any order.
 * Easing table and kf() adapted from doorlessai/stickman-video-director (MIT).
 */
import { solveTwoBoneIK } from "./ik2d.ts";

export const EASE_NAMES = ["linear", "inCubic", "outCubic", "inOutCubic", "outBack", "outElastic", "smooth"] as const;
export type EaseName = (typeof EASE_NAMES)[number];

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

/** Easing curves on [0, 1]; each maps 0 → 0 and 1 → 1 (outBack / outElastic overshoot in between). */
export const EASE: Record<EaseName, (t: number) => number> = {
  linear: t => t,
  inCubic: t => t * t * t,
  outCubic: t => 1 - (1 - t) ** 3,
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  outBack: t => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
  },
  outElastic: t => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
  },
  smooth: t => t * t * (3 - 2 * t),
};

export const ease = (name: EaseName | undefined, t: number): number => EASE[name ?? "smooth"](clamp01(t));

/** One keyframe: `[time, value]`, or `[time, value, ease]` where `ease` shapes the segment arriving at this key. */
export type Keyframe = readonly [number, number] | readonly [number, number, EaseName];

/**
 * Evaluates a keyframe track at `t`. Keys may be given in any order; they are sorted by time.
 * Before the first key the first value holds, after the last key the last value holds.
 * The segment into a key uses that key's ease (default `smooth`).
 */
export function kf(t: number, keys: readonly Keyframe[]): number {
  if (keys.length === 0) return 0;
  const sorted = [...keys].sort((a, b) => a[0] - b[0]);
  const first = sorted[0]!;
  if (t <= first[0]) return first[1];
  for (let i = 1; i < sorted.length; i++) {
    const b = sorted[i]!;
    if (t <= b[0]) {
      const a = sorted[i - 1]!;
      const span = b[0] - a[0];
      const u = span <= 0 ? 1 : (t - a[0]) / span;
      return a[1] + (b[1] - a[1]) * ease(b[2], u);
    }
  }
  return sorted[sorted.length - 1]![1];
}

export const ARM_POSES = ["rest", "reach", "offer", "receive", "retract"] as const;
export type ArmPoseName = (typeof ARM_POSES)[number];
export type ArmAngles = readonly [upper: number, elbow: number];

/** Calibrated right-arm key poses `[upperRot, elbowRot]` (canonical right-facing rig). */
export const ARM_POSE_LIBRARY: Record<ArmPoseName, ArmAngles> = {
  /** Hanging relaxed, a touch away from the hip. */
  rest: [0.12, 0.1],
  /** Arm extended forward to touch or point at something. */
  reach: [1.45, 0.12],
  /** Forearm lifted, hand out and palm up, presenting. */
  offer: [0.95, 0.75],
  /** Elbow bent, hand drawn in toward the chest, taking something. */
  receive: [0.7, 1.15],
  /** Pulled back and tucked, elbow strongly bent. */
  retract: [0.3, 1.6],
};

export const mirrorArm = ([u, e]: ArmAngles): ArmAngles => [-u, -e];

export type ArmSide = "left" | "right";

export type ActionSegment = {
  arm: ArmSide | "both";
  pose: ArmPoseName;
  /** Scene fraction where the move starts. */
  start: number;
  /** Scene fraction where the move ends (`end > start`). */
  end: number;
  /** How far into the move the arm already is at `start` (default 0). */
  phaseStart?: number;
  /** How far into the move the arm gets by `end` (default 1). */
  phaseEnd?: number;
  ease?: EaseName;
};

const lerpArm = (a: ArmAngles, b: ArmAngles, t: number): ArmAngles => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/**
 * Arm angles for one side at scene fraction `pct`, in that side's own rig angles.
 * Before the first segment the arm keeps `base` (its procedural pose); each segment eases from
 * wherever the previous one left the arm to its pose; between segments and after the last one
 * the arm holds. Returns `undefined` when no segment drives this arm.
 */
export function sampleActionSegments(segments: readonly ActionSegment[], pct: number, side: ArmSide, base: ArmAngles): ArmAngles | undefined {
  const mine = segments.filter(s => s.arm === side || s.arm === "both").sort((a, b) => a.start - b.start);
  if (mine.length === 0) return undefined;
  const target = (s: ActionSegment): ArmAngles => (side === "right" ? ARM_POSE_LIBRARY[s.pose] : mirrorArm(ARM_POSE_LIBRARY[s.pose]));
  let from: ArmAngles = base;
  for (const s of mine) {
    const p0 = s.phaseStart ?? 0;
    const p1 = s.phaseEnd ?? 1;
    const to = target(s);
    if (pct < s.start) return from;
    if (pct <= s.end) {
      const u = s.end > s.start ? (pct - s.start) / (s.end - s.start) : 1;
      return lerpArm(from, to, p0 + (p1 - p0) * ease(s.ease, u));
    }
    from = lerpArm(from, to, p1);
  }
  return from;
}

export type ArmEnvelope = {
  /** Allowed upper-arm angle for the canonical right arm. */
  upperAngleRange: readonly [number, number];
  /** Allowed elbow bend for the canonical right arm (positive folds the forearm up). */
  elbowBendRange: readonly [number, number];
  /** An elbow may not ride above the shoulder while the wrist hangs below it (a broken "chicken wing"). */
  forbidElbowAboveRootWhenWristBelowRoot?: boolean;
};

export const DEFAULT_ARM_ENVELOPE: ArmEnvelope = {
  upperAngleRange: [-0.6, 3.0],
  elbowBendRange: [-0.15, 2.6],
  forbidElbowAboveRootWhenWristBelowRoot: true,
};

/** Width of the soft knee inside each limit: values ease into the bound instead of stopping dead. */
const KNEE = 0.08;

/** C¹ soft clamp: identity in the middle, asymptotically approaching (never passing) each bound. */
export function softClamp(v: number, lo: number, hi: number, knee = KNEE): number {
  const k = Math.min(knee, (hi - lo) / 4);
  if (v > hi - k) return hi - k * Math.exp(-(v - (hi - k)) / k);
  if (v < lo + k) return lo + k * Math.exp(-(lo + k - v) / k);
  return v;
}

/**
 * Keeps arm angles inside an anatomical envelope. `side` says which arm the angles belong to;
 * the envelope is written for the right arm and mirrored for the left.
 */
export function clampArmEnvelope(upper: number, elbow: number, envelope: ArmEnvelope = DEFAULT_ARM_ENVELOPE, side: ArmSide = "right", upperLen = 0.34, foreLen = 0.38): ArmAngles {
  const s = side === "right" ? 1 : -1;
  let u = softClamp(upper * s, envelope.upperAngleRange[0], envelope.upperAngleRange[1]);
  const e = softClamp(elbow * s, envelope.elbowBendRange[0], envelope.elbowBendRange[1]);
  if (envelope.forbidElbowAboveRootWhenWristBelowRoot) {
    const elbowY = -upperLen * Math.cos(u);
    const wristY = elbowY - foreLen * Math.cos(u + e);
    if (elbowY > 0 && wristY < 0) u = Math.sign(u || 1) * (Math.PI / 2);
  }
  return [u * s, e * s];
}

/** A hand reach resolved to a scene fraction (the plan turns `atWord` into `atPct`). */
export type HandTargetSpec = {
  arm: ArmSide;
  atPct?: number;
  /** Hand position from that arm's shoulder in rig units: x across, y up. */
  point: readonly [number, number];
  /** "partner" (default): x points toward the side the character acts toward; "rig": x is the rig's +x. */
  space?: "rig" | "partner";
  durationPct?: number;
  ease?: EaseName;
};

/** Scene fraction spent easing onto (and off) a hand target. */
export const HAND_TARGET_RAMP = 0.08;
export const UPPER_ARM_LEN = 0.34;
export const FOREARM_LEN = 0.38;

/** 0..1 influence of a hand target at `pct`: eases in from `atPct`, holds for `durationPct`, eases out. */
export function handTargetWeight(t: HandTargetSpec, pct: number): number {
  const at = t.atPct ?? 0;
  const hold = t.durationPct ?? 0.2;
  if (pct <= at || pct >= at + hold + 2 * HAND_TARGET_RAMP) return 0;
  if (pct < at + HAND_TARGET_RAMP) return ease(t.ease, (pct - at) / HAND_TARGET_RAMP);
  if (pct <= at + HAND_TARGET_RAMP + hold) return 1;
  return ease(t.ease, 1 - (pct - at - HAND_TARGET_RAMP - hold) / HAND_TARGET_RAMP);
}

const angleLerp = (a: number, b: number, t: number) => {
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return a + d * t;
};

/**
 * Blends an arm toward each active hand target, solved with 2-bone IK (elbow on the natural side:
 * forearm folding up and out) and kept inside the joint envelope. `reachDir` is the side the
 * character acts toward (+1 rig right, −1 rig left). Returns `base` when no target is active.
 */
export function applyHandTargets(targets: readonly HandTargetSpec[], pct: number, side: ArmSide, base: ArmAngles, reachDir: -1 | 1): ArmAngles {
  let [u, e] = base;
  const mine = targets.filter(t => t.arm === side).sort((a, b) => (a.atPct ?? 0) - (b.atPct ?? 0));
  for (const t of mine) {
    const w = handTargetWeight(t, pct);
    if (w <= 0) continue;
    const x = (t.space ?? "partner") === "partner" ? t.point[0] * reachDir : t.point[0];
    const s = solveTwoBoneIK([0, 0], [x, t.point[1]], UPPER_ARM_LEN, FOREARM_LEN, side === "right" ? 1 : -1);
    const [cu, ce] = clampArmEnvelope(s.upperRot, s.lowerRot, DEFAULT_ARM_ENVELOPE, side);
    u = angleLerp(u, cu, w);
    e = e + (ce - e) * w;
  }
  return [u, e];
}

const EXPRESSIVE: ReadonlySet<ArmPoseName> = new Set(["reach", "offer", "receive"]);

/**
 * 0..1 mix toward a continuous curved ink stroke for an arm performing open, expressive
 * motionSegments (reach / offer / receive): grows smoothly as the arm opens, so it never snaps.
 */
export function autoInkMix(segments: readonly ActionSegment[], side: ArmSide, upper: number): number {
  if (!segments.some(s => (s.arm === side || s.arm === "both") && EXPRESSIVE.has(s.pose))) return 0;
  const open = Math.max(0, Math.min(1, (Math.abs(upper) - 0.3) / 0.9));
  return open * open * (3 - 2 * open);
}

/** Gentle default sag for automatic continuous arms (rig units). */
export const AUTO_INK_SAG = 0.06;
