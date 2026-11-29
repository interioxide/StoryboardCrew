import type { Scene3dSpec } from "../../src/script/scriptJson.js";

export type Camera3dPose = {
  pos: [number, number, number];
  lookAt: [number, number, number];
  fov: number;
  /** Camera roll in radians (subtle banking on orbits/tracks or Dutch tilt). */
  roll: number;
  /** Camera up vector; [0,0,-1] for straight-down shots so screen-up is world -z. */
  up: [number, number, number];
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
};

/** Eye height of a standing 2D character (hips 0.92 + head 1.1 + eyes 0.46). */
export const EYE_HEIGHT = 2.45;

/** Cameras with exact framing: no portrait pull-back, shot scaling or portrait look offset. */
const EXACT_CAMERAS = new Set<Scene3dSpec["camera"]>(["pov", "top-down", "foreground-ots", "prop-ecu"]);

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smootherstep = (t: number) => {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
/** Blends S-curve ease-in-out with gentle linear carry so camera glides without stalling at scene edges. */
const cinemaGlide = (p: number) => 0.32 * clamp01(p) + 0.68 * smootherstep(p);

const SHOT_ADJUST: Record<NonNullable<Scene3dSpec["shot"]>, { distScale: number; fovDelta: number }> = {
  ECU: { distScale: 0.58, fovDelta: -10 },
  CU: { distScale: 0.74, fovDelta: -6 },
  MS: { distScale: 0.9, fovDelta: -2 },
  WIDE: { distScale: 1.18, fovDelta: 4 },
};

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
  const deg = Math.PI / 180;
  /** Camera on a circle around the subject: yaw 0 = in front (+z). */
  const around = (yaw: number, r: number, h: number): [number, number, number] => [cx + Math.sin(yaw) * r, h, cz + Math.cos(yaw) * r];

  switch (camera) {
    case "dolly-in":
      pos = [0, 3.05 - glide * 0.15, 15.2 - glide * 3.0];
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
      const a = 0.26 - glide * 0.50;
      pos = around(a, 14.0, 3.15);
      lookAt = [cx, 2.0, cz];
      fov = 46;
      roll = 0.016 * Math.sin(p * Math.PI);
      break;
    }
    case "orbit-right": {
      const a = -0.26 + glide * 0.50;
      pos = around(a, 14.0, 3.15);
      lookAt = [cx, 2.0, cz];
      fov = 46;
      roll = -0.016 * Math.sin(p * Math.PI);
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
    case "low-angle-push":
      pos = [0, 1.48, 13.8 - glide * 2.6];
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
      pos = [tx + 0.3 - glide * 0.3, ty + 2.35, tz + 8.8 - glide * 1.4];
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
      pos = [f[0] + Math.sin(ry) * d * 0.97, f[1] + d * 0.24, f[2] + Math.cos(ry) * d * 0.97];
      lookAt = f;
      fov = 30;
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
  const shotAdj = opts.shot && !exact ? SHOT_ADJUST[opts.shot] : { distScale: 1, fovDelta: 0 };
  const combinedDist = exact ? 1 : portraitDistScale * shotAdj.distScale;
  if (portraitLookYOffset !== 0 && camera !== "birds-eye" && !exact) {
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
  // Never put the lens behind an indoor back wall: slide it toward lookAt along the view ray.
  if (opts.backWallZ !== undefined) {
    const lim = opts.backWallZ + 0.9;
    if (pos[2] < lim && lookAt[2] > lim) {
      const t = (lim - lookAt[2]) / (pos[2] - lookAt[2]);
      pos = [lookAt[0] + (pos[0] - lookAt[0]) * t, lookAt[1] + (pos[1] - lookAt[1]) * t, lim];
    }
  }

  // Subtle deterministic organic handheld camera breathing (gimbal-stabilized body float).
  const handheldAmt = opts.handheld ?? (camera === "static" ? 0 : 0.35);
  if (handheldAmt > 0) {
    const hx = (Math.sin(tSec * 0.73) * 0.08 + Math.cos(tSec * 1.31) * 0.04) * handheldAmt;
    const hy = (Math.sin(tSec * 0.97 + 1.1) * 0.06 + Math.cos(tSec * 0.47) * 0.035) * handheldAmt;
    const hRoll = Math.sin(tSec * 0.61 + 0.5) * 0.005 * handheldAmt;
    pos = [pos[0] + hx, pos[1] + hy, pos[2]];
    roll += hRoll;
  }

  return {
    pos,
    lookAt,
    fov: Math.max(24, Math.min(72, fov + fovAdjust)),
    roll,
    up: camera === "top-down" ? [0, 0, -1] : [0, 1, 0],
  };
}
