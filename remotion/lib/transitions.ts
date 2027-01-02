import type { CSSProperties } from "react";

export const DISSOLVE_FRAMES = 12;

export type TransitionCue = {
  kind: string;
  frames: number;
};

export type ExitTransitionCue = TransitionCue & {
  /** Local frame within the outgoing scene where the exit transition begins (its own durationFrames). */
  startAt: number;
};

export type SceneSpan = {
  from: number;
  duration: number;
  /** Backwards-compatible fade-in frame count (non-zero for dissolve). */
  fadeIn: number;
  enter: TransitionCue | null;
  exit: ExitTransitionCue | null;
};

type SceneTiming = { startFrame: number; durationFrames: number; transition?: string; passage?: { over: number } };

/** The cue kind of a one-take's passage: drawn by the scenes' own cameras, not by a style. */
export const PASSAGE = "passage";

/** Base overlap durations at 30 fps for all true overlapping / moving transitions. Hard cuts return 0. */
const BASE_OVERLAP_30FPS: Record<string, number> = {
  dissolve: DISSOLVE_FRAMES,
  quick_dissolve: 5,
  camera_carry: 8,
  match_dissolve: 11,
  speed_zoom: 8,
  iris: 12,
  zoom_through: 10,
  micro_dive: 14,
  character_wipe: 10,
  object_wipe: 10,
  shape_morph: 10,
  luma_fade: 10,
  light_leak: 10,
  whip_pan: 9,
  whip_swoop: 10,
  sky_vault: 12,
  slide_left: 9,
  slide_right: 9,
  slide_up: 9,
  slide_down: 9,
  memory_fade: 16,
  color_drain: 18,
  eyelid_close: 16,
  shadow_creep: 20,
  dawn_rise: 15,
  heartbeat: 16,
  ink_bleed: 14,
  fracture: 12,
  time_sweep: 15,
  glitch_tear: 10,
};

/** Single source of truth for transition duration in frames (shared by sequenceSpans and TransitionOverlay). */
export function transitionFrames(kind: string | undefined, fps = 30): number {
  if (!kind) return 0;
  const base = BASE_OVERLAP_30FPS[kind] ?? 0;
  if (base <= 0) return 0;
  return Math.max(4, Math.round((base * fps) / 30));
}

/** True when a transition physically overlaps outgoing Scene A and incoming Scene B. */
export function isOverlappingTransition(kind: string | undefined): boolean {
  return Boolean(kind && (BASE_OVERLAP_30FPS[kind] ?? 0) > 0);
}

/**
 * Sequence placement per scene. Any overlapping moving transition (`dissolve`, `whip_pan`, `slide_*`,
 * `zoom_through`, `character_wipe`, `object_wipe`, `shape_morph`, `iris`, `luma_fade`, `light_leak`)
 * extends the outgoing scene underneath while the incoming scene animates in over the exact same window.
 * Overlaps are clamped to <= 1/3 of the shorter adjacent scene so transitions never collide.
 */
export function sequenceSpans(scenes: SceneTiming[], fps = 30): SceneSpan[] {
  const clampedOverlap = (prev: SceneTiming | undefined, curr: SceneTiming | undefined): number => {
    if (!prev || !curr) return 0;
    // Already fitted to both scenes when it was planned.
    if (curr.passage) return curr.passage.over;
    const raw = transitionFrames(curr.transition, fps);
    if (raw <= 0) return 0;
    const maxSafe = Math.max(0, Math.floor(Math.min(prev.durationFrames, curr.durationFrames) / 3));
    return Math.min(raw, maxSafe);
  };

  const kindOf = (s: SceneTiming) => (s.passage ? PASSAGE : s.transition);
  return scenes.map((s, i) => {
    const prev = i > 0 ? scenes[i - 1] : undefined;
    const next = scenes[i + 1];
    const enterFrames = clampedOverlap(prev, s);
    const exitFrames = clampedOverlap(s, next);
    const enter: TransitionCue | null = enterFrames > 0 && kindOf(s) ? { kind: kindOf(s)!, frames: enterFrames } : null;
    const exit: ExitTransitionCue | null =
      exitFrames > 0 && next && kindOf(next) ? { kind: kindOf(next)!, frames: exitFrames, startAt: s.durationFrames } : null;

    return {
      from: s.startFrame,
      duration: s.durationFrames + exitFrames,
      fadeIn: enter?.kind === "dissolve" ? enter.frames : 0,
      enter,
      exit,
    };
  });
}

