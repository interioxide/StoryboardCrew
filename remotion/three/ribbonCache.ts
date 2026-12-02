import * as THREE from "three";

export const RIBBON_CACHE_MAX = 512;
const cache = new Map<string, THREE.BufferGeometry>();

/** Flat ribbon geometry shared per `key` (LRU-cached; evicted geometries are disposed). `outline` runs only on a miss. */
export function ribbonGeometry(key: string, outline: () => [number, number][]): THREE.BufferGeometry {
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  const geo = new THREE.ShapeGeometry(new THREE.Shape(outline().map(([x, y]) => new THREE.Vector2(x, y))));
  cache.set(key, geo);
  if (cache.size > RIBBON_CACHE_MAX) {
    const oldest = cache.keys().next().value as string;
    cache.get(oldest)!.dispose();
    cache.delete(oldest);
  }
  return geo;
}

/**
 * Direct triangle-strip + round-cap BufferGeometry for rubber-hose limbs.
 * Unlike Earcut/ShapeGeometry, a quad strip along the centreline never develops
 * self-intersection holes or triangular stroke spikes when elbows/knees bend sharply.
 */
export function ribbonStripGeometry(
  key: string,
  buildPts: () => [number, number][],
  width: number,
  capSegments = 8,
): THREE.BufferGeometry {
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }

  const pts = buildPts();
  const h = width / 2;
  const n = pts.length;
  const normals: [number, number][] = pts.map((_p, i) => {
    const a = pts[Math.max(0, i - 1)]!;
    const b = pts[Math.min(n - 1, i + 1)]!;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    return [-dy / len, dx / len];
  });

  const positions: number[] = [];
  const pushTri = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => {
    positions.push(ax, ay, 0, bx, by, 0, cx, cy, 0);
  };

  // Quad strip along the centreline
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[i]!;
    const p1 = pts[i + 1]!;
    const n0 = normals[i]!;
    const n1 = normals[i + 1]!;
    const l0x = p0[0] + n0[0] * h, l0y = p0[1] + n0[1] * h;
    const r0x = p0[0] - n0[0] * h, r0y = p0[1] - n0[1] * h;
    const l1x = p1[0] + n1[0] * h, l1y = p1[1] + n1[1] * h;
    const r1x = p1[0] - n1[0] * h, r1y = p1[1] - n1[1] * h;
    pushTri(l0x, l0y, r0x, r0y, l1x, l1y);
    pushTri(l1x, l1y, r0x, r0y, r1x, r1y);
  }

  // Round circular end caps at root and end effector (full disk fan eliminates corner gaps on tight bends)
  const addDisk = (cx: number, cy: number) => {
    for (let i = 0; i < capSegments * 2; i++) {
      const a0 = (i / (capSegments * 2)) * Math.PI * 2;
      const a1 = ((i + 1) / (capSegments * 2)) * Math.PI * 2;
      pushTri(cx, cy, cx + Math.cos(a0) * h, cy + Math.sin(a0) * h, cx + Math.cos(a1) * h, cy + Math.sin(a1) * h);
    }
  };
  if (n > 0) {
    addDisk(pts[0]![0], pts[0]![1]);
    addDisk(pts[n - 1]![0], pts[n - 1]![1]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  const vertexCount = positions.length / 3;
  const normalArr = new Float32Array(vertexCount * 3);
  for (let i = 0; i < vertexCount; i++) normalArr[i * 3 + 2] = 1;
  geo.setAttribute("normal", new THREE.BufferAttribute(normalArr, 3));
  geo.computeBoundingSphere();

  cache.set(key, geo);
  if (cache.size > RIBBON_CACHE_MAX) {
    const oldest = cache.keys().next().value as string;
    cache.get(oldest)!.dispose();
    cache.delete(oldest);
  }
  return geo;
}
