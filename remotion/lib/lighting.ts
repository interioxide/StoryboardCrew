import type { Scene3dSpec } from "../../src/script/scriptJson.js";

export type LightMood = {
  skyZenith: string;
  skyHorizon: string;
  fog: string;
  cloudTint: string;
  ambient: string;
  ambientIntensity: number;
  key: string;
  keyIntensity: number;
  keyPos: [number, number, number];
  fill: string;
  fillIntensity: number;
  rim: string;
  rimIntensity: number;
  litWindows: boolean;
  /** Image-based light (PMREM RoomEnvironment) strength; raised in PBR mode for real specular reflections. */
  envIntensity: number;
  /** ACES tone-mapping exposure. */
  exposure: number;
  /** Full-frame colour grade laid over the 3D render. */
  grade: { color: string; opacity: number; blend: "multiply" | "soft-light" };
};

export const LIGHTING: Record<Scene3dSpec["lighting"], LightMood> = {
  day: {
    skyZenith: "#38BDF8", skyHorizon: "#E0F2FE", fog: "#D6EEFF", cloudTint: "#FFFFFF",
    ambient: "#FFFFFF", ambientIntensity: 0.78,
    key: "#FFF7ED", keyIntensity: 1.35, keyPos: [9, 14, 8],
    fill: "#93C5FD", fillIntensity: 0.48,
    rim: "#FEF3C7", rimIntensity: 0.55,
    litWindows: false,
    envIntensity: 0.25, exposure: 1.0,
    grade: { color: "#FFF4D6", opacity: 0.1, blend: "soft-light" },
  },
  golden: {
    skyZenith: "#FB923C", skyHorizon: "#FDE68A", fog: "#FDE2B8", cloudTint: "#FFF3D6",
    ambient: "#FEF3C7", ambientIntensity: 0.72,
    key: "#FDE68A", keyIntensity: 1.48, keyPos: [12, 8, 7],
    fill: "#FDA4AF", fillIntensity: 0.5,
    rim: "#FDE047", rimIntensity: 0.78,
    litWindows: true,
    envIntensity: 0.22, exposure: 1.05,
    grade: { color: "#FFB86B", opacity: 0.18, blend: "soft-light" },
  },
  night: {
    skyZenith: "#0F172A", skyHorizon: "#1E3A5F", fog: "#16243D", cloudTint: "#64748B",
    ambient: "#CBD5E1", ambientIntensity: 0.62,
    key: "#93C5FD", keyIntensity: 1.25, keyPos: [-8, 12, 8],
    fill: "#C4B5FD", fillIntensity: 0.58,
    rim: "#38BDF8", rimIntensity: 0.9,
    litWindows: true,
    envIntensity: 0.15, exposure: 1.15,
    grade: { color: "#3B3FA8", opacity: 0.3, blend: "multiply" },
  },
  dramatic: {
    skyZenith: "#1F1228", skyHorizon: "#4A2545", fog: "#2D1833", cloudTint: "#94788F",
    ambient: "#FDE68A", ambientIntensity: 0.58,
    key: "#FCA5A5", keyIntensity: 1.42, keyPos: [10, 11, 7],
    fill: "#7DD3FC", fillIntensity: 0.58,
    rim: "#FBBF24", rimIntensity: 0.95,
    litWindows: true,
    envIntensity: 0.16, exposure: 1.1,
    grade: { color: "#7A2E5C", opacity: 0.24, blend: "multiply" },
  },
  noir: {
    skyZenith: "#0B1220", skyHorizon: "#23354F", fog: "#172336", cloudTint: "#7C8DA4",
    ambient: "#E2E8F0", ambientIntensity: 0.56,
    key: "#F8FAFC", keyIntensity: 1.5, keyPos: [-10, 13, 9],
    fill: "#FCD34D", fillIntensity: 0.5,
    rim: "#E2E8F0", rimIntensity: 0.95,
    litWindows: true,
    envIntensity: 0.14, exposure: 1.1,
    grade: { color: "#26324A", opacity: 0.3, blend: "multiply" },
  },
  overcast: {
    skyZenith: "#94A3B8", skyHorizon: "#CBD5E1", fog: "#CBD5E1", cloudTint: "#E2E8F0",
    ambient: "#E2E8F0", ambientIntensity: 0.85,
    key: "#F1F5F9", keyIntensity: 1.05, keyPos: [6, 15, 7],
    fill: "#CBD5E1", fillIntensity: 0.62,
    rim: "#E2E8F0", rimIntensity: 0.42,
    litWindows: false,
    envIntensity: 0.28, exposure: 1.0,
    grade: { color: "#94A3B8", opacity: 0.09, blend: "soft-light" },
  },
  candlelit: {
    skyZenith: "#140D0B", skyHorizon: "#2B1912", fog: "#1E120D", cloudTint: "#6B4E3D",
    ambient: "#93A8C7", ambientIntensity: 0.44,
    key: "#FFBA6B", keyIntensity: 1.55, keyPos: [7, 6.5, 6.5],
    fill: "#4B6584", fillIntensity: 0.42,
    rim: "#F59E0B", rimIntensity: 1.05,
    litWindows: true,
    envIntensity: 0.18, exposure: 1.12,
    grade: { color: "#D97706", opacity: 0.16, blend: "soft-light" },
  },
  storm: {
    skyZenith: "#1E293B", skyHorizon: "#475569", fog: "#334155", cloudTint: "#64748B",
    ambient: "#94A3B8", ambientIntensity: 0.6,
    key: "#BAE6FD", keyIntensity: 1.32, keyPos: [-9, 12, 8],
    fill: "#64748B", fillIntensity: 0.52,
    rim: "#7DD3FC", rimIntensity: 0.92,
    litWindows: true,
    envIntensity: 0.18, exposure: 1.08,
    grade: { color: "#334155", opacity: 0.22, blend: "multiply" },
  },
  clinical: {
    skyZenith: "#E0F2FE", skyHorizon: "#F8FAFC", fog: "#F1F5F9", cloudTint: "#FFFFFF",
    ambient: "#F8FAFC", ambientIntensity: 0.88,
    key: "#FFFFFF", keyIntensity: 1.28, keyPos: [4, 16, 6],
    fill: "#BAE6FD", fillIntensity: 0.6,
    rim: "#E0F2FE", rimIntensity: 0.5,
    litWindows: false,
    envIntensity: 0.3, exposure: 1.02,
    grade: { color: "#E0F2FE", opacity: 0.06, blend: "soft-light" },
  },
  sunset: {
    skyZenith: "#7C3AED", skyHorizon: "#FB7185", fog: "#FDBA74", cloudTint: "#FED7AA",
    ambient: "#FDE68A", ambientIntensity: 0.68,
    key: "#FB923C", keyIntensity: 1.52, keyPos: [13, 6.5, 6.5],
    fill: "#A78BFA", fillIntensity: 0.48,
    rim: "#FDE047", rimIntensity: 0.92,
    litWindows: true,
    envIntensity: 0.22, exposure: 1.06,
    grade: { color: "#FB7185", opacity: 0.16, blend: "soft-light" },
  },
};

