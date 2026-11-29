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
  /** Image-based light (PMREM RoomEnvironment) strength; ≤ 0.25 so toon-shaded worlds keep their bands. */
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
};

/** Light mood for a scene lighting preset. */
export function moodFor(lighting: Scene3dSpec["lighting"]): LightMood {
  return LIGHTING[lighting];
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
  const dark = lighting === "night" || lighting === "dramatic" || lighting === "noir";
  return {
    side: (-keySide * facingSign) as 1 | -1,
    color: LIGHTING[lighting].rim,
    width: dark ? 0.035 : 0.02,
  };
}
