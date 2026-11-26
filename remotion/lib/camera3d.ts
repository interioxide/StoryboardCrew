import type { Scene3dSpec } from "../../src/script/scriptJson.js";

export type Camera3dPose = {
  pos: [number, number, number];
  lookAt: [number, number, number];
  fov: number;
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

/**
 * Deterministic 3D camera rig with ease-out burst + slow drift (inspired by viral animated shorts).
 */
export function camera3dPose(
  camera: Scene3dSpec["camera"],
  frame: number,
  durationFrames: number,
  revealAt: number,
): Camera3dPose {
  const p = durationFrames <= 1 ? 0 : clamp01(frame / (durationFrames - 1));
  const burst = easeOutCubic(Math.min(1, frame / Math.max(12, durationFrames * 0.35)));
  const drift = p;
  // Subtle impact kick on reveal
  const df = frame - revealAt;
  const kickY = df >= 0 && df < 8 ? Math.sin(df * 1.6) * (1 - df / 8) * 0.12 : 0;

  switch (camera) {
    case "dolly-in":
      return {
        pos: [0, 3.1 + kickY, 12.2 - burst * 2.2 - drift * 1.1],
        lookAt: [0, 1.9, 0],
        fov: 42,
      };
    case "orbit-left": {
      const a = 0.28 - burst * 0.36 - drift * 0.24;
      const r = 10.6;
      return {
        pos: [Math.sin(a) * r, 3.2 + kickY, Math.cos(a) * r],
        lookAt: [0, 1.9, 0],
        fov: 42,
      };
    }
    case "orbit-right": {
      const a = -0.28 + burst * 0.36 + drift * 0.24;
      const r = 10.6;
      return {
        pos: [Math.sin(a) * r, 3.2 + kickY, Math.cos(a) * r],
        lookAt: [0, 1.9, 0],
        fov: 42,
      };
    }
    case "fly-over":
      return {
        pos: [-2.2 + drift * 4.4, 7.2 - burst * 1.4 + kickY, 11.4 - drift * 2.2],
        lookAt: [0, 1.4, -0.5],
        fov: 46,
      };
    case "low-angle-push":
      return {
        pos: [0, 1.65 + kickY, 10.8 - burst * 1.8 - drift * 0.9],
        lookAt: [0, 2.5, 0],
        fov: 44,
      };
    case "static":
    default:
      return {
        pos: [0, 3.0, 10.6],
        lookAt: [0, 1.9, 0],
        fov: 42,
      };
  }
}
