import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import {
  checkModelCatalogParity,
  inspectGlbStats,
  loadModelCatalog,
  MAX_GLB_TRIANGLES,
  upsertModelCatalogEntry,
} from "../../src/assets/modelCatalog.js";
import { resolveCatalogModelForKind } from "../../remotion/lib/modelMatch.js";

/** Builds a minimal valid binary glTF 2.0 (.glb) buffer with the given JSON chunk. */
export function makeSyntheticGlb(jsonObj: object): Uint8Array {
  const jsonBytes = new TextEncoder().encode(JSON.stringify(jsonObj));
  const paddedLen = Math.ceil(jsonBytes.length / 4) * 4;
  const totalLen = 12 + 8 + paddedLen;
  const buf = new Uint8Array(totalLen);
  const view = new DataView(buf.buffer);
  view.setUint32(0, 0x46546c67, true); // "glTF"
  view.setUint32(4, 2, true); // version 2
  view.setUint32(8, totalLen, true);
  view.setUint32(12, paddedLen, true);
  view.setUint32(16, 0x4e4f534a, true); // "JSON"
  buf.set(jsonBytes, 20);
  for (let i = jsonBytes.length; i < paddedLen; i++) buf[20 + i] = 0x20;
  return buf;
}

describe("GLB model catalog & binary inspector", () => {
  test("inspectGlbStats reads triangle count and bounding box from a valid GLB", () => {
    const glb = makeSyntheticGlb({
      asset: { version: "2.0" },
      accessors: [
        { count: 24, min: [-0.5, 0, -0.4], max: [0.5, 1.8, 0.4] },
        { count: 36 },
      ],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, mode: 4 }] }],
    });
    const stats = inspectGlbStats(glb);
    expect(stats.valid).toBe(true);
    expect(stats.triCount).toBe(12);
    expect(stats.bounds).toEqual({ width: 1, height: 1.8, depth: 0.8 });
  });

  test("upsertModelCatalogEntry persists sorted entries and checkModelCatalogParity verifies files + licenses", () => {
    const dir = mkdtempSync(join(tmpdir(), "cat-"));
    const catalogPath = join(dir, "catalog.json");
    const licensesPath = join(dir, "LICENSES.csv");
    writeFileSync(
      licensesPath,
      "file,source_url,license,attribution\nassets/models/retro-fridge.glb,https://example.com/fridge,CC0-1.0,Fridge\n",
    );
    writeFileSync(join(dir, "retro-fridge.glb"), makeSyntheticGlb({ asset: { version: "2.0" }, meshes: [] }));

    upsertModelCatalogEntry(
      {
        id: "retro-fridge",
        category: "appliance",
        tags: ["kitchen", "fridge"],
        targetHeightM: 1.85,
        footprint: [0.8, 0.75],
        triCount: 420,
        license: "CC0-1.0",
      },
      catalogPath,
    );

    const loaded = loadModelCatalog(catalogPath);
    expect(loaded.models).toHaveLength(1);
    expect(checkModelCatalogParity(loaded, dir, licensesPath)).toEqual([]);

    // Adding an unbacked/unlicensed model fails parity check
    upsertModelCatalogEntry(
      {
        id: "missing-chair",
        category: "furniture",
        tags: ["chair"],
        targetHeightM: 0.9,
        footprint: [0.6, 0.6],
        triCount: 200,
        license: "CC0-1.0",
      },
      catalogPath,
    );
    const errs = checkModelCatalogParity(loadModelCatalog(catalogPath), dir, licensesPath);
    expect(errs.some(e => e.includes("missing-chair.glb"))).toBe(true);
    expect(errs.some(e => e.includes("LICENSES.csv"))).toBe(true);
  });

  test("repo assets/models/catalog.json has valid parity with disk files and assets/LICENSES.csv", () => {
    const repoCatalog = loadModelCatalog("assets/models/catalog.json");
    expect(repoCatalog.models.length).toBeGreaterThan(0);
    expect(checkModelCatalogParity(repoCatalog, "assets/models", "assets/LICENSES.csv")).toEqual([]);
  });

  test("cellphone, old-rifle, modern-rifle, pistol, sword, and katana are valid cataloged GLBs with semantic resolution", () => {
    const repoCatalog = loadModelCatalog("assets/models/catalog.json");
    const byId = Object.fromEntries(repoCatalog.models.map(m => [m.id, m]));
    const expectedIds = ["cellphone", "old-rifle", "modern-rifle", "pistol", "sword", "katana"] as const;

    for (const id of expectedIds) {
      const entry = byId[id];
      expect(entry, `missing catalog entry for ${id}`).toBeDefined();
      const buf = readFileSync(join("assets/models", `${id}.glb`));
      const stats = inspectGlbStats(buf);
      expect(stats.valid).toBe(true);
      expect(stats.triCount).toBeGreaterThan(0);
      expect(stats.triCount).toBeLessThanOrEqual(MAX_GLB_TRIANGLES);
      expect(entry!.triCount).toBe(stats.triCount);
    }

    const catalogMap = Object.fromEntries(repoCatalog.models.map(m => [m.id, { targetHeightM: m.targetHeightM }]));
    expect(resolveCatalogModelForKind("smartphone", catalogMap)?.modelId).toBe("cellphone");
    expect(resolveCatalogModelForKind("musket", catalogMap)?.modelId).toBe("old-rifle");
    expect(resolveCatalogModelForKind("assault-rifle", catalogMap)?.modelId).toBe("modern-rifle");
    expect(resolveCatalogModelForKind("handgun", catalogMap)?.modelId).toBe("pistol");
    expect(resolveCatalogModelForKind("sword", catalogMap)?.modelId).toBe("sword");
    expect(resolveCatalogModelForKind("katana", catalogMap)?.modelId).toBe("katana");
  });
});
