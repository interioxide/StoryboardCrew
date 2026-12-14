import { describe, expect, test } from "vitest";
import {
  applyFinishToPreset,
  MATERIAL_PRESETS,
  materialPresetFor,
  resolveSurfaceFinish,
  usesPhysicalMaterial,
  type SurfaceMaterialKind,
} from "../../remotion/lib/materials.js";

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

  test("resolveSurfaceFinish derives wet from outdoor rain, aged/worn from historic eras, and respects explicit overrides", () => {
    expect(resolveSurfaceFinish({ kind: "stone", weatherKind: "rain", enclosureType: "open" })).toBe("wet");
    // Indoor rooms stay dry even if weather is rain
    expect(resolveSurfaceFinish({ kind: "stone", weatherKind: "rain", enclosureType: "room", era: "modern" })).toBe("clean");
    // Historic eras default to aged / worn
    expect(resolveSurfaceFinish({ kind: "wood", era: "ancient", surfaceWear: 0.65 })).toBe("aged");
    expect(resolveSurfaceFinish({ kind: "brick", era: "medieval", surfaceWear: 0.3 })).toBe("worn");
    expect(resolveSurfaceFinish({ kind: "wood", era: "early-modern", surfaceWear: 0.65 })).toBe("worn");
    expect(resolveSurfaceFinish({ kind: "wood", era: "ancient", surfaceWear: 0 })).toBe("clean");
    // Explicit finish always wins
    expect(resolveSurfaceFinish({ kind: "stone", weatherKind: "rain", era: "ancient", explicitFinish: "clean" })).toBe("clean");
  });

  test("applyFinishToPreset lowers roughness and adds clearcoat for wet, raises relief for aged/worn", () => {
    const base = materialPresetFor("stone");
    const wet = applyFinishToPreset(base, "stone", "wet");
    const aged = applyFinishToPreset(base, "stone", "aged");
    expect(wet.roughness).toBeLessThan(base.roughness);
    expect(wet.clearcoat).toBeGreaterThan(0);
    expect(usesPhysicalMaterial(wet)).toBe(true);
    expect(aged.roughness).toBeGreaterThan(base.roughness);
    expect(aged.normalScale ?? 0).toBeGreaterThan(base.normalScale ?? 0);
  });

  test("culinary and small-object PBR surface kinds have realistic roughness/clearcoat/metalness bounds", () => {
    const kinds: SurfaceMaterialKind[] = [
      "terracotta", "ceramic-glazed", "wicker", "food-grain", "food-baked", "food-fruit", "food-sauce", "brushed-metal",
    ];
    for (const kind of kinds) {
      const p = materialPresetFor(kind);
      expect(p.roughness).toBeGreaterThanOrEqual(0);
      expect(p.roughness).toBeLessThanOrEqual(1);
      expect(p.normalScale ?? 0).toBeGreaterThan(0);
    }
    // Glossy glaze & sauce use low roughness + clearcoat; matte baked/terracotta stay rough
    expect(materialPresetFor("ceramic-glazed").roughness).toBeLessThan(0.25);
    expect(usesPhysicalMaterial(materialPresetFor("ceramic-glazed"))).toBe(true);
    expect(materialPresetFor("food-sauce").roughness).toBeLessThan(0.25);
    expect(usesPhysicalMaterial(materialPresetFor("food-sauce"))).toBe(true);
    expect(materialPresetFor("terracotta").roughness).toBeGreaterThan(0.75);
    expect(materialPresetFor("food-baked").roughness).toBeGreaterThan(0.75);
    expect(materialPresetFor("brushed-metal").metalness).toBeGreaterThan(0.8);
  });
});
