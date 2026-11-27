/**
 * Procedural, deterministic "Alive Layer" for 2D characters (always on unless [freeze]).
 * Seeded PRNG ensures 100% identical frames across parallel CPU render workers.
 */

export type AliveConfig = {
  blink_interval_s: [number, number];
  blink_frames: number;
  double_blink_chance: number;
  breathing: { scale_pct: number; cycle_s: number };
  eye_dart_interval_s: [number, number];
  max_static_s: number;
  secondary_lag_frames: number;
};

export type AliveState = {
  /** 0 = open, 1 = fully closed blink */
  blinkAmount: number;
  /** Breathing vertical scale multiplier around 1.0 */
  breathScaleY: number;
  /** Breathing horizontal counter-scale (volume-preserving) */
  breathScaleX: number;
  /** Eye pupil dart offset in SVG px */
  eyeDartX: number;
  eyeDartY: number;
  /** Subtle micro head tilt in degrees */
  microHeadTiltDeg: number;
  /** Moving-hold drift in px so character is never static > max_static_s */
  holdDriftX: number;
  holdDriftY: number;
  /** Secondary chain (scarf/hair/antenna) delayed follow-through angle in deg */
  secondaryLagDeg: number;
};

/** Deterministic mulberry32 PRNG (pure, no global state). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic blink schedule with occasional double blinks. */
export function blinkAmountAt(frame: number, fps: number, cfg: AliveConfig, seed = 101): number {
  const rng = seededRandom(seed);
  const [minS, maxS] = cfg.blink_interval_s;
  const dur = Math.max(2, Math.round((cfg.blink_frames * fps) / 24));
  let t = Math.round((minS * 0.6 + rng() * (maxS - minS) * 0.5) * fps);

  while (t <= frame + dur * 3) {
    const isDouble = rng() < cfg.double_blink_chance;
    if (frame >= t && frame < t + dur) {
      const p = (frame - t) / Math.max(1, dur - 1);
      return Math.sin(p * Math.PI);
    }
    if (isDouble) {
      const t2 = t + dur + Math.max(2, Math.round(fps * 0.08));
      if (frame >= t2 && frame < t2 + dur) {
        const p = (frame - t2) / Math.max(1, dur - 1);
        return Math.sin(p * Math.PI);
      }
    }
    t += Math.round((minS + rng() * (maxS - minS)) * fps);
  }
  return 0;
}

/** Deterministic eye dart offset (px) that steps every eye_dart_interval_s seconds. */
export function eyeDartAt(frame: number, fps: number, cfg: AliveConfig, seed = 202): { x: number; y: number } {
  const rng = seededRandom(seed);
  const [minS, maxS] = cfg.eye_dart_interval_s;
  let t = 0;
  let x = 0;
  let y = 0;
  while (t <= frame) {
    const nextInterval = Math.max(8, Math.round((minS + rng() * (maxS - minS)) * fps));
    const nx = (rng() - 0.5) * 3.6;
    const ny = (rng() - 0.5) * 1.8;
    if (t + nextInterval > frame) {
      // Quick 3-frame ease into new dart position
      const fIn = frame - t;
      const blend = Math.min(1, fIn / 3);
      return {
        x: Math.round((x + (nx - x) * blend) * 100) / 100,
        y: Math.round((y + (ny - y) * blend) * 100) / 100,
      };
    }
    x = nx;
    y = ny;
    t += nextInterval;
  }
  return { x: 0, y: 0 };
}

/** Evaluates full alive-layer transforms at a given frame (frozen to rest if `frozen = true`). */
export function evaluateAliveLayer(
  frame: number,
  fps: number,
  cfg: AliveConfig,
  opts: { seed?: number; frozen?: boolean; primaryMotionDeg?: (f: number) => number } = {},
): AliveState {
  if (opts.frozen) {
    return {
      blinkAmount: 0,
      breathScaleY: 1,
      breathScaleX: 1,
      eyeDartX: 0,
      eyeDartY: 0,
      microHeadTiltDeg: 0,
      holdDriftX: 0,
      holdDriftY: 0,
      secondaryLagDeg: 0,
    };
  }
  const seed = opts.seed ?? 1337;
  const sec = frame / fps;
  const breathPhase = (sec / cfg.breathing.cycle_s) * Math.PI * 2;
  const amp = cfg.breathing.scale_pct / 100;
  const breathScaleY = 1 + Math.sin(breathPhase) * amp;
  // Volume-preserving horizontal counter-scale
  const breathScaleX = 1 / Math.sqrt(breathScaleY);

  const blinkAmount = blinkAmountAt(frame, fps, cfg, seed + 17);
  const dart = eyeDartAt(frame, fps, cfg, seed + 53);

  // Moving holds: gentle non-repeating Lissajous drift ensuring motion every < max_static_s
  const holdFreq = Math.PI / Math.max(0.5, cfg.max_static_s * 2.2);
  const holdDriftX = Math.sin(sec * holdFreq + seed) * 2.4;
  const holdDriftY = Math.cos(sec * holdFreq * 1.37 + seed) * 1.8;
  const microHeadTiltDeg = Math.sin(sec * 1.15 + seed) * 1.6 + Math.cos(sec * 0.53) * 0.9;

  // Secondary chain follow-through: samples primary motion 2-3 frames earlier + damped settle
  const lagFrames = Math.max(1, Math.round((cfg.secondary_lag_frames * fps) / 24));
  const laggedF = Math.max(0, frame - lagFrames);
  const primaryNow = opts.primaryMotionDeg ? opts.primaryMotionDeg(frame) : microHeadTiltDeg;
  const primaryLag = opts.primaryMotionDeg ? opts.primaryMotionDeg(laggedF) : Math.sin((laggedF / fps) * 1.15 + seed) * 1.6;
  const secondaryLagDeg = primaryLag * 1.25 + (primaryLag - primaryNow) * 0.65;

  return {
    blinkAmount: Math.round(blinkAmount * 1000) / 1000,
    breathScaleY: Math.round(breathScaleY * 10000) / 10000,
    breathScaleX: Math.round(breathScaleX * 10000) / 10000,
    eyeDartX: dart.x,
    eyeDartY: dart.y,
    microHeadTiltDeg: Math.round(microHeadTiltDeg * 100) / 100,
    holdDriftX: Math.round(holdDriftX * 100) / 100,
    holdDriftY: Math.round(holdDriftY * 100) / 100,
    secondaryLagDeg: Math.round(secondaryLagDeg * 100) / 100,
  };
}
