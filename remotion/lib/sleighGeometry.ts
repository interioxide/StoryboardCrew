/** Pure geometry for the reindeer sleigh (props type "reindeer-sleigh"). Everything faces +X. */
import * as THREE from "three";

export type V3 = [number, number, number];

export const MAX_REINDEER = 8;
/** Distance between one pair of reindeer and the next. */
export const PAIR_SPACING = 1.08;
/** Where the first (rear) pair stands, ahead of the sleigh's middle. */
export const FIRST_PAIR_X = 1.75;

/** A smooth tube along `points` whose thickness follows `radii` (spread evenly along the path), closed at both ends. */
export function taperedTube(points: V3[], radii: number[], segments = 24, sides = 10): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal");
  const frames = curve.computeFrenetFrames(segments, false);
  const radiusAt = (t: number) => {
    const s = t * (radii.length - 1);
    const i = Math.min(radii.length - 2, Math.floor(s));
    return radii[i]! + (radii[i + 1]! - radii[i]!) * (s - i);
  };
  const pos: number[] = [];
  const uv: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const c = curve.getPointAt(t);
    const r = radiusAt(t);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const p = c.clone()
        .addScaledVector(frames.normals[i]!, Math.cos(a) * r)
        .addScaledVector(frames.binormals[i]!, Math.sin(a) * r);
      pos.push(p.x, p.y, p.z);
      uv.push(j / sides, t);
    }
  }
  const index: number[] = [];
  const row = sides + 1;
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * row + j;
      index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
    }
  }
  // End caps: a fan from each end of the path.
  for (const [t, ring, outward] of [[0, 0, false], [1, segments * row, true]] as const) {
    const c = curve.getPointAt(t);
    const centre = pos.length / 3;
    pos.push(c.x, c.y, c.z);
    uv.push(0.5, t);
    for (let j = 0; j < sides; j++) {
      index.push(...(outward ? [centre, ring + j, ring + j + 1] : [centre, ring + j + 1, ring + j]));
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

/** Where each reindeer stands: side by side in pairs, the leaders furthest ahead. */
export function teamPositions(count: number): V3[] {
  const n = Math.max(0, Math.min(MAX_REINDEER, Math.round(count)));
  return Array.from({ length: n }, (_, i) => [FIRST_PAIR_X + Math.floor(i / 2) * PAIR_SPACING, 0, i % 2 ? -0.3 : 0.3]);
}

/** How far to shift the whole rig back so the prop's x is its middle. */
export function rigCentreX(count: number): number {
  const front = teamPositions(count).reduce((m, p) => Math.max(m, p[0] + 0.7), 1.3);
  return (front - 1.3) / 2;
}
