import { describe, expect, test } from "vitest";
import { MATERIAL_PRESETS, materialPresetFor, usesPhysicalMaterial, type SurfaceMaterialKind } from "../../remotion/lib/materials.js";

describe("remotion/lib/materials", () => {
  test("every SurfaceMaterialKind resolves a valid PBR preset including new world kinds", () => {
    const worldKinds: SurfaceMaterialKind[] = [
      "rock",
      "bark",
      "roof-tile",
      "stucco",
      "asphalt",
      "snow",
      "sand",
    ];
    for (const kind of worldKinds) {
      const p = materialPresetFor(kind);
      expect(p.roughness).toBeGreaterThanOrEqual(0);
      expect(p.roughness).toBeLessThanOrEqual(1);
      expect(p.metalness).toBeGreaterThanOrEqual(0);
      expect(p.metalness).toBeLessThanOrEqual(1);
      expect(p.normalScale ?? 0).toBeGreaterThan(0);
    }

    for (const [, p] of Object.entries(MATERIAL_PRESETS)) {
      expect(p.roughness).toBeGreaterThanOrEqual(0);
      expect(p.roughness).toBeLessThanOrEqual(1);
      expect(p.envMapIntensity).toBeGreaterThan(0);
    }
  });

  test("physical materials flag clearcoat/sheen kinds (glass, water, snow, metal, fabric)", () => {
    expect(usesPhysicalMaterial(materialPresetFor("water"))).toBe(true);
    expect(usesPhysicalMaterial(materialPresetFor("glass"))).toBe(true);
    expect(usesPhysicalMaterial(materialPresetFor("snow"))).toBe(true);
    expect(usesPhysicalMaterial(materialPresetFor("rock"))).toBe(false);
  });
});
