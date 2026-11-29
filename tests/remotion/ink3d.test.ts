import { test, expect } from "vitest";
import * as THREE from "three";
import { buildInkHull, inkHullScale, INK } from "../../remotion/lib/ink3d.js";

test("inkHullScale gives the same world-space line weight on every axis", () => {
  const s = inkHullScale([2, 1, 0.5], 0.035);
  expect(s[0]).toBeCloseTo(1.035, 3);
  expect(s[1]).toBeCloseTo(1.07, 3);
  expect(s[2]).toBeCloseTo(1.14, 3);
});

test("inkHullScale stays finite for flat (zero-thickness) geometry", () => {
  const s = inkHullScale([2, 0, 1], 0.035);
  expect(s.every(Number.isFinite)).toBe(true);
});

test("buildInkHull makes one back-faced ink mesh per mesh and leaves the source untouched", () => {
  const src = new THREE.Group();
  src.add(new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), new THREE.MeshStandardMaterial()));
  const hull = buildInkHull(src, 0.035);
  const meshes: THREE.Mesh[] = [];
  hull.traverse(o => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  expect(meshes).toHaveLength(1);
  const mat = meshes[0]!.material as THREE.MeshBasicMaterial;
  expect(mat.side).toBe(THREE.BackSide);
  expect(`#${mat.color.getHexString()}`.toUpperCase()).toBe(INK);
  expect(src.children).toHaveLength(1);
});

test("a mesh claimed by an inner ink wrapper is not outlined again by an outer one", async () => {
  const { claimInkMeshes } = await import("../../remotion/lib/ink3d.js");
  const outer = new THREE.Group();
  const inner = new THREE.Group();
  inner.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)));
  outer.add(inner, new THREE.Mesh(new THREE.SphereGeometry(0.5)));
  claimInkMeshes(inner, "inner");
  let n = 0;
  buildInkHull(outer, 0.03, "outer").traverse(o => { if ((o as THREE.Mesh).isMesh) n++; });
  expect(n).toBe(1);
  let m = 0;
  buildInkHull(inner, 0.03, "inner").traverse(o => { if ((o as THREE.Mesh).isMesh) m++; });
  expect(m).toBe(1);
});