const PBR_MOOD_OVERRIDES: Record<
  Scene3dSpec["lighting"],
  Pick<LightMood, "ambientIntensity" | "keyIntensity" | "fillIntensity" | "rimIntensity" | "envIntensity" | "exposure"> & {
    gradeOpacity: number;
  }
> = {
  day: { ambientIntensity: 0.3, keyIntensity: 1.72, fillIntensity: 0.34, rimIntensity: 0.88, envIntensity: 0.85, exposure: 1.04, gradeOpacity: 0.06 },
  golden: { ambientIntensity: 0.28, keyIntensity: 1.84, fillIntensity: 0.36, rimIntensity: 1.05, envIntensity: 0.78, exposure: 1.06, gradeOpacity: 0.1 },
  night: { ambientIntensity: 0.22, keyIntensity: 1.62, fillIntensity: 0.38, rimIntensity: 1.18, envIntensity: 0.5, exposure: 1.14, gradeOpacity: 0.1 },
  dramatic: { ambientIntensity: 0.2, keyIntensity: 1.8, fillIntensity: 0.36, rimIntensity: 1.24, envIntensity: 0.54, exposure: 1.12, gradeOpacity: 0.09 },
  noir: { ambientIntensity: 0.18, keyIntensity: 1.88, fillIntensity: 0.3, rimIntensity: 1.26, envIntensity: 0.48, exposure: 1.12, gradeOpacity: 0.1 },
  overcast: { ambientIntensity: 0.44, keyIntensity: 1.28, fillIntensity: 0.48, rimIntensity: 0.62, envIntensity: 0.9, exposure: 1.02, gradeOpacity: 0.05 },
  candlelit: { ambientIntensity: 0.16, keyIntensity: 1.92, fillIntensity: 0.26, rimIntensity: 1.22, envIntensity: 0.46, exposure: 1.14, gradeOpacity: 0.08 },
  storm: { ambientIntensity: 0.24, keyIntensity: 1.64, fillIntensity: 0.4, rimIntensity: 1.12, envIntensity: 0.58, exposure: 1.08, gradeOpacity: 0.1 },
  clinical: { ambientIntensity: 0.42, keyIntensity: 1.56, fillIntensity: 0.46, rimIntensity: 0.72, envIntensity: 0.92, exposure: 1.04, gradeOpacity: 0.04 },
  sunset: { ambientIntensity: 0.26, keyIntensity: 1.86, fillIntensity: 0.36, rimIntensity: 1.16, envIntensity: 0.72, exposure: 1.08, gradeOpacity: 0.09 },
};

