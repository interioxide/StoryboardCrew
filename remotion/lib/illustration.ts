import { spring } from "remotion";
import type { SceneIllustrationPlan } from "../../src/render/types.js";

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

/** Deterministic spring entrance (0..1) for a character using scene-local frame. */
export function characterEntrance(sceneFrame: number, enterAt: number, fps: number): number {
  if (sceneFrame < enterAt) return 0;
  return spring({ frame: sceneFrame - enterAt, fps, config: { damping: 11, stiffness: 150 } });
}

/** Deterministic camera zoom/pan/shake for a scene illustration over progress 0..1. */
export function cameraTransform(
  motion: SceneIllustrationPlan["motion"],
  progress: number,
  frame = 0,
  revealAt = 3,
): { scale: number; translateX: number; translateY: number } {
  const p = clamp01(progress);
  const eased = easeOutCubic(Math.min(1, p * 2.2)) * 0.65 + p * 0.35;
  const df = frame - revealAt;
  const shake = df >= 0 && df < 12 ? Math.sin(df * 2.7) * (1 - df / 12) * 14 : 0;
  const shakeY = df >= 0 && df < 12 ? Math.cos(df * 3.1) * (1 - df / 12) * 9 : 0;
  switch (motion) {
    case "zoom-in":
      return { scale: 1 + 0.1 * eased, translateX: 0, translateY: 0 };
    case "zoom-out":
      return { scale: 1.1 - 0.1 * eased, translateX: 0, translateY: 0 };
    case "pan-left":
      return { scale: 1.1, translateX: 36 - 72 * eased, translateY: 0 };
    case "pan-right":
      return { scale: 1.1, translateX: -36 + 72 * eased, translateY: 0 };
    case "impact-zoom":
      return {
        scale: 1.0 + 0.14 * easeOutCubic(Math.min(1, p * 3.2)) + 0.03 * p,
        translateX: shake * 0.5,
        translateY: shakeY * 0.5,
      };
    case "shake-zoom":
      return {
        scale: 1.04 + 0.08 * eased,
        translateX: shake,
        translateY: shakeY,
      };
    case "none":
      return { scale: 1, translateX: 0, translateY: 0 };
  }
}

/** Root SVG fill CSS so inline SVGs always fill their stage cleanly. */
export function rootSvgSizeCss(sceneId: string): string {
  const safe = sceneId.replace(/[^a-zA-Z0-9_-]/g, "_");
  return `.illus-${safe} > svg { width: 100%; height: 100%; display: block; }`;
}

/**
 * Generates deterministic per-frame CSS targeting the scene's scoped SVG layer IDs:
 * `#<id>-layer-bg`, `#<id>-layer-mid`, `#<id>-layer-main`, `#<id>-layer-accent-1`,
 * `#<id>-layer-accent-2`, `#<id>-layer-pulse`, and `#<id>-layer-arrows`.
 * Includes 3-plane parallax separation across bg / mid / main.
 */
export function layerAnimationCss(
  sceneId: string,
  frame: number,
  fps: number,
  revealAt: number,
  progress = 0,
): string {
  const safe = sceneId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const pop = (delay: number) => {
    const f = frame - (revealAt + delay);
    if (f < 0) return { opacity: 0, scale: 0.72 };
    const s = spring({ frame: f, fps, config: { damping: 10, stiffness: 165 } });
    return { opacity: clamp01(s * 2.5), scale: 0.72 + 0.28 * s };
  };

  const p = clamp01(progress);
  const bgParallaxX = -10 * p;
  const midParallaxX = 12 * p;
  const midOpacity = clamp01((frame - Math.max(0, revealAt - 2)) / 10);
  const midLift = (1 - midOpacity) * 18;
  const main = pop(0);
  const a1 = pop(8);
  const a2 = pop(16);
  const float1 = Math.sin(frame / 14) * 5;
  const float2 = Math.cos(frame / 16) * 6;
  const pulseScale = 1 + 0.045 * Math.sin(frame / 7);
  const pulseOpacity = frame < revealAt + 4 ? 0 : clamp01((frame - (revealAt + 4)) / 8);
  const arrowOpacity = frame < revealAt + 10 ? 0 : clamp01((frame - (revealAt + 10)) / 10);
  const dashOffset = Math.round(-frame * 2.2);

  return `
${rootSvgSizeCss(sceneId)}
#${safe}-layer-bg {
  transform: translateX(${bgParallaxX.toFixed(2)}px);
}
#${safe}-layer-mid {
  opacity: ${midOpacity.toFixed(3)};
  transform: translate(${midParallaxX.toFixed(2)}px, ${midLift.toFixed(2)}px);
}
#${safe}-layer-main {
  opacity: ${main.opacity.toFixed(3)};
  transform-box: fill-box;
  transform-origin: center;
  transform: scale(${main.scale.toFixed(3)});
}
#${safe}-layer-accent-1 {
  opacity: ${a1.opacity.toFixed(3)};
  transform-box: fill-box;
  transform-origin: center;
  transform: translateY(${float1.toFixed(2)}px) scale(${a1.scale.toFixed(3)});
}
#${safe}-layer-accent-2 {
  opacity: ${a2.opacity.toFixed(3)};
  transform-box: fill-box;
  transform-origin: center;
  transform: translateY(${float2.toFixed(2)}px) scale(${a2.scale.toFixed(3)});
}
#${safe}-layer-pulse {
  opacity: ${pulseOpacity.toFixed(3)};
  transform-box: fill-box;
  transform-origin: center;
  transform: scale(${pulseScale.toFixed(3)});
}
#${safe}-layer-arrows {
  opacity: ${arrowOpacity.toFixed(3)};
}
#${safe}-layer-arrows * {
  stroke-dashoffset: ${dashOffset};
}`;
}
