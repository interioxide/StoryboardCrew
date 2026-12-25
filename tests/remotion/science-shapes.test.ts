import { expect, test } from "vitest";
import * as THREE from "three";
import { dnaPoint, fbm3, heartSqueeze, loftWing, meshFromDistance, sculptSphere, sdEllipsoid, ShapeBuilder, srgbBytes } from "../../remotion/lib/scienceShapes.js";

/** Signed volume: positive only when the triangles face outward. */
function volume(g: THREE.BufferGeometry): number {
  const p = g.attributes.position as THREE.BufferAttribute, ix = g.index!;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let v = 0;
  for (let i = 0; i < ix.count; i += 3) {
    a.fromBufferAttribute(p, ix.getX(i)); b.fromBufferAttribute(p, ix.getX(i + 1)); c.fromBufferAttribute(p, ix.getX(i + 2));
    v += a.dot(b.cross(c)) / 6;
  }
  return v;
}

test("srgbBytes keeps the authored colour", () => {
  expect(srgbBytes("#F97316")).toEqual([249, 115, 22]);
});

test("DNA is right-handed", () => {
  const a = dnaPoint(0, 22, 0, 1, 2), b = dnaPoint(0.1, 22, 0, 1, 2);
  // Climbing +Y, a right-handed helix turns counter-clockwise about +Y: (r × dr).y > 0.
  expect(a[2] * (b[0] - a[0]) - a[0] * (b[2] - a[2])).toBeGreaterThan(0);
  expect(b[1]).toBeGreaterThan(a[1]);
});

test("the heart beats lub-dub, then rests", () => {
  const n = 200, v = Array.from({ length: n }, (_, i) => heartSqueeze((i / n) * (60 / 72)));
  const peaks = v.map((x, i) => [i / n, x] as const).filter(([, x], i) => x > 0.1 && x > v[(i + n - 1) % n]! && x >= v[(i + 1) % n]!);
  expect(peaks).toHaveLength(2);
  expect(peaks[1]![0] - peaks[0]![0]).toBeCloseTo(0.33, 1);
  expect(peaks[0]![1]).toBeGreaterThan(peaks[1]![1] * 2);
  expect(Math.max(...v.slice(Math.round(n * 0.65), Math.round(n * 0.95)))).toBeLessThan(0.05);
});

test("every builder makes a solid, outward-facing mesh", () => {
  expect(volume(new ShapeBuilder().tube([[0, 0, 0], [0.2, 1, 0], [0, 2, 0.3]], 0.2).build())).toBeGreaterThan(0.2);
  expect(volume(sculptSphere(d => ({ p: d })))).toBeCloseTo(4.18, 0);
  const net = meshFromDistance(p => sdEllipsoid(p, [0, 0, 0], [1, 1, 1]), [-1.3, -1.3, -1.3], [1.3, 1.3, 1.3], 0.1);
  expect(volume(net)).toBeCloseTo(4.18, 0);
  for (const s of [1, -1]) expect(volume(loftWing(u => ({ center: [0, 0, s * u], chord: 1, thick: 0.2 })))).toBeGreaterThan(0.09);
});

test("noise is deterministic and stays in range", () => {
  expect(fbm3(1.2, 3.4, 5.6)).toBe(fbm3(1.2, 3.4, 5.6));
  expect(fbm3(1.2, 3.4, 5.6)).toBeGreaterThanOrEqual(0);
  expect(fbm3(1.2, 3.4, 5.6)).toBeLessThanOrEqual(1);
});