/** True while a scene plays its own span; false in the overlap tail under the next scene (avoid doubled logos/scrims). */
export function inOwnSpan(sceneFrame: number, durationFrames: number): boolean {
  return sceneFrame < durationFrames;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Steady pseudo-random 0..1 for a whole number (the same on every frame). */
const hash01 = (n: number) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

/** 0 → 1 → 0 across a transition: how far eyelids or shadows have closed over the picture. */
export function closure(progress: number): number {
  return Math.pow(Math.sin(clamp01(progress) * Math.PI), 2);
}

/** Two quick beats ("lub-dub") in the first two thirds, then nothing while the next scene arrives. */
export function heartbeatPulse(progress: number): number {
  const beat = (at: number, size: number) => size * Math.exp(-Math.pow((progress - at) / 0.065, 2));
  return beat(0.18, 0.75) + beat(0.46, 1);
}

/** Points of the spreading ink blot (`ink_bleed`), in pixels. Covers the whole frame at progress 1. */
export function inkBlotPoints(progress: number, width: number, height: number): [number, number][] {
  const e = easeInOutCubic(clamp01(progress));
  const reach = Math.hypot(width, height) * 0.5 * 1.35 * e;
  const count = 72;
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    const edge = 1 - 0.1 * (Math.sin(a * 5 + 0.8) * 0.5 + 0.5) - 0.07 * (Math.sin(a * 11 + 2.1) * 0.5 + 0.5) - 0.05 * hash01(i);
    return [width / 2 + Math.cos(a) * reach * edge, height / 2 + Math.sin(a) * reach * edge];
  });
}

/** Left and right edges of the jagged crack (`fracture`), in pixels: a hairline first, then it opens past the frame. */
export function crackEdges(progress: number, width: number, height: number): { left: [number, number][]; right: [number, number][] } {
  const p = clamp01(progress);
  const open = width * (0.004 * Math.min(1, p * 4) + 0.9 * easeInOutCubic(clamp01((p - 0.3) / 0.7)));
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const x = width * (0.6 - 0.2 * (i / steps) + (hash01(i + 3) - 0.5) * 0.16);
    const y = (i / steps) * height;
    left.push([x - open, y]);
    right.push([x + open, y]);
  }
  return { left, right };
}

/** Horizontal strips of the next scene (`glitch_tear`): each tears in from the left on its own beat. Only ever grows, so nothing flashes. */
export function tearBands(progress: number, width: number, height: number): { y: number; h: number; w: number }[] {
  const p = clamp01(progress);
  const count = 14;
  return Array.from({ length: count }, (_, i) => ({
    y: (i / count) * height,
    h: height / count,
    w: easeInOutCubic(clamp01((p - hash01(i + 20) * 0.55) / 0.45)) * width,
  }));
}

const polygon = (pts: [number, number][]) => `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(", ")})`;
const maskOf = (image: string): CSSProperties => ({ maskImage: image, WebkitMaskImage: image });

