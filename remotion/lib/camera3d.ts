import type { Scene3dSpec } from "../../src/script/scriptJson.js";
import { evaluateSetPiecePartAnimate } from "./setPieceAnim.ts";

export type Camera3dPose = {
  pos: [number, number, number];
  lookAt: [number, number, number];
  fov: number;
  /** Camera roll in radians (subtle banking on orbits/tracks or Dutch tilt). */
  roll: number;
  /** Camera up vector; [0,0,-1] for straight-down shots so screen-up is world -z. */
  up: [number, number, number];
  /** Optional explicit DoF focus distance (e.g. smooth rack-focus pulls); defaults to |lookAt - pos|. */
  focusDistance?: number;
};

export type Camera3dOptions = {
  orientation?: "portrait" | "landscape";
  /** World [x, y, z] of the primary character tracked/framed by actor-aware cameras. */
  targetPos?: [number, number, number];
  /** World [x, y, z] of a secondary character (for two-shot / over-the-shoulder framing). */
  secondaryPos?: [number, number, number];
  /** Optional cinematic framing scale (tightens/widens lens FOV & distance). */
  shot?: Scene3dSpec["shot"];
  /** Organic handheld breathing/drift intensity (0..1). Defaults to 0.35 (0 for static). */
  handheld?: number;
  /** Frame rate used for real-time handheld drift cadence. */
  fps?: number;
  /** Distance at which the scene's characters fit the frame (frameSubjects); enables framing. */
  minDistance?: number;
  /** Height of the tallest character's head centre; portrait framing puts it on the upper third. */
  headY?: number;
  /** 0..1 emphasis punch-in (emphasisPunch); narrows the lens by up to 7%. */
  punch?: number;
  /** Per-scene seed (scene id) that offsets the handheld drift phase. */
  seed?: string;
  /** Indoor back wall z (office/lab/diner/courtroom); the camera stays 0.6 in front of its face. */
  backWallZ?: number;
  /** Framing centre orbits and arcs circle (characters' centroid); default [0, 0, -0.5]. */
  subject?: [number, number, number];
  /** World point a prop-ecu shot frames (a dressing item's centre). */
  focusPoint?: [number, number, number];
  /** Largest dimension of the framed item; bigger items get a farther camera. */
  focusSize?: number;
  /** Facing (rotY) of the framed item; the camera sits in front of it. */
  focusRotY?: number;
  /** True when focusing on a flat-lying tabletop screen prop (e.g. phone lying flat with rotX ≈ 0) so prop-ecu looks down onto the screen. */
  focusFlatTopDown?: boolean;
  /** Optional 0..1 decaying impact jolt triggered by 3D VFX bursts (explosion, lightning, shockwave). */
  impactJolt?: number;
  /** Push-in moves (dolly-in, low-angle-push, close-up-push) grow the subject by this fraction per second at a steady speed. Unset: the fixed eased travel. */
  pushRate?: number;
  /** Eye-level moves keep the lens at or below this height (a low camera). */
  eyeLevel?: number;
  /** Degrees added to the lens of outdoor character shots (disabled indoors and on exact/aerial cameras). */
  fovWiden?: number;
  /** For "fly-between": world [x, z] the flight lands on. */
  flyTo?: [number, number];
  /** Never-still frame: the lens creeps toward its lookAt by this fraction of the distance per second (0.015 = 1.5%/s). */
  minDrift?: number;
  /** For "object-dive" as a mid-scene cut: the previous shot's last pose, so the dive takes off from it without a jump. */
  diveFrom?: Pick<Camera3dPose, "pos" | "lookAt" | "fov" | "roll">;
  /** Optional character facing direction (-1 left, +1 right) for clamped Rule-of-Thirds looking room on single-character MS/CU shots. */
  facingSign?: -1 | 0 | 1;
};

/**
 * Camera-carried scene change: signed travel (world units along the view direction) for the outgoing ("out",
 * surging forward with acceleration) or incoming ("in", arriving from behind and braking) camera at `progress` 0..1.
 */
export function carryShift(role: "in" | "out", progress: number, distance = 3.2): number {
  const p = clamp01(progress);
  return role === "out" ? distance * p * p : -distance * (1 - p) * (1 - p);
}

/** Distance scale after `seconds` of never-still creep at `rate` per second (capped so a long shot never ends inside the subject). */
export function driftScale(rate: number | undefined, seconds: number): number {
  if (!rate || rate <= 0 || seconds <= 0) return 1;
  return Math.max(0.75, 1 - rate * seconds);
}

/** Eye height of a standing 2D character (hips 0.92 + head 1.1 + eyes 0.46). */
export const EYE_HEIGHT = 2.45;

/** Cameras with exact framing: no portrait pull-back, shot scaling or portrait look offset. */
const EXACT_CAMERAS = new Set<Scene3dSpec["camera"]>([
  "fly-between",
  "focus-shift",
  "pov", "top-down", "foreground-ots", "prop-ecu",
  "ground-skim", "macro-prop-orbit", "projectile-track", "follow-projectile", "sky-climb-follow", "fly-in-arrive", "window-push-through", "abyss-tilt-down",
  "object-dive", "top-down-plunge", "corkscrew-dive", "dive-past",
]);

