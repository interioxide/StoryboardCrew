import { describe, expect, test } from "vitest";
import { resolveCatalogModelForKind } from "../../remotion/lib/modelMatch.js";

const SAMPLE_CATALOG = {
  "kitchen-fridge": { targetHeightM: 2.1 },
  "wooden-chair": { targetHeightM: 1.0 },
  "table-lamp": { targetHeightM: 0.55 },
};

describe("semantic GLB catalog auto-upgrade (resolveCatalogModelForKind)", () => {
  test("resolves matching dressing/prop kinds to catalog entries", () => {
    expect(resolveCatalogModelForKind("fridge", SAMPLE_CATALOG)).toEqual({
      modelId: "kitchen-fridge",
      targetHeightM: 2.1,
    });
    expect(resolveCatalogModelForKind("chair", SAMPLE_CATALOG)).toEqual({
      modelId: "wooden-chair",
      targetHeightM: 1.0,
    });
    expect(resolveCatalogModelForKind("lamp", SAMPLE_CATALOG)).toEqual({
      modelId: "table-lamp",
      targetHeightM: 0.55,
    });
  });

  test("falls back cleanly to null when no matching GLB exists or when custom overrides are present", () => {
    expect(resolveCatalogModelForKind("sofa", SAMPLE_CATALOG)).toBeNull();
    expect(resolveCatalogModelForKind("fridge", undefined)).toBeNull();
    expect(resolveCatalogModelForKind("chair", SAMPLE_CATALOG, { hasCustomOverrides: true })).toBeNull();
  });
});