/** The emotional transitions (EMOTIONAL_TRANSITIONS in src/script/checks.ts); null for any other kind. */
function emotionalStyle(kind: string, role: "in" | "out", p: number, e: number, width: number, height: number): CSSProperties | null {
  const out = role === "out";
  const scaled = (s: number): CSSProperties => ({ transform: `scale(${s.toFixed(4)})`, transformOrigin: "center center" });
  switch (kind) {
    case "memory_fade": // now softens into warm, faded film, and the past comes into focus
      return out
        ? { opacity: 1, ...scaled(1.02 + e * 0.04), filter: `blur(${(e * 9).toFixed(2)}px) sepia(${(e * 0.6).toFixed(3)})` }
        : { opacity: e, ...scaled(1.05 - e * 0.05), filter: `blur(${((1 - e) * 7).toFixed(2)}px) sepia(${((1 - e) * 0.65).toFixed(3)})` };
    case "color_drain": { // the colour leaves the picture, then slowly returns in the next scene
      const drained = clamp01(p / 0.55);
      const inP = easeInOutCubic(clamp01((p - 0.4) / 0.6));
      return out
        ? { opacity: 1, filter: `grayscale(${drained.toFixed(3)}) brightness(${(1 - drained * 0.3).toFixed(3)})` }
        : { opacity: inP, filter: `grayscale(${(1 - inP).toFixed(3)}) brightness(${(0.7 + inP * 0.3).toFixed(3)})` };
    }
    case "eyelid_close": // the overlay's lids hide the swap at the midpoint
      return out
        ? { opacity: 1, ...scaled(1.02), filter: `blur(${(clamp01(p * 2) * 8).toFixed(2)}px)` }
        : { opacity: p < 0.5 ? 0 : 1, ...scaled(1 + (1 - p) * 0.04), filter: `blur(${(clamp01((1 - p) * 2) * 8).toFixed(2)}px)` };
    case "shadow_creep": // a slow push while the overlay's dark closes in, swap in full shadow
      return out ? { opacity: 1, ...scaled(1 + e * 0.12) } : { opacity: p < 0.5 ? 0 : 1, ...scaled(1 + (1 - e) * 0.06) };
    case "dawn_rise": { // the next scene rises from the bottom like first light
      if (out) return { opacity: 1 };
      const top = e * 140 - 40;
      return { ...maskOf(`linear-gradient(to top, #000 ${top.toFixed(2)}%, transparent ${(top + 40).toFixed(2)}%)`), filter: `sepia(${((1 - e) * 0.25).toFixed(3)})` };
    }
    case "heartbeat":
      return out
        ? { opacity: 1, ...scaled(1 + heartbeatPulse(p) * 0.07) }
        : { opacity: easeInOutCubic(clamp01((p - 0.64) / 0.36)), ...scaled(1.06 - e * 0.06) };
    case "ink_bleed":
      return out ? { opacity: 1 } : { clipPath: polygon(inkBlotPoints(p, width, height)) };
    case "fracture": {
      if (out) return { opacity: 1 };
      const { left, right } = crackEdges(p, width, height);
      return { clipPath: polygon([...left, ...right.reverse()]) };
    }
    case "time_sweep": {
      if (out) return { opacity: 1 };
      const deg = e * 376 - 16;
      return maskOf(`conic-gradient(from 0deg at 50% 50%, #000 ${deg.toFixed(2)}deg, transparent ${(deg + 16).toFixed(2)}deg)`);
    }
    case "glitch_tear":
      if (out) return { opacity: 1 };
      return { clipPath: polygon([[0, 0], ...tearBands(p, width, height).flatMap(b => [[b.w, b.y], [b.w, b.y + b.h]] as [number, number][]), [0, height]]) };
  }
  return null;
}

/**
 * Pure CSS transform / clip-path / opacity style for the visual stage of an outgoing ("out") or
 * incoming ("in") scene during an overlapping moving transition (`progress` in 0..1).
 *
 * Cinematic invariants enforced:
 * - Outgoing (bottom) layer stays at `opacity: 1` so black canvas never bleeds through at the 50% midpoint.
 * - `zoom_through` keeps BOTH layers at `scale >= 1.0` so no black borders ever appear around the frame.
 * - `whip_pan` / `slide_*` use a 2 px seam overlap so fractional sub-pixel translation never leaves a black hairline.
 */
