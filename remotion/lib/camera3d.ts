import type { Scene3dSpec } from "../../src/script/scriptJson.js";

export type Camera3dPose = {
  pos: [number, number, number];
  lookAt: [number, number, number];
  fov: number;
};

export type Camera3dOptions = {
  orientation?: "portrait" | "landscape";
  /** World [x, y, z] of the character tracked by "follow-actor" / "chase-actor". */
  targetPos?: [number, number, number];
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

/**
 * Deterministic 3D camera rig with ease-out burst, drift, and character tracking.
 */
export function camera3dPose(
  camera: Scene3dSpec["camera"],
  frame: number,
  durationFrames: number,
  revealAt: number,
  opts: Camera3dOptions = {},
): Camera3dPose {
  const p = durationFrames <= 1 ? 0 : clamp01(frame / (durationFrames - 1));
  const burst = easeOutCubic(Math.min(1, frame / Math.max(12, durationFrames * 0.35)));
  const drift = p;
  const df = frame - revealAt;
  const kickY = df >= 0 && df < 8 ? Math.sin(df * 1.6) * (1 - df / 8) * 0.12 : 0;
  const landscape = opts.orientation === "landscape";
  const fovAdjust = landscape ? -6 : 0;
  const [tx, ty, tz] = opts.targetPos ?? [0, 0, 2.2];

  let pose: Camera3dPose;
  switch (camera) {
    case "dolly-in":
      pose = {
        pos: [0, 3.2 + kickY, 15.8 - burst * 2.1 - drift * 1.1],
        lookAt: [0, 2.0, -0.5],
        fov: 48,
      };
      break;
    case "orbit-left": {
      const a = 0.24 - burst * 0.30 - drift * 0.20;
      const r = 14.4;
      pose = {
        pos: [Math.sin(a) * r, 3.3 + kickY, Math.cos(a) * r],
        lookAt: [0, 2.0, -0.5],
        fov: 48,
      };
      break;
    }
    case "orbit-right": {
      const a = -0.24 + burst * 0.30 + drift * 0.20;
      const r = 14.4;
      pose = {
        pos: [Math.sin(a) * r, 3.3 + kickY, Math.cos(a) * r],
        lookAt: [0, 2.0, -0.5],
        fov: 48,
      };
      break;
    }
    case "fly-over":
      pose = {
        pos: [-2.4 + drift * 4.8, 7.6 - burst * 1.4 + kickY, 14.8 - drift * 2.2],
        lookAt: [0, 1.6, -0.8],
        fov: 50,
      };
      break;
    case "low-angle-push":
      pose = {
        pos: [0, 1.8 + kickY, 14.4 - burst * 1.7 - drift * 0.9],
        lookAt: [0, 2.6, -0.5],
        fov: 48,
      };
      break;
    case "crane-up":
      pose = {
        pos: [0.6 - drift * 1.2, 2.2 + burst * 3.2 + drift * 2.0 + kickY, 14.2 + drift * 1.6],
        lookAt: [0, 1.8, -0.5],
        fov: 48,
      };
      break;
    case "follow-actor":
      pose = {
        pos: [tx + 3.4 - drift * 1.4, ty + 3.1 + kickY, tz + 10.6 - burst * 0.8],
        lookAt: [tx, ty + 1.8, tz],
        fov: 46,
      };
      break;
    case "chase-actor":
      pose = {
        pos: [tx - 1.2 + drift * 2.0, ty + 3.5 + kickY, tz + 9.2 - burst * 1.0],
        lookAt: [tx, ty + 1.8, tz - 1.8],
        fov: 50,
      };
      break;
    case "static":
    default:
      pose = {
        pos: [0, 3.2, 14.5],
        lookAt: [0, 2.0, -0.5],
        fov: 48,
      };
      break;
  }

  return { ...pose, fov: pose.fov + fovAdjust };
}
