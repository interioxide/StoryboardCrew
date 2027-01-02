import * as THREE from "three";
import { tileFbm2D } from "../noise.ts";
import type { OrganicPreset } from "../../../src/script/scriptJson.js";

const organicGeoCache = new Map<string, THREE.BufferGeometry>();

/**
 * Builds a realistic curved banana geometry by sweeping a 5-ridged pentagonal cross-section
 * along a crescent arc spine (stem at x ≈ -L/2, blossom tip at x ≈ +L/2, belly curving downward).
 */
function buildCurvedBananaGeometry(
  length: number,
  thickness: number,
  depth: number,
  segmentsU = 22,
  segmentsV = 15,
): THREE.BufferGeometry {
  const L = Math.max(0.05, length);
  const R = Math.max(0.015, thickness * 0.5);
  const Rz = Math.max(0.015, depth * 0.5);
  const arcDepth = L * 0.28;

  const spineAt = (t: number): [number, number] => {
    const u = t * 2 - 1; // -1..1
    return [u * L * 0.5, -arcDepth * (1 - u * u) + arcDepth * 0.45];
  };

  const radiusProfile = (t: number): number => {
    if (t < 0.14) {
      // Tapered stem neck
      const k = t / 0.14;
      return 0.24 + 0.68 * Math.pow(k, 0.75);
    }
    if (t > 0.84) {
      // Rounded blossom tip taper
      const k = (1 - t) / 0.16;
      return 0.12 + 0.84 * Math.pow(Math.max(0, k), 0.65);
    }
    // Plump curved body
    const mid = (t - 0.14) / 0.7;
    return 0.92 + 0.1 * Math.sin(mid * Math.PI);
  };

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segmentsU; i++) {
    const t = i / segmentsU;
    const [cx, cy] = spineAt(t);
    const [nx, ny] = spineAt(Math.min(1, t + 0.01));
    const [px, py] = spineAt(Math.max(0, t - 0.01));
    // Tangent along spine
    const tx = nx - px;
    const ty = ny - py;
    const tLen = Math.hypot(tx, ty) || 1;
    // Normal in XY plane perpendicular to spine
    const normX = -ty / tLen;
    const normY = tx / tLen;
    const prof = radiusProfile(t);

    for (let j = 0; j <= segmentsV; j++) {
      const v = j / segmentsV;
      const theta = v * Math.PI * 2;
      // 5 longitudinal peel ridges (subtle, realistic saba/Cavendish facets)
      const ridge = 1 + 0.085 * Math.cos(theta * 5);
      const localR = R * prof * ridge;
      const localRz = Rz * prof * ridge;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const vx = cx + normX * cosT * localR;
      const vy = cy + normY * cosT * localR;
      const vz = sinT * localRz;
      positions.push(vx, vy, vz);
      uvs.push(t, v);
    }
  }

  const ring = segmentsV + 1;
  for (let i = 0; i < segmentsU; i++) {
    for (let j = 0; j < segmentsV; j++) {
      const a = i * ring + j;
      const b = (i + 1) * ring + j;
      const c = (i + 1) * ring + (j + 1);
      const d = i * ring + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  // Cap stem (t=0) and tip (t=1)
  const [sx, sy] = spineAt(0);
  const startCenterIdx = positions.length / 3;
  positions.push(sx - L * 0.02, sy + arcDepth * 0.06, 0);
  uvs.push(0, 0.5);
  for (let j = 0; j < segmentsV; j++) {
    indices.push(startCenterIdx, j + 1, j);
  }

  const [ex, ey] = spineAt(1);
  const endCenterIdx = positions.length / 3;
  positions.push(ex + L * 0.015, ey + arcDepth * 0.04, 0);
  uvs.push(1, 0.5);
  const lastRing = segmentsU * ring;
  for (let j = 0; j < segmentsV; j++) {
    indices.push(endCenterIdx, lastRing + j, lastRing + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Deterministic noise-sculpted organic mesh geometry (cushion, sack, boulder, foliage-clump, fruit-curved, food-mound, loaf, pastry).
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

  if (preset === "fruit-curved") {
    const geo = buildCurvedBananaGeometry(Math.max(w, h), Math.min(w, h) * 0.85, d);
    organicGeoCache.set(key, geo);
    return geo;
  }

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
    } else if (preset === "food-mound") {
      // Soft flat-bottomed dome of rice, grains, or mashed pulp with fine organic grain bumps
      const ny = y * 2; // -1..1
      const n = tileFbm2D((x + 0.5) * 4.5, (z + 0.5) * 4.5 + (y + 0.5) * 3.0, 8, 8, 3, s + 83);
      const grain = 0.9 + n * 0.2;
      const flatY = ny < 0 ? ny * 0.18 : Math.pow(ny, 0.82) * 0.96;
      x = x * w * grain;
      y = flatY * (h * 0.5) * (0.94 + n * 0.12);
      z = z * d * grain;
    } else if (preset === "loaf") {
      // Rounded-top bread loaf with flat baked bottom and gentle crust expansion
      const ny = y * 2; // -1..1
      const nx = x * 2;
      const n = tileFbm2D((x + 0.5) * 3.2, (z + 0.5) * 3.2, 6, 6, 3, s + 101);
      const topCrown = ny > 0 ? 1 + (1 - nx * nx * 0.4) * 0.12 : 0.88;
      const flatY = ny < -0.25 ? -0.25 + (ny + 0.25) * 0.28 : ny;
      x = x * w * (0.94 + n * 0.1);
      y = flatY * (h * 0.5) * topCrown;
      z = z * d * (0.92 + n * 0.14);
    } else if (preset === "pastry") {
      // Soft organic cookie / bun / flatbread disc with irregular baked edge
      const ny = y * 2;
      const n = tileFbm2D((x + 0.5) * 4.0, (z + 0.5) * 4.0, 6, 6, 3, s + 119);
      const edge = 0.86 + n * 0.28;
      const flatY = ny < -0.2 ? -0.2 + (ny + 0.2) * 0.25 : ny;
      x = x * w * edge;
      y = flatY * (h * 0.5) * (0.85 + n * 0.22);
      z = z * d * edge;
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
