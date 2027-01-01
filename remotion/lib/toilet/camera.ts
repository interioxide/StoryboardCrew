/** What the camera can look at in the cutaway toilet, and how it glides from one to the next. Metres. Pure. */
import { aimAt, between, ease, eyeOf, type Lens, type Pose, type Seen } from "../model/aim.ts";
import type { P3 } from "../model/damSection.ts";

export const TOILET_LOOKS = ["whole", "low", "tank", "bowl", "bend", "crest", "leg", "outlet", "drain", "above"] as const;
export type ToiletLook = (typeof TOILET_LOOKS)[number];
export type ToiletShot = { look: ToiletLook; atPct?: number | undefined; overS?: number | undefined };

const PLACES: Record<ToiletLook, { at: P3; half: [number, number]; azimuth: number; elevation: number }> = {
  whole: { at: [0.03, 0.375, 0], half: [0.42, 0.5], azimuth: 20, elevation: 9 },
  low: { at: [0.02, 0.18, 0], half: [0.42, 0.45], azimuth: 24, elevation: 3 },
  tank: { at: [-0.2, 0.55, 0], half: [0.22, 0.28], azimuth: 16, elevation: 8 },
  bowl: { at: [0.08, 0.27, 0], half: [0.34, 0.25], azimuth: 14, elevation: 16 },
  bend: { at: [-0.035, 0.18, 0], half: [0.25, 0.2], azimuth: 10, elevation: 7 },
  crest: { at: [-0.1, 0.19, 0], half: [0.165, 0.14], azimuth: 8, elevation: 5 },
  leg: { at: [-0.13, 0.0, 0], half: [0.24, 0.32], azimuth: 12, elevation: 2 },
  outlet: { at: [0.06, 0.17, 0], half: [0.17, 0.13], azimuth: 12, elevation: 9 },
  drain: { at: [0.0, -0.12, 0], half: [0.32, 0.26], azimuth: 14, elevation: 2 },
  above: { at: [0.13, 0.3, 0], half: [0.34, 0.36], azimuth: 24, elevation: 30 },
};
const GLIDE_S = 1.5;

/** The camera at a moment. Its slow drift runs on the video's own clock, so it does not jump where scenes join. */
export function toiletCamera(shots: readonly ToiletShot[], lens: Lens, tSec: number, durationSec: number, videoSec: number): Seen & { distance: number } {
  const poseOf = (look: ToiletLook) => { const p = PLACES[look]; return aimAt({ at: p.at, half: p.half }, p, lens, () => -10); };
  let pose: Pose = poseOf(shots[0]?.look ?? "whole");
  for (const s of shots.slice(1)) {
    const since = tSec - (s.atPct ?? 0) * durationSec;
    if (since > 0) pose = between(pose, poseOf(s.look), ease(since / (s.overS ?? GLIDE_S)));
  }
  // A loop, not a swing: the camera comes nearer while it stops turning, so the picture never stands still.
  const loop = videoSec * 0.78;
  const drift: Pose = {
    ...pose,
    azimuth: pose.azimuth + 5 * Math.sin(loop), elevation: pose.elevation + 1.2 * Math.sin(loop * 0.7 + 1),
    distance: pose.distance * (1 + 0.05 * Math.cos(loop)),
  };
  return { pos: eyeOf(drift), lookAt: drift.target, roll: 0, distance: drift.distance };
}