/** High-altitude aerial cameras that preserve wide establishing framing instead of tight character auto-framing. */
const AERIAL_CAMERAS = new Set<Scene3dSpec["camera"]>([
  "birds-eye",
  "drone-pull-away",
  "drone-orbit",
  "drone-glide",
  "drone-reveal",
]);

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smootherstep = (t: number) => {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
/** Strong S-curve ease-in-out with minimal linear carry so camera accelerates and settles instead of sliding linearly. */
const cinemaGlide = (p: number) => 0.3 * clamp01(p) + 0.7 * smootherstep(p);
/** Near-constant speed with soft ends, for long steady pushes. */
const steadyGlide = (p: number) => 0.75 * clamp01(p) + 0.25 * smootherstep(p);

/** CSS-style cubic-bezier easing (x1, y1, x2, y2): time 0..1 -> progress 0..1, solved by Newton then bisection. */
function cubicBezierEase(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const bx = (u: number) => 3 * x1 * u * (1 - u) * (1 - u) + 3 * x2 * u * u * (1 - u) + u * u * u;
  const by = (u: number) => 3 * y1 * u * (1 - u) * (1 - u) + 3 * y2 * u * u * (1 - u) + u * u * u;
  const dbx = (u: number) => 3 * x1 * (1 - u) * (1 - u) + 6 * (x2 - x1) * u * (1 - u) + 3 * (1 - x2) * u * u;
  return (t: number) => {
    const x = clamp01(t);
    if (x === 0 || x === 1) return x;
    let u = x;
    for (let i = 0; i < 8; i++) {
      const d = dbx(u);
      if (Math.abs(d) < 1e-6) break;
      u = clamp01(u - (bx(u) - x) / d);
    }
    let lo = 0, hi = 1;
    for (let i = 0; i < 30 && Math.abs(bx(u) - x) > 1e-6; i++) {
      if (bx(u) < x) lo = u;
      else hi = u;
      u = (lo + hi) / 2;
    }
    return by(u);
  };
}

/** Share of an object-dive shot the plunge takes; the rest is a slow settling push on the object. */
export const OBJECT_DIVE_PLUNGE = 0.78;
/** Gentle lift-off, a long accelerating plunge and a soft feathered brake (no linear slide, no hard stop). */
const objectDiveEase = cubicBezierEase(0.58, 0, 0.14, 1);
let diveSpeedPeak = 0;

/**
 * Object-dive timing at shot progress `p`: `m` 0..1 along the flight path and `speed` 0..1 (relative to the
 * fastest moment). Both are continuous, so the lens, speed lines and blur all breathe with the same motion.
 */
export function objectDiveTiming(p: number): { m: number; speed: number } {
  if (!diveSpeedPeak) {
    for (let i = 1; i < 400; i++) diveSpeedPeak = Math.max(diveSpeedPeak, (objectDiveEase((i + 1) / 400) - objectDiveEase((i - 1) / 400)) * 200);
  }
  const u = clamp01(p / OBJECT_DIVE_PLUNGE);
  const h = 0.004;
  const v = u >= 1 ? 0 : (objectDiveEase(Math.min(1, u + h)) - objectDiveEase(Math.max(0, u - h))) / (Math.min(1, u + h) - Math.max(0, u - h));
  return { m: objectDiveEase(u), speed: Math.max(0, Math.min(1, v / diveSpeedPeak)) };
}

type V3 = [number, number, number];
const v3add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const v3sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const v3mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const v3lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const bezier3 = (a: V3, b: V3, c: V3, d: V3, t: number): V3 => {
  const u = 1 - t;
  return [0, 1, 2].map(i => u * u * u * a[i]! + 3 * u * u * t * b[i]! + 3 * u * t * t * c[i]! + t * t * t * d[i]!) as V3;
};

/**
 * Object dive flight: from high above the set (or from the previous shot's lens) along one cubic Bézier arc that
 * floats, plunges steeply and pulls out level in front of the object, ending sized to it. Pure; exported for tests.
 */
export function objectDivePose(
  p: number,
  focus: { point: V3; size: number; rotY: number },
  o: { portrait: boolean; landscape: boolean; indoor: boolean; subject: V3; shot?: Scene3dSpec["shot"]; from?: Camera3dOptions["diveFrom"]; fovAdjust: number },
): { pos: V3; lookAt: V3; fov: number; roll: number } {
  const { m, speed } = objectDiveTiming(p);
  const f = focus.point;
  const size = Math.max(0.3, focus.size);
  const endFov = 38;
  // Landing distance: the object fills ~70 % of a portrait frame's width (55 % of a landscape frame's height).
  const tanHalf = Math.tan(((endFov + o.fovAdjust) * Math.PI) / 360);
  const fit = o.portrait ? size / (0.7 * 2 * tanHalf * (9 / 16)) : size / (0.55 * 2 * tanHalf);
  const shotK = o.shot === "ECU" ? 0.7 : o.shot === "CU" ? 0.85 : o.shot === "WIDE" ? 1.45 : 1;
  // Small tabletop objects land from higher up, looking down over chair backs and desk edges in front of them.
  const small = clamp01((1.2 - size) / 0.8);
  const d = Math.max(1.1 + small * 0.5, fit * shotK);
  const front: V3 = [Math.sin(focus.rotY), 0, Math.cos(focus.rotY)];
  const el = 0.32 + small * 0.62;
  const E: V3 = v3add(f, v3add(v3mul(front, d * Math.cos(el)), [0, d * Math.sin(el), 0]));
  let S: V3, L0: V3, fov0: number, roll0: number;
  if (o.from) {
    S = o.from.pos as V3;
    L0 = o.from.lookAt as V3;
    fov0 = o.from.fov - o.fovAdjust;
    roll0 = o.from.roll;
  } else {
    // High and off to one side, looking across the set toward the object: an establishing view to dive out of.
    const yaw0 = focus.rotY + 0.5;
    const back = o.indoor ? d * 1.6 + 4.2 : d * 2.2 + 9.5;
    const h = o.indoor ? 3.4 + size * 0.6 : 7.5 + size * 1.4;
    S = [f[0] + Math.sin(yaw0) * back, f[1] + h, f[2] + Math.cos(yaw0) * back];
    L0 = [(f[0] + o.subject[0]) / 2, Math.max(0, f[1] - 0.9), (f[2] + o.subject[2]) / 2];
    fov0 = 54;
    roll0 = 0;
  }
  const span = Math.hypot(...v3sub(E, S)) || 1;
  const toward = v3mul(v3sub(E, S), 1 / span);
  // C1 floats forward (rising first when taking off from an eye-level shot); C2 sits above the landing so the
  // last stretch is a steep plunge that pulls out level in front of the object.
  const C1: V3 = v3add(v3add(S, v3mul(toward, span * 0.22)), [0, o.from ? Math.max(1.2, span * 0.18) : span * 0.05, 0]);
  const C2: V3 = v3add(E, v3add(v3mul(front, d * 0.7), [0, d * 0.9 + span * 0.22, 0]));
  let pos = bezier3(S, C1, C2, E, m);
  // After the plunge the lens keeps creeping in (7 %) so the landing never freezes.
  const creep = 1 - 0.07 * smootherstep((p - 0.5) / 0.5);
  pos = v3add(f, v3mul(v3sub(pos, f), creep));
  pos = [pos[0], Math.max(0.4, pos[1]), pos[2]];
  const aim = smootherstep(clamp01(m / 0.6));
  const lookAt = v3lerp(L0, f, aim);
  // The lens narrows on its own gentle S-curve (softer than the flight) and opens a touch with speed (the rush).
  const lens = smootherstep(clamp01(p / OBJECT_DIVE_PLUNGE));
  const fov = fov0 + (endFov - fov0) * lens + 3 * speed * (1 - m);
  // Bank into the arc's side; it rises and falls with the speed, so it never snaps.
  const side = Math.sign((S[0] - f[0]) * front[2] - (S[2] - f[2]) * front[0]) || 1;
  const roll = roll0 * (1 - m) + 0.05 * speed * side;
  return { pos, lookAt, fov, roll };
}
/**
 * Camera-to-subject distance along a push: the subject grows by `rate` per second (linear in size), from `d0`.
 * Travel = d0 − d0 / (1 + rate × seconds), covered with a steady ease.
 */
function pushDistance(d0: number, p: number, seconds: number, rate: number): number {
  const growth = Math.min(3, 1 + Math.max(0, rate) * Math.max(0, seconds));
  return d0 - (d0 - d0 / growth) * steadyGlide(p);
}
/** Moves held at eye level when `eyeLevel` is set (moves with their own deliberate height are left alone). */
const EYE_LEVEL = new Set<Scene3dSpec["camera"]>([
  "dolly-in", "static", "two-shot", "follow-actor", "chase-actor", "front-follow", "orbit-follow", "side-track",
  "pan-left", "pan-right", "orbit-left", "orbit-right", "arc-push",
]);

/** Exponential speed-ramp arrival: covers ~75% of travel quickly, then smoothly brakes into the hero frame. */
const speedRamp = (p: number) => 1 - Math.pow(1 - clamp01(p), 3.4);

const SHOT_ADJUST: Record<NonNullable<Scene3dSpec["shot"]>, { distScale: number; fovDelta: number }> = {
  ECU: { distScale: 0.58, fovDelta: -10 },
  CU: { distScale: 0.74, fovDelta: -6 },
  MS: { distScale: 0.9, fovDelta: -2 },
  WIDE: { distScale: 1.18, fovDelta: 4 },
  ESTAB: { distScale: 1.65, fovDelta: 6 },
};

/** Shot sizing when framing characters: `size` world units fill `frac` of the frame height. */
const SHOT_FIT: Partial<Record<NonNullable<Scene3dSpec["shot"]>, { size: number; frac: number }>> = {
  MS: { size: 2.7, frac: 0.6 },
  CU: { size: 0.88, frac: 0.32 },
  ECU: { size: 0.88, frac: 0.5 },
};

/** Shot size used when `shot` is unset (wide moves keep their own distance, only fitted). */
const DEFAULT_SHOT: Partial<Record<Scene3dSpec["camera"], NonNullable<Scene3dSpec["shot"]>>> = {
  "dolly-in": "MS", static: "MS", "low-angle-push": "MS", "dutch-push": "MS",
  "orbit-left": "MS", "orbit-right": "MS", "orbit-around": "MS", "orbit-reveal": "MS", "arc-push": "MS",
  "pan-left": "MS", "pan-right": "MS", "follow-actor": "MS", "chase-actor": "MS", "front-follow": "MS", "orbit-follow": "MS", "side-track": "MS",
  "two-shot": "MS", "over-the-shoulder": "MS", "close-up-push": "CU",
  "tilt-up-reveal": "MS", "tilt-down-reveal": "MS", "pedestal-up": "MS", "impact-shake": "MS",
  "whip-pan-right": "MS", "reaction-whip": "MS",
};
/** Moves whose lookAt follows the actors each frame. */
const TRACKING = new Set<Scene3dSpec["camera"]>([
  "follow-actor", "chase-actor", "front-follow", "orbit-follow", "side-track", "close-up-push", "two-shot",
  "dolly-zoom", "crash-zoom", "zoom-out-shock", "reaction-whip",
]);
/** Moves composed off-centre or whipping between two actors on purpose. */
const NO_REAIM = new Set<Scene3dSpec["camera"]>(["over-the-shoulder", "reaction-whip"]);
/** Vertical reveal moves whose lookAt.y delta must survive portrait headroom framing. */
const PRESERVE_VERTICAL = new Set<Scene3dSpec["camera"]>(["tilt-up-reveal", "tilt-down-reveal", "pedestal-up"]);

/** Portrait headroom: head centre at 1/3 from the top of the frame. */
const HEAD_NDC_Y = 1 / 3;
/** Each character's framing box: x ± 0.9 (arms and held props), y 0..2.7. */
const ACTOR_HALF_W = 0.9;
/** Keep 8% of the frame width clear each side. */
const FIT_NDC = 0.92;

/** Handheld phase offset (0..10 s) from a per-scene seed. */
function seedPhase(seed: string | undefined): number {
  if (!seed) return 0;
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) / 4294967295) * 10;
}

/**
 * Framing centre and the camera distance at which every character's box fits the horizontal field of
 * view (8% margin each side) at a conservative 44° vertical FOV.
 */
