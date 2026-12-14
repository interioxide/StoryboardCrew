export type CatalogEntryInfo = {
  targetHeightM: number;
};

/** Semantic mapping from procedural dressing/prop kinds to canonical CC0 catalog model IDs. */
const SEMANTIC_MODEL_IDS: Record<string, string> = {
  fridge: "kitchen-fridge",
  chair: "wooden-chair",
  lamp: "table-lamp",
  laptop: "modern-laptop",
  cannon: "historic-cannon",
  chest: "treasure-chest",
  "treasure-chest": "treasure-chest",
};

/**
 * Resolves a semantic prop/dressing kind to a registered `.glb` model in `catalog` when available,
 * returning `null` to fall back seamlessly to the procedural 3D geometry.
 * Skips auto-upgrade when custom color/text/screen overrides are requested so author intent is preserved.
 */
export function resolveCatalogModelForKind(
  kind: string,
  catalog?: Record<string, CatalogEntryInfo>,
  opts?: { hasCustomOverrides?: boolean },
): { modelId: string; targetHeightM: number } | null {
  if (!catalog || opts?.hasCustomOverrides) return null;
  const candidateId = SEMANTIC_MODEL_IDS[kind] ?? kind;
  const entry = catalog[candidateId];
  if (!entry) return null;
  return { modelId: candidateId, targetHeightM: entry.targetHeightM };
}
