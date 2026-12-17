import type { HandFacing, HandShape } from "./actor3d.js";

export type GestureLayerKind = "head" | "one-arm" | "two-arm";

export type GestureEvalContext = {
  tSec: number;
  elapsedSec: number;
  reachDir: -1 | 1;
  energy: number;
};

export type GesturePoseOutput = {
  bodyOffsetY?: number;
  torsoTiltZ?: number;
  headTilt?: number;
  headDy?: number;
  headShakeX?: number;
  facePitchY?: number;
  faceYawX?: number;
  shoulderLift?: number;
  armL?: number;
  elbowL?: number;
  armR?: number;
  elbowR?: number;
};

export type GestureDefinition = {
  layer: GestureLayerKind;
  precision?: boolean;
  handL?: HandShape;
  handR?: HandShape;
  handFacingL?: HandFacing;
  handFacingR?: HandFacing;
  evaluate: (ctx: GestureEvalContext) => GesturePoseOutput;
};

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const clamp01 = (v: number): number => clamp(v, 0, 1);
const smoothstep = (t: number): number => {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
};
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const MAX_FACE_PITCH_Y = 0.045;
export const MAX_FACE_YAW_X = 0.055;

export const GESTURE_REGISTRY = {
  nod: {
    layer: "head",
    evaluate: ({ tSec, elapsedSec, energy }) => {
      const ramp = smoothstep(elapsedSec / 0.18);
      // 0..1 downward dip pulse (~1.7 Hz) so the head nods vertically down and returns cleanly.
      const dip = (0.5 - 0.5 * Math.cos(tSec * 3.4 * Math.PI)) * ramp * energy;
      return {
        bodyOffsetY: -dip * 0.014,
        torsoTiltZ: dip * 0.018,
        headTilt: 0.055 * Math.sin(tSec * 3.4 * Math.PI) * ramp,
        headDy: -dip * 0.038,
        facePitchY: -dip * 0.036,
      };
    },
  },
  head_shake: {
    layer: "head",
    evaluate: ({ tSec, elapsedSec, energy }) => {
      const ramp = smoothstep(elapsedSec / 0.18);
      const osc = Math.sin(tSec * 5.2) * ramp * energy;
      return {
        torsoTiltZ: -0.02 * ramp,
        headTilt: osc * 0.04,
        headShakeX: osc * 0.052,
        faceYawX: osc * 0.048,
      };
    },
  },
  shrug: {
    layer: "two-arm",
    precision: true,
    handL: "open",
    handR: "open",
    handFacingL: "front",
    handFacingR: "front",
    evaluate: ({ tSec, elapsedSec, reachDir }) => {
      const pop = smoothstep(elapsedSec / 0.22);
      const pulse = 0.5 + 0.5 * Math.sin(tSec * 2.6);
      const sway = Math.sin(tSec * 2.1) * 0.06;
      return {
        bodyOffsetY: 0.01 * pop,
        torsoTiltZ: 0.025 * reachDir * pop,
        shoulderLift: (0.065 + 0.025 * pulse) * pop,
        armL: -0.62 - sway - 0.08 * pulse,
        elbowL: -0.95 - 0.14 * pulse,
        armR: 0.62 + sway + 0.08 * pulse,
        elbowR: 0.95 + 0.14 * pulse,
        headTilt: (0.11 + 0.03 * pulse) * reachDir * pop,
      };
    },
  },
  thumbs_up: {
    layer: "one-arm",
    precision: true,
    handR: "thumbs_up",
    handFacingR: "front",
    evaluate: ({ tSec, elapsedSec, reachDir }) => {
      const pop = smoothstep(elapsedSec / 0.24);
      const nod = (0.5 - 0.5 * Math.cos(tSec * 3.2)) * pop;
      return {
        bodyOffsetY: 0.015 * pop + nod * 0.008,
        torsoTiltZ: 0.04 * reachDir * pop + Math.sin(tSec * 2.1) * 0.015,
        armR: 0.28 + pop * 0.44,
        elbowR: 0.25 + pop * 0.60,
        headTilt: -0.04 * pop + Math.sin(tSec * 3.2) * 0.035,
        headDy: -nod * 0.02,
        facePitchY: -nod * 0.018,
      };
    },
  },
  thumbs_down: {
    layer: "one-arm",
    precision: true,
    handR: "thumbs_down",
    handFacingR: "front",
    evaluate: ({ elapsedSec, reachDir }) => {
      const verdict = smoothstep((elapsedSec - 0.2) / 0.22);
      const settle = elapsedSec > 0.42
        ? Math.sin((elapsedSec - 0.42) * 10) * Math.exp(-(elapsedSec - 0.42) * 5) * 0.04
        : 0;
      return {
        bodyOffsetY: -0.025 * verdict,
        torsoTiltZ: (-0.06 * verdict + settle) * reachDir,
        armR: 0.52 + verdict * 0.42 + settle,
        elbowR: 0.58 + verdict * 0.05 - settle * 0.5,
        headTilt: (0.06 * verdict - settle) * reachDir,
      };
    },
  },
  peace_sign: {
    layer: "one-arm",
    precision: true,
    handR: "peace",
    handFacingR: "front",
    evaluate: ({ tSec, elapsedSec, reachDir }) => {
      const pop = smoothstep(elapsedSec / 0.22);
      const bob = Math.sin(tSec * 3.0) * 0.04 * pop;
      return {
        bodyOffsetY: 0.018 * pop + Math.abs(bob) * 0.12,
        torsoTiltZ: 0.05 * reachDir * pop,
        shoulderLift: 0.02 * pop,
        armR: 0.45 + pop * 0.72 + bob,
        elbowR: 0.4 + pop * 0.85,
        headTilt: -0.08 * reachDir * pop + bob * 0.5,
      };
    },
  },
  ok_sign: {
    layer: "one-arm",
    precision: true,
    handR: "ok",
    handFacingR: "front",
    evaluate: ({ tSec, elapsedSec, reachDir }) => {
      const pop = smoothstep(elapsedSec / 0.22);
      const nod = (0.5 - 0.5 * Math.cos(tSec * 2.8)) * pop;
      return {
        bodyOffsetY: 0.01 * pop,
        torsoTiltZ: 0.03 * reachDir * pop,
        armR: 0.36 + pop * 0.52,
        elbowR: 0.42 + pop * 0.72,
        headTilt: 0.04 * reachDir * pop,
        headDy: -nod * 0.018,
        facePitchY: -nod * 0.016,
      };
    },
  },
  double_thumbs_up: {
    layer: "two-arm",
    precision: true,
    handL: "thumbs_up",
    handR: "thumbs_up",
    handFacingL: "front",
    handFacingR: "front",
    evaluate: ({ tSec, elapsedSec }) => {
      const pop = smoothstep(elapsedSec / 0.24);
      const bounce = Math.abs(Math.sin(tSec * 3.6)) * 0.02 * pop;
      return {
        bodyOffsetY: 0.022 * pop + bounce,
        shoulderLift: 0.028 * pop,
        armL: -(0.35 + pop * 0.48 + bounce * 1.4),
        elbowL: -(0.32 + pop * 0.62),
        armR: 0.35 + pop * 0.48 + bounce * 1.4,
        elbowR: 0.32 + pop * 0.62,
        headTilt: Math.sin(tSec * 3.6) * 0.04 * pop,
      };
    },
  },
  finger_guns: {
    layer: "two-arm",
    precision: true,
    handL: "finger_gun",
    handR: "finger_gun",
    handFacingL: "front",
    handFacingR: "front",
    evaluate: ({ tSec, elapsedSec, reachDir }) => {
      const pop = smoothstep(elapsedSec / 0.2);
      const click = Math.sin(tSec * 5.0) * 0.08 * pop;
      return {
        bodyOffsetY: -0.01 * pop,
        torsoTiltZ: -0.05 * reachDir * pop,
        armL: -(0.55 * pop + click),
        elbowL: -(0.32 + 0.18 * pop),
        armR: 0.72 * pop + click,
        elbowR: 0.35 + 0.22 * pop,
        headTilt: 0.06 * reachDir * pop,
      };
    },
  },
  stop_hand: {
    layer: "one-arm",
    precision: true,
    handR: "open",
    handFacingR: "front",
    evaluate: ({ elapsedSec, reachDir }) => {
      const push = smoothstep(elapsedSec / 0.2);
      return {
        bodyOffsetY: -0.01 * push,
        torsoTiltZ: -0.07 * reachDir * push,
        shoulderLift: 0.02 * push,
        armR: 0.3 + push * 0.92,
        elbowR: 0.25 + push * 0.28,
        headTilt: -0.04 * reachDir * push,
      };
    },
  },
  chef_kiss: {
    layer: "one-arm",
    precision: true,
    handR: "pinch",
    handFacingR: "front",
    evaluate: ({ elapsedSec, reachDir }) => {
      // Smoothly bring pinched fingers to mouth (0..0.38s), then flick appreciatively outward.
      const cyc = (elapsedSec % 2.4) / 2.4;
      const toMouth = cyc < 0.28
        ? smoothstep(cyc / 0.28)
        : cyc < 0.45
          ? 1
          : 1 - smoothstep((cyc - 0.45) / 0.32);
      return {
        bodyOffsetY: 0.012 * (1 - toMouth),
        torsoTiltZ: lerp(0.05, -0.03, toMouth) * reachDir,
        armR: lerp(1.08, 0.72, toMouth),
        elbowR: lerp(0.58, 1.48, toMouth),
        headTilt: lerp(0.09, -0.06, toMouth) * reachDir,
      };
    },
  },
  rock_on: {
    layer: "one-arm",
    precision: true,
    handR: "rock_on",
    handFacingR: "front",
    evaluate: ({ tSec, elapsedSec, reachDir }) => {
      const pop = smoothstep(elapsedSec / 0.2);
      const pump = Math.sin(tSec * 5.6) * 0.14 * pop;
      return {
        bodyOffsetY: Math.abs(Math.sin(tSec * 5.6)) * 0.025 * pop,
        torsoTiltZ: 0.06 * reachDir * pop + Math.sin(tSec * 2.8) * 0.03,
        shoulderLift: 0.03 * pop,
        armR: 1.45 * pop + pump,
        elbowR: 0.45 * pop + pump * 0.4,
        headTilt: -0.08 * reachDir * pop + Math.sin(tSec * 5.6) * 0.05,
      };
    },
  },
  air_quotes: {
    layer: "two-arm",
    precision: true,
    handL: "pinch",
    handR: "pinch",
    handFacingL: "front",
    handFacingR: "front",
    evaluate: ({ tSec, elapsedSec, reachDir }) => {
      const pop = smoothstep(elapsedSec / 0.2);
      // Double-tap quote pulse
      const quote = Math.pow(Math.max(0, Math.sin(tSec * 5.2)), 2) * 0.12 * pop;
      return {
        torsoTiltZ: -0.02 * reachDir * pop,
        shoulderLift: 0.025 * pop,
        armL: -(0.68 * pop),
        elbowL: -(1.05 * pop + quote),
        armR: 0.68 * pop,
        elbowR: 1.05 * pop + quote,
        headTilt: 0.05 * reachDir * pop,
      };
    },
  },
  hand_to_heart: {
    layer: "one-arm",
    precision: true,
    handR: "open",
    handFacingR: "back",
    evaluate: ({ tSec, elapsedSec, reachDir }) => {
      const pop = smoothstep(elapsedSec / 0.26);
      const nod = (0.5 - 0.5 * Math.cos(tSec * 2.2)) * pop;
      return {
        torsoTiltZ: 0.04 * reachDir * pop,
        armR: 0.22 * pop,
        elbowR: 1.42 * pop,
        headTilt: -0.06 * reachDir * pop,
        headDy: -nod * 0.016,
        facePitchY: -nod * 0.014,
      };
    },
  },
} satisfies Record<string, GestureDefinition>;

export type GestureKind = keyof typeof GESTURE_REGISTRY;

export const GESTURE_KINDS = Object.keys(GESTURE_REGISTRY) as [GestureKind, ...GestureKind[]];

export function isGestureKind(name: string): name is GestureKind {
  return Object.prototype.hasOwnProperty.call(GESTURE_REGISTRY, name);
}

export function getGestureDef(kind: GestureKind): GestureDefinition {
  return GESTURE_REGISTRY[kind];
}

export function evaluateGestureOverlay(kind: GestureKind, ctx: GestureEvalContext): GesturePoseOutput {
  const out: GesturePoseOutput = GESTURE_REGISTRY[kind].evaluate(ctx);
  return {
    ...out,
    ...(out.facePitchY !== undefined ? { facePitchY: clamp(out.facePitchY, -MAX_FACE_PITCH_Y, MAX_FACE_PITCH_Y) } : {}),
    ...(out.faceYawX !== undefined ? { faceYawX: clamp(out.faceYawX, -MAX_FACE_YAW_X, MAX_FACE_YAW_X) } : {}),
  };
}
