import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { loadDotEnv } from "../config/env.js";
import { appendLicenseEntry, loadLicenseLedger } from "../assets/licenses.js";
import { inspectGlbStats, MAX_GLB_TRIANGLES, upsertModelCatalogEntry } from "../assets/modelCatalog.js";

/** Max GLB file size (15 MB) so CPU-only Three.js renders stay fast. */
export const MAX_GLB_BYTES = 15 * 1024 * 1024;
export { MAX_GLB_TRIANGLES };
const SAFE_ID_RE = /^[a-z0-9][a-z0-9_-]{0,47}$/;

export type ModelRequest = {
  id: string;
  query: string;
};

export type ModelCandidate = {
  downloadUrl: string;
  sourceUrl: string;
  license: "CC0-1.0" | "CC-BY-3.0" | "CC-BY-4.0";
  attribution: string;
  provider: "poly-pizza" | "smithsonian-3d";
  triCount?: number;
};

export type FetchModelsDeps = {
  fetchImpl?: typeof fetch;
  polyPizzaApiKey?: string;
  modelsDir?: string;
  licensesPath?: string;
  catalogPath?: string;
  maxTriangles?: number;
  log?: (msg: string) => void;
  err?: (msg: string) => void;
};

/** Checks that a buffer starts with the binary glTF (.glb) 4-byte magic header "glTF". */
export function isValidGlb(buf: Uint8Array): boolean {
  return (
    buf.byteLength >= 128 &&
    buf.byteLength <= MAX_GLB_BYTES &&
    buf[0] === 0x67 && // 'g'
    buf[1] === 0x6c && // 'l'
    buf[2] === 0x54 && // 'T'
    buf[3] === 0x46    // 'F'
  );
}

/**
 * Normalizes a license string to an allowed commercial-safe SPDX identifier.
 * Strictly rejects NonCommercial (NC) and unknown licenses.
 */
export function normalizeCommercialLicense(raw: string | undefined): "CC0-1.0" | "CC-BY-3.0" | "CC-BY-4.0" | null {
  if (!raw) return null;
  const s = raw.trim().toUpperCase();
  if (/\bNC\b|NON-?COMMERCIAL|\/BY-NC\b/.test(s)) return null;
  if (/CC0|PUBLIC\s*DOMAIN|PUBLICDOMAIN\/ZERO/.test(s)) return "CC0-1.0";
  if (/CC[\s-]*BY[\s-]*4(?:\.0)?|LICENSES\/BY\/4\.0/.test(s)) return "CC-BY-4.0";
  if (/CC[\s-]*BY[\s-]*3(?:\.0)?|LICENSES\/BY\/3\.0/.test(s)) return "CC-BY-3.0";
  if (/^CC[\s-]*BY$/.test(s)) return "CC-BY-4.0";
  return null;
}

/** Converts arbitrary label/text into a safe kebab-case model id. */
export function slugifyModelId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\.glb$/i, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

/**
 * Parses `## Hero 3D Models` (or `### Hero 3D Models`) from a style-bible.md file.
 * Supports lines like:
 *   - `spanish-galleon`: wooden 16th century galleon ship
 *   - saltwater-crocodile: saltwater crocodile
 *   - medieval-cannon
 */
