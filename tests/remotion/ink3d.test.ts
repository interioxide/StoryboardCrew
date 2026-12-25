import { describe, expect, test } from "vitest";
import * as THREE from "three";
import { buildInkCreases, inkOutlinePlan } from "../../remotion/lib/ink3d.js";

describe("configurable 3D ink outlines", () => {
  test("inkOutlinePlan maps off, subtle, and toon modes accurately", () => {
    expect(inkOutlinePlan("off", true)).toEqual({ hull: false, creases: false, thresholdDeg: 35, subtle: false });
    expect(inkOutlinePlan("subtle", true)).toEqual({ hull: false, creases: true, thresholdDeg: 42, subtle: true });
    expect(inkOutlinePlan("subtle", false)).toEqual({ hull: false, creases: false, thresholdDeg: 42, subtle: true });
    expect(inkOutlinePlan("toon", true)).toEqual({ hull: true, creases: true, thresholdDeg: 35, subtle: false });
  });

  test("subtle creases use lower opacity than toon creases", () => {
    const root = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    root.add(mesh);
    const toonCreases = buildInkCreases(root, 35, undefined, false);
    const subtleCreases = buildInkCreases(root, 42, undefined, true);
    const toonLine = toonCreases.children[0]?.children[0] as THREE.LineSegments;
    const subtleLine = subtleCreases.children[0]?.children[0] as THREE.LineSegments;
    expect((subtleLine.material as THREE.LineBasicMaterial).opacity).toBeLessThan(
      (toonLine.material as THREE.LineBasicMaterial).opacity,
    );
  });
});
