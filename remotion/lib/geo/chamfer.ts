import * as THREE from "three";
import { scaleBoxUvs } from "./uv.ts";

const chamferCache = new Map<string, THREE.BufferGeometry>();

/**
 * Cached chamfered cylinder (via LatheGeometry with 2-step top & bottom edge bevels)
 * so PBR specular highlights catch rims cleanly without razor-sharp 90° edges.
 */
export function getChamferedCylinderGeometry(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  radialSegments = 20,
  bevel = 0.025,
): THREE.BufferGeometry {
  const rt = Math.max(0.005, radiusTop);
  const rb = Math.max(0.005, radiusBottom);
  const h = Math.max(0.01, height);
  const seg = Math.max(8, Math.min(36, Math.round(radialSegments)));
  const b = Math.min(bevel, h * 0.18, Math.min(rt, rb) * 0.28);
  const key = `ccyl:${rt.toFixed(3)}:${rb.toFixed(3)}:${h.toFixed(3)}:${seg}:${b.toFixed(4)}`;
  const hit = chamferCache.get(key);
  if (hit) return hit;

  const hh = h / 2;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0, -hh),
    new THREE.Vector2(Math.max(0.002, rb - b), -hh),
    new THREE.Vector2(rb - b * 0.3, -hh + b * 0.3),
    new THREE.Vector2(rb, -hh + b),
    new THREE.Vector2(rt, hh - b),
    new THREE.Vector2(rt - b * 0.3, hh - b * 0.3),
    new THREE.Vector2(Math.max(0.002, rt - b), hh),
    new THREE.Vector2(0, hh),
  ];
  const geo = new THREE.LatheGeometry(pts, seg);
  geo.computeVertexNormals();
  chamferCache.set(key, geo);
  return geo;
}

/**
 * Cached chamfered cone (slightly softened apex + beveled base lip) for stylized-PBR roofs,
 * spires, trees, and traffic cones.
 */
export function getChamferedConeGeometry(
  radius: number,
  height: number,
  radialSegments = 20,
  bevel = 0.025,
): THREE.BufferGeometry {
  const r = Math.max(0.005, radius);
  const h = Math.max(0.01, height);
  const seg = Math.max(8, Math.min(36, Math.round(radialSegments)));
  const b = Math.min(bevel, h * 0.14, r * 0.25);
  const key = `ccone:${r.toFixed(3)}:${h.toFixed(3)}:${seg}:${b.toFixed(4)}`;
  const hit = chamferCache.get(key);
  if (hit) return hit;

  const hh = h / 2;
  const tipR = Math.min(0.012, r * 0.06);
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0, -hh),
    new THREE.Vector2(Math.max(0.002, r - b), -hh),
    new THREE.Vector2(r, -hh + b),
    new THREE.Vector2(tipR, hh - tipR),
    new THREE.Vector2(0, hh),
  ];
  const geo = new THREE.LatheGeometry(pts, seg);
  geo.computeVertexNormals();
  chamferCache.set(key, geo);
  return geo;
}

/** Cached beveled staircase extrusion with optional world-space UV scaling. */
export function getBeveledStairsGeometry(
  w: number,
  h: number,
  d: number,
  steps = 5,
  worldUv = true,
): THREE.BufferGeometry {
  const n = Math.max(2, Math.min(16, Math.round(steps)));
  const b = Math.min(0.018, h / (n * 4), d / (n * 4), w * 0.08);
  const key = `cstairs:${w.toFixed(2)}:${h.toFixed(2)}:${d.toFixed(2)}:${n}:u${worldUv ? 1 : 0}`;
  const hit = chamferCache.get(key);
  if (hit) return hit;

  const s = new THREE.Shape();
  const hd = d / 2;
  const hh = h / 2;
  s.moveTo(-hd, -hh);
  s.lineTo(hd, -hh);
  for (let i = 0; i < n; i++) {
    const zStart = hd - (i / n) * d;
    const zEnd = hd - ((i + 1) / n) * d;
    const yTop = -hh + ((i + 1) / n) * h;
    s.lineTo(zStart, yTop);
    s.lineTo(zEnd, yTop);
  }
  s.closePath();
  const depth = Math.max(0.02, w - b * 2);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  if (worldUv) scaleBoxUvs(geo, 1.0);
  chamferCache.set(key, geo);
  return geo;
}

/** Cached beveled gable roof extrusion with optional world-space UV scaling. */
export function getBeveledGableRoofGeometry(
  w: number,
  h: number,
  d: number,
  worldUv = true,
): THREE.BufferGeometry {
  const b = Math.min(0.028, w * 0.06, h * 0.08, d * 0.06);
  const key = `cgable:${w.toFixed(2)}:${h.toFixed(2)}:${d.toFixed(2)}:u${worldUv ? 1 : 0}`;
  const hit = chamferCache.get(key);
  if (hit) return hit;

  const s = new THREE.Shape();
  s.moveTo(-w / 2, -h / 2);
  s.lineTo(0, h / 2);
  s.lineTo(w / 2, -h / 2);
  s.closePath();
  const depth = Math.max(0.02, d - b * 2);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  if (worldUv) scaleBoxUvs(geo, 1.0);
  chamferCache.set(key, geo);
  return geo;
}
