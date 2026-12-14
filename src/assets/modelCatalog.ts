import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { z } from "zod";
import { checkAssetsLicensed, loadLicenseLedger } from "./licenses.js";

/** Maximum triangle count allowed for CPU-only Three.js rendering. */
export const MAX_GLB_TRIANGLES = 25_000;

export const CommercialLicenseSchema = z.enum(["CC0-1.0", "CC-BY-3.0", "CC-BY-4.0"]);

export const ModelCatalogEntrySchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,47}$/, "model id must be lowercase slug"),
  category: z.string().min(1),
  tags: z.array(z.string().min(1)).default([]),
  /** Real-world height in metres (used by Props3D normalizeGlbScene when scale = 1). */
  targetHeightM: z.number().positive().max(50),
  /** Approximate [width, depth] footprint in metres at scale = 1. */
  footprint: z.tuple([z.number().positive(), z.number().positive()]),
  /** Measured triangle count of the .glb mesh. */
  triCount: z.number().int().nonnegative(),
  license: CommercialLicenseSchema,
  /** Optional real-world habitat domain (e.g. "water-surface", "land-vehicle", "outdoor-land") for placement validation. */
  domain: z.enum([
    "water-surface", "underwater", "airborne", "space", "land-vehicle",
    "outdoor-land", "island", "indoor-floor", "wall-mounted", "land-actor", "any",
  ]).optional(),
});

export type ModelCatalogEntry = z.infer<typeof ModelCatalogEntrySchema>;

export const ModelCatalogSchema = z.object({
  version: z.literal(1).default(1),
  models: z.array(ModelCatalogEntrySchema).default([]),
});

export type ModelCatalog = z.infer<typeof ModelCatalogSchema>;

export function loadModelCatalog(path = "assets/models/catalog.json"): ModelCatalog {
  if (!existsSync(path)) return { version: 1, models: [] };
  const raw = JSON.parse(readFileSync(path, "utf8"));
  return ModelCatalogSchema.parse(raw);
}

export function saveModelCatalog(catalog: ModelCatalog, path = "assets/models/catalog.json"): void {
  const parsed = ModelCatalogSchema.parse(catalog);
  mkdirSync(dirname(path), { recursive: true });
  const sorted: ModelCatalog = {
    version: 1,
    models: [...parsed.models].sort((a, b) => a.id.localeCompare(b.id)),
  };
  writeFileSync(path, `${JSON.stringify(sorted, null, 2)}\n`);
}

export function upsertModelCatalogEntry(entry: ModelCatalogEntry, path = "assets/models/catalog.json"): ModelCatalog {
  const valid = ModelCatalogEntrySchema.parse(entry);
  const catalog = loadModelCatalog(path);
  const next = catalog.models.filter(m => m.id !== valid.id);
  next.push(valid);
  const updated: ModelCatalog = { version: 1, models: next };
  saveModelCatalog(updated, path);
  return updated;
}

/** Verifies every catalog entry exists on disk as assets/models/<id>.glb and has a valid license row. */
export function checkModelCatalogParity(
  catalog: ModelCatalog,
  modelsDir = "assets/models",
  licensesPath = "assets/LICENSES.csv",
): string[] {
  const errs: string[] = [];
  const ledger = loadLicenseLedger(licensesPath);
  const seen = new Set<string>();
  for (const m of catalog.models) {
    if (seen.has(m.id)) errs.push(`duplicate model id "${m.id}" in catalog`);
    seen.add(m.id);
    const diskPath = join(modelsDir, `${m.id}.glb`);
    if (!existsSync(diskPath)) {
      errs.push(`catalog model "${m.id}" is missing file ${diskPath}`);
    }
    const relPath = `assets/models/${m.id}.glb`;
    errs.push(...checkAssetsLicensed([relPath], ledger));
  }
  return errs;
}

export type GlbStats = {
  valid: boolean;
  triCount: number;
  bounds?: { width: number; height: number; depth: number };
};

/**
 * Parses the binary glTF 2.0 header and JSON chunk directly in Node to compute triangle count
 * and bounding-box dimensions without requiring WebGL or heavy 3D loaders.
 */
export function inspectGlbStats(buf: Uint8Array): GlbStats {
  if (buf.byteLength < 20) return { valid: false, triCount: 0 };
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const magic = view.getUint32(0, true);
  if (magic !== 0x46546c67) return { valid: false, triCount: 0 }; // "glTF"
  const version = view.getUint32(4, true);
  if (version !== 2) return { valid: false, triCount: 0 };

  const chunkLen = view.getUint32(12, true);
  const chunkType = view.getUint32(16, true);
  if (chunkType !== 0x4e4f534a || 20 + chunkLen > buf.byteLength) {
    return { valid: false, triCount: 0 }; // "JSON"
  }

  let json: {
    accessors?: Array<{ count?: number; min?: number[]; max?: number[] }>;
    meshes?: Array<{ primitives?: Array<{ indices?: number; mode?: number; attributes?: { POSITION?: number } }> }>;
  };
  try {
    const text = new TextDecoder("utf-8").decode(buf.subarray(20, 20 + chunkLen));
    json = JSON.parse(text);
  } catch {
    return { valid: false, triCount: 0 };
  }

  const accessors = Array.isArray(json.accessors) ? json.accessors : [];
  const meshes = Array.isArray(json.meshes) ? json.meshes : [];
  let triCount = 0;
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

  for (const mesh of meshes) {
    for (const prim of mesh.primitives ?? []) {
      const mode = prim.mode ?? 4; // 4 = TRIANGLES, 5 = TRIANGLE_STRIP, 6 = TRIANGLE_FAN
      const idxAcc = prim.indices !== undefined ? accessors[prim.indices] : undefined;
      const posAcc = prim.attributes?.POSITION !== undefined ? accessors[prim.attributes.POSITION] : undefined;
      const count = idxAcc?.count ?? posAcc?.count ?? 0;
      if (mode === 4) triCount += Math.floor(count / 3);
      else if (mode === 5 || mode === 6) triCount += Math.max(0, count - 2);

      if (posAcc?.min && posAcc.max && posAcc.min.length >= 3 && posAcc.max.length >= 3) {
        minX = Math.min(minX, posAcc.min[0]!);
        minY = Math.min(minY, posAcc.min[1]!);
        minZ = Math.min(minZ, posAcc.min[2]!);
        maxX = Math.max(maxX, posAcc.max[0]!);
        maxY = Math.max(maxY, posAcc.max[1]!);
        maxZ = Math.max(maxZ, posAcc.max[2]!);
      }
    }
  }

  const bounds =
    Number.isFinite(minX) && Number.isFinite(maxX)
      ? {
          width: Math.max(0.01, maxX - minX),
          height: Math.max(0.01, maxY - minY),
          depth: Math.max(0.01, maxZ - minZ),
        }
      : undefined;

  return { valid: true, triCount, bounds };
}
