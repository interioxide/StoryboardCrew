import * as THREE from "three";
import { heightfieldToNormalRGBA, tileFbm2D, tileWorley2D } from "../lib/noise.ts";

/**
 * Deterministic wave surface height and slope at world (x, z) and time tSec.
 * Shared by Water3D mesh displacement and floating boat buoyancy (ship / fishing-boat).
 */
export function waterWaveAt(
  x: number,
  z: number,
  tSec: number,
  amp = 0.09,
): { y: number; pitch: number; roll: number } {
  const kx = 0.42;
  const kz = 0.52;
  const p1 = x * kx + tSec * 1.55;
  const p2 = z * kz - tSec * 1.15;
  const p3 = (x + z) * 0.28 + tSec * 0.85;
  const y = amp * (Math.sin(p1) * 0.52 + Math.cos(p2) * 0.34 + Math.sin(p3) * 0.14);
  const dydx = amp * (Math.cos(p1) * kx * 0.52 + Math.cos(p3) * 0.28 * 0.14);
  const dydz = amp * (-Math.sin(p2) * kz * 0.34 + Math.cos(p3) * 0.28 * 0.14);
  return {
    y,
    roll: -Math.atan(dydx) * 1.35,
    pitch: Math.atan(dydz) * 1.35,
  };
}

const waterNormalCache = new Map<string, THREE.DataTexture>();
let cachedShoreFoamTex: THREE.DataTexture | null = null;

/** Cached seamless tangent-space water ripple normal map (pure math, Node + browser safe). */
export function getWaterNormalTexture(mode: "ocean" | "river" = "ocean"): THREE.DataTexture {
  const hit = waterNormalCache.get(mode);
  if (hit) return hit;
  const size = 256;
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * 8;
      const v = (y / size) * 8;
      if (mode === "river") {
        // Elongated downstream current streaks + fine capillary eddies
        const streak = tileFbm2D(u * 0.5, v * 2.5, 4, 20, 4, 211);
        const eddy = tileWorley2D(u * 1.0, v * 2.0, 8, 16, 223);
        heights[y * size + x] = streak * 0.72 + (1 - eddy) * 0.28;
      } else {
        // Multi-directional ocean swells + crisp sunlit wind chop
        const swell = tileFbm2D(u * 1.0, v * 1.0, 8, 8, 4, 191);
        const chop = tileFbm2D(u * 2.0 + 3.1, v * 2.0 - 1.7, 16, 16, 3, 199);
        const wave = 0.5 + 0.22 * Math.sin((u + v * 0.5) * Math.PI * 0.5);
        heights[y * size + x] = swell * 0.5 + chop * 0.32 + wave * 0.18;
      }
    }
  }
  const rgba = heightfieldToNormalRGBA(heights, size, size, mode === "river" ? 2.1 : 2.6);
  const tex = new THREE.DataTexture(rgba, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(mode === "river" ? 12 : 10, mode === "river" ? 14 : 10);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  waterNormalCache.set(mode, tex);
  return tex;
}

/** Cached Worley-noise lacy surf foam alpha texture for organic scalloped shoreline waves. */
export function getShoreFoamTexture(): THREE.DataTexture {
  if (cachedShoreFoamTex) return cachedShoreFoamTex;
  const w = 256;
  const h = 64;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1);
    const env = Math.sin(v * Math.PI);
    for (let x = 0; x < w; x++) {
      const u = (x / w) * 16;
      const cell = tileWorley2D(u, v * 4, 16, 4, 241);
      const waveEdge = 0.5 + 0.5 * Math.sin(u * Math.PI * 0.5 + tileFbm2D(u * 0.5, v * 2, 8, 4, 2, 251) * 3.0);
      const lace = Math.max(0, Math.min(1, (cell * 1.35 - 0.18) * env * (0.55 + 0.55 * waveEdge)));
      const alpha = Math.max(0, Math.min(255, Math.round(lace * 235)));
      const idx = (y * w + x) * 4;
      data[idx] = 242;
      data[idx + 1] = 249;
      data[idx + 2] = 255;
      data[idx + 3] = alpha;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(8, 1);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  cachedShoreFoamTex = tex;
  return tex;
}
