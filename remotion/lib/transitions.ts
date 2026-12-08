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

type SceneTiming = { startFrame: number; durationFrames: number; transition?: string };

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
    const raw = transitionFrames(curr.transition, fps);
    if (raw <= 0) return 0;
    const maxSafe = Math.max(0, Math.floor(Math.min(prev.durationFrames, curr.durationFrames) / 3));
    return Math.min(raw, maxSafe);
  };

  return scenes.map((s, i) => {
    const prev = i > 0 ? scenes[i - 1] : undefined;
    const next = scenes[i + 1];
    const enterFrames = clampedOverlap(prev, s);
    const exitFrames = clampedOverlap(s, next);
    const enter: TransitionCue | null = enterFrames > 0 && s.transition ? { kind: s.transition, frames: enterFrames } : null;
    const exit: ExitTransitionCue | null =
      exitFrames > 0 && next?.transition ? { kind: next.transition, frames: exitFrames, startAt: s.durationFrames } : null;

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
