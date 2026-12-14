import * as THREE from "three";
import type { LathePreset } from "../../../src/script/scriptJson.js";

/** Normalized [radiusFrac (0..1), heightFrac (-0.5..0.5)] profile curves for real-world revolved shapes. */
const LATHE_PROFILE_CURVES: Record<LathePreset, Array<[number, number]>> = {
  vase: [
    [0.0, -0.5], [0.46, -0.5], [0.52, -0.44], [0.95, -0.14], [1.0, 0.06],
    [0.72, 0.24], [0.4, 0.36], [0.48, 0.48], [0.56, 0.5], [0.46, 0.5],
  ],
  amphora: [
    [0.0, -0.5], [0.22, -0.5], [0.34, -0.4], [0.82, -0.15], [1.0, 0.08],
    [0.74, 0.26], [0.36, 0.36], [0.36, 0.46], [0.5, 0.5], [0.38, 0.5],
  ],
  bottle: [
    [0.0, -0.5], [0.92, -0.5], [1.0, -0.44], [1.0, 0.06], [0.88, 0.16],
    [0.36, 0.28], [0.34, 0.45], [0.42, 0.48], [0.38, 0.5], [0.0, 0.5],
  ],
  chalice: [
    [0.0, -0.5], [0.76, -0.5], [0.72, -0.44], [0.26, -0.34], [0.18, -0.08],
    [0.28, 0.0], [0.2, 0.08], [0.78, 0.22], [1.0, 0.46], [0.96, 0.5], [0.84, 0.5],
  ],
  column: [
    [0.0, -0.5], [1.0, -0.5], [1.0, -0.43], [0.84, -0.4], [0.76, -0.35],
    [0.74, 0.0], [0.68, 0.36], [0.82, 0.4], [1.0, 0.44], [1.0, 0.5], [0.0, 0.5],
  ],
  "turned-leg": [
    [0.0, -0.5], [0.48, -0.5], [0.58, -0.44], [0.42, -0.32], [0.66, -0.1],
    [0.86, 0.14], [0.62, 0.3], [0.95, 0.4], [0.95, 0.5], [0.0, 0.5],
  ],
  "lamp-shade": [
    [0.98, -0.5], [1.0, -0.48], [0.72, 0.1], [0.46, 0.48], [0.42, 0.5],
  ],
  bowl: [
    [0.0, -0.5], [0.54, -0.5], [0.6, -0.42], [0.92, -0.14], [1.0, 0.34],
    [0.98, 0.5], [0.88, 0.5], [0.82, 0.28], [0.5, -0.34], [0.0, -0.4],
  ],
  barrel: [
    [0.0, -0.5], [0.74, -0.5], [0.78, -0.46], [0.96, -0.2], [1.0, 0.0],
    [0.96, 0.2], [0.78, 0.46], [0.74, 0.5], [0.0, 0.5],
  ],
};

const lathePresetCache = new Map<string, THREE.LatheGeometry>();

/**
 * Cached real-world revolved silhouette scaled to `[radius, height]` with valid outward normals and UVs.
 */
export function getLathePresetGeometry(
  preset: LathePreset,
  radius: number,
  height: number,
  segments = 24,
): THREE.LatheGeometry {
  const r = Math.max(0.01, radius);
  const h = Math.max(0.01, height);
  const seg = Math.max(10, Math.min(36, Math.round(segments)));
  const key = `lathe:${preset}:${r.toFixed(3)}:${h.toFixed(3)}:${seg}`;
  const hit = lathePresetCache.get(key);
  if (hit) return hit;

  const curve = LATHE_PROFILE_CURVES[preset] ?? LATHE_PROFILE_CURVES.vase;
  const pts = curve.map(([rf, yf]) => new THREE.Vector2(rf * r, yf * h));
  const geo = new THREE.LatheGeometry(pts, seg);
  geo.computeVertexNormals();
  lathePresetCache.set(key, geo);
  return geo;
}