export function parseHeroModelsSection(md: string): ModelRequest[] {
  const lines = md.split(/\r?\n/);
  const out: ModelRequest[] = [];
  const seen = new Set<string>();
  let inSection = false;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (/^#{2,3}\s+hero\s+3d\s+models\b/i.test(trimmed)) {
      inSection = true;
      continue;
    }
    if (inSection && /^#{1,3}\s+/.test(trimmed)) {
      break;
    }
    if (!inSection) continue;
    if (!/^[-*]\s+/.test(trimmed)) continue;

    const body = trimmed.replace(/^[-*]\s+/, "").trim();
    if (!body || /^(none|n\/a|null|-)$/i.test(body)) continue;

    const colonIdx = body.indexOf(":");
    let rawId: string;
    let query: string;
    if (colonIdx > 0) {
      rawId = body.slice(0, colonIdx).replace(/[`*]/g, "").trim();
      query = body.slice(colonIdx + 1).replace(/[`*]/g, "").trim();
    } else {
      rawId = body.replace(/[`*]/g, "").trim();
      query = rawId.replace(/[-_]+/g, " ");
    }

    const id = slugifyModelId(rawId);
    if (!id || !SAFE_ID_RE.test(id) || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, query: query || id.replace(/-/g, " ") });
  }
  return out;
}

/** Searches Poly Pizza API v1.1 for a commercial-safe CC0 or CC-BY .glb model. */
export async function searchPolyPizza(
  query: string,
  apiKey: string,
  fetchImpl: typeof fetch,
): Promise<ModelCandidate | null> {
  const url = `https://api.poly.pizza/v1.1/search/${encodeURIComponent(query)}?Limit=8`;
  const res = await fetchImpl(url, {
    headers: { "x-auth-token": apiKey, Accept: "application/json" },
  });
  if (!res.ok) return null;

  const data = (await res.json()) as {
    results?: Array<{
      ID?: string;
      Title?: string;
      Licence?: string;
      License?: string;
      Attribution?: string;
      Download?: string;
      TriCount?: number;
      "Tri Count"?: number;
      Creator?: { Username?: string };
    }>;
  };
  const items = Array.isArray(data.results) ? data.results : [];

  const queryWords = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(w => w.length >= 2);

  type Scored = ModelCandidate & { titleScore: number; origIdx: number };
  const candidates: Scored[] = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i]!;
    if (!item.Download || !/\.glb(\?|$)/i.test(item.Download)) continue;
    const lic = normalizeCommercialLicense(item.Licence ?? item.License ?? item.Attribution);
    if (!lic) continue;
    const creator = item.Creator?.Username?.trim() || "Poly Pizza creator";
    const title = item.Title?.trim() || query;
    const titleLower = title.toLowerCase();
    const matchedWords = queryWords.filter(w => titleLower.includes(w)).length;
    const titleScore =
      queryWords.length === 0
        ? 1
        : matchedWords === queryWords.length
          ? 0
          : matchedWords > 0
            ? 1
            : 2;
    const pageUrl = item.ID ? `https://poly.pizza/m/${item.ID}` : item.Download;
    const tris = typeof item["Tri Count"] === "number" ? item["Tri Count"] : item.TriCount;
    candidates.push({
      downloadUrl: item.Download,
      sourceUrl: pageUrl,
      license: lic,
      attribution: item.Attribution?.trim() || `${title} by ${creator} via Poly Pizza (${lic})`,
      provider: "poly-pizza",
      triCount: typeof tris === "number" ? tris : undefined,
      titleScore,
      origIdx: i,
    });
  }

  if (candidates.length === 0) return null;
  // Rank by: 1) Title relevance (never pick "Snake" when "Crocodile" exists),
  // 2) CC0 over CC-BY, 3) Moderate detail (~1k–35k tris), 4) Poly Pizza relevance order.
  candidates.sort((a, b) => {
    if (a.titleScore !== b.titleScore) return a.titleScore - b.titleScore;
    const licScore = (c: ModelCandidate) => (c.license === "CC0-1.0" ? 0 : 1);
    const licDiff = licScore(a) - licScore(b);
    if (licDiff !== 0) return licDiff;
    const detailPenalty = (c: ModelCandidate) => {
      const t = c.triCount ?? 2000;
      if (t > 40000) return 2;
      if (t < 800) return 1;
      return 0;
    };
    const detDiff = detailPenalty(a) - detailPenalty(b);
    if (detDiff !== 0) return detDiff;
    return a.origIdx - b.origIdx;
  });
  return candidates[0] ?? null;
}

/** Searches Smithsonian 3D Open Access (no API key needed, CC0 only) for a .glb model. */
export async function searchSmithsonian3d(
  query: string,
  fetchImpl: typeof fetch,
): Promise<ModelCandidate | null> {
  const url = `https://3d-api.si.edu/api/v1/content/search?q=${encodeURIComponent(query)}&rows=6`;
  const res = await fetchImpl(url, {
    headers: { Accept: "application/json", "User-Agent": "StoryboardCrew/1.0" },
  });
  if (!res.ok) return null;

  const data = (await res.json()) as {
    rows?: Array<{
      id?: string;
      title?: string;
      content?: {
        freetext?: { dataSource?: Array<{ content?: string }> };
        descriptiveNonRepeating?: {
          record_link?: string;
          online_media?: {
            media?: Array<{
              usage?: { access?: string };
              resources?: Array<{ url?: string; label?: string }>;
            }>;
          };
        };
      };
    }>;
  };
  const rows = Array.isArray(data.rows) ? data.rows : [];

  for (const row of rows) {
    const mediaList = row.content?.descriptiveNonRepeating?.online_media?.media ?? [];
    for (const m of mediaList) {
      if (!/cc0/i.test(m.usage?.access ?? "")) continue;
      const glbRes = (m.resources ?? []).find(r => r.url && /\.glb(\?|$)/i.test(r.url));
      if (!glbRes?.url) continue;
      const title = row.title?.trim() || query;
      const sourceUrl = row.content?.descriptiveNonRepeating?.record_link || glbRes.url;
      return {
        downloadUrl: glbRes.url,
        sourceUrl,
        license: "CC0-1.0",
        attribution: `${title} via Smithsonian 3D Open Access (CC0-1.0)`,
        provider: "smithsonian-3d",
      };
    }
  }
  return null;
}

export async function fetchSingleModel(
  req: ModelRequest,
  deps: FetchModelsDeps = {},
): Promise<{ status: "cached" | "downloaded" | "missed"; path?: string; provider?: string; reason?: string }> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const modelsDir = resolve(deps.modelsDir ?? "assets/models");
  const licensesPath = deps.licensesPath ?? "assets/LICENSES.csv";
  const catalogPath = deps.catalogPath ?? join(modelsDir, "catalog.json");
  const maxTriangles = deps.maxTriangles ?? MAX_GLB_TRIANGLES;
  const destPath = join(modelsDir, `${req.id}.glb`);
  const relPath = `assets/models/${req.id}.glb`;

  if (existsSync(destPath)) {
    const existing = readFileSync(destPath);
    if (isValidGlb(existing)) {
      return { status: "cached", path: relPath };
    }
  }

  let candidate: ModelCandidate | null = null;
  const polyKey = (deps.polyPizzaApiKey ?? process.env.POLY_PIZZA_API_KEY)?.trim();

  if (polyKey) {
    try {
      candidate = await searchPolyPizza(req.query, polyKey, fetchImpl);
    } catch {
      // Fall through to Smithsonian 3D
    }
  }

  if (!candidate) {
    try {
      candidate = await searchSmithsonian3d(req.query, fetchImpl);
    } catch {
      // No candidate available
    }
  }

  if (!candidate) {
    const hint = polyKey ? "no CC0/CC-BY .glb match found" : "no Smithsonian CC0 match (set POLY_PIZZA_API_KEY in .env for Poly Pizza catalog)";
    return { status: "missed", reason: hint };
  }

  const dlRes = await fetchImpl(candidate.downloadUrl, {
    headers: { "User-Agent": "StoryboardCrew/1.0" },
  });
  if (!dlRes.ok) {
    return { status: "missed", reason: `download HTTP ${dlRes.status}` };
  }
  const buf = new Uint8Array(await dlRes.arrayBuffer());
  if (!isValidGlb(buf)) {
    return { status: "missed", reason: `invalid or oversized .glb (${buf.byteLength} bytes)` };
  }

  const stats = inspectGlbStats(buf);
  const measuredTris = stats.valid ? stats.triCount : (candidate.triCount ?? 0);
  if (measuredTris > maxTriangles) {
    return { status: "missed", reason: `exceeds CPU triangle budget (${measuredTris} > ${maxTriangles} tris)` };
  }

  mkdirSync(modelsDir, { recursive: true });
  writeFileSync(destPath, buf);

  // Append license row if not already present in assets/LICENSES.csv
  const existingLicenses = existsSync(licensesPath) ? loadLicenseLedger(licensesPath) : [];
  if (!existingLicenses.some(r => r.file === relPath)) {
    appendLicenseEntry(
      {
        file: relPath,
        source_url: candidate.sourceUrl,
        license: candidate.license,
        attribution: candidate.attribution,
      },
      licensesPath,
    );
  }

  // Record in assets/models/catalog.json so scene-director and Props3D know its real-world scale and footprint
  const targetHeightM = stats.bounds && stats.bounds.height >= 0.15 && stats.bounds.height <= 20
    ? Number(stats.bounds.height.toFixed(2))
    : 1.5;
  const aspectW = stats.bounds ? Math.max(0.25, Number(((stats.bounds.width / stats.bounds.height) * targetHeightM).toFixed(2))) : 1.0;
  const aspectD = stats.bounds ? Math.max(0.25, Number(((stats.bounds.depth / stats.bounds.height) * targetHeightM).toFixed(2))) : 1.0;
  upsertModelCatalogEntry(
    {
      id: req.id,
      category: "prop",
      tags: req.query.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).slice(0, 6),
      targetHeightM,
      footprint: [aspectW, aspectD],
      triCount: measuredTris,
      license: candidate.license,
    },
    catalogPath,
  );

  return { status: "downloaded", path: relPath, provider: candidate.provider };
}

