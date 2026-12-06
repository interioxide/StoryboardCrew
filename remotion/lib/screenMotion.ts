import type { Scene3dSpec } from "../../src/script/scriptJson.js";

const HIGH_VELOCITY_CAMERAS = new Set<Scene3dSpec["camera"]>([
  "whip-pan",
  "whip-pan-right",
  "reaction-whip",
  "crash-zoom",
  "impact-shake",
  "zoom-out-shock",
  "fly-in-arrive",
  "projectile-track",
]);

/**
 * Pure intensity helper (0..1) for automatic screen-space radial speed-lines during
 * high-velocity camera beats (whip pans, crash zooms, impact shakes, fly-in arrivals).
 */
export function screenSpeedLinesIntensity(
  camera: Scene3dSpec["camera"],
  shotProgress: number,
  impactJolt: number,
): number {
  let camIntensity = 0;
  if (HIGH_VELOCITY_CAMERAS.has(camera)) {
    const p = Math.max(0, Math.min(1, shotProgress));
    if (camera === "impact-shake") {
      camIntensity = p < 0.55 ? (1 - p / 0.55) * 0.75 : 0;
    } else if (camera === "fly-in-arrive") {
      camIntensity = p < 0.35 ? Math.sin((p / 0.35) * Math.PI) * 0.65 : 0;
    } else if (camera === "projectile-track") {
      camIntensity = 0.52;
    } else {
      camIntensity = p < 0.34 ? Math.sin((p / 0.34) * Math.PI) * 0.85 : 0;
    }
  }
  const joltIntensity = impactJolt > 0.35 ? Math.min(0.85, (impactJolt - 0.35) * 1.4) : 0;
  return Math.max(camIntensity, joltIntensity);
}

/**
 * Pure opacity helper (0..0.38) for a crisp 2-frame impact flash when a major 3D impact
 * VFX fires (`impactJolt > 0.72`). Keeps opacity subtle and non-strobing.
 */
export function screenImpactFlashOpacity(impactJolt: number): number {
  if (impactJolt <= 0.72) return 0;
  return Math.min(0.38, ((impactJolt - 0.72) / 0.28) * 0.38);
}
