// Zero relative imports so both NodeNext (src/ + vitest) and Remotion Webpack resolve cleanly.
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
const easeInOut = (t: number) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

export type ShotPreset = "ECU" | "CU" | "MS" | "WIDE";
export type CameraMove = "static" | "push_in" | "pull_out" | "zoom_punch" | "whip_pan" | "shake" | "dutch_tilt";

export type CameraSpec = {
  shot?: ShotPreset;
  move?: CameraMove;
  /** Focus point offset (normalized -0.5..0.5). */
  focusX?: number;
  focusY?: number;
  /** Target dutch tilt in degrees (5..15). */
  tiltDeg?: number;
};

export type CameraTransform = {
  scale: number;
  translateX: number;
  translateY: number;
  rotateDeg: number;
  motionBlurPx: number;
};

const SHOT_SCALE: Record<ShotPreset, number> = {
  WIDE: 1.0,
  MS: 1.12,
  CU: 1.28,
  ECU: 1.48,
};

/** Evaluates deterministic camera framing + move transform for a scene. */
export function evaluateCamera(
  spec: CameraSpec | undefined,
  frame: number,
  durationFrames: number,
  revealAt = 3,
  motionBlurEnabled = true,
): CameraTransform {
  const shot = spec?.shot ?? "WIDE";
  const move = spec?.move ?? "static";
  const baseScale = SHOT_SCALE[shot];
  const p = durationFrames <= 1 ? 0 : Math.max(0, Math.min(1, frame / (durationFrames - 1)));
  const fx = -(spec?.focusX ?? 0) * 180;
  const fy = -(spec?.focusY ?? 0) * 180;

  let scale = baseScale;
  let translateX = fx;
  let translateY = fy;
  let rotateDeg = 0;
  let motionBlurPx = 0;

  switch (move) {
    case "push_in":
      scale = baseScale * (1 + 0.1 * easeInOut(p));
      break;
    case "pull_out":
      scale = baseScale * (1.1 - 0.1 * easeInOut(p));
      break;
    case "zoom_punch": {
      const df = frame - revealAt;
      scale = baseScale * (df >= 0 ? 1.08 : 1.0);
      break;
    }
    case "whip_pan": {
      const dur = 8;
      const df = Math.max(0, Math.min(dur, frame - revealAt));
      const u = easeOut(df / dur);
      translateX += (1 - u) * 260;
      if (motionBlurEnabled && df > 0 && df < dur) {
        motionBlurPx = Math.round(Math.sin((df / dur) * Math.PI) * 10 * 10) / 10;
      }
      break;
    }
    case "shake": {
      const dur = 6;
      const df = frame - revealAt;
      if (df >= 0 && df < dur) {
        const decay = 1 - df / dur;
        translateX += Math.sin(df * 3.1) * 16 * decay;
        translateY += Math.cos(df * 2.7) * 11 * decay;
      }
      break;
    }
    case "dutch_tilt": {
      const target = Math.max(5, Math.min(15, Math.abs(spec?.tiltDeg ?? 8))) * Math.sign(spec?.tiltDeg ?? 8);
      rotateDeg = target * easeOut(Math.min(1, p * 4));
      scale = baseScale * 1.08;
      break;
    }
    case "static":
      break;
  }

  return {
    scale: Math.round(scale * 10000) / 10000,
    translateX: Math.round(translateX * 100) / 100,
    translateY: Math.round(translateY * 100) / 100,
    rotateDeg: Math.round(rotateDeg * 100) / 100,
    motionBlurPx,
  };
}

/** 3–5 layer background parallax shift from camera horizontal motion. */
export function parallaxShift(
  cameraX: number,
  layerIndex: number,
  multipliers: number[] = [0.2, 0.5, 0.8, 1.0, 1.25],
): number {
  const m = multipliers[Math.max(0, Math.min(multipliers.length - 1, layerIndex))] ?? 1.0;
  return Math.round(cameraX * m * 100) / 100;
}

export type CameraEvent = { sceneId: string; frame: number; move: CameraMove };

/**
 * Rate-limits shake & whip_pan events to at most `maxPer10s` in any 10-second sliding window.
 * Returns kept events plus downgraded sceneIds (switched to "push_in").
 */
export function rateLimitCameraEvents(
  events: CameraEvent[],
  fps: number,
  maxPer10s = 2,
): { allowed: CameraEvent[]; downgraded: string[] } {
  const windowFrames = fps * 10;
  const recentHighEnergyFrames: number[] = [];
  const allowed: CameraEvent[] = [];
  const downgraded: string[] = [];

  for (const ev of [...events].sort((a, b) => a.frame - b.frame)) {
    if (ev.move !== "shake" && ev.move !== "whip_pan") {
      allowed.push(ev);
      continue;
    }
    while (recentHighEnergyFrames.length && ev.frame - recentHighEnergyFrames[0]! > windowFrames) {
      recentHighEnergyFrames.shift();
    }
    if (recentHighEnergyFrames.length >= maxPer10s) {
      downgraded.push(ev.sceneId);
      allowed.push({ ...ev, move: "push_in" });
    } else {
      recentHighEnergyFrames.push(ev.frame);
      allowed.push(ev);
    }
  }
  return { allowed, downgraded };
}

/** Pure accessibility check: max flash events occurring within any 1-second sliding window. */
export function maxFlashesInAnySecond(flashFrames: number[], fps: number): number {
  if (flashFrames.length === 0) return 0;
  const sorted = [...flashFrames].sort((a, b) => a - b);
  let maxCount = 0;
  let left = 0;
  for (let right = 0; right < sorted.length; right++) {
    while (sorted[right]! - sorted[left]! >= fps) left++;
    maxCount = Math.max(maxCount, right - left + 1);
  }
  return maxCount;
}