export async function main(argv: string[], deps: FetchModelsDeps = {}): Promise<number> {
  loadDotEnv();
  const log = deps.log ?? console.log;
  const err = deps.err ?? console.error;

  const qIdx = argv.indexOf("--query");
  const idIdx = argv.indexOf("--id");

  let requests: ModelRequest[] = [];
  if (qIdx >= 0) {
    const query = argv[qIdx + 1]?.trim();
    const rawId = idIdx >= 0 ? argv[idIdx + 1]?.trim() : query;
    if (!query || !rawId) {
      err("Usage: npm run fetch-models -- <video-dir|style-bible.md>  |  npm run fetch-models -- --query \"<search>\" [--id <slug>]");
      return 3;
    }
    requests = [{ id: slugifyModelId(rawId), query }];
  } else {
    const target = argv[0];
    if (!target) {
      err("Usage: npm run fetch-models -- <video-dir|style-bible.md>  |  npm run fetch-models -- --query \"<search>\" [--id <slug>]");
      return 3;
    }
    const styleBiblePath = target.endsWith(".md") ? target : join(target, "style-bible.md");
    if (!existsSync(styleBiblePath)) {
      log(`fetch-models: no style-bible.md at ${styleBiblePath}, skipping.`);
      return 0;
    }
    requests = parseHeroModelsSection(readFileSync(styleBiblePath, "utf8"));
  }

  if (requests.length === 0) {
    log("fetch-models: no Hero 3D Models requested, nothing to download.");
    return 0;
  }

  for (const req of requests) {
    const res = await fetchSingleModel(req, deps);
    if (res.status === "cached") {
      log(`cached: ${res.path}`);
    } else if (res.status === "downloaded") {
      log(`downloaded: ${res.path} (${res.provider})`);
    } else {
      log(`miss: ${req.id} (${res.reason ?? "not found"}) — scene-director will use built-in shapes/setPieces`);
    }
  }
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then(code => process.exit(code));
}
