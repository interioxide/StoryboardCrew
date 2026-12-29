import type { Scene3dSpec } from "../../src/script/scriptJson.js";

const HIGH_VELOCITY_CAMERAS = new Set<Scene3dSpec["camera"]>([
  "whip-pan",
  "whip-pan-right",
  "reaction-whip",
  "crash-zoom",
  "impact-shake",
  "zoom-out-shock",
  "fly-in-arrive",
  "aerial-dive",
  "projectile-track",
  "sky-climb-follow",
  "object-dive",
]);

/**
 * Pure intensity helper (0..1) for automatic screen-space radial speed-lines during
 * high-velocity camera beats (whip pans, crash zooms, impact shakes, fly-in arrivals).
 */
export function screenSpeedLinesIntensity(
  camera: Scene3dSpec["camera"],
  shotProgress: number,
  impactJolt: number,
  /** For "object-dive": the flight's speed 0..1 at this moment (objectDiveTiming in camera3d). */
  diveSpeed = 0,
): number {
  let camIntensity = 0;
  if (HIGH_VELOCITY_CAMERAS.has(camera)) {
    const p = Math.max(0, Math.min(1, shotProgress));
    if (camera === "impact-shake") {
      camIntensity = p < 0.55 ? (1 - p / 0.55) * 0.75 : 0;
    } else if (camera === "fly-in-arrive") {
      camIntensity = p < 0.35 ? Math.sin((p / 0.35) * Math.PI) * 0.65 : 0;
    } else if (camera === "aerial-dive") {
      camIntensity = p < 0.44 ? Math.sin((p / 0.44) * Math.PI) * 0.78 : 0;
    } else if (camera === "object-dive") {
      // Soft speed lines only through the fastest part of the plunge (they follow the flight's own speed).
      camIntensity = diveSpeed > 0.45 ? ((diveSpeed - 0.45) / 0.55) * 0.42 : 0;
    } else if (camera === "projectile-track") {
      camIntensity = 0.52;
    } else if (camera === "sky-climb-follow") {
      camIntensity = p < 0.78 ? Math.sin((p / 0.78) * Math.PI) * 0.36 : 0;
    } else {
      camIntensity = p < 0.34 ? Math.sin((p / 0.34) * Math.PI) * 0.85 : 0;
    }
  }
  const joltIntensity = impactJolt > 0.35 ? Math.min(0.85, (impactJolt - 0.35) * 1.4) : 0;
  return Math.max(camIntensity, joltIntensity);
}

/**
 * Pure blur helper (0..5.2 px) for directional dive motion blur during high-speed
 * aerial dives (`aerial-dive`, `fly-in-arrive`). Peaks mid-dive and settles to 0
 * before landing on the hero so the character is razor-sharp.
 */
export function screenDiveBlurPx(
  camera: Scene3dSpec["camera"],
  shotProgress: number,
  /** For "object-dive": the flight's speed 0..1 at this moment (objectDiveTiming in camera3d). */
  diveSpeed = 0,
): number {
  const p = Math.max(0, Math.min(1, shotProgress));
  if (camera === "object-dive") {
    // Light motion blur that rises and falls with the plunge's speed (0 at rest, so the landing is sharp).
    return diveSpeed > 0.35 ? Math.pow((diveSpeed - 0.35) / 0.65, 1.5) * 3.2 : 0;
  }
  if (camera !== "aerial-dive" && camera !== "fly-in-arrive") return 0;
  if (camera === "aerial-dive") {
    if (p <= 0.04 || p >= 0.44) return 0;
    const u = (p - 0.04) / 0.40;
    return Math.pow(Math.sin(u * Math.PI), 1.3) * 6.0;
  }
  if (p <= 0.08 || p >= 0.78) return 0;
  const u = (p - 0.08) / 0.70;
  return Math.pow(Math.sin(u * Math.PI), 1.4) * 5.2;
}

/**
 * Pure opacity helper (0..0.38) for a crisp 2-frame impact flash when a major 3D impact
 * VFX fires (`impactJolt > 0.72`). Keeps opacity subtle and non-strobing.
 */
export function screenImpactFlashOpacity(impactJolt: number): number {
  if (impactJolt <= 0.72) return 0;
  return Math.min(0.38, ((impactJolt - 0.72) / 0.28) * 0.38);
}
