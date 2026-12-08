/** Frames the world takes to catch back up after a slow-motion window (a speed ramp, not a jump). */
export const SLOWMO_RAMP_FRAMES = 10;

export type SlowmoSpec = { atPct?: number; durationPct?: number; rate?: number };

/**
 * World-clock frame for a scene frame under slow motion. Monotonic: real time runs until `atPct`, the world runs at
 * `rate` for `durationPct` of the scene, then ramps faster for SLOWMO_RAMP_FRAMES until it is back in step, so
 * reactions timed to later words still land on their words. Camera, voice and captions keep the real clock.
 */
export function slowmoFrame(frame: number, durationFrames: number, spec: SlowmoSpec | undefined): number {
  if (!spec) return frame;
  const rate = Math.max(0.05, Math.min(1, spec.rate ?? 0.3));
  const span = Math.max(1, durationFrames - 1);
  const s = (spec.atPct ?? 0) * span;
  const d = (spec.durationPct ?? 0.25) * span;
  const r = SLOWMO_RAMP_FRAMES;
  if (frame <= s) return frame;
  if (frame <= s + d) return s + (frame - s) * rate;
  if (frame >= s + d + r) return frame;
  // Ramp: smoothly from the slowed position back to real time.
  const u = (frame - s - d) / r;
  const slowEnd = s + d * rate;
  const w = u * u * (3 - 2 * u);
  return slowEnd + (frame - s - d) * rate + ((s + d + r) - (slowEnd + r * rate)) * w;
}