/** Light mood for a scene lighting preset, calibrated for either PBR or legacy toon shading. */
export function moodFor(lighting: Scene3dSpec["lighting"], shadingMode: "pbr" | "toon" = "toon"): LightMood {
  const base = LIGHTING[lighting];
  if (shadingMode !== "pbr") return base;
  const { gradeOpacity, ...rest } = PBR_MOOD_OVERRIDES[lighting];
  return {
    ...base,
    ...rest,
    grade: { ...base.grade, opacity: gradeOpacity },
  };
}

export type ShadowFrustum = {
  halfSize: number;
  near: number;
  far: number;
  bias: number;
  normalBias: number;
  radius: number;
  center: [number, number, number];
};

/**
 * Computes a shot- and world-scaled directional shadow camera frustum so close-up showcase
 * and indoor scenes get crisp high-density shadows without peter-panning, while aerial shots
 * cover the wider landscape. Showcase focus centers are snapped to a 0.25m grid to avoid shimmer.
 */
export function shadowFrustumFor(opts: {
  isShowcase?: boolean;
  isRoom?: boolean;
  isAerial?: boolean;
  focusPoint?: readonly [number, number, number];
}): ShadowFrustum {
  if (opts.isShowcase) {
    const snap = (v: number) => Math.max(-8, Math.min(8, Math.round(v * 4) / 4));
    const cx = opts.focusPoint ? snap(opts.focusPoint[0]) : 0;
    const cz = opts.focusPoint ? snap(opts.focusPoint[2]) : 0;
    return {
      halfSize: 5,
      near: 0.5,
      far: 28,
      bias: -0.00025,
      normalBias: 0.008,
      radius: 2.5,
      center: [cx, 0, cz],
    };
  }
  if (opts.isAerial) {
    return {
      halfSize: 18,
      near: 1,
      far: 52,
      bias: -0.0004,
      normalBias: 0.02,
      radius: 2.5,
      center: [0, 0, 0],
    };
  }
  return {
    halfSize: opts.isRoom ? 8.5 : 9.5,
    near: 1,
    far: 36,
    bias: -0.0003,
    normalBias: 0.012,
    radius: 3.0,
    center: [0, 0, 0],
  };
}

