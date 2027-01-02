import { describe, expect, test } from "vitest";
import { loadModelCatalog } from "../../src/assets/modelCatalog.js";

describe("RenderPlan modelCatalog integration", () => {
  test("loadModelCatalog loads assets/models/catalog.json cleanly", () => {
    const cat = loadModelCatalog();
    expect(cat.version).toBe(1);
    expect(Array.isArray(cat.models)).toBe(true);
  });
});
