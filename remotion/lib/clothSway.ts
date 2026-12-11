import type { PlannedCharacter } from "../../src/script/carryOver.js";
import { evaluateActor3d } from "./actor3d.ts";

/** Most a garment leans from hanging straight (radians). */
export const MAX_SWAY = 0.22;
/** Seconds of past movement a garment still feels: it trails while moving and settles this long after a stop. */
const TRAIL_SEC = 0.4;

/**
 * How far loose clothes and hair lean, in radians; positive swings the hem toward screen right. Worked out from where
 * the character was over the last moments, so it is the same whatever order frames are rendered in.
 */
export function clothSway(
  spec: PlannedCharacter,
  opts: { frame: number; durationFrames: number; fps: number; strength: number; indoors: boolean; seed: string; yaw?: number },
): number {
  const { frame, durationFrames, fps, strength, indoors, seed, yaw = 0 } = opts;
  if (strength <= 0) return 0;
  const steps = Math.max(1, Math.round(TRAIL_SEC * fps));
  const at = (f: number) => {
    const s = evaluateActor3d(spec, spec.carry?.move ? f : Math.max(0, f), durationFrames, fps);
    return s.x * Math.cos(yaw) - s.z * Math.sin(yaw);
  };
  let next = at(frame);
  let trail = 0;
  for (let i = 1; i <= steps; i++) {
    const before = at(frame - i);
    trail += Math.tanh(((next - before) * fps) / 1.2) / steps;
    next = before;
  }
  const tSec = frame / fps + (spec.carry?.clockSec ?? 0);
  let sway = -trail * 0.13 + Math.abs(trail) * Math.sin(tSec * 9) * 0.03;
  if (!indoors) {
    let phase = 0;
    for (const ch of seed) phase = (phase * 31 + ch.charCodeAt(0)) % 628;
    phase /= 100;
    sway += 0.02 * Math.sin(tSec * 1.7 + phase) + 0.012 * Math.sin(tSec * 3.1 + phase * 2);
  }
  return Math.max(-MAX_SWAY, Math.min(MAX_SWAY, sway * strength));
}
