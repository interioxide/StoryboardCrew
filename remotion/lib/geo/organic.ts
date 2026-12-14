import * as THREE from "three";
import { tileFbm2D } from "../noise.ts";
import type { OrganicPreset } from "../../../src/script/scriptJson.js";

const organicGeoCache = new Map<string, THREE.BufferGeometry>();

/**
 * Deterministic noise-sculpted organic mesh geometry (cushion, sack, boulder, foliage-clump).
 * Cached by preset, quantized dimensions, and integer seed; zero Math.random().
 */
export function getOrganicMeshGeometry(
  preset: OrganicPreset,
  size: readonly [number, number, number],
  seed = 1,
): THREE.BufferGeometry {
  const [w, h, d] = size;
  const s = Math.round(seed);
  const key = `org:${preset}:${w.toFixed(2)}:${h.toFixed(2)}:${d.toFixed(2)}:${s}`;
  const hit = organicGeoCache.get(key);
  if (hit) return hit;

  const geo =
    preset === "cushion"
      ? new THREE.BoxGeometry(w, h, d, 8, 5, 8)
      : new THREE.SphereGeometry(0.5, 18, 14);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    if (preset === "cushion") {
      // Soft pillowed puffing toward center + slight cloth creases
      const nx = x / Math.max(0.01, w * 0.5);
      const ny = y / Math.max(0.01, h * 0.5);
      const nz = z / Math.max(0.01, d * 0.5);
      const puff = Math.max(0, 1 - (nx * nx + nz * nz) * 0.45);
      const wrinkle = (tileFbm2D((nx + 1) * 1.5, (nz + 1) * 1.5, 4, 4, 2, s + 17) - 0.5) * 0.08;
      y = y * (0.72 + puff * 0.48 + wrinkle);
      x *= 1 - ny * ny * 0.12;
      z *= 1 - ny * ny * 0.12;
    } else if (preset === "sack") {
      // Bottom-heavy cinched grain/coin sack
      const ny = y * 2; // -1..1
      const bulge = ny < 0 ? 1.08 + (1 + ny) * 0.08 : Math.max(0.32, 1.05 - ny * 0.62);
      const n = tileFbm2D((x + 0.5) * 2.5, (z + 0.5) * 2.5 + ny * 0.8, 6, 6, 3, s + 29);
      const disp = 0.88 + n * 0.24;
      x = x * w * bulge * disp;
      y = y * h;
      z = z * d * bulge * disp;
    } else if (preset === "boulder") {
      // Faceted rocky outcrop with flattened base
      const n = tileFbm2D((x + 0.5) * 2.2, (z + 0.5) * 2.2 + (y + 0.5) * 1.6, 6, 6, 3, s + 41);
      const disp = 0.76 + n * 0.44;
      x = x * w * disp;
      y = (y < -0.32 ? -0.32 + (y + 0.32) * 0.35 : y) * h * disp;
      z = z * d * disp;
    } else {
      // foliage-clump: billowing organic leaf canopy cluster
      const n = tileFbm2D((x + 0.5) * 3.0, (z + 0.5) * 3.0 + (y + 0.5) * 2.0, 8, 8, 3, s + 67);
      const disp = 0.82 + n * 0.38;
      x = x * w * disp;
      y = y * h * disp;
      z = z * d * disp;
    }

    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  organicGeoCache.set(key, geo);
  return geo;
}
