/** Which cameras suit which set: shared by the checks and the automatic camera choice, so the two always agree. */
import { SLOT_X } from "../../remotion/lib/actor3d.js";
import type { CharacterSpec } from "./scriptJson.js";

export type CameraRules = { max_move_kinds_per_video: number; impact_moves: string[] };

/** Matches style_bible.yaml `camera`; used when no style bible is passed. */
export const DEFAULT_CAMERA_RULES: CameraRules = {
  max_move_kinds_per_video: 6,
  impact_moves: ["crash-zoom", "snap-zoom", "zoom-out-shock", "dolly-zoom", "impact-shake", "whip-pan", "whip-pan-right", "reaction-whip", "dutch-push"],
};
/** Show the open sides of an indoor set. */
export const WIDE_ORBITS = new Set(["orbit-around", "orbit-reveal", "spiral-crane"]);
/** Rise above the walls of an indoor set. */
export const DRONE_CAMERAS = new Set(["drone-pull-away", "drone-orbit", "drone-glide", "drone-reveal", "fly-between"]);
export const ORBIT_CAMERAS = new Set([
  "orbit-left", "orbit-right", "orbit-around", "orbit-reveal", "arc-push", "spiral-crane", "drone-orbit",
]);
/** Closest standing characters may be for an orbit, in world units. */
export const MIN_ORBIT_CHAR_GAP = 2.4;
/** Look straight at the set; three outdoor scenes in a row with only these fail validation. */
export const FLAT_BROADSIDE_CAMS = new Set(["dolly-in", "dolly-out", "low-angle-push", "pull-back-reveal", "follow-actor", "static"]);
/** Craft big enough to earn an aerial or wide opening. */
export const MONUMENTAL_CRAFT = new Set(["ship", "warship", "turtle-ship", "panokseon", "atakebune", "fishing-boat", "wooden-skiff", "aircraft", "airplane", "jet", "helicopter", "train", "bus"]);

/** Ground points a character occupies: its start spot, every choreography waypoint, and intermediate walk samples so pass-throughs are caught. */
export function groundPoints(ch: CharacterSpec): [number, number][] {
  const start: [number, number] = [ch.x ?? SLOT_X[ch.position], ch.z ?? 2.2];
  const pts: [number, number][] = [start];
  const beats = ch.choreography ?? [];
  for (let i = 0; i < beats.length; i++) {
    const prev = i === 0 ? start : ([beats[i - 1]!.x, beats[i - 1]!.z] as [number, number]);
    const curr: [number, number] = [beats[i]!.x, beats[i]!.z];
    for (const frac of [0.25, 0.5, 0.75]) {
      pts.push([prev[0] + (curr[0] - prev[0]) * frac, prev[1] + (curr[1] - prev[1]) * frac]);
    }
    pts.push(curr);
  }
  return pts;
}