export function sceneTransitionStyle(
  kind: string,
  role: "in" | "out",
  progress: number,
  width: number,
  height: number,
): CSSProperties {
  const p = clamp01(progress);
  const e = easeInOutCubic(p);

  const emotional = emotionalStyle(kind, role, p, e, width, height);
  if (emotional) return emotional;

  if (kind === "sky_vault") {
    // RicksClips3000 sky-vault transition: rockets vertically up into bright sky/clouds, then dives into next scene.
    const expE = p === 0 ? 0 : p === 1 ? 1 : p < 0.5 ? Math.pow(2, 16 * p - 8) / 2 : (2 - Math.pow(2, -16 * p + 8)) / 2;
    const midPeak = Math.sin(p * Math.PI);
    const blur = midPeak * 7.0;
    const bright = 1 + midPeak * 0.45;
    if (role === "out") {
      const ty = expE * height;
      const sc = 1 + expE * 0.22;
      return {
        transform: `translate3d(0, ${ty.toFixed(2)}px, 0) scale(${sc.toFixed(4)})`,
        transformOrigin: "center center",
        opacity: 1,
        filter: `blur(${blur.toFixed(2)}px) brightness(${bright.toFixed(3)})`,
      };
    }
    const ty = -(1 - expE) * (height - 2);
    const sc = 1.18 - expE * 0.18;
    return {
      transform: `translate3d(0, ${ty.toFixed(2)}px, 0) scale(${sc.toFixed(4)})`,
      transformOrigin: "center center",
      opacity: 1,
      filter: `blur(${blur.toFixed(2)}px) brightness(${bright.toFixed(3)})`,
    };
  }
  if (kind === "whip_swoop") {
    // Exponential continuous-drone whip-swoop: rapid lateral sweep + subtle scale dive + motion blur peak.
    const expE = p === 0 ? 0 : p === 1 ? 1 : p < 0.5 ? Math.pow(2, 16 * p - 8) / 2 : (2 - Math.pow(2, -16 * p + 8)) / 2;
    const blur = Math.sin(p * Math.PI) * 6.5;
    const tx = role === "out" ? -expE * width : (1 - expE) * (width - 2);
    const sc = role === "out" ? 1 + expE * 0.14 : 1.14 - expE * 0.14;
    return {
      transform: `translate3d(${tx.toFixed(2)}px, 0, 0) scale(${sc.toFixed(4)})`,
      transformOrigin: "center center",
      opacity: 1,
      ...(blur > 0.2 ? { filter: `blur(${blur.toFixed(2)}px)` } : {}),
    };
  }
  if (kind === "whip_pan" || kind === "slide_left") {
    const blur = kind === "whip_pan" ? Math.sin(p * Math.PI) * 4 : 0;
    const tx = role === "out" ? -e * width : (1 - e) * (width - 2);
    return {
      transform: `translate3d(${tx.toFixed(2)}px, 0, 0)`,
      ...(blur > 0.2 ? { filter: `blur(${blur.toFixed(2)}px)` } : {}),
    };
  }
  if (kind === "slide_right") {
    const tx = role === "out" ? e * width : -(1 - e) * (width - 2);
    return { transform: `translate3d(${tx.toFixed(2)}px, 0, 0)` };
  }
  if (kind === "slide_up") {
    const ty = role === "out" ? -e * height : (1 - e) * (height - 2);
    return { transform: `translate3d(0, ${ty.toFixed(2)}px, 0)` };
  }
  if (kind === "slide_down") {
    const ty = role === "out" ? e * height : -(1 - e) * (height - 2);
    return { transform: `translate3d(0, ${ty.toFixed(2)}px, 0)` };
  }
  if (kind === "micro_dive") {
    // Macro-to-micro dive: outgoing scene surges deep into the focal point while the incoming
    // microscopic world expands out of a circular microscope aperture.
    const blur = Math.sin(p * Math.PI) * 6.0;
    if (role === "out") {
      const surge = p * p * (2 - p); // accelerating plunge
      const sc = 1 + surge * 1.35;
      const bright = 1 + Math.sin(p * Math.PI) * 0.25;
      return {
        transform: `scale(${sc.toFixed(4)})`,
        transformOrigin: "center center",
        opacity: 1,
        filter: `${blur > 0.2 ? `blur(${blur.toFixed(2)}px) ` : ""}brightness(${bright.toFixed(3)})`,
      };
    }
    const radiusPct = (Math.pow(p, 0.72) * 135).toFixed(2);
    const sc = 0.62 + e * 0.38;
    return {
      transform: `scale(${sc.toFixed(4)})`,
      transformOrigin: "center center",
      clipPath: `circle(${radiusPct}% at 50% 50%)`,
      opacity: Math.min(1, p * 2.4),
      ...(blur > 0.2 ? { filter: `blur(${blur.toFixed(2)}px)` } : {}),
    };
  }
  if (kind === "zoom_through") {
    const blur = Math.sin(p * Math.PI) * 4.5;
    if (role === "out") {
      const sc = 1 + e * 0.38;
      return {
        transform: `scale(${sc.toFixed(4)})`,
        transformOrigin: "center center",
        opacity: 1,
        ...(blur > 0.2 ? { filter: `blur(${blur.toFixed(2)}px)` } : {}),
      };
    }
    const sc = 1.28 - e * 0.28;
    return {
      transform: `scale(${sc.toFixed(4)})`,
      transformOrigin: "center center",
      opacity: e,
      ...(blur > 0.2 ? { filter: `blur(${blur.toFixed(2)}px)` } : {}),
    };
  }
  if (kind === "character_wipe" || kind === "shape_morph") {
    if (role === "out") return { opacity: 1 };
    const rightInset = ((1 - e) * 100).toFixed(2);
    return { clipPath: `inset(0 ${rightInset}% 0 0)` };
  }
  if (kind === "object_wipe") {
    if (role === "out") return { opacity: 1 };
    const leftInset = ((1 - e) * 100).toFixed(2);
    return { clipPath: `inset(0 0 0 ${leftInset}%)` };
  }
  if (kind === "iris") {
    if (role === "out") return { opacity: 1 };
    const radiusPct = (e * 125).toFixed(2);
    return { clipPath: `circle(${radiusPct}% at 50% 50%)` };
  }
  if (kind === "speed_zoom") {
    const ramp = 1 - Math.pow(1 - p, 3);
    const blur = Math.sin(p * Math.PI) * 5.5;
    if (role === "out") {
      const sc = 1 + ramp * 0.55;
      return {
        transform: `scale(${sc.toFixed(4)})`,
        transformOrigin: "center center",
        opacity: 1,
        ...(blur > 0.2 ? { filter: `blur(${blur.toFixed(2)}px)` } : {}),
      };
    }
    const sc = 1.38 - ramp * 0.38;
    return {
      transform: `scale(${sc.toFixed(4)})`,
      transformOrigin: "center center",
      opacity: Math.min(1, p * 2.2),
      ...(blur > 0.2 ? { filter: `blur(${blur.toFixed(2)}px)` } : {}),
    };
  }
  if (kind === "match_dissolve") {
    if (role === "out") return { opacity: 1 };
    const sc = 1.03 - e * 0.03;
    return {
      opacity: e,
      transform: `scale(${sc.toFixed(4)})`,
      transformOrigin: "center center",
    };
  }
  if (kind === "camera_carry") {
    // The 3D cameras do the travel (Scene3D carry); the stage only cross-fades with a motion-blur peak.
    const blur = Math.sin(p * Math.PI) * 3.5;
    if (role === "out") return blur > 0.2 ? { opacity: 1, filter: `blur(${blur.toFixed(2)}px)` } : { opacity: 1 };
    return { opacity: e, ...(blur > 0.2 ? { filter: `blur(${blur.toFixed(2)}px)` } : {}) };
  }
  if (kind === "dissolve" || kind === "quick_dissolve" || kind === "luma_fade" || kind === "light_leak") {
    if (role === "out") return { opacity: 1 };
    const bright = kind === "luma_fade" ? 1 + Math.sin(p * Math.PI) * 0.35 : 1;
    return {
      opacity: e,
      ...(bright > 1.02 ? { filter: `brightness(${bright.toFixed(3)})` } : {}),
    };
  }
  return {};
}
