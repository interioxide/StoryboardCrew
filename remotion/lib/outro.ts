import type { OutroStyle, RenderPlan } from "../../src/render/types.js";

type OutroInputs = Pick<RenderPlan, "outro" | "channelLogo" | "hideOutroLogo">;

/** Target dark overlay opacity behind the outro CTA and logo. */
export const OUTRO_BACKDROP_TARGET_OPACITY = 0.72;

/** The outro style to draw: the channel's choice, or "pill" when it can't be drawn (logo style without a logo). */
export function resolveOutroStyle(plan: OutroInputs): OutroStyle {
  const style = plan.outro?.style ?? "pill";
  if (style === "logo" && (!plan.channelLogo || plan.hideOutroLogo)) return "pill";
  return style;
}

/** The channel's follow-button word, in its own language. */
export function followLabel(plan: Pick<RenderPlan, "outro">): string {
  return plan.outro?.followLabel ?? "Follow";
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function hash01(i: number, salt: number): number {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * Smooth dark-backdrop opacity curve ramping from 0 to OUTRO_BACKDROP_TARGET_OPACITY (0.72)
 * over the opening 8 frames of the outro reveal.
 */
export function outroBackdropOpacity(frame: number, at: number): number {
  const start = Math.max(0, at - 3);
  const t = clamp01((frame - start) / 8);
  return OUTRO_BACKDROP_TARGET_OPACITY * easeOutCubic(t);
}

export interface OutroTapState {
  pointerVisible: boolean;
  pointerOpacity: number;
  /** Pixel offset relative to the Follow pill's tap anchor (right-center of pill). */
  pointerX: number;
  pointerY: number;
  pointerScale: number;
  pointerRotDeg: number;
  /** Multiplicative squash/rebound scale applied to the Follow pill on tap. */
  pillScale: number;
  /** True once the pointer has pressed the Follow pill. */
  tapped: boolean;
  /** Normalized 0..1 expansion progress of the click-burst shockwave rings. */
  burstProgress: number;
  /** Opacity of the click-burst shockwave rings (0 before tap and after fade). */
  burstOpacity: number;
  /** Celebratory ring rotation (degrees) for the Bell micro-badge. */
  bellWobbleDeg: number;
}

/**
 * Deterministic pointer-hand glide, tap press, pill squash-and-rebound, and click-burst timing.
 * Completes the tap beat within ~0.9s (24–34 frames at 30fps) so even short outros land cleanly.
 */
export function outroTapState(frame: number, at: number): OutroTapState {
  const glideStart = at + 12;
  const tapFrame = at + 24;
  const releaseFrame = at + 28;
  const fadeStart = at + 44;
  const fadeEnd = at + 54;

  const pointerVisible = frame >= glideStart && frame <= fadeEnd;
  const glideT = easeOutCubic((frame - glideStart) / (tapFrame - glideStart));

  // Glide from bottom-right (+130, +115) smoothly onto the pill (0, 0)
  let pointerX = (1 - glideT) * 130;
  let pointerY = (1 - glideT) * 115;
  let pointerScale = 1;
  let pointerRotDeg = -14 + (1 - glideT) * 18;
  let pointerOpacity = 0;

  if (pointerVisible) {
    const fadeIn = clamp01((frame - glideStart) / 5);
    const fadeOut = frame > fadeStart ? 1 - clamp01((frame - fadeStart) / (fadeEnd - fadeStart)) : 1;
    pointerOpacity = Math.min(fadeIn, fadeOut);
  }

  // Press impulse at tapFrame..releaseFrame, rebound immediately after
  let pillScale = 1;
  if (frame >= tapFrame && frame < releaseFrame) {
    const pressT = Math.sin(((frame - tapFrame) / (releaseFrame - tapFrame)) * Math.PI);
    pointerScale = 1 - pressT * 0.16;
    pointerY += pressT * 7;
    pillScale = 1 - pressT * 0.08;
  } else if (frame >= releaseFrame && frame < releaseFrame + 10) {
    const reboundT = (frame - releaseFrame) / 10;
    const bounce = Math.sin(reboundT * Math.PI) * Math.exp(-reboundT * 2.2);
    pillScale = 1 + bounce * 0.065;
    pointerX += reboundT * 10;
    pointerY += reboundT * 8;
  } else if (frame >= releaseFrame + 10) {
    pointerX += 10;
    pointerY += 8;
  }

  const tapped = frame >= tapFrame;
  const burstDur = 18;
  const burstRaw = (frame - tapFrame) / burstDur;
  const burstProgress = tapped && burstRaw <= 1 ? clamp01(burstRaw) : 0;
  const burstOpacity = tapped && burstRaw <= 1 ? Math.pow(1 - burstProgress, 1.5) * 0.85 : 0;

  // Bell micro-badge rings happily right after the tap
  const bellAge = frame - tapFrame;
  const bellWobbleDeg =
    bellAge > 0 && bellAge < 36
      ? Math.sin(bellAge * 0.95) * Math.exp(-bellAge / 14) * 20
      : Math.sin((frame - at) * 0.18) * 3;

  return {
    pointerVisible,
    pointerOpacity,
    pointerX,
    pointerY,
    pointerScale,
    pointerRotDeg,
    pillScale,
    tapped,
    burstProgress,
    burstOpacity,
    bellWobbleDeg,
  };
}

export interface OutroSparkle {
  /** Normalized screen coordinates in [0..100] percent. */
  xPct: number;
  yPct: number;
  sizePx: number;
  scale: number;
  opacity: number;
  rotDeg: number;
  tone: "highlight" | "offWhite";
}

export interface OutroMote {
  xPct: number;
  yPct: number;
  sizePx: number;
  opacity: number;
  rotDeg: number;
  shape: "circle" | "pill";
  tone: "highlight" | "accent" | "offWhite";
}

export interface OutroVfxFrame {
  rayAngleDeg: number;
  rayOpacity: number;
  sparkles: OutroSparkle[];
  motes: OutroMote[];
}

/**
 * Generates deterministic kinetic VFX (rotating radial rays, twinkling 4-point sparkles,
 * and gently drifting bokeh/confetti motes) purely from frame number with zero Math.random().
 * `calm` (a sober video's `templateProps.calm`) returns none of them.
 */
export function outroVfxParticles(frame: number, at: number, wide: boolean, calm = false): OutroVfxFrame {
  if (calm) return { rayAngleDeg: 0, rayOpacity: 0, sparkles: [], motes: [] };
  const fade = clamp01((frame - Math.max(0, at - 2)) / 10);
  const tap = outroTapState(frame, at);
  const burstBoost = tap.burstOpacity * 0.45;

  const rayAngleDeg = frame * 0.35;
  const rayOpacity = fade * (0.095 + burstBoost * 0.14);

  // 8 deterministic 4-point sparkles arranged around the focal CTA/logo perimeter
  const sparkles: OutroSparkle[] = [];
  const sparkleCount = 8;
  for (let i = 0; i < sparkleCount; i++) {
    const angle = (i / sparkleCount) * Math.PI * 2 + 0.32;
    const radiusX = (wide ? 24 : 33) + (hash01(i, 1) - 0.5) * 10;
    const radiusY = (wide ? 28 : 22) + (hash01(i, 2) - 0.5) * 8;
    const xPct = clamp01((50 + Math.cos(angle) * radiusX) / 100) * 100;
    const yPct = clamp01((50 + Math.sin(angle) * radiusY) / 100) * 100;
    const twinkle = 0.5 + 0.5 * Math.sin(frame * (0.16 + hash01(i, 3) * 0.1) + i * 1.9);
    const scale = 0.55 + twinkle * 0.55 + burstBoost * 0.35;
    const opacity = fade * clamp01(0.22 + twinkle * 0.68 + burstBoost * 0.25);
    sparkles.push({
      xPct,
      yPct,
      sizePx: 22 + Math.round(hash01(i, 4) * 18),
      scale,
      opacity,
      rotDeg: (hash01(i, 5) - 0.5) * 28 + frame * 0.4 * (i % 2 === 0 ? 1 : -1),
      tone: i % 2 === 0 ? "highlight" : "offWhite",
    });
  }

  // 14 deterministic bokeh circles & soft confetti motes drifting upward
  const motes: OutroMote[] = [];
  const moteCount = 14;
  for (let i = 0; i < moteCount; i++) {
    const baseX = 10 + hash01(i, 11) * 80;
    const baseY = 12 + hash01(i, 12) * 76;
    const speedY = 0.14 + hash01(i, 13) * 0.2;
    const swayX = Math.sin(frame * 0.06 + i * 1.7) * (1.2 + hash01(i, 14) * 1.5);
    const yWrapped = (((baseY - frame * speedY) % 88) + 88) % 88 + 6;
    const xPct = clamp01((baseX + swayX) / 100) * 100;
    const pulse = 0.55 + 0.45 * Math.sin(frame * 0.1 + i * 2.3);
    const tone: OutroMote["tone"] = i % 3 === 0 ? "highlight" : i % 3 === 1 ? "accent" : "offWhite";
    motes.push({
      xPct,
      yPct: yWrapped,
      sizePx: 8 + Math.round(hash01(i, 15) * 10),
      opacity: fade * (0.18 + pulse * 0.34),
      rotDeg: frame * (i % 2 === 0 ? 1.4 : -1.1) + hash01(i, 16) * 180,
      shape: i % 3 === 0 ? "pill" : "circle",
      tone,
    });
  }

  return { rayAngleDeg, rayOpacity, sparkles, motes };
}