function parseHex(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [255, 255, 255];
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(a: string, b: string, t: number): string {
  const u = Math.max(0, Math.min(1, t));
  const [r1, g1, b1] = parseHex(a);
  const [r2, g2, b2] = parseHex(b);
  const r = Math.round(r1 + (r2 - r1) * u);
  const g = Math.round(g1 + (g2 - g1) * u);
  const bl = Math.round(b1 + (b2 - b1) * u);
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}

/** Smoothly blends two lighting moods across a scene (e.g. day -> night -> golden time-of-day sweep). */
export function blendLightMood(
  from: Scene3dSpec["lighting"],
  to: Scene3dSpec["lighting"],
  t: number,
  shadingMode: "pbr" | "toon" = "toon",
): LightMood {
  if (from === to || t <= 0) return moodFor(from, shadingMode);
  if (t >= 1) return moodFor(to, shadingMode);
  const a = moodFor(from, shadingMode);
  const b = moodFor(to, shadingMode);
  const u = t * t * (3 - 2 * t);
  const mix = (x: number, y: number) => x + (y - x) * u;
  return {
    skyZenith: mixHex(a.skyZenith, b.skyZenith, u),
    skyHorizon: mixHex(a.skyHorizon, b.skyHorizon, u),
    fog: mixHex(a.fog, b.fog, u),
    cloudTint: mixHex(a.cloudTint, b.cloudTint, u),
    ambient: mixHex(a.ambient, b.ambient, u),
    ambientIntensity: mix(a.ambientIntensity, b.ambientIntensity),
    key: mixHex(a.key, b.key, u),
    keyIntensity: mix(a.keyIntensity, b.keyIntensity),
    keyPos: [mix(a.keyPos[0], b.keyPos[0]), mix(a.keyPos[1], b.keyPos[1]), mix(a.keyPos[2], b.keyPos[2])],
    fill: mixHex(a.fill, b.fill, u),
    fillIntensity: mix(a.fillIntensity, b.fillIntensity),
    rim: mixHex(a.rim, b.rim, u),
    rimIntensity: mix(a.rimIntensity, b.rimIntensity),
    litWindows: u < 0.5 ? a.litWindows : b.litWindows,
    envIntensity: mix(a.envIntensity, b.envIntensity),
    exposure: mix(a.exposure, b.exposure),
    grade: {
      color: mixHex(a.grade.color, b.grade.color, u),
      opacity: mix(a.grade.opacity, b.grade.opacity),
      blend: u < 0.5 ? a.grade.blend : b.grade.blend,
    },
  };
}

/**
 * Rim light edge for a flat character: on the side away from the key light (in the character's own
 * mirrored space), in the mood's rim colour, thicker in dark moods.
 */
export function rimLight(
  lighting: Scene3dSpec["lighting"],
  keyPosX: number,
  facingSign: 1 | -1,
): { side: 1 | -1; color: string; width: number } {
  const keySide = keyPosX >= 0 ? 1 : -1;
  const dark =
    lighting === "night" ||
    lighting === "dramatic" ||
    lighting === "noir" ||
    lighting === "candlelit" ||
    lighting === "storm";
  return {
    side: (-keySide * facingSign) as 1 | -1,
    color: LIGHTING[lighting].rim,
    width: dark ? 0.035 : 0.02,
  };
}

/**
 * Converts spherical key light angles (azimuthDeg in -180..180 where 0 = +Z front, +90 = +X right;
 * elevationDeg in 5..85) into a 3D world position at distance `radius` from origin.
 */
export function keyDirectionFromAngles(
  azimuthDeg: number,
  elevationDeg: number,
  radius = 18,
): [number, number, number] {
  const az = (azimuthDeg * Math.PI) / 180;
  const el = (Math.max(5, Math.min(85, elevationDeg)) * Math.PI) / 180;
  const horiz = radius * Math.cos(el);
  return [
    Math.sin(az) * horiz,
    radius * Math.sin(el),
    Math.cos(az) * horiz,
  ];
}

/**
 * Computes a rim directional light position behind the framed subject relative to the active camera
 * (offset ~24 deg laterally so silhouettes separate crisply on orbits and reverse angles).
 */
export function cameraRelativeRimPos(
  camPos: readonly [number, number, number],
  lookAt: readonly [number, number, number],
  distance = 13,
  elevation = 7.5,
): [number, number, number] {
  const dx = lookAt[0] - camPos[0];
  const dz = lookAt[2] - camPos[2];
  const len = Math.hypot(dx, dz);
  if (len < 1e-4) return [0, elevation, -distance];
  // Forward horizontal direction from camera through subject -> places rim behind subject
  const fx = dx / len;
  const fz = dz / len;
  // Rotate slightly (~24 deg) for sculptural 3/4 rim separation
  const angle = 0.42;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const rx = fx * cos - fz * sin;
  const rz = fx * sin + fz * cos;
  return [lookAt[0] + rx * distance, elevation, lookAt[2] + rz * distance];
}

export type LightingWaveSpec = {
  toMood: Scene3dSpec["lighting"];
  origin?: readonly [number, number, number];
  atPct?: number;
  durationSec?: number;
};

export type LightingWaveState = {
  active: boolean;
  progress: number;
  ringRadius: number;
  ringOpacity: number;
};

/**
 * Deterministic scene-level radial lighting wave progress and expanding illumination ring parameters.
 * Computed purely from frame number so frames can render in any order.
 */
export function lightingWaveProgress(
  wave: LightingWaveSpec | undefined,
  frame: number,
  durationFrames: number,
  fps: number,
): LightingWaveState {
  if (!wave) return { active: false, progress: 0, ringRadius: 0, ringOpacity: 0 };
  const startFrame = (wave.atPct ?? 0.25) * Math.max(1, durationFrames - 1);
  const durFrames = Math.max(2, (wave.durationSec ?? 1.2) * Math.max(1, fps));
  const raw = (frame - startFrame) / durFrames;
  if (raw <= 0) return { active: false, progress: 0, ringRadius: 0, ringOpacity: 0 };
  const u = Math.min(1, raw);
  const progress = u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
  const active = u > 0 && u < 1;
  const ringRadius = 0.6 + progress * 16;
  const ringOpacity = active ? Math.sin(u * Math.PI) * 0.42 : 0;
  return { active, progress, ringRadius, ringOpacity };
}
