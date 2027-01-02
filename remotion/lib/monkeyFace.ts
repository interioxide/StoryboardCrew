import type { CharacterProfileView } from "./actor3d.js";

/** Exact signed yaw angle (degrees) for every one of the 16 character directions. */
export const VIEW_YAW_DEG_16: Record<CharacterProfileView, number> = {
  front: 0,
  "front-front-right": 22.5,
  "front-right": 45,
  "right-front-right": 67.5,
  right: 90,
  "right-back-right": 112.5,
  "back-right": 135,
  "back-back-right": 157.5,
  back: 180,
  "back-back-left": -157.5,
  "back-left": -135,
  "left-back-left": -112.5,
  left: -90,
  "left-front-left": -67.5,
  "front-left": -45,
  "front-front-left": -22.5,
};

export interface MonkeyEarTransform {
  visible: boolean;
  x: number;
  y: number;
  scaleX: number;
  z: number;
}

export interface MonkeyHead16Way {
  /** Absolute yaw from front (0° = front, 90° = side, 180° = back). */
  absDeg: number;
  /** Facing sign (-1 left, 0 front/back, +1 right). */
  dir: -1 | 0 | 1;
  /** Whether the front peach face mask is visible (0°..90°). */
  showFaceMask: boolean;
  /** Horizontal foreshortening of the simian face mask (stays wide enough to frame both eyes in 3/4 views). */
  maskScaleX: number;
  /** Always 0 inside `<group position={[faceShift, 0, 0]}>` so the mask never drifts off the eyes. */
  maskOffsetX: number;
  /** Nose rendering mode across the 16-way turn. */
  noseMode: "front" | "three-quarter" | "side" | "none";
  /** Near-side cupped monkey ear (stays on outer edge of skull in 3/4 views; never overlaps cheek/eye). */
  nearEar: MonkeyEarTransform;
  /** Far-side cupped monkey ear (peeks out cleanly on front, 22.5°, 45°, and back views). */
  farEar: MonkeyEarTransform;
  /** Cheek fur tufts visibility and scale across all 16 directions. */
  showNearTuft: boolean;
  showFarTuft: boolean;
  tuftScaleX: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

/**
 * Computes clean, well-aligned 16-way simian head, mask, nose, ear, and cheek-tuft transforms
 * anchored strictly to the character's eye/face coordinate frame across every 22.5° step.
 */
export function resolveMonkeyHead16Way(view: CharacterProfileView): MonkeyHead16Way {
  const signedDeg = VIEW_YAW_DEG_16[view] ?? 0;
  const absDeg = Math.abs(signedDeg);
  const dir: -1 | 0 | 1 = signedDeg > 0 && absDeg < 180 ? 1 : signedDeg < 0 && absDeg < 180 ? -1 : 0;

  const showFaceMask = absDeg <= 95;
  // Keep mask wide enough across 22.5°..67.5° so both eyes always sit cleanly inside the peach brow arches
  const maskScaleX =
    absDeg <= 10 ? 1.0
    : absDeg <= 30 ? 0.98
    : absDeg <= 55 ? 0.94
    : absDeg <= 78 ? 0.86
    : 0.62;
  const maskOffsetX = 0;

  const noseMode: MonkeyHead16Way["noseMode"] =
    absDeg > 95 ? "none" : absDeg >= 78 ? "side" : absDeg >= 35 ? "three-quarter" : "front";

  // Near ear stays on the outer side of the head in 3/4 views (-0.455..-0.36) and moves inward only at full 90° side (-0.18).
  const nearEarX =
    absDeg <= 10 ? -0.455
    : absDeg <= 30 ? -0.44
    : absDeg <= 55 ? -0.415
    : absDeg <= 78 ? -0.35
    : absDeg <= 102 ? -0.18
    : absDeg <= 125 ? -0.35
    : absDeg <= 150 ? -0.415
    : -0.455;
  const sideFactor = Math.sin((absDeg * Math.PI) / 180);
  const nearEarScaleX = Number(lerp(1.0, 0.9, sideFactor).toFixed(4));
  const nearEarZ = absDeg >= 75 && absDeg <= 115 ? 0.012 : -0.008;

  // Far ear is visible on front (0°..50°) and back (130°..180°), tucked behind the skull on side views.
  const farEarVisible = absDeg <= 50 || absDeg >= 130;
  const farEarT = absDeg <= 50 ? absDeg / 50 : (180 - absDeg) / 50;
  const farEarX = Number(lerp(0.455, 0.4, farEarT).toFixed(4));
  const farEarScaleX = Number(lerp(1.0, 0.78, farEarT).toFixed(4));

  const showNearTuft = absDeg < 80 || absDeg > 105;
  const showFarTuft = absDeg <= 30 || absDeg >= 150;
  const tuftScaleX = Number(lerp(1.0, 0.82, sideFactor).toFixed(4));

  return {
    absDeg,
    dir,
    showFaceMask,
    maskScaleX,
    maskOffsetX,
    noseMode,
    nearEar: { visible: true, x: nearEarX, y: 0.435, scaleX: nearEarScaleX, z: nearEarZ },
    farEar: { visible: farEarVisible, x: farEarX, y: 0.435, scaleX: farEarScaleX, z: -0.014 },
    showNearTuft,
    showFarTuft,
    tuftScaleX,
  };
}
