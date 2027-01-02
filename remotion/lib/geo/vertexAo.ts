import * as THREE from "three";

/**
 * Bakes zero-cost vertical & edge ambient occlusion into a geometry's `color` attribute
 * (darker near the bottom floor seam, top ceiling seam, and optional left/right room corners).
 * Pair with `aoVertexColors={true}` on `SurfaceMaterial` so Three.js multiplies base color by AO.
 */
export function applyVerticalVertexAo<T extends THREE.BufferGeometry>(
  geo: T,
  opts?: {
    floorStrength?: number;
    ceilStrength?: number;
    cornerStrength?: number;
  },
): T {
  const pos = geo.attributes.position as THREE.BufferAttribute | undefined;
  if (!pos) return geo;

  const floorStrength = Math.max(0, Math.min(0.6, opts?.floorStrength ?? 0.22));
  const ceilStrength = Math.max(0, Math.min(0.6, opts?.ceilStrength ?? 0.12));
  const cornerStrength = Math.max(0, Math.min(0.5, opts?.cornerStrength ?? 0.12));

  let minY = Infinity;
  let maxY = -Infinity;
  let minX = Infinity;
  let maxX = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
  }

  const spanY = Math.max(1e-4, maxY - minY);
  const spanX = Math.max(1e-4, maxX - minX);
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const tY = (pos.getY(i) - minY) / spanY; // 0 = floor, 1 = ceiling
    const tX = (pos.getX(i) - minX) / spanX; // 0 = left edge, 1 = right edge

    // Smooth quadratic falloff within ~22% of bottom/top/side edges
    const floorOcc = tY < 0.25 ? Math.pow(1 - tY / 0.25, 2) * floorStrength : 0;
    const ceilOcc = tY > 0.78 ? Math.pow((tY - 0.78) / 0.22, 2) * ceilStrength : 0;
    const edgeDist = Math.min(tX, 1 - tX);
    const cornerOcc = edgeDist < 0.16 ? Math.pow(1 - edgeDist / 0.16, 2) * cornerStrength : 0;

    const shade = Math.max(0.45, Math.min(1.0, 1 - floorOcc - ceilOcc - cornerOcc));
    colors[i * 3] = shade;
    colors[i * 3 + 1] = shade;
    colors[i * 3 + 2] = shade;
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geo;
}

const aoWallCache = new Map<string, THREE.PlaneGeometry>();

/** Cached subdivided wall plane with pre-baked floor, ceiling, and corner vertex AO. */
export function getAoWallPlaneGeometry(
  w: number,
  h: number,
  floorStrength = 0.22,
  ceilStrength = 0.12,
  cornerStrength = 0.12,
): THREE.PlaneGeometry {
  const key = `${w.toFixed(2)}x${h.toFixed(2)}:${floorStrength.toFixed(2)}:${ceilStrength.toFixed(2)}:${cornerStrength.toFixed(2)}`;
  const hit = aoWallCache.get(key);
  if (hit) return hit;
  const geo = new THREE.PlaneGeometry(w, h, 8, 8);
  applyVerticalVertexAo(geo, { floorStrength, ceilStrength, cornerStrength });
  aoWallCache.set(key, geo);
  return geo;
}
