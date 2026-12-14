import { describe, expect, test } from "vitest";
import * as THREE from "three";
import { harmonizeGlbMaterial } from "../../remotion/lib/materials.js";

describe("GLB material harmonization (harmonizeGlbMaterial)", () => {
  test("clamps extreme roughness and metalness on opaque materials and attaches micro-roughness when untextured", () => {
    const mirror = new THREE.MeshStandardMaterial({ roughness: 0.02, metalness: 1.0, envMapIntensity: 0.2 });
    const chalky = new THREE.MeshStandardMaterial({ roughness: 1.0, metalness: 0.0 });
    const fakeMicro = { id: "micro" };

    harmonizeGlbMaterial(mirror, fakeMicro);
    harmonizeGlbMaterial(chalky, fakeMicro);

    expect(mirror.roughness).toBeGreaterThanOrEqual(0.22);
    expect(mirror.metalness).toBeLessThanOrEqual(0.88);
    expect(mirror.envMapIntensity).toBeGreaterThanOrEqual(0.85);
    expect(mirror.roughnessMap).toBe(fakeMicro);

    expect(chalky.roughness).toBeLessThanOrEqual(0.94);
    expect(chalky.roughnessMap).toBe(fakeMicro);
  });

  test("preserves low roughness on transparent glass materials", () => {
    const glass = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.35, roughness: 0.06, metalness: 0.05 });
    harmonizeGlbMaterial(glass, { id: "micro" });
    expect(glass.roughness).toBeCloseTo(0.06, 4);
    expect(glass.envMapIntensity).toBeGreaterThanOrEqual(1.2);
    expect(glass.roughnessMap).toBeNull();
  });
});