export function frameSubjects(
  actors: [number, number, number][],
  aspect: number,
  fovDeg = 44,
): { subject: [number, number, number]; minDistance: number } {
  if (actors.length === 0) return { subject: [0, 0, 0], minDistance: 0 };
  const xs = actors.map(a => a[0]);
  const zs = actors.map(a => a[2]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  const halfW = (maxX - minX) / 2 + ACTOR_HALF_W;
  const tanH = Math.tan((fovDeg * Math.PI) / 360) * aspect;
  return {
    subject: [(minX + maxX) / 2, 0, (minZ + maxZ) / 2],
    minDistance: halfW / (FIT_NDC * tanH) + (maxZ - minZ) / 2,
  };
}

/**
 * Deterministic cinematic 3D camera rig with S-curve glide, 20 camera angle presets,
 * lens framing (`shot`), gentle roll banking, and subtle organic handheld breathing.
 */
export function camera3dPose(
  camera: Scene3dSpec["camera"],
  frame: number,
  durationFrames: number,
  _revealAt: number,
  opts: Camera3dOptions = {},
): Camera3dPose {
  const p = durationFrames <= 1 ? 0 : clamp01(frame / (durationFrames - 1));
  const glide = cinemaGlide(p);
  const fps = Math.max(1, opts.fps ?? 30);
  const tSec = frame / fps;
  const landscape = opts.orientation === "landscape";
  const portrait = opts.orientation === "portrait";
  const fovAdjust = landscape ? -6 : portrait ? 4 : 0;
  // In 9:16 portrait, horizontal FOV is narrow; pull back slightly & aim slightly lower so characters sit above captions.
  const portraitDistScale = portrait ? 1.22 : 1.0;
  const portraitLookYOffset = portrait ? -0.32 : 0;

  // Stabilize vertical bob from actor stride so camera never bounces with footsteps.
  const [tx, rawTy, tz] = opts.targetPos ?? [0, 0, 2.2];
  const ty = Math.min(rawTy * 0.2, 0.08);
  const [sx, , sz] = opts.secondaryPos ?? [tx >= 0 ? tx - 3.6 : tx + 3.6, 0, tz - 0.6];

  let pos: [number, number, number];
  let lookAt: [number, number, number];
  let fov = 46;
  let roll = 0;
  const [cx, , cz] = opts.subject ?? [0, 0, -0.5];
  const shotSeconds = Math.max(1, durationFrames - 1) / fps;
  const push = opts.pushRate !== undefined ? (d0: number) => pushDistance(d0, p, shotSeconds, opts.pushRate!) : undefined;
  const deg = Math.PI / 180;
  /** Camera on a circle around the subject: yaw 0 = in front (+z). */
  const around = (yaw: number, r: number, h: number): [number, number, number] => [cx + Math.sin(yaw) * r, h, cz + Math.cos(yaw) * r];

  switch (camera) {
    case "dolly-in":
      pos = [0, 3.05 - glide * 0.15, push !== undefined ? -0.5 + push(15.7) : 15.2 - glide * 3.0];
      lookAt = [0, 2.0, -0.5];
      fov = 46;
      break;
    case "dolly-out":
    case "pull-back-reveal":
      pos = [0, 2.55 + glide * 1.15, 11.0 + glide * 4.8];
      lookAt = [0, 1.95 + glide * 0.2, -0.5];
      fov = 47;
      break;
    case "orbit-left": {
      // Keep orbit within ±16° so flat 2D characters never read paper-thin from the side.
      const a = 0.24 - glide * 0.46;
      pos = around(a, 14.0, 3.15);
      lookAt = [cx, 2.0, cz];
      fov = 46;
      roll = 0.016 * Math.sin(p * Math.PI);
      break;
    }
    case "orbit-right": {
      const a = -0.24 + glide * 0.46;
      pos = around(a, 14.0, 3.15);
      lookAt = [cx, 2.0, cz];
      fov = 46;
      roll = -0.016 * Math.sin(p * Math.PI);
      break;
    }
    case "snap-zoom": {
      // Sharp fast punch-in over first 28% with slight overshoot & settle (great for big numbers like $400K / #120).
      const snap = p < 0.28
        ? smootherstep(p / 0.28) * 1.06
        : 1.06 - 0.06 * smootherstep((p - 0.28) / 0.22);
      pos = [tx * 0.35, 2.55, 14.4 - snap * 4.4];
      lookAt = [tx * 0.5, 1.95, tz * 0.4];
      fov = 46 - snap * 5;
      break;
    }
    case "whip-pan": {
      // Fast eased horizontal whip into the subject over the first 30% of the shot, then gentle settle.
      const whip = smootherstep(Math.min(1, p / 0.32));
      pos = [-3.8 + whip * 3.8 + glide * 0.4, 2.85, 13.6 - glide * 0.8];
      lookAt = [-2.6 + whip * 2.6, 1.95, -0.4];
      fov = 46;
      roll = (1 - whip) * -0.04;
      break;
    }
    case "whip-pan-right": {
      // Fast eased horizontal whip from the right into the subject over the first 32% of the shot, then gentle settle.
      const whip = smootherstep(Math.min(1, p / 0.32));
      pos = [3.8 - whip * 3.8 - glide * 0.4, 2.85, 13.6 - glide * 0.8];
      lookAt = [2.6 - whip * 2.6, 1.95, -0.4];
      fov = 46;
      roll = (1 - whip) * 0.04;
      break;
    }
    case "reaction-whip": {
      // Holds on target actor, then rapidly whips across to the secondary actor mid-shot for a punchline or reaction.
      const w = p < 0.38 ? 0 : smootherstep((p - 0.38) / 0.24);
      const lx = tx + (sx - tx) * w;
      const lz = tz + (sz - tz) * w;
      const dir = sx >= tx ? 1 : -1;
      pos = [lx * 0.85, 2.6, Math.max(tz, sz) + 10.6 - w * 0.8];
      lookAt = [lx, 1.95, lz];
      fov = 44;
      roll = Math.sin(w * Math.PI) * 0.038 * dir;
      break;
    }
    case "dolly-zoom": {
      // Hitchcock / Vertigo zoom: dollies back while narrowing FOV so the subject holds scale while the background warps.
      pos = [tx, ty + 2.35, tz + 7.2 + glide * 8.6];
      lookAt = [tx, ty + 1.95, tz];
      fov = 62 - glide * 34;
      break;
    }
    case "crash-zoom": {
      // Holds wide for a beat, then snaps aggressively into an ECU on the target's face with a tiny settle.
      const zP = p < 0.32
        ? 0
        : p < 0.56
          ? smootherstep((p - 0.32) / 0.24) * 1.07
          : 1.07 - 0.07 * smootherstep((p - 0.56) / 0.18);
      pos = [tx * (0.2 + 0.8 * zP), ty + 2.6 - zP * 0.25, tz + 13.8 - zP * 7.2];
      lookAt = [tx * (0.25 + 0.75 * zP), ty + 1.95 + zP * 0.25, tz];
      fov = 48 - zP * 14;
      break;
    }
    case "zoom-out-shock": {
      // Starts tight on the target's face, then rapidly snaps wide to reveal the surrounding chaos or context.
      const oP = p < 0.25 ? 0 : smootherstep((p - 0.25) / 0.3);
      pos = [tx * (1 - oP * 0.7), ty + 2.35 + oP * 0.85, tz + 6.8 + oP * 8.6];
      lookAt = [tx * (1 - oP * 0.7), ty + 2.15 - oP * 0.2, tz * (1 - oP * 0.6)];
      fov = 34 + oP * 16;
      break;
    }
    case "impact-shake": {
      // Sharp, decaying camera jolt on impact (gavel slams, explosions, earthquakes, shock beats).
      const decay = p < 0.55 ? Math.exp(-p * 7.5) : 0;
      const shakeX = (Math.sin(tSec * 48) * 0.32 + Math.cos(tSec * 73) * 0.18) * decay;
      const shakeY = (Math.cos(tSec * 57) * 0.24 + Math.sin(tSec * 89) * 0.14) * decay;
      pos = [shakeX, 2.7 + shakeY, 13.4 - glide * 1.4];
      lookAt = [shakeX * 0.35, 1.95 + shakeY * 0.35, -0.5];
      fov = 46 - decay * 3;
      roll = Math.sin(tSec * 53 + 0.4) * 0.048 * decay;
      break;
    }
    case "tilt-up-reveal":
      // Starts low (feet/ground/object) and smoothly tilts up to the character's face or monument.
      pos = [0, 2.0 + glide * 0.45, 13.6 - glide * 1.4];
      lookAt = [0, 0.65 + glide * 2.0, -0.5];
      fov = 46;
      break;
    case "tilt-down-reveal":
      // Starts high (sky/ceiling/tower) and tilts smoothly down to reveal the characters below.
      pos = [0, 3.3 - glide * 0.5, 13.8 - glide * 1.2];
      lookAt = [0, 4.4 - glide * 2.5, -0.5];
      fov = 47;
      break;
    case "crane-down":
      // Descends from high above into eye-level framing (inverse of crane-up).
      pos = [-0.6 + glide * 1.2, 6.6 - glide * 4.4, 15.6 - glide * 2.2];
      lookAt = [0, 1.85, -0.5];
      fov = 46;
      break;
    case "pedestal-up": {
      // Vertical elevator rise keeping the lens level (both camera and lookAt rise together).
      const lift = glide * 3.0;
      pos = [0, 1.4 + lift, 13.2];
      lookAt = [0, 1.3 + lift, -0.5];
      fov = 46;
      break;
    }
    case "orbit-around":
      pos = around((50 - glide * 100) * deg, 11, 3);
      lookAt = [cx, 2.0, cz];
      fov = 46;
      roll = 0.012 * Math.sin(p * Math.PI * 2);
      break;
    case "orbit-reveal":
      pos = around((150 - glide * 160) * deg, 11, 1.6 + glide * 2.6);
      lookAt = [cx, 2.0, cz];
      fov = 46;
      roll = -0.012 * Math.sin(p * Math.PI);
      break;
    case "arc-push":
      pos = around((20 - glide * 40) * deg, 13 - glide * 5, 3.0 - glide * 0.5);
      lookAt = [cx, 2.0, cz];
      fov = 44;
      break;
    case "raking-bow": {
      // Dramatic 3/4 bow-quarter low angle (54° → 34° diagonal) sweeping inward across the prow/deck — eliminates flat broadside staging.
      const g = cinemaGlide(p);
      const [ax, ay, az] = opts.targetPos ?? opts.subject ?? [cx, 0, cz];
      const ang = (54 - g * 20) * deg;
      const rad = 11.8 - g * 3.4;
      pos = [ax + Math.sin(ang) * rad, ay + 1.55 + g * 0.85, az + Math.cos(ang) * rad];
      lookAt = [ax - 1.2 * (1 - g), ay + 2.15, az - 0.8];
      fov = 44 - g * 4;
      roll = -0.016 * Math.sin(p * Math.PI);
      break;
    }
    case "diagonal-sweep": {
      // Sweeping diagonal cinema crane (-52° → +22°) with elevation dip for deep parallax across fleets, armies, or architecture.
      const g = cinemaGlide(p);
      const [ax, ay, az] = opts.targetPos ?? opts.subject ?? [cx, 0, cz];
      const ang = (-52 + g * 74) * deg;
      const rad = 14.5 - g * 3.5;
      pos = [ax + Math.sin(ang) * rad, ay + 7.2 - g * 3.2, az + Math.cos(ang) * rad];
      lookAt = [ax, ay + 1.9, az - 1.4];
      fov = 47 - g * 3;
      roll = 0.018 * Math.sin(p * Math.PI);
      break;
    }
    case "deck-tracking": {
      // Longitudinal 3/4 deck/action track (64° → 46° quarter angle looking down the length of the ship/action toward the opponent ahead).
      const g = cinemaGlide(p);
      const [ax, ay, az] = opts.targetPos ?? opts.subject ?? [cx, 0, cz];
      const ang = (-64 + g * 18) * deg;
      const rad = 8.4 - g * 1.9;
      pos = [ax + Math.sin(ang) * rad, ay + 2.35 + g * 0.45, az + Math.cos(ang) * rad];
      lookAt = [ax + 2.4, ay + 1.9, az - 1.8];
      fov = 43 - g * 3;
      break;
    }
    case "spiral-crane":
      pos = around((-60 + glide * 120) * deg, 9 + glide * 3, 1.4 + glide * 6.1);
      lookAt = [cx, 1.9 - glide * 0.7, cz];
      fov = 48;
      break;
    case "fly-over":
      pos = [-3.0 + glide * 6.0, 7.4 - glide * 1.6, 14.8 - glide * 2.4];
      lookAt = [0, 1.65, -0.8];
      fov = 48;
      roll = -0.022 * Math.sin(p * Math.PI);
      break;
    case "drone-pull-away":
      // Classic "dronie": climbs backward and upward from medium-high into a wide high-altitude aerial reveal.
      pos = [cx - 1.0 + glide * 2.0, 4.8 + glide * 10.7, cz + 11.5 + glide * 11.5];
      lookAt = [cx, 1.8 - glide * 0.7, cz];
      fov = 48 + glide * 6;
      roll = -0.012 * Math.sin(p * Math.PI);
      break;
    case "drone-orbit":
      // High-altitude circular aerial orbit looking down ~40° over the scene with gentle banking.
      pos = around((-55 + glide * 110) * deg, 16.5, 12.8 + Math.sin(p * Math.PI) * 1.2);
      lookAt = [cx, 1.0, cz];
      fov = 50;
      roll = -0.02 * Math.sin(p * Math.PI);
      break;
    case "drone-glide":
      // High sweeping aerial glide across terrain/rooftops toward the scene with smooth drone banking.
      pos = [cx - 7.5 + glide * 13.5, 13.8 - glide * 3.0, cz + 17.5 - glide * 6.0];
      lookAt = [cx - 1.5 + glide * 2.5, 1.2, cz - 1.0 + glide * 1.0];
      fov = 52;
      roll = -0.025 * Math.sin(p * Math.PI);
      break;
    case "drone-reveal":
      // Starts high looking out toward the horizon/skyline, then smoothly tilts down and descends onto the scene.
      pos = [cx + 1.5 - glide * 2.5, 16.5 - glide * 6.0, cz + 15.5 - glide * 4.0];
      lookAt = [cx, 5.5 - glide * 4.3, cz];
      fov = 52 - glide * 4;
      roll = 0.014 * Math.sin(p * Math.PI);
      break;
    case "aerial-dive": {
      // Fast cinematic POV dive from an airborne focusSetPiece (airplane/helicopter/bird) down onto the target actor:
      // plunges exponentially in the first 42% of the shot, then settles into a smooth hero push-in.
      const u = clamp01(p / 0.42);
      const dive = u === 0 ? 0 : u === 1 ? 1 : u < 0.5 ? Math.pow(2, 12 * u - 6) / 2 : (2 - Math.pow(2, -12 * u + 6)) / 2;
      const settle = clamp01((p - 0.42) / 0.58);
      const startX = opts?.focusPoint ? opts.focusPoint[0] - 0.6 : tx - 2.4;
      const startY = opts?.focusPoint ? opts.focusPoint[1] + 1.2 : ty + 12.2;
      const startZ = opts?.focusPoint ? opts.focusPoint[2] + 3.2 : tz + 14.5;
      const endX = tx;
      const endY = ty + 2.35 - settle * 0.15;
      const endZ = tz + 7.2 - settle * 1.1;
      pos = [
        startX + (endX - startX) * dive,
        startY + (endY - startY) * dive,
        startZ + (endZ - startZ) * dive,
      ];
      lookAt = [tx, ty + 1.45, tz];
      fov = 60 - dive * 14 - settle * 1.5;
      roll = u < 1 ? 0.042 * Math.sin(u * Math.PI) : 0;
      break;
    }
    case "low-angle-push":
      pos = [0, 1.48, push !== undefined ? -0.5 + push(14.3) : 13.8 - glide * 2.6];
      lookAt = [0, 2.55, -0.5];
      fov = 46;
      break;
    case "high-angle":
      pos = [0.6 - glide * 1.2, 6.4 - glide * 0.5, 12.8 - glide * 1.6];
      lookAt = [0, 1.6, 0.2];
      fov = 47;
      break;
    case "birds-eye":
      pos = [-0.8 + glide * 1.6, 12.4 - glide * 1.2, 5.8 - glide * 1.4];
      lookAt = [0, 0.6, 0.2];
      fov = 50;
      break;
    case "crane-up":
      pos = [0.6 - glide * 1.2, 2.0 + glide * 4.4, 13.8 + glide * 1.8];
      lookAt = [0, 1.85, -0.5];
      fov = 46;
      break;
    case "follow-actor":
      pos = [tx + 3.0 - glide * 1.4, ty + 2.95, tz + 10.4 - glide * 1.0];
      lookAt = [tx, ty + 1.85, tz];
      fov = 44;
      break;
    case "chase-actor":
      pos = [tx - 1.1 + glide * 2.0, ty + 3.3, tz + 8.8 - glide * 1.1];
      lookAt = [tx, ty + 1.85, tz - 1.6];
      fov = 48;
      break;
    case "front-follow": {
      // Hero lead camera flying ahead of the moving/airborne actor, looking straight back at their face.
      const lead = opts.facingSign ?? 1;
      pos = [tx + lead * (5.6 - glide * 0.9), ty + 1.95 + glide * 0.15, tz + 3.1 - glide * 0.5];
      lookAt = [tx, ty + 1.85, tz];
      fov = 40 - glide * 2.5;
      roll = -lead * 0.014 * Math.sin(p * Math.PI);
      break;
    }
    case "orbit-follow": {
      // Silky-smooth orbital camera tracking a moving/flying actor: glides from side-3/4 across their front face into a heroic fly-past.
      const lead = opts.facingSign ?? 1;
      const g = cinemaGlide(p);
      const ang = lead * (-0.32 + g * 1.75); // ~-18° -> +82° smooth orbit around moving subject
      const rad = 7.6 - g * 2.1;
      pos = [tx + Math.sin(ang) * rad, ty + 2.0 + Math.sin(g * Math.PI) * 0.55, tz + Math.cos(ang) * rad];
      lookAt = [tx, ty + 1.85, tz];
      fov = 43 - g * 3.5;
      roll = -lead * 0.02 * Math.sin(g * Math.PI);
      break;
    }
    case "over-the-shoulder": {
      const side = sx >= tx ? -1 : 1;
      pos = [tx + side * 2.8, ty + 2.75, tz + 6.8 - glide * 0.8];
      lookAt = [sx * 0.65 + tx * 0.35, 1.85, sz * 0.65 + (tz - 1.5) * 0.35];
      fov = 44;
      break;
    }
    case "side-track":
      pos = [tx - 3.0 + glide * 5.6, ty + 2.7, tz + 10.6];
      lookAt = [tx - 0.4 + glide * 0.8, ty + 1.8, tz];
      fov = 46;
      roll = -0.012 * Math.sin(p * Math.PI);
      break;
    case "dutch-push":
      pos = [-0.4 + glide * 0.4, 2.6, 14.8 - glide * 2.2];
      lookAt = [0, 1.95, -0.2];
      fov = 46;
      roll = -0.075 - glide * 0.02;
      break;
    case "pan-left":
      pos = [0.5, 2.95, 14.2];
      lookAt = [2.2 - glide * 4.4, 1.9, -0.5];
      fov = 46;
      break;
    case "pan-right":
      pos = [-0.5, 2.95, 14.2];
      lookAt = [-2.2 + glide * 4.4, 1.9, -0.5];
      fov = 46;
      break;
    case "close-up-push":
      pos = [tx + 0.3 - glide * 0.3, ty + 2.35, tz + (push !== undefined ? push(8.8) : 8.8 - glide * 1.4)];
      lookAt = [tx, ty + 1.95, tz];
      fov = 40;
      break;
    case "two-shot": {
      const mx = (tx + sx) * 0.5;
      const mz = (tz + sz) * 0.5;
      pos = [mx - 0.5 + glide * 1.0, 2.8, mz + 12.6 - glide * 1.1];
      lookAt = [mx, 1.9, mz];
      fov = 46;
      break;
    }
    case "pov": {
      // From the follow character's eyes, nudged toward the other character so the lens is in front of the head.
      const [px, , pz] = opts.targetPos ?? [0, 0, 2.2];
      const dx = sx - px;
      const dz = sz - pz;
      const len = Math.hypot(dx, dz) || 1;
      pos = [px + (dx / len) * 0.3, EYE_HEIGHT, pz + (dz / len) * 0.3];
      lookAt = [sx, 2.1 - glide * 0.1, sz];
      fov = 52;
      break;
    }
    case "top-down": {
      const [px, , pz] = opts.targetPos ?? [0, 0, 0];
      pos = [px, 11.5 - glide * 1.5, pz + 0.01];
      lookAt = [px, 0, pz];
      fov = 50;
      break;
    }
    case "foreground-ots": {
      // Near character (secondary) large in the foreground on one side; subject (target) far behind.
      const [px, , pz] = opts.targetPos ?? [0, 0, 0];
      let dx = sx - px;
      let dz = sz - pz;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      const side = sx >= px ? 1 : -1;
      pos = [sx + dx * 1.6 + -dz * 0.7 * side, 2.3, sz + dz * 1.6 + dx * 0.7 * side];
      lookAt = [px, 1.9, pz];
      fov = 44 - glide * 2;
      break;
    }
    case "prop-ecu": {
      const f = opts.focusPoint ?? [0, 1, 0];
      const dist = Math.max(1.1, (opts.focusSize ?? 0.3) * 1.2);
      const ry = opts.focusRotY ?? 0;
      const d = dist * (1 - glide * 0.06);
      const horiz = opts.focusFlatTopDown ? 0.42 : 0.97;
      const elev = opts.focusFlatTopDown ? 0.9 : 0.24;
      pos = [f[0] + Math.sin(ry) * d * horiz, f[1] + d * elev, f[2] + Math.cos(ry) * d * horiz];
      lookAt = f;
      fov = 30;
      break;
    }
    case "ground-skim": {
      // Ultra-low rail/floor-skimming dolly inches off the ground looking straight into a hero prop or actor.
      const f = opts.focusPoint ?? (opts.targetPos ? [opts.targetPos[0], 0.38, opts.targetPos[2]] : [0, 0.38, -1.5]);
      const ry = opts.focusRotY ?? 0;
      const dist = (portrait ? 7.6 : 6.4) - glide * 3.6;
      const camY = Math.max(0.32, Math.min(0.68, f[1] * 0.72));
      pos = [f[0] + Math.sin(ry) * dist, camY, f[2] + Math.cos(ry) * dist];
      lookAt = [f[0], Math.max(0.3, f[1]), f[2]];
      fov = 50 - glide * 4;
      roll = Math.sin(p * Math.PI) * 0.015;
      break;
    }
    case "macro-prop-orbit": {
      // Aspect-aware hero-object orbit around a named setPiece (coin, codex lectern, calendar tablet, sundial).
      const f = opts.focusPoint ?? [0, 1.0, 0];
      const fitMult = portrait ? 2.65 : 1.75;
      const baseDist = Math.max(2.6, (opts.focusSize ?? 0.9) * fitMult);
      const d = baseDist * (1.06 - glide * 0.14);
      const yaw = (opts.focusRotY ?? 0) - 0.32 + glide * 0.64;
      const camY = Math.max(0.65, f[1] + baseDist * 0.22);
      pos = [f[0] + Math.sin(yaw) * d, camY, f[2] + Math.cos(yaw) * d];
      lookAt = f;
      fov = 40;
      roll = 0.014 * Math.sin(p * Math.PI);
      break;
    }
    case "follow-projectile": {
      // Cinematic war-film projectile chase cam riding alongside/behind a flying arrow, bullet, or cannonball.
      const f = opts.focusPoint ?? [0, 1.4, 0];
      const ry = opts.focusRotY ?? 0;
      const trailDist = portrait ? 2.6 : 2.1;
      const sideDist = portrait ? 1.55 : 1.35;
      const fx = Math.sin(ry);
      const fz = Math.cos(ry);
      // Right perpendicular to velocity tangent
      const rx = fz;
      const rz = -fx;
      pos = [
        f[0] - fx * trailDist + rx * sideDist,
        Math.max(0.45, f[1] + 0.55),
        f[2] - fz * trailDist + rz * sideDist,
      ];
      lookAt = [f[0] + fx * 1.1, Math.max(0.25, f[1] - 0.05), f[2] + fz * 1.1];
      fov = 48 - glide * 4;
      roll = -0.05 * Math.sin(p * Math.PI);
      break;
    }
    case "projectile-track": {
      // Tight high-speed side/front chase cam locked to a moving setPiece (bullet-cam, rolling bomb, burning fuse).
      const f = opts.focusPoint ?? [0, 0.9, 0];
      const ry = opts.focusRotY ?? 0;
      const dist = Math.max(1.8, (opts.focusSize ?? 0.7) * (portrait ? 2.4 : 1.75));
      const sideAngle = ry + 0.58 - glide * 0.32;
      const camY = Math.max(0.35, f[1] + 0.28 - glide * 0.12);
      pos = [f[0] + Math.sin(sideAngle) * dist, camY, f[2] + Math.cos(sideAngle) * dist];
      lookAt = [f[0] + Math.sin(ry) * 0.35, f[1], f[2] + Math.cos(ry) * 0.35];
      fov = 52 - glide * 4;
      roll = -0.045 * Math.sin(p * Math.PI);
      break;
    }
    case "sky-climb-follow": {
      // Vertical launch-to-apogee chase cam: starts low beside the mortar, rises seamlessly with the ascending
      // setPiece while sweeping yaw and pitching slightly down so the receding ground & skyline show below.
      const f = opts.focusPoint ?? [0, 1.4 + glide * 14, 0];
      const fitMult = portrait ? 2.45 : 1.75;
      const baseDist = Math.max(2.35, (opts.focusSize ?? 0.95) * fitMult);
      const climbT = clamp01((f[1] - 1.2) / 14);
      const yaw = (opts.focusRotY ?? 0) - 0.30 + glide * 0.62;
      const d = baseDist * (1.12 - glide * 0.14);
      const camY = Math.max(0.55, f[1] - 0.28 * (1 - climbT) + 0.62 * climbT);
      pos = [f[0] + Math.sin(yaw) * d, camY, f[2] + Math.cos(yaw) * d];
      lookAt = [f[0], f[1] - 0.18 * climbT, f[2]];
      fov = 48 - glide * 5;
      roll = -0.028 * Math.sin(p * Math.PI);
      break;
    }
    case "object-dive": {
      // Dive to the story's object (a named setPiece / dressing item), or onto the followTarget without one.
      const focus = opts.focusPoint
        ? { point: opts.focusPoint, size: opts.focusSize ?? 1, rotY: opts.focusRotY ?? 0 }
        : { point: [tx, ty + 1.7, tz] as [number, number, number], size: 2.6, rotY: 0 };
      const dv = objectDivePose(p, focus, {
        portrait, landscape, indoor: opts.backWallZ !== undefined, subject: [cx, 0, cz], shot: opts.shot, fovAdjust,
        ...(opts.diveFrom ? { from: opts.diveFrom } : {}),
      });
      pos = dv.pos;
      lookAt = dv.lookAt;
      fov = dv.fov;
      roll = dv.roll;
      break;
    }
    case "top-down-plunge": {
      // Pure overhead vertical drop straight down onto a desk, map, bed (`sleeping`), or floor subject.
      const indoor = opts.backWallZ !== undefined;
      const [fx, fy, fz] = opts.focusPoint ?? [tx, ty + 0.55, tz];
      const { m } = objectDiveTiming(p);
      const tail = p > OBJECT_DIVE_PLUNGE ? (p - OBJECT_DIVE_PLUNGE) / (1 - OBJECT_DIVE_PLUNGE) : 0;
      const startY = fy + (indoor ? 6.8 : 13.4);
      const endY = fy + (portrait ? 3.3 : 2.65) - tail * 0.22;
      // Keep a tiny +Z offset so the overhead lookAt up-vector stays rock-solid with zero gimbal flip.
      const zOff = 0.65 - m * 0.25;
      pos = [fx, startY + (endY - startY) * m, fz + zOff];
      lookAt = [fx, fy, fz];
      fov = 54 - m * 10 - tail * 1.2;
      roll = 0;
      break;
    }
    case "corkscrew-dive": {
      // Banked spiraling plunge down onto a dramatic reveal or impact beat.
      const indoor = opts.backWallZ !== undefined;
      const [fx, fy, fz] = opts.focusPoint ?? [tx, ty + 1.65, tz];
      const { m, speed } = objectDiveTiming(p);
      const tail = p > OBJECT_DIVE_PLUNGE ? (p - OBJECT_DIVE_PLUNGE) / (1 - OBJECT_DIVE_PLUNGE) : 0;
      const startR = indoor ? 8.8 : 13.2;
      const endR = (portrait ? 5.6 : 4.6) - tail * 0.35;
      const startY = fy + (indoor ? 5.2 : 9.6);
      const endY = fy + 0.55;
      const angle = -Math.PI * 1.15 * (1 - m) + tail * 0.14;
      const r = startR + (endR - startR) * m;
      pos = [
        fx + Math.sin(angle) * r,
        startY + (endY - startY) * m,
        fz + Math.cos(angle) * r,
      ];
      lookAt = [fx, fy, fz];
      fov = 58 - m * 13 - tail * 1.5;
      roll = 0.14 * speed;
      break;
    }
    case "dive-past": {
      // Sweeping fly-by dive toward the foreground subject that banks cleanly past them to reveal what lies behind.
      const indoor = opts.backWallZ !== undefined;
      const [fx, fy, fz] = opts.focusPoint ?? [tx, ty + 1.6, tz];
      const g = cinemaGlide(p);
      const past = smootherstep(clamp01((p - 0.38) / 0.62));
      const startY = fy + (indoor ? 4.4 : 7.6);
      const passX = fx + 2.45;
      const startX = fx - 4.6;
      const startZ = fz + (indoor ? 9.5 : 13.8);
      const endZ = fz - (indoor ? 2.4 : 4.2);
      // Cubic Bézier-like lateral swoop: curves cleanly around the subject's flank without clipping through them.
      const flank = Math.sin(g * Math.PI) * 1.85;
      pos = [
        startX + (passX - startX) * g + flank,
        startY + (fy + 0.45 - startY) * smootherstep(clamp01(p / 0.72)),
        startZ + (endZ - startZ) * g,
      ];
      // Gaze locks onto the subject during the plunge, then hands off smoothly to the background reveal behind them.
      lookAt = [
        fx + past * 0.6,
        fy + 0.15 - past * 0.1,
        fz - past * (indoor ? 5.2 : 8.5),
      ];
      fov = 56 - Math.sin(p * Math.PI) * 7 - past * 2;
      roll = -0.085 * Math.sin(p * Math.PI);
      break;
    }
    case "fly-in-arrive": {
      // Speed-ramped aerial rush that accelerates across the scene and smoothly brakes into hero MS framing.
      const ramp = speedRamp(p);
      const [ax, , az] = opts.targetPos ?? opts.subject ?? [0, 0, 0];
      pos = [ax - 1.2 * (1 - ramp), 6.4 - ramp * 3.85, az + 24.0 - ramp * 16.2];
      lookAt = [ax, 1.45 + ramp * 0.55, az];
      fov = 56 - ramp * 12;
      roll = (1 - ramp) * -0.028;
      break;
    }
    case "window-push-through": {
      // Pushes smoothly from exterior framing straight through an opening/window into an interior hero close-up.
      const push = 0.25 * clamp01(p) + 0.75 * smootherstep(p);
      const [ax, , az] = opts.targetPos ?? opts.subject ?? [0, 0, 0];
      pos = [ax, 2.25 - push * 0.2, az + 8.5 - push * 5.4];
      lookAt = [ax, 1.95, az];
      fov = 48 - push * 8;
      break;
    }
    case "abyss-tilt-down": {
      // Holds on a perched/elevated subject, then tilts steeply downward to reveal vertical depth below.
      const tilt = p < 0.35 ? 0 : smootherstep((p - 0.35) / 0.65);
      const [ax, , az] = opts.targetPos ?? opts.subject ?? [0, 0, 0];
      pos = [ax + 2.2 - tilt * 0.8, 3.2 + tilt * 1.4, az + 5.8 - tilt * 2.2];
      lookAt = [ax, 2.0 - tilt * 6.5, az - tilt * 2.5];
      fov = 48 + tilt * 6;
      break;
    }
    case "fly-between": {
      // Reference "one-take" flight: lift off the subject, arc high over the set, land framing the destination.
      const [fx, fz] = opts.flyTo ?? [cx + 8, cz - 6];
      const g = cinemaGlide(p);
      const arc = Math.sin(p * Math.PI);
      const bx = cx + (fx - cx) * g;
      const bz = cz + (fz - cz) * g;
      pos = [bx, 3.0 + arc * 6.5, bz + 10.5 + arc * 3.0];
      // Look slightly ahead along the path so the move reads as travelling, not panning.
      const lead = Math.min(1, g + 0.12);
      lookAt = [cx + (fx - cx) * lead, 1.9 - arc * 0.6, cz + (fz - cz) * lead];
      fov = 48 + arc * 6;
      roll = -0.03 * arc * Math.sign(fx - cx || 1);
      break;
    }
    case "rack-focus": {
      // Holds a composed foreground/background two-layer frame while DoF focus pulls from primary to secondary subject.
      const [ax, ay, az] = opts.targetPos ?? [cx - 0.9, 0, cz + 0.8];
      const [bx, by, bz] = opts.secondaryPos ?? [cx + 1.1, 0, cz - 2.6];
      const midX = ax * 0.45 + bx * 0.55;
      const midZ = az * 0.45 + bz * 0.55;
      const drift = cinemaGlide(p);
      pos = [ax - 1.35 + drift * 0.25, Math.max(ay, by) + 1.85, Math.max(az, bz) + 5.2 - drift * 0.25];
      lookAt = [midX, Math.max(ay, by) + 1.85, midZ];
      fov = 40;
      break;
    }
    case "hero-reveal": {
      // Starts low on hands/object and glides smoothly upward while pushing in onto the hero's face.
      const g = cinemaGlide(p);
      const [ax, ay, az] = opts.targetPos ?? opts.subject ?? [cx, 0, cz];
      const faceY = opts.headY ?? (ay + 2.05);
      pos = [ax + 0.65 * (1 - g), ay + 0.85 + g * (faceY - ay - 0.95), az + 6.8 - g * 1.15];
      lookAt = [ax, ay + 1.0 + g * (faceY - ay - 1.0), az];
      fov = 46 - g * 5;
      break;
    }
    case "dolly-arc-settle": {
      // Prestige-documentary gentle ~20° horizontal arc + steady push-in with feathered settle.
      const g = cinemaGlide(p);
      const peak = Math.sin(p * Math.PI);
      const [ax, ay, az] = opts.targetPos ?? opts.subject ?? [cx, 0, cz];
      const ang = -0.18 + g * 0.36;
      const rad = 7.4 - g * 1.65;
      pos = [ax + Math.sin(ang) * rad, ay + 2.05 - g * 0.1, az + Math.cos(ang) * rad];
      lookAt = [ax, ay + 1.9, az];
      fov = 45 - g * 3 + peak * 0.9;
      roll = -0.015 * peak;
      break;
    }
    case "whip-push-in": {
      // Rapid accordion push-in over the first ~42% of the shot with easeOutBack settle, clamped safely away from the subject.
      const u = clamp01(p / 0.42);
      const c1 = 1.35;
      const c3 = c1 + 1;
      const back = 1 + c3 * (u - 1) ** 3 + c1 * (u - 1) ** 2;
      const k = Math.min(1.06, Math.max(0, back));
      const hasActorTarget = opts.targetPos !== undefined || opts.headY !== undefined;
      const [ax, ay, az] = opts.targetPos ?? opts.focusPoint ?? opts.subject ?? [cx, 0, cz];
      const targetY = opts.headY !== undefined ? opts.headY - 0.18 : hasActorTarget ? ay + 1.85 : opts.focusPoint ? ay : ay + 1.85;
      const startZ = az + 11.4;
      const endZ = az + (opts.focusPoint && !hasActorTarget ? Math.max(2.6, (opts.focusSize ?? 1) * 2.3) : 4.9);
      const z = Math.max(az + 2.4, startZ + (endZ - startZ) * k);
      pos = [ax + (1 - clamp01(u)) * 0.45, targetY + 0.35 * (1 - clamp01(u)), z];
      lookAt = [ax, targetY, az];
      fov = Math.max(32, 50 - k * 11);
      roll = -0.018 * Math.sin(u * Math.PI);
      break;
    }
    case "whip-pull-out": {
      // Smooth continuous accordion pull-out from tight framing back to an establishing wide frame (supports high-altitude focusSetPiece bursts).
      const u = clamp01(p);
      const k = u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
      const hasActorTarget = opts.targetPos !== undefined || opts.headY !== undefined;
      const [ax, ay, az] = opts.targetPos ?? opts.focusPoint ?? opts.subject ?? [cx, 0, cz];
      const targetY = opts.headY !== undefined ? opts.headY - 0.18 : hasActorTarget ? ay + 1.85 : opts.focusPoint ? ay : ay + 1.85;
      const pullBack = opts.focusPoint && !hasActorTarget ? 10.6 : 7.8;
      const startBack = opts.focusPoint && !hasActorTarget ? Math.max(3.2, (opts.focusSize ?? 1) * 2.2) : 5.0;
      pos = [ax - k * 0.4, targetY + k * (opts.focusPoint && !hasActorTarget ? 0.55 : 1.15), az + startBack + k * pullBack];
      lookAt = [ax, targetY + k * (opts.focusPoint && !hasActorTarget ? -0.15 : 0.15), az];
      fov = 39 + k * (opts.focusPoint && !hasActorTarget ? 14 : 11);
      roll = 0.014 * Math.sin(u * Math.PI);
      break;
    }
    case "portal-push-through": {
      // Monotonic forward push physically through a doorway / portal-doors plane.
      const u = clamp01(p);
      const push = 0.2 * u + 0.8 * (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
      const [ax, ay, az] = opts.focusPoint ?? opts.targetPos ?? opts.subject ?? [cx, 0, cz];
      const doorY = ay + 2.05;
      pos = [ax, doorY + 0.25 * (1 - push), az + 9.2 - push * 11.6];
      lookAt = [ax, doorY - 0.05, az - 4.5 - push * 3.5];
      fov = 48 - push * 7;
      break;
    }
    case "focus-shift": {
      // Smoothly transfers camera focus & DoF across a scene or wide battlefield from targetPos -> secondaryPos.
      const [ax, ay, az] = opts.targetPos ?? opts.subject ?? [cx - 6, 0, cz];
      const [bx, by, bz] = opts.secondaryPos ?? [cx + 6, 0, cz];
      const g = cinemaGlide(p);
      const arc = Math.sin(p * Math.PI);
      const dist = Math.hypot(bx - ax, bz - az);
      const lx = ax + (bx - ax) * g;
      const ly = ay + (by - ay) * g + 1.85;
      const lz = az + (bz - az) * g;
      const baseBack = opts.orientation === "portrait" ? 8.6 : 7.0;
      const midLift = Math.min(6.5, dist * 0.14) * arc;
      const midBack = Math.min(6.0, dist * 0.14) * arc;
      pos = [lx, ly + 0.45 + midLift, lz + baseBack + midBack];
      lookAt = [lx, ly, lz];
      fov = 45 + arc * Math.min(8, dist * 0.2);
      roll = -0.028 * arc * Math.sign(bx - ax || 1);
      break;
    }
    case "static":
    default:
      pos = [0, 3.0, 14.2];
      lookAt = [0, 2.0, -0.5];
      fov = 46;
      break;
  }

  // Apply portrait framing pullback + optional cinematic shot framing scale along the view ray.
  const exact = EXACT_CAMERAS.has(camera);
  const aerial = AERIAL_CAMERAS.has(camera);
  // Low camera: eye-level moves sit at chest height and look slightly up at the characters.
  if (opts.eyeLevel !== undefined && EYE_LEVEL.has(camera) && pos[1] > opts.eyeLevel) pos = [pos[0], opts.eyeLevel, pos[2]];
  // Wider lens on outdoor character shots only (indoor rooms keep a normal, flatter focal length).
  const indoor = opts.backWallZ !== undefined;
  if (opts.fovWiden && !exact && !aerial && !indoor) fov += opts.fovWiden;
  const shotAdj = opts.shot && !exact ? SHOT_ADJUST[opts.shot] : { distScale: 1, fovDelta: 0 };
  const combinedDist = exact ? 1 : portraitDistScale * shotAdj.distScale;
  if (portraitLookYOffset !== 0 && !aerial && !exact) {
    lookAt = [lookAt[0], Math.max(0.4, lookAt[1] + portraitLookYOffset), lookAt[2]];
  }
  if (combinedDist !== 1) {
    const vx = pos[0] - lookAt[0];
    const vy = pos[1] - lookAt[1];
    const vz = pos[2] - lookAt[2];
    pos = [
      lookAt[0] + vx * combinedDist,
      Math.max(0.9, lookAt[1] + vy * combinedDist),
      lookAt[2] + vz * combinedDist,
    ];
  }
  fov += shotAdj.fovDelta;

  // Character-aware framing: fit the characters, size the shot to them, and put heads on the upper third.
  const framed = !exact && !aerial && opts.minDistance !== undefined && opts.minDistance > 0;
  if (framed) {
    const vfov = Math.max(24, Math.min(72, fov + fovAdjust)) * (Math.PI / 180);
    const tanV = Math.tan(vfov / 2);
    // Reference path: the same move without framing, at mid-scene. One constant scale/offset keeps the move's motion.
    const ref = camera3dPose(camera, Math.round((durationFrames - 1) / 2), durationFrames, _revealAt, {
      ...opts, minDistance: undefined, handheld: 0, backWallZ: undefined, facingSign: 0,
    });
    const refLen = Math.hypot(ref.pos[0] - ref.lookAt[0], ref.pos[1] - ref.lookAt[1], ref.pos[2] - ref.lookAt[2]) || 1;
    const sizeKey = opts.shot ?? DEFAULT_SHOT[camera];
    const fitFrac = sizeKey ? SHOT_FIT[sizeKey] : undefined;
    // Re-aim at the framing centre: tracking moves per frame, set moves by one constant offset.
    if (opts.subject && !NO_REAIM.has(camera)) {
      const base = TRACKING.has(camera) ? lookAt : ref.lookAt;
      const dx = opts.subject[0] - base[0];
      const dz = opts.subject[2] - base[2];
      lookAt = [lookAt[0] + dx, lookAt[1], lookAt[2] + dz];
      pos = [pos[0] + dx, pos[1], pos[2] + dz];
    }
    // A raised subject (on a dais, a throne, a cart) lifts the whole camera with it, so the shot is level, not looking up.
    const lift = Math.max(0, (opts.headY ?? 2.5) - 2.5);
    if (lift > 0) {
      pos = [pos[0], pos[1] + lift, pos[2]];
      lookAt = [lookAt[0], lookAt[1] + lift, lookAt[2]];
    }
    const v: [number, number, number] = [pos[0] - lookAt[0], pos[1] - lookAt[1], pos[2] - lookAt[2]];
    const len = Math.hypot(...v) || 1;
    let k = 1;
    // An ECU crops the body on purpose, so the whole-body minimum distance doesn't hold it back.
    const minD = sizeKey === "ECU" ? Math.min(opts.minDistance!, 1.2) : opts.minDistance!;
    if (fitFrac) k = Math.max(minD, fitFrac.size / (fitFrac.frac * 2 * tanV)) / refLen;
    if (len * k < minD) k = minD / len;
    if (k !== 1) pos = [lookAt[0] + v[0] * k, Math.max(0.9, lookAt[1] + v[1] * k), lookAt[2] + v[2] * k];
    if (portrait) {
      const headY = opts.headY ?? 2.5;
      const hd = Math.hypot(pos[0] - lookAt[0], pos[2] - lookAt[2]) || 1;
      const headAngle = Math.atan2(headY - pos[1], hd);
      // Portrait headroom puts eyes on the upper third; an ECU is about the face, so it sits centred.
      const headNdc = opts.shot === "ECU" ? 0 : HEAD_NDC_Y;
      const lookAngle = headAngle - Math.atan(headNdc * tanV);
      const verticalDelta = PRESERVE_VERTICAL.has(camera) ? lookAt[1] - ref.lookAt[1] : 0;
      lookAt = [lookAt[0], pos[1] + Math.tan(lookAngle) * hd + verticalDelta, lookAt[2]];
    }
  }

  // Never-still frame: a slow constant creep toward the subject, so a move never settles into a frozen hold.
  const creep = driftScale(opts.minDrift, tSec);
  if (creep !== 1) {
    pos = [
      lookAt[0] + (pos[0] - lookAt[0]) * creep,
      Math.max(0.6, lookAt[1] + (pos[1] - lookAt[1]) * creep),
      lookAt[2] + (pos[2] - lookAt[2]) * creep,
    ];
  }

  // Never put the lens behind an indoor back wall or outside left/right return walls (x = ±13).
  if (opts.backWallZ !== undefined) {
    const lim = opts.backWallZ + 0.9;
    if (pos[2] < lim && lookAt[2] > lim) {
      const t = (lim - lookAt[2]) / (pos[2] - lookAt[2]);
      pos = [lookAt[0] + (pos[0] - lookAt[0]) * t, lookAt[1] + (pos[1] - lookAt[1]) * t, lim];
    }
    const maxRoomX = 12.1;
    if (Math.abs(pos[0]) > maxRoomX) {
      pos = [Math.sign(pos[0]) * maxRoomX, pos[1], pos[2]];
    }
  }

  // Subtle speed-coupled roll banking & FoV breathing on lateral orbits and tracking shots.
  const lateralSpeed = Math.sin(p * Math.PI);
  if (camera === "orbit-left" || camera === "orbit-right" || camera === "arc-push") {
    const dir = camera === "orbit-left" ? 1 : -1;
    roll += dir * 0.014 * lateralSpeed;
    fov += 1.0 * lateralSpeed;
  } else if (camera === "side-track" || camera === "chase-actor") {
    roll += -0.012 * lateralSpeed;
    fov += 0.9 * lateralSpeed;
  }

  // Clamped Rule-of-Thirds looking room on single-character MS/CU shots so subjects look into open frame space.
  if (
    opts.facingSign &&
    !exact &&
    !aerial &&
    (opts.shot === "MS" || opts.shot === "CU") &&
    camera !== "two-shot" &&
    camera !== "over-the-shoulder" &&
    camera !== "rack-focus"
  ) {
    const noseRoom = opts.facingSign * (portrait ? 0.18 : 0.36);
    lookAt = [lookAt[0] + noseRoom, lookAt[1], lookAt[2]];
  }

  // Deterministic 3-octave angular + translational handheld operator breathing (gimbal-stabilized body float).
  // A dive is a stabilised flight: only a trace of handheld float; ECU/CU stay calmer than action tracking.
  const isStabilizedDive =
    camera === "object-dive" || camera === "top-down-plunge" || camera === "corkscrew-dive" || camera === "dive-past" || camera === "aerial-dive";
  const shotHandheldScale =
    opts.shot === "ECU"
      ? 0.55
      : opts.shot === "CU" || camera === "rack-focus"
        ? 0.72
        : camera === "chase-actor" || camera === "follow-actor" || camera === "front-follow" || camera === "orbit-follow"
          ? 1.25
          : 1.0;
  const handheldAmt = (opts.handheld ?? (camera === "static" ? 0 : 0.35)) * (isStabilizedDive ? 0.3 : shotHandheldScale);
  if (handheldAmt > 0) {
    const tH = tSec + seedPhase(opts.seed);
    const camDist = Math.max(1.5, Math.hypot(pos[0] - lookAt[0], pos[1] - lookAt[1], pos[2] - lookAt[2]));
    // 3 incommensurate frequency octaves: slow breath (~0.26 Hz), shoulder sway (~0.79 Hz), subtle step (~2.15 Hz)
    const hx = (Math.sin(tH * 1.63) * 0.055 + Math.cos(tH * 4.96) * 0.028 + Math.sin(tH * 13.5 + 0.7) * 0.008) * handheldAmt;
    const hy = (Math.sin(tH * 1.91 + 1.1) * 0.045 + Math.cos(tH * 4.41) * 0.022 + Math.cos(tH * 12.8 + 0.3) * 0.007) * handheldAmt;
    const aimScale = isStabilizedDive ? 0 : handheldAmt * camDist;
    const yawAim = (Math.sin(tH * 1.49 + 0.4) * 0.0042 + Math.cos(tH * 4.72) * 0.0018) * aimScale;
    const pitchAim = (Math.cos(tH * 1.77 + 0.9) * 0.0034 + Math.sin(tH * 5.13) * 0.0014) * aimScale;
    const hRoll = (Math.sin(tH * 1.37 + 0.5) * 0.0045 + Math.cos(tH * 4.21) * 0.0018) * handheldAmt;
    pos = [pos[0] + hx, pos[1] + hy, pos[2]];
    lookAt = [lookAt[0] + yawAim, lookAt[1] + pitchAim, lookAt[2]];
    roll += hRoll;
  }

  // Automatic cinematic micro-shake when a 3D explosion, lightning strike, or shockwave fires.
  const jolt = clamp01(opts.impactJolt ?? 0);
  if (jolt > 0) {
    const jx = (Math.sin(tSec * 52) * 0.22 + Math.cos(tSec * 79) * 0.12) * jolt;
    const jy = (Math.cos(tSec * 61) * 0.18 + Math.sin(tSec * 87) * 0.1) * jolt;
    pos = [pos[0] + jx, pos[1] + jy, pos[2]];
    lookAt = [lookAt[0] + jx * 0.35, lookAt[1] + jy * 0.35, lookAt[2]];
    roll += Math.sin(tSec * 57 + 0.3) * 0.03 * jolt;
  }

  // Optional explicit DoF focus distance for motivated rack-focus pulls
  let focusDistance: number | undefined;
  if (camera === "rack-focus") {
    const p1 = opts.targetPos ?? [cx - 0.9, 1.8, cz + 0.8];
    const p2 = opts.secondaryPos ?? [cx + 1.1, 1.8, cz - 2.6];
    const d1 = Math.hypot(p1[0] - pos[0], (p1[1] + 1.6) - pos[1], p1[2] - pos[2]);
    const d2 = Math.hypot(p2[0] - pos[0], (p2[1] + 1.6) - pos[1], p2[2] - pos[2]);
    const pull = smootherstep(clamp01((p - 0.18) / 0.6));
    focusDistance = d1 + (d2 - d1) * pull;
  }

  return {
    pos,
    lookAt,
    fov: Math.max(24, Math.min(72, fov + fovAdjust)) * (1 - 0.07 * Math.max(0, Math.min(1, opts.punch ?? 0))),
    roll,
    up: camera === "top-down" ? [0, 0, -1] : [0, 1, 0],
    ...(focusDistance !== undefined ? { focusDistance } : {}),
  };
}

export type ActiveShot = {
  camera: Scene3dSpec["camera"];
  flyTo?: [number, number];
  shot?: Scene3dSpec["shot"];
  frameScale?: Scene3dSpec["frameScale"];
  followTarget?: string;
  focusTo?: Scene3dSpec["focusTo"];
  followProjectile?: string;
  focusSetPiece?: string;
  /** Index into `dressing` of the item framed (prop-ecu, object-dive). */
  focusDressing?: number;
  /** Index into `props` of the item framed (prop-ecu, object-dive). */
  focusProp?: number;
  pushSpeed?: "steady" | "payoff";
  /** Smooth virtual-drone swoop from the previous shot's camera pose instead of a hard cut. */
  smooth?: boolean;
  /** 0 = the opening shot (scene3d.camera); 1.. = scene3d.shots[index - 1]. */
  index: number;
  startPct: number;
  endPct: number;
};

/**
 * Computes world-space framing center, size, and facing for a named `setPieces` entry
 * (used by `macro-prop-orbit` and `ground-skim`).
 */
/**
 * Computes the live animated world-space translation delta of a named `setPieces` entry
 * (combining `piece.anim` with the first/primary moving part's `animate.move` offset) so
 * attached 3D callouts ride cleanly alongside climbing or sliding assemblies.
 */
export function setPiecePrimaryOffset(
  setPieces: Scene3dSpec["setPieces"] | undefined,
  name: string | undefined,
  tSec = 0,
  scenePct = 0,
): [number, number, number] {
  if (!name || !setPieces?.length) return [0, 0, 0];
  const piece = setPieces.find(sp => sp.name === name);
  if (!piece) return [0, 0, 0];
  const sc = piece.scale ?? 1;
  let ry = piece.rotY ?? 0;
  let dx = 0, dy = 0, dz = 0;
  if (piece.anim && piece.anim.kind !== "none" && tSec > 0) {
    const amp = piece.anim.amp ?? 0.35;
    const freq = piece.anim.freq ?? 1.2;
    const phase = piece.anim.phase ?? 0;
    const w = tSec * freq * Math.PI * 2 + phase;
    if (piece.anim.kind === "bob") {
      dy += Math.sin(w) * amp;
    } else if (piece.anim.kind === "orbit") {
      const rad = piece.anim.radius ?? 1.8;
      const ang = tSec * freq + phase;
      dx += Math.cos(ang) * rad;
      dz += Math.sin(ang) * rad * 0.72;
      ry = Math.atan2(-Math.sin(ang) * rad, Math.cos(ang) * rad * 0.72);
    } else if (piece.anim.kind === "flyby") {
      dx += Math.sin(ry) * tSec * (amp * 3 + 1.2);
      dz += Math.cos(ry) * tSec * (amp * 3 + 1.2);
      dy += Math.sin(w) * 0.12;
    }
  }
  const movingPart = piece.parts.find(pt => pt.animate?.move) ?? piece.parts[0];
  if (movingPart?.animate) {
    const [ox, oy, oz] = evaluateSetPiecePartAnimate(movingPart, scenePct, tSec).offset;
    const cos = Math.cos(ry);
    const sin = Math.sin(ry);
    dx += (ox * cos + oz * sin) * sc;
    dy += oy * sc;
    dz += (-ox * sin + oz * cos) * sc;
  }
  return [dx, dy, dz];
}

export function setPieceFocus(
  setPieces: Scene3dSpec["setPieces"] | undefined,
  name: string | undefined,
  tSec = 0,
  scenePct = 0,
): { point: [number, number, number]; size: number; rotY: number } | undefined {
  if (!name || !setPieces?.length) return undefined;
  const piece = setPieces.find(sp => sp.name === name);
  if (!piece) return undefined;
  const sc = piece.scale ?? 1;
  let ry = piece.rotY ?? 0;
  let baseX = piece.pos[0];
  let baseY = piece.pos[1];
  let baseZ = piece.pos[2];
  if (piece.anim && piece.anim.kind !== "none" && tSec > 0) {
    const amp = piece.anim.amp ?? 0.35;
    const freq = piece.anim.freq ?? 1.2;
    const phase = piece.anim.phase ?? 0;
    const w = tSec * freq * Math.PI * 2 + phase;
    if (piece.anim.kind === "bob") {
      baseY += Math.sin(w) * amp;
    } else if (piece.anim.kind === "orbit") {
      const rad = piece.anim.radius ?? 1.8;
      const ang = tSec * freq + phase;
      baseX += Math.cos(ang) * rad;
      baseZ += Math.sin(ang) * rad * 0.72;
      ry = Math.atan2(-Math.sin(ang) * rad, Math.cos(ang) * rad * 0.72);
    } else if (piece.anim.kind === "flyby") {
      baseX += Math.sin(ry) * tSec * (amp * 3 + 1.2);
      baseZ += Math.cos(ry) * tSec * (amp * 3 + 1.2);
      baseY += Math.sin(w) * 0.12;
    }
  }
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  for (const part of piece.parts) {
    const [rawPx, rawPy, rawPz] = part.pos ?? [0, 0, 0];
    const [ox, oy, oz] = part.animate ? evaluateSetPiecePartAnimate(part, scenePct, tSec).offset : [0, 0, 0];
    const px = rawPx + ox;
    const py = rawPy + oy;
    const pz = rawPz + oz;
    const [sx, sy, sz] = part.size ?? [1, 1, 1];
    minX = Math.min(minX, px - sx / 2);
    maxX = Math.max(maxX, px + sx / 2);
    // Lathe geometries grow upward from y = 0 (not centered at ±sy/2); all other primitives are centered on pos.
    if (part.shape === "lathe") {
      const topY = part.points?.length ? Math.max(...part.points.map(pt => pt[1])) : sy;
      minY = Math.min(minY, py);
      maxY = Math.max(maxY, py + Math.max(sy, topY));
    } else {
      minY = Math.min(minY, py - sy / 2);
      maxY = Math.max(maxY, py + sy / 2);
    }
    minZ = Math.min(minZ, pz - sz / 2);
    maxZ = Math.max(maxZ, pz + sz / 2);
  }
  // An exploded piece is framed at its fully exploded size (the top part rises 1.5 × spread).
  if (piece.explode) maxY += 1.5 * (piece.explode.spread ?? 1);
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const spanZ = maxZ - minZ;
  const lx = ((minX + maxX) / 2) * sc;
  // For tall pedestal/lectern/stele structures, bias aim slightly toward the upper hero area (62% height) so tops aren't cropped.
  const yBias = !piece.explode && spanY > Math.max(spanX, spanZ) * 1.1 ? 0.62 : 0.5;
  const ly = (minY + spanY * yBias) * sc;
  const lz = ((minZ + maxZ) / 2) * sc;
  const cos = Math.cos(ry);
  const sin = Math.sin(ry);
  const wx = baseX + lx * cos + lz * sin;
  const wy = baseY + ly;
  const wz = baseZ - lx * sin + lz * cos;
  const size = Math.max(0.6, Math.max(spanX, spanY, spanZ) * sc);
  return { point: [wx, wy, wz], size, rotY: ry };
}

/**
 * The shot in effect at scene progress `pct`: the opening `camera` until the first cut, then each of
 * `shots` (sorted by atPct; atWord is resolved to atPct by the render plan, unresolved counts as 0).
 */
export function activeShot(scene3d: Pick<Scene3dSpec, "camera" | "shot" | "frameScale" | "followTarget" | "focusTo" | "followProjectile" | "focusSetPiece" | "focusDressing" | "shots" | "pushSpeed" | "flyTo">, pct: number): ActiveShot {
  const cuts = [...(scene3d.shots ?? [])].map(s => ({ ...s, atPct: s.atPct ?? 0 })).sort((a, b) => a.atPct - b.atPct);
  const segs: ActiveShot[] = [
    { camera: scene3d.camera, shot: scene3d.shot, frameScale: scene3d.frameScale, followTarget: scene3d.followTarget, ...(scene3d.focusTo !== undefined ? { focusTo: scene3d.focusTo } : {}), ...(scene3d.followProjectile ? { followProjectile: scene3d.followProjectile } : {}), focusSetPiece: scene3d.focusSetPiece, ...(scene3d.focusDressing !== undefined ? { focusDressing: scene3d.focusDressing } : {}), pushSpeed: scene3d.pushSpeed, ...(scene3d.flyTo ? { flyTo: scene3d.flyTo } : {}), index: 0, startPct: 0, endPct: cuts[0]?.atPct ?? 1 },
    ...cuts.map((c, i) => ({
      camera: c.camera,
      shot: c.shot,
      frameScale: c.frameScale ?? scene3d.frameScale,
      followTarget: c.followTarget ?? scene3d.followTarget,
      ...((c.focusTo ?? scene3d.focusTo) !== undefined ? { focusTo: c.focusTo ?? scene3d.focusTo } : {}),
      ...((c.followProjectile ?? scene3d.followProjectile) ? { followProjectile: c.followProjectile ?? scene3d.followProjectile } : {}),
      // A cut that names its own object frames only that; otherwise it inherits the scene's.
      ...(c.focusSetPiece !== undefined || c.focusDressing !== undefined
        ? { focusSetPiece: c.focusSetPiece, ...(c.focusDressing !== undefined ? { focusDressing: c.focusDressing } : {}) }
        : { focusSetPiece: scene3d.focusSetPiece, ...(scene3d.focusDressing !== undefined ? { focusDressing: scene3d.focusDressing } : {}) }),
      ...(c.focusProp !== undefined ? { focusProp: c.focusProp } : {}),
      pushSpeed: c.pushSpeed,
      smooth: c.smooth,
      ...(c.flyTo ? { flyTo: c.flyTo } : {}),
      index: i + 1,
      startPct: c.atPct,
      endPct: cuts[i + 1]?.atPct ?? 1,
    })),
  ];
  let cur = segs[0]!;
  for (const s of segs) if (pct >= s.startPct) cur = s;
  return cur;
}

/** Returns the shot immediately preceding `activeIndex` (used for smooth virtual-drone swoops). */
export function previousShot(
  scene3d: Pick<Scene3dSpec, "camera" | "shot" | "frameScale" | "followTarget" | "followProjectile" | "focusSetPiece" | "focusDressing" | "shots" | "pushSpeed" | "flyTo">,
  activeIndex: number,
): ActiveShot | undefined {
  if (activeIndex <= 0) return undefined;
  const cuts = [...(scene3d.shots ?? [])].map(s => ({ ...s, atPct: s.atPct ?? 0 })).sort((a, b) => a.atPct - b.atPct);
  const segs: ActiveShot[] = [
    { camera: scene3d.camera, shot: scene3d.shot, followTarget: scene3d.followTarget, ...(scene3d.followProjectile ? { followProjectile: scene3d.followProjectile } : {}), focusSetPiece: scene3d.focusSetPiece, ...(scene3d.focusDressing !== undefined ? { focusDressing: scene3d.focusDressing } : {}), pushSpeed: scene3d.pushSpeed, ...(scene3d.flyTo ? { flyTo: scene3d.flyTo } : {}), index: 0, startPct: 0, endPct: cuts[0]?.atPct ?? 1 },
    ...cuts.map((c, i) => ({
      camera: c.camera,
      shot: c.shot,
      followTarget: c.followTarget ?? scene3d.followTarget,
      ...((c.followProjectile ?? scene3d.followProjectile) ? { followProjectile: c.followProjectile ?? scene3d.followProjectile } : {}),
      // A cut that names its own object frames only that; otherwise it inherits the scene's.
      ...(c.focusSetPiece !== undefined || c.focusDressing !== undefined
        ? { focusSetPiece: c.focusSetPiece, ...(c.focusDressing !== undefined ? { focusDressing: c.focusDressing } : {}) }
        : { focusSetPiece: scene3d.focusSetPiece, ...(scene3d.focusDressing !== undefined ? { focusDressing: scene3d.focusDressing } : {}) }),
      ...(c.focusProp !== undefined ? { focusProp: c.focusProp } : {}),
      pushSpeed: c.pushSpeed,
      smooth: c.smooth,
      ...(c.flyTo ? { flyTo: c.flyTo } : {}),
      index: i + 1,
      startPct: c.atPct,
      endPct: cuts[i + 1]?.atPct ?? 1,
    })),
  ];
  return segs[activeIndex - 1];
}

const HARD_CUT_CAMERAS = new Set<Scene3dSpec["camera"]>([
  "crash-zoom",
  "snap-zoom",
  "zoom-out-shock",
  "impact-shake",
]);

/**
 * RicksClips3000 virtual-drone swoop default: mid-scene shots automatically glide smoothly
 * from the previous shot's pose unless `smooth: false` is set or the shot is an instant shock cut.
 */
export function shouldSmoothSwoop(camera: Scene3dSpec["camera"], smooth?: boolean): boolean {
  if (smooth !== undefined) return smooth;
  return !HARD_CUT_CAMERAS.has(camera);
}

/** Cinema swoop ease: symmetric S-curve (`e(0.5) = 0.5`) with energetic mid-swoop and silky feathered settle. */
const swoopBezierEase = cubicBezierEase(0.76, 0, 0.24, 1);

/**
 * Curved Bézier swoop interpolation between two 3D camera poses (`t` in 0..1),
 * adding gentle arc clearance, velocity-coupled lateral banking, and smooth DoF focus pull.
 */
export function blendCameraPoses(from: Camera3dPose, to: Camera3dPose, t: number): Camera3dPose {
  const u = clamp01(t);
  if (u <= 0) return from;
  if (u >= 1) return to;
  const e = swoopBezierEase(u);
  const mix = (a: number, b: number) => a + (b - a) * e;
  const dx = to.pos[0] - from.pos[0];
  const dy = to.pos[1] - from.pos[1];
  const dz = to.pos[2] - from.pos[2];
  const span = Math.hypot(dx, dy, dz);

  // Quadratic Bézier midpoint control point with subtle vertical lift & outward clearance
  const midLook: V3 = [
    (from.lookAt[0] + to.lookAt[0]) * 0.5,
    (from.lookAt[1] + to.lookAt[1]) * 0.5,
    (from.lookAt[2] + to.lookAt[2]) * 0.5,
  ];
  const straightMid: V3 = [
    (from.pos[0] + to.pos[0]) * 0.5,
    (from.pos[1] + to.pos[1]) * 0.5,
    (from.pos[2] + to.pos[2]) * 0.5,
  ];
  const lift = Math.min(0.85, span * 0.12);
  const outX = straightMid[0] - midLook[0];
  const outZ = straightMid[2] - midLook[2];
  const outLen = Math.hypot(outX, outZ) || 1;
  const bow = span > 1.2 ? Math.min(0.65, span * 0.08) : 0;
  const ctrl: V3 = [
    straightMid[0] + (outX / outLen) * bow,
    straightMid[1] + lift,
    straightMid[2] + (outZ / outLen) * bow,
  ];
  const inv = 1 - e;
  const pos: V3 = [
    inv * inv * from.pos[0] + 2 * inv * e * ctrl[0] + e * e * to.pos[0],
    inv * inv * from.pos[1] + 2 * inv * e * ctrl[1] + e * e * to.pos[1],
    inv * inv * from.pos[2] + 2 * inv * e * ctrl[2] + e * e * to.pos[2],
  ];
  const lookAt: V3 = [mix(from.lookAt[0], to.lookAt[0]), mix(from.lookAt[1], to.lookAt[1]), mix(from.lookAt[2], to.lookAt[2])];
  const bankSign = Math.abs(dx) > 0.25 ? Math.sign(dx) : 0;
  const swoopBank = bankSign * Math.sin(u * Math.PI) * 0.036;
  const fromFocus = from.focusDistance ?? Math.hypot(from.lookAt[0] - from.pos[0], from.lookAt[1] - from.pos[1], from.lookAt[2] - from.pos[2]);
  const toFocus = to.focusDistance ?? Math.hypot(to.lookAt[0] - to.pos[0], to.lookAt[1] - to.pos[1], to.lookAt[2] - to.pos[2]);
  const focusDistance = fromFocus + (toFocus - fromFocus) * smootherstep(u);
  return {
    pos,
    lookAt,
    fov: mix(from.fov, to.fov),
    roll: mix(from.roll, to.roll) + swoopBank,
    up: [mix(from.up[0], to.up[0]), mix(from.up[1], to.up[1]), mix(from.up[2], to.up[2])],
    focusDistance,
  };
}

/** Side (sign of the 2D cross product, in xz) of point p relative to the line a→b. */
function lineSide(a: [number, number, number], b: [number, number, number], p: [number, number, number]): number {
  return Math.sign((b[0] - a[0]) * (p[2] - a[2]) - (b[2] - a[2]) * (p[0] - a[0]));
}

/** Mirror p (in xz) about the line through a and b. */
export function mirrorAcrossLine(p: [number, number, number], a: [number, number, number], b: [number, number, number]): [number, number, number] {
  const dx = b[0] - a[0];
  const dz = b[2] - a[2];
  const len2 = dx * dx + dz * dz || 1;
  const t = ((p[0] - a[0]) * dx + (p[2] - a[2]) * dz) / len2;
  const fx = a[0] + t * dx;
  const fz = a[2] + t * dz;
  const r = (v: number) => Math.round(v * 1e9) / 1e9;
  return [r(2 * fx - p[0]), p[1], r(2 * fz - p[2])];
}

/** 180° rule: if the next camera crossed the line through the two main actors, mirror it back. */
export function keepLineSide(
  prevPos: [number, number, number],
  nextPos: [number, number, number],
  a: [number, number, number],
  b: [number, number, number],
): [number, number, number] {
  const sp = lineSide(a, b, prevPos);
  const sn = lineSide(a, b, nextPos);
  return sp !== 0 && sn !== 0 && sp !== sn ? mirrorAcrossLine(nextPos, a, b) : nextPos;
}

const PUNCH_RISE = 3;
const PUNCH_HOLD = 6;
const PUNCH_DECAY = 10;

/** Punch-in amount (0..1) at `frame` for words emphasised at `emphasisFrames`: rise 3, hold 6, ease-out decay 10; overlaps take the max. */
export function emphasisPunch(frame: number, emphasisFrames: number[]): number {
  let best = 0;
  for (const e of emphasisFrames) {
    const t = frame - e;
    let v = 0;
    if (t <= 0) v = 0;
    else if (t < PUNCH_RISE) v = t / PUNCH_RISE;
    else if (t <= PUNCH_RISE + PUNCH_HOLD) v = 1;
    else if (t < PUNCH_RISE + PUNCH_HOLD + PUNCH_DECAY) {
      const u = (t - PUNCH_RISE - PUNCH_HOLD) / PUNCH_DECAY;
      v = 1 - (1 - (1 - u) * (1 - u)); // ease-out
    }
    best = Math.max(best, v);
  }
  return best;
}

type LineAt = { pos: [number, number, number]; a: [number, number, number]; b: [number, number, number] };

/**
 * 180° rule for one cut: compare the shot's camera at its first frame (against the actors' line at the cut)
 * with the opening shot's side. Returns whether to mirror the whole shot and the fixed line to mirror across.
 */
export function lineMirrorDecision(anchor: LineAt, start: LineAt): { mirror: boolean; a: [number, number, number]; b: [number, number, number] } {
  const sa = lineSide(anchor.a, anchor.b, anchor.pos);
  const ss = lineSide(start.a, start.b, start.pos);
  return { mirror: sa !== 0 && ss !== 0 && sa !== ss, a: start.a, b: start.b };
}
