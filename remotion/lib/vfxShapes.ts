/**
 * Pure 2D lathe profiles (radius, height) and easing helpers for sculpted 3D VFX
 * (teardrop water droplets, curved flame tongues, tapered spark streaks, billowing smoke).
 */

export type LathePt = [number, number];

/** Sculpted water teardrop profile (bulbous rounded bottom at y = 0, tapering smoothly to pointed tip at y = 0.34). */
export const TEARDROP_PROFILE: LathePt[] = [
  [0.0, 0.0],
  [0.055, 0.014],
  [0.1, 0.048],
  [0.112, 0.098],
  [0.098, 0.155],
  [0.068, 0.215],
  [0.036, 0.275],
  [0.012, 0.32],
  [0.0, 0.345],
];

/** Organic flame tongue profile (rounded base tapering to a lively pointed tip at y = 0.92). */
export const FLAME_TONGUE_PROFILE: LathePt[] = [
  [0.0, 0.0],
  [0.18, 0.04],
  [0.3, 0.14],
  [0.32, 0.28],
  [0.26, 0.46],
  [0.17, 0.64],
  [0.08, 0.8],
  [0.0, 0.94],
];

/** Aerodynamic double-tapered spark streak profile (bright nose tapering into a crisp trailing tail). */
export const SPARK_STREAK_PROFILE: LathePt[] = [
  [0.0, -0.18],
  [0.014, -0.08],
  [0.032, 0.02],
  [0.036, 0.08],
  [0.022, 0.13],
  [0.0, 0.16],
];

/** Smooth birth-in and cubic fade-out envelope (0 at t=0 and t=1, peaks cleanly around t=0.22). */
export function smokePuffOpacity(t: number, maxOpacity = 0.72): number {
  const u = Math.max(0, Math.min(1, t));
  const birth = Math.min(1, u / 0.16);
  const fade = Math.pow(1 - u, 1.35);
  return birth * fade * maxOpacity;
}
