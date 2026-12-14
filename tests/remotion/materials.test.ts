import { describe, expect, test } from "vitest";
import { getBeveledBoxGeometry } from "../../remotion/lib/bevelGeo.js";
import { MATERIAL_PRESETS, materialPresetFor, usesPhysicalMaterial } from "../../remotion/lib/materials.js";
import { getContactShadowTexture, getSurfaceBumpMap, getSurfaceRoughnessMap, proceduralSurfaceSample } from "../../remotion/three/textures.js";

describe("PBR surface material presets", () => {
  test("distinct material classes separate metallic, glossy, satin, and matte surfaces", () => {
    const metal = materialPresetFor("metal");
    const glass = materialPresetFor("glass");
    const wood = materialPresetFor("wood");
    const fabric = materialPresetFor("fabric");
    const stone = materialPresetFor("stone");

    expect(metal.metalness).toBeGreaterThan(0.6);
    expect(metal.roughness).toBeLessThan(0.45);
    expect(glass.roughness).toBeLessThan(0.2);
    expect(wood.roughness).toBeGreaterThan(metal.roughness);
    expect(wood.roughness).toBeLessThan(fabric.roughness);
    expect(fabric.metalness).toBe(0);
    expect(stone.roughness).toBeGreaterThan(0.8);
  });

  test("falls back to matte preset when kind is omitted or unknown", () => {
    expect(materialPresetFor()).toEqual(MATERIAL_PRESETS.matte);
    expect(materialPresetFor("unknown" as never)).toEqual(MATERIAL_PRESETS.matte);
  });

  test("physical clearcoat and sheen accents apply selectively to glazed/reflective and textile kinds", () => {
    for (const kind of ["ceramic", "glass", "water", "plastic", "metal"] as const) {
      const p = materialPresetFor(kind);
      expect(usesPhysicalMaterial(p)).toBe(true);
      expect(p.clearcoat).toBeGreaterThan(0);
      expect(p.sheen).toBeUndefined();
    }
    for (const kind of ["fabric", "cloth", "fur"] as const) {
      const p = materialPresetFor(kind);
      expect(usesPhysicalMaterial(p)).toBe(true);
      expect(p.sheen).toBeGreaterThan(0);
      expect(p.clearcoat).toBeUndefined();
    }
    for (const kind of ["matte", "stone", "brick", "plaster", "wood", "paper"] as const) {
      const p = materialPresetFor(kind);
      expect(usesPhysicalMaterial(p)).toBe(false);
    }
  });

  test("procedural bump and roughness maps are deterministic, cached, and skipped for glass/matte", () => {
    expect(proceduralSurfaceSample("wood", 12, 34)).toBe(proceduralSurfaceSample("wood", 12, 34));
    expect(proceduralSurfaceSample("stone", 4, 8)).toBe(proceduralSurfaceSample("stone", 4, 8));

    const woodBump1 = getSurfaceBumpMap("wood");
    const woodBump2 = getSurfaceBumpMap("wood");
    const woodRough1 = getSurfaceRoughnessMap("wood");
    expect(woodBump1).not.toBeNull();
    expect(woodBump1).toBe(woodBump2);
    expect(woodRough1).not.toBeNull();
    expect(woodRough1).not.toBe(woodBump1);

    expect(getSurfaceBumpMap("glass")).toBeNull();
    expect(getSurfaceRoughnessMap("matte")).toBeNull();
  });

  test("contact shadow texture is cached and fades smoothly from centre to transparent edge", () => {
    const tex1 = getContactShadowTexture();
    const tex2 = getContactShadowTexture();
    expect(tex1).toBe(tex2);
    const data = tex1.image.data as Uint8Array;
    const size = tex1.image.width as number;
    const centerAlpha = data[(Math.floor(size / 2) * size + Math.floor(size / 2)) * 4 + 3]!;
    const cornerAlpha = data[3]!;
    expect(centerAlpha).toBeGreaterThan(220);
    expect(cornerAlpha).toBe(0);
  });

  test("beveled box geometry is cached by quantized dimensions", () => {
    const g1 = getBeveledBoxGeometry(2.4, 0.09, 1.1);
    const g2 = getBeveledBoxGeometry(2.4, 0.09, 1.1);
    const g3 = getBeveledBoxGeometry(1.0, 1.0, 1.0);
    expect(g1).toBe(g2);
    expect(g1).not.toBe(g3);
    expect(g1.attributes.position.count).toBeGreaterThan(24);
  });
});
