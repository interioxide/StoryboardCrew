import { describe, expect, test } from "vitest";
import { getLathePresetGeometry } from "../../remotion/lib/geo/latheProfiles.js";
import { getOrganicMeshGeometry } from "../../remotion/lib/geo/organic.js";
import { resolveCatalogModelForKind } from "../../remotion/lib/modelMatch.js";
import {
  isSmallObjectShape,
  SMALL_OBJECT_SHAPE_LIST,
  smallObjectBounds,
  smallObjectDefaultMaterial,
} from "../../remotion/lib/smallObjects.js";
import { LATHE_PRESETS, ORGANIC_PRESETS } from "../../src/script/scriptJson.js";

describe("small objects, food geometry presets, and semantic GLB resolution", () => {
  test("all new culinary lathe presets generate cached, valid geometry with normals", () => {
    const newLathe = ["plate", "cup", "jar", "pot", "flask", "mortar", "pestle"] as const;
    for (const preset of newLathe) {
      expect(LATHE_PRESETS).toContain(preset);
      const g1 = getLathePresetGeometry(preset, 0.2, 0.3, 20);
      const g2 = getLathePresetGeometry(preset, 0.2, 0.3, 20);
      expect(g1).toBe(g2);
      expect(g1.attributes.position.count).toBeGreaterThan(20);
      expect(g1.attributes.normal.count).toBe(g1.attributes.position.count);
    }
  });

  test("all new organic food presets generate cached, deterministic sculpted geometry", () => {
    const newOrganic = ["fruit-curved", "food-mound", "loaf", "pastry"] as const;
    for (const preset of newOrganic) {
      expect(ORGANIC_PRESETS).toContain(preset);
      const g1 = getOrganicMeshGeometry(preset, [0.24, 0.16, 0.2], 7);
      const g2 = getOrganicMeshGeometry(preset, [0.24, 0.16, 0.2], 7);
      expect(g1).toBe(g2);
      expect(g1.attributes.position.count).toBeGreaterThan(50);
      expect(g1.attributes.normal.count).toBe(g1.attributes.position.count);
    }

    // Verify fruit-curved sweeps a genuine crescent banana (ends sit higher in Y than the curved belly midpoint)
    const banana = getOrganicMeshGeometry("fruit-curved", [0.3, 0.08, 0.08], 1);
    const pos = banana.attributes.position;
    let midY = 0, midCount = 0, endY = 0, endCount = 0;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      if (Math.abs(x) < 0.03) { midY += y; midCount++; }
      if (Math.abs(x) > 0.12) { endY += y; endCount++; }
    }
    expect(midCount).toBeGreaterThan(0);
    expect(endCount).toBeGreaterThan(0);
    expect(endY / endCount).toBeGreaterThan(midY / midCount + 0.03);
  });

  test("all 13 SmallObjectShapes are bottom-grounded at y=0..h and have valid default PBR materials", () => {
    expect(SMALL_OBJECT_SHAPE_LIST.length).toBe(13);
    for (const shape of SMALL_OBJECT_SHAPE_LIST) {
      expect(isSmallObjectShape(shape)).toBe(true);
      const bounds = smallObjectBounds(shape, [0.25, 0.3, 0.25]);
      expect(bounds.minY).toBe(0);
      expect(bounds.maxY).toBeCloseTo(0.3, 5);
      expect(typeof smallObjectDefaultMaterial(shape)).toBe("string");
    }
    expect(isSmallObjectShape("box")).toBe(false);
  });

  test("semantic GLB resolution maps small-object shapes when present and falls back cleanly when missing", () => {
    const catalog = {
      "metal-spoon": { targetHeightM: 0.03 },
      "banana-bunch": { targetHeightM: 0.18 },
    };
    expect(resolveCatalogModelForKind("utensil-spoon", catalog)).toEqual({ modelId: "metal-spoon", targetHeightM: 0.03 });
    expect(resolveCatalogModelForKind("food-banana-bunch", catalog)).toEqual({ modelId: "banana-bunch", targetHeightM: 0.18 });
    expect(resolveCatalogModelForKind("cookware-pot", catalog)).toBeNull();
  });
});
