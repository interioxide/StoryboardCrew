import { describe, expect, it } from "vitest";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  fetchSingleModel,
  isValidGlb,
  main,
  normalizeCommercialLicense,
  parseHeroModelsSection,
} from "../../src/cli/fetch-models.js";

function makeFakeGlb(size = 256): Uint8Array<ArrayBuffer> {
  const buf = new Uint8Array(new ArrayBuffer(size));
  buf[0] = 0x67; // g
  buf[1] = 0x6c; // l
  buf[2] = 0x54; // T
  buf[3] = 0x46; // F
  return buf;
}

describe("fetch-models", () => {
  it("parses ## Hero 3D Models section and skips none/duplicates", () => {
    const md = `# Style Bible
## Recurring World Landmarks & Motifs
- Something

## Hero 3D Models
- \`spanish-galleon\`: wooden 16th century galleon ship
- medieval-cannon
- spanish-galleon: duplicate ignored
- none

## Thumbnail Hero Direction
- Keep bright
`;
    expect(parseHeroModelsSection(md)).toEqual([
      { id: "spanish-galleon", query: "wooden 16th century galleon ship" },
      { id: "medieval-cannon", query: "medieval cannon" },
    ]);
  });

  it("allows only commercial-safe CC0 and CC-BY licenses and rejects NC", () => {
    expect(normalizeCommercialLicense("CC0")).toBe("CC0-1.0");
    expect(normalizeCommercialLicense("Public Domain")).toBe("CC0-1.0");
    expect(normalizeCommercialLicense("CC-BY 3.0")).toBe("CC-BY-3.0");
    expect(normalizeCommercialLicense("CC-BY 4.0")).toBe("CC-BY-4.0");
    expect(normalizeCommercialLicense("CC-BY-NC 4.0")).toBeNull();
    expect(normalizeCommercialLicense("All Rights Reserved")).toBeNull();
  });

  it("validates GLB magic header and rejects HTML/tiny buffers", () => {
    expect(isValidGlb(makeFakeGlb(256))).toBe(true);
    expect(isValidGlb(new TextEncoder().encode("<html>404</html>"))).toBe(false);
    expect(isValidGlb(makeFakeGlb(32))).toBe(false);
  });

  it("downloads from Poly Pizza (preferring CC0 over CC-BY), writes .glb, logs LICENSES.csv, and caches on re-run", async () => {
    const dir = mkdtempSync(join(tmpdir(), "fetch-models-"));
    try {
      const modelsDir = join(dir, "models");
      const licensesPath = join(dir, "LICENSES.csv");
      writeFileSync(licensesPath, "file,source_url,license,attribution\n");
      const fakeGlb = makeFakeGlb(512);
      let calls = 0;

      const fakeFetch: typeof fetch = async (input) => {
        calls++;
        const url = String(input);
        if (url.startsWith("https://api.poly.pizza/v1.1/search/")) {
          return new Response(
            JSON.stringify({
              results: [
                {
                  ID: "nc1",
                  Title: "NC Ship",
                  Licence: "CC-BY-NC 4.0",
                  Download: "https://static.poly.pizza/nc.glb",
                  TriCount: 500,
                },
                {
                  ID: "by1",
                  Title: "BY Galleon",
                  Licence: "CC-BY 3.0",
                  Download: "https://static.poly.pizza/by.glb",
                  TriCount: 1200,
                  Creator: { Username: "alice" },
                },
                {
                  ID: "cc01",
                  Title: "CC0 Galleon",
                  Licence: "CC0",
                  Download: "https://static.poly.pizza/cc0.glb",
                  TriCount: 2400,
                  Creator: { Username: "quaternius" },
                },
              ],
            }),
            { status: 200 },
          );
        }
        if (url === "https://static.poly.pizza/cc0.glb") {
          return new Response(fakeGlb, { status: 200 });
        }
        return new Response("not found", { status: 404 });
      };

      const res1 = await fetchSingleModel(
        { id: "spanish-galleon", query: "galleon ship" },
        { fetchImpl: fakeFetch, polyPizzaApiKey: "test-key", modelsDir, licensesPath },
      );
      expect(res1).toEqual({
        status: "downloaded",
        path: "assets/models/spanish-galleon.glb",
        provider: "poly-pizza",
      });
      expect(existsSync(join(modelsDir, "spanish-galleon.glb"))).toBe(true);
      const csv = readFileSync(licensesPath, "utf8");
      expect(csv).toContain("assets/models/spanish-galleon.glb");
      expect(csv).toContain("CC0-1.0");
      expect(csv).toContain("https://poly.pizza/m/cc01");

      // Second call uses cached file with zero network requests
      const prevCalls = calls;
      const res2 = await fetchSingleModel(
        { id: "spanish-galleon", query: "galleon ship" },
        { fetchImpl: fakeFetch, polyPizzaApiKey: "test-key", modelsDir, licensesPath },
      );
      expect(res2.status).toBe("cached");
      expect(calls).toBe(prevCalls);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("falls back to Smithsonian 3D CC0 when no Poly Pizza key is set", async () => {
    const dir = mkdtempSync(join(tmpdir(), "fetch-models-si-"));
    try {
      const modelsDir = join(dir, "models");
      const licensesPath = join(dir, "LICENSES.csv");
      writeFileSync(licensesPath, "file,source_url,license,attribution\n");
      const stylePath = join(dir, "style-bible.md");
      writeFileSync(stylePath, "## Hero 3D Models\n- mammoth-skull: woolly mammoth skull\n");
      const fakeGlb = makeFakeGlb(512);
      const logs: string[] = [];

      const fakeFetch: typeof fetch = async (input) => {
        const url = String(input);
        if (url.startsWith("https://3d-api.si.edu/api/v1/content/search")) {
          return new Response(
            JSON.stringify({
              rows: [
                {
                  id: "si-1",
                  title: "Woolly Mammoth Skull",
                  content: {
                    descriptiveNonRepeating: {
                      record_link: "https://3d.si.edu/object/mammoth",
                      online_media: {
                        media: [
                          {
                            usage: { access: "CC0" },
                            resources: [{ url: "https://3d-api.si.edu/downloads/mammoth.glb" }],
                          },
                        ],
                      },
                    },
                  },
                },
              ],
            }),
            { status: 200 },
          );
        }
        if (url === "https://3d-api.si.edu/downloads/mammoth.glb") {
          return new Response(fakeGlb, { status: 200 });
        }
        return new Response("not found", { status: 404 });
      };

      const code = await main([dir], {
        fetchImpl: fakeFetch,
        polyPizzaApiKey: "",
        modelsDir,
        licensesPath,
        log: m => logs.push(m),
      });
      expect(code).toBe(0);
      expect(logs.some(l => l.includes("downloaded: assets/models/mammoth-skull.glb (smithsonian-3d)"))).toBe(true);
      expect(existsSync(join(modelsDir, "mammoth-skull.glb"))).toBe(true);
      expect(readFileSync(licensesPath, "utf8")).toContain("Smithsonian 3D Open Access");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
