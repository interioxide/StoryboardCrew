export const DISSOLVE_FRAMES = 12;

type SceneTiming = { startFrame: number; durationFrames: number; transition?: string };

/**
 * Sequence placement per scene. A scene entering with "dissolve" fades in over DISSOLVE_FRAMES while the
 * scene before it keeps playing underneath (its sequence runs DISSOLVE_FRAMES longer).
 */
export function sequenceSpans(scenes: SceneTiming[]): { from: number; duration: number; fadeIn: number }[] {
  return scenes.map((s, i) => {
    const next = scenes[i + 1];
    const extend = next?.transition === "dissolve" ? DISSOLVE_FRAMES : 0;
    const fadeIn = i > 0 && s.transition === "dissolve" ? DISSOLVE_FRAMES : 0;
    return { from: s.startFrame, duration: s.durationFrames + extend, fadeIn };
  });
}

/** True while a scene plays its own span; false in the dissolve tail under the next scene (avoid doubled overlays). */
export function inOwnSpan(sceneFrame: number, durationFrames: number): boolean {
  return sceneFrame < durationFrames;
}
