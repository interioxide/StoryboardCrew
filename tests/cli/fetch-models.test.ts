import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { loadModelCatalog } from "../../src/assets/modelCatalog.js";
import { fetchSingleModel } from "../../src/cli/fetch-models.js";
import { makeSyntheticGlb } from "../assets/model-catalog.test.js";

describe("fetch-models triangle budget and catalog update", () => {
  test("rejects a GLB whose binary JSON chunk exceeds the CPU triangle budget", async () => {
    const dir = mkdtempSync(join(tmpdir(), "fm-tri-"));
    try {
      const modelsDir = join(dir, "models");
      const licensesPath = join(dir, "LICENSES.csv");
      writeFileSync(licensesPath, "file,source_url,license,attribution\n");

      const heavyGlb = makeSyntheticGlb({
        asset: { version: "2.0" },
        accessors: [{ count: 120_000, min: [0, 0, 0], max: [1, 1, 1] }],
        meshes: [{ primitives: [{ attributes: { POSITION: 0 }, mode: 4 }] }],
      });

      const fakeFetch: typeof fetch = async (input) => {
        const url = String(input);
        if (url.startsWith("https://api.poly.pizza/")) {
          return new Response(
            JSON.stringify({
              results: [{ ID: "heavy", Title: "Heavy", Licence: "CC0", Download: "https://static.poly.pizza/heavy.glb" }],
            }),
            { status: 200 },
          );
        }
        return new Response(new Uint8Array(heavyGlb), { status: 200 });
      };

      const res = await fetchSingleModel(
        { id: "heavy-statue", query: "heavy statue" },
        { fetchImpl: fakeFetch, polyPizzaApiKey: "k", modelsDir, licensesPath },
      );
      expect(res.status).toBe("missed");
      expect(res.reason).toMatch(/triangle budget/i);
      expect(existsSync(join(modelsDir, "heavy-statue.glb"))).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("saves a valid low-poly GLB and writes catalog.json with measured triCount and bounds", async () => {
    const dir = mkdtempSync(join(tmpdir(), "fm-ok-"));
    try {
      const modelsDir = join(dir, "models");
      const licensesPath = join(dir, "LICENSES.csv");
      writeFileSync(licensesPath, "file,source_url,license,attribution\n");

      const okGlb = makeSyntheticGlb({
        asset: { version: "2.0" },
        accessors: [
          { count: 120, min: [-0.4, 0, -0.35], max: [0.4, 1.8, 0.35] },
          { count: 600 },
        ],
        meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, mode: 4 }] }],
      });

      const fakeFetch: typeof fetch = async (input) => {
        const url = String(input);
        if (url.startsWith("https://api.poly.pizza/")) {
          return new Response(
            JSON.stringify({
              results: [{ ID: "fridge1", Title: "Retro Fridge", Licence: "CC0", Download: "https://static.poly.pizza/fridge.glb" }],
            }),
            { status: 200 },
          );
        }
        return new Response(new Uint8Array(okGlb), { status: 200 });
      };

      const res = await fetchSingleModel(
        { id: "retro-fridge", query: "retro fridge" },
        { fetchImpl: fakeFetch, polyPizzaApiKey: "k", modelsDir, licensesPath },
      );
      expect(res.status).toBe("downloaded");
      const catalog = loadModelCatalog(join(modelsDir, "catalog.json"));
      expect(catalog.models).toHaveLength(1);
      expect(catalog.models[0]).toMatchObject({
        id: "retro-fridge",
        targetHeightM: 1.8,
        triCount: 200,
        license: "CC0-1.0",
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
