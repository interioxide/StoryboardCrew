export type SurfaceMaterialKind =
  | "wood"
  | "stone"
  | "brick"
  | "metal"
  | "glass"
  | "fabric"
  | "plaster"
  | "plastic"
  | "ceramic"
  | "foliage"
  | "paper"
  | "matte"
  | "water"
  | "thatch"
  | "cloth"
  | "fur"
  | "feather"
  | "scales"
  | "tissue"
  | "membrane"
  | "rock"
  | "bark"
  | "roof-tile"
  | "stucco"
  | "asphalt"
  | "snow"
  | "sand"
  | "terracotta"
  | "ceramic-glazed"
  | "wicker"
  | "food-grain"
  | "food-baked"
  | "food-fruit"
  | "food-sauce"
  | "brushed-metal";

export type PbrPreset = {
  roughness: number;
  metalness: number;
  bumpScale: number;
  /** Tangent-space normal map strength in PBR mode (0 disables normal relief). */
  normalScale?: number;
  envMapIntensity: number;
  /** Optional glazed/varnished specular layer (rendered via MeshPhysicalMaterial in PBR mode). */
  clearcoat?: number;
  clearcoatRoughness?: number;
  /** Optional soft grazing-angle microfiber sheen for textiles and fur. */
  sheen?: number;
  sheenRoughness?: number;
  /** Optional index of refraction for dielectric specular response. */
  ior?: number;
};

/** Physically-based surface presets tuned for a warm, tactile stylized-PBR diorama look. */
export const MATERIAL_PRESETS: Record<SurfaceMaterialKind, PbrPreset> = {
  wood: { roughness: 0.62, metalness: 0.04, bumpScale: 0.035, normalScale: 0.55, envMapIntensity: 0.85 },
  stone: { roughness: 0.88, metalness: 0.02, bumpScale: 0.055, normalScale: 0.72, envMapIntensity: 0.6 },
  brick: { roughness: 0.86, metalness: 0.02, bumpScale: 0.06, normalScale: 0.78, envMapIntensity: 0.6 },
  metal: { roughness: 0.3, metalness: 0.78, bumpScale: 0.02, normalScale: 0.3, envMapIntensity: 1.25, clearcoat: 0.2, clearcoatRoughness: 0.25 },
  glass: { roughness: 0.1, metalness: 0.08, bumpScale: 0.0, normalScale: 0, envMapIntensity: 1.35, clearcoat: 0.9, clearcoatRoughness: 0.08, ior: 1.5 },
  fabric: { roughness: 0.92, metalness: 0.0, bumpScale: 0.04, normalScale: 0.45, envMapIntensity: 0.45, sheen: 0.45, sheenRoughness: 0.75 },
  cloth: { roughness: 0.92, metalness: 0.0, bumpScale: 0.04, normalScale: 0.45, envMapIntensity: 0.45, sheen: 0.45, sheenRoughness: 0.75 },
  plaster: { roughness: 0.84, metalness: 0.0, bumpScale: 0.025, normalScale: 0.38, envMapIntensity: 0.55 },
  plastic: { roughness: 0.38, metalness: 0.05, bumpScale: 0.01, normalScale: 0, envMapIntensity: 0.95, clearcoat: 0.35, clearcoatRoughness: 0.22 },
  ceramic: { roughness: 0.24, metalness: 0.05, bumpScale: 0.01, normalScale: 0, envMapIntensity: 1.1, clearcoat: 0.75, clearcoatRoughness: 0.14 },
  foliage: { roughness: 0.72, metalness: 0.02, bumpScale: 0.03, normalScale: 0.55, envMapIntensity: 0.7 },
  paper: { roughness: 0.94, metalness: 0.0, bumpScale: 0.012, normalScale: 0.22, envMapIntensity: 0.25 },
  matte: { roughness: 0.78, metalness: 0.03, bumpScale: 0.02, normalScale: 0, envMapIntensity: 0.65 },
  water: { roughness: 0.12, metalness: 0.06, bumpScale: 0.02, normalScale: 0.65, envMapIntensity: 1.35, clearcoat: 0.85, clearcoatRoughness: 0.08, ior: 1.33 },
  thatch: { roughness: 0.94, metalness: 0.0, bumpScale: 0.055, normalScale: 0.72, envMapIntensity: 0.45 },
  fur: { roughness: 0.9, metalness: 0.0, bumpScale: 0.045, normalScale: 0.45, envMapIntensity: 0.5, sheen: 0.55, sheenRoughness: 0.7 },
  feather: { roughness: 0.76, metalness: 0.04, bumpScale: 0.03, normalScale: 0.35, envMapIntensity: 0.7 },
  scales: { roughness: 0.44, metalness: 0.18, bumpScale: 0.04, normalScale: 0.5, envMapIntensity: 1.0 },
  tissue: { roughness: 0.52, metalness: 0.02, bumpScale: 0.035, normalScale: 0.4, envMapIntensity: 0.85 },
  membrane: { roughness: 0.22, metalness: 0.05, bumpScale: 0.02, normalScale: 0.25, envMapIntensity: 1.0 },
  rock: { roughness: 0.9, metalness: 0.02, bumpScale: 0.065, normalScale: 0.82, envMapIntensity: 0.52 },
  bark: { roughness: 0.92, metalness: 0.0, bumpScale: 0.06, normalScale: 0.78, envMapIntensity: 0.45 },
  "roof-tile": { roughness: 0.78, metalness: 0.03, bumpScale: 0.06, normalScale: 0.75, envMapIntensity: 0.65 },
  stucco: { roughness: 0.88, metalness: 0.0, bumpScale: 0.035, normalScale: 0.48, envMapIntensity: 0.5 },
  asphalt: { roughness: 0.86, metalness: 0.02, bumpScale: 0.045, normalScale: 0.62, envMapIntensity: 0.55 },
  snow: { roughness: 0.72, metalness: 0.0, bumpScale: 0.025, normalScale: 0.35, envMapIntensity: 0.85, sheen: 0.3, sheenRoughness: 0.6 },
  sand: { roughness: 0.88, metalness: 0.0, bumpScale: 0.04, normalScale: 0.52, envMapIntensity: 0.6 },
  terracotta: { roughness: 0.82, metalness: 0.02, bumpScale: 0.04, normalScale: 0.58, envMapIntensity: 0.55 },
  "ceramic-glazed": { roughness: 0.18, metalness: 0.04, bumpScale: 0.008, normalScale: 0.16, envMapIntensity: 1.25, clearcoat: 0.85, clearcoatRoughness: 0.1, ior: 1.52 },
  wicker: { roughness: 0.84, metalness: 0.0, bumpScale: 0.055, normalScale: 0.72, envMapIntensity: 0.52 },
  "food-grain": { roughness: 0.76, metalness: 0.0, bumpScale: 0.04, normalScale: 0.62, envMapIntensity: 0.65 },
  "food-baked": { roughness: 0.82, metalness: 0.0, bumpScale: 0.048, normalScale: 0.68, envMapIntensity: 0.5 },
  "food-fruit": { roughness: 0.48, metalness: 0.01, bumpScale: 0.022, normalScale: 0.36, envMapIntensity: 0.85, clearcoat: 0.2, clearcoatRoughness: 0.38 },
  "food-sauce": { roughness: 0.16, metalness: 0.03, bumpScale: 0.012, normalScale: 0.24, envMapIntensity: 1.2, clearcoat: 0.8, clearcoatRoughness: 0.12, ior: 1.38 },
  "brushed-metal": { roughness: 0.26, metalness: 0.85, bumpScale: 0.015, normalScale: 0.28, envMapIntensity: 1.35, clearcoat: 0.18, clearcoatRoughness: 0.22 },
};

export function materialPresetFor(kind: SurfaceMaterialKind = "matte"): PbrPreset {
  return MATERIAL_PRESETS[kind] ?? MATERIAL_PRESETS.matte;
}

/** True when a PBR preset defines physical clearcoat or sheen accents needing MeshPhysicalMaterial. */
export function usesPhysicalMaterial(preset: PbrPreset): boolean {
  return Boolean((preset.clearcoat && preset.clearcoat > 0) || (preset.sheen && preset.sheen > 0));
}

export type SurfaceFinish = "clean" | "worn" | "aged" | "wet";

const WEATHERABLE_KINDS = new Set<SurfaceMaterialKind>([
  "wood", "stone", "brick", "metal", "plaster", "stucco", "rock", "bark",
  "roof-tile", "asphalt", "thatch", "fabric", "cloth", "paper", "sand", "ceramic",
  "terracotta", "wicker", "brushed-metal",
]);

const POROUS_WET_KINDS = new Set<SurfaceMaterialKind>([
  "wood", "stone", "brick", "rock", "bark", "roof-tile", "asphalt", "stucco",
  "plaster", "sand", "fabric", "cloth", "thatch", "foliage", "matte",
  "terracotta", "wicker",
]);

/**
 * Resolves the effective surface finish from explicit part override, active scene weather/enclosure,
 * historical era, and channel `surface_wear` intensity.
 */
export function resolveSurfaceFinish(opts: {
  kind: SurfaceMaterialKind;
  explicitFinish?: SurfaceFinish;
  era?: string;
  weatherKind?: string;
  enclosureType?: string;
  surfaceWear?: number;
}): SurfaceFinish {
  if (opts.explicitFinish) return opts.explicitFinish;
  const isOutdoor =
    opts.enclosureType !== "room" &&
    opts.enclosureType !== "prison" &&
    opts.enclosureType !== "space" &&
    opts.enclosureType !== "underwater";
  if (isOutdoor && opts.weatherKind === "rain" && POROUS_WET_KINDS.has(opts.kind)) {
    return "wet";
  }
  const wear = opts.surfaceWear ?? 0.65;
  if (wear <= 0.05 || !WEATHERABLE_KINDS.has(opts.kind)) return "clean";
  if (opts.era === "ancient" || opts.era === "medieval") return wear >= 0.45 ? "aged" : "worn";
  if (opts.era === "renaissance" || opts.era === "early-modern" || opts.era === "vintage") return "worn";
  return "clean";
}

/** Modulates a PBR preset by surface finish (wet lowers roughness + adds clearcoat; worn/aged increase tactile relief). */
export function applyFinishToPreset(preset: PbrPreset, kind: SurfaceMaterialKind, finish: SurfaceFinish): PbrPreset {
  if (finish === "clean") return preset;
  if (finish === "wet") {
    return {
      ...preset,
      roughness: Math.max(0.12, preset.roughness * 0.46),
      envMapIntensity: Math.min(1.5, preset.envMapIntensity * 1.25),
      clearcoat: Math.max(preset.clearcoat ?? 0, kind === "water" ? 0.85 : 0.55),
      clearcoatRoughness: Math.min(preset.clearcoatRoughness ?? 0.25, 0.14),
    };
  }
  if (finish === "worn") {
    return {
      ...preset,
      roughness: Math.min(0.96, preset.roughness + 0.06),
      normalScale: preset.normalScale ? Math.min(1.0, preset.normalScale * 1.12) : preset.normalScale,
      bumpScale: preset.bumpScale * 1.1,
    };
  }
  // aged
  return {
    ...preset,
    roughness: Math.min(0.98, preset.roughness + 0.11),
    normalScale: preset.normalScale ? Math.min(1.15, preset.normalScale * 1.24) : preset.normalScale,
    bumpScale: preset.bumpScale * 1.2,
    envMapIntensity: Math.max(0.35, preset.envMapIntensity * 0.88),
  };
}

/**
 * Harmonizes an imported CC0 .glb material into the stylized-PBR range so external models match
 * procedural sets (clamping mirror-like or chalky roughness on non-glass materials and attaching
 * optional micro-roughness when untextured).
 */
export function harmonizeGlbMaterial(
  mat: {
    transparent?: boolean;
    opacity?: number;
    roughness?: number;
    metalness?: number;
    envMapIntensity?: number;
    roughnessMap?: unknown;
    map?: unknown;
    needsUpdate?: boolean;
  },
  microRoughnessMap?: unknown,
): void {
  const isGlass = Boolean(mat.transparent && (mat.opacity ?? 1) < 0.85);
  if (typeof mat.envMapIntensity === "number" || mat.envMapIntensity === undefined) {
    mat.envMapIntensity = Math.max(mat.envMapIntensity ?? 1, isGlass ? 1.2 : 0.85);
  }
  if (!isGlass) {
    if (typeof mat.roughness === "number") {
      mat.roughness = Math.max(0.22, Math.min(0.94, mat.roughness));
    }
    if (typeof mat.metalness === "number") {
      mat.metalness = Math.max(0, Math.min(0.88, mat.metalness));
    }
    if (!mat.roughnessMap && !mat.map && microRoughnessMap) {
      mat.roughnessMap = microRoughnessMap;
    }
  }
  mat.needsUpdate = true;
}

/** The engineering metals: told apart by reflection and surface as well as colour. */
export const ENGINEERING_FINISHES = {
  "forged-steel": { color: "#929BA7", metalness: 0.92, roughness: 0.3, grain: 0 },
  "cast-iron": { color: "#57504C", metalness: 0.55, roughness: 0.82, grain: 0.9 },
  aluminium: { color: "#C9CDD2", metalness: 0.8, roughness: 0.5, grain: 0.35 },
  copper: { color: "#C0754A", metalness: 0.95, roughness: 0.32, grain: 0 },
  brass: { color: "#C8A54E", metalness: 0.95, roughness: 0.24, grain: 0 },
  rubber: { color: "#222225", metalness: 0, roughness: 0.95, grain: 0.5 },
  "laminated-steel": { color: "#6E7783", metalness: 0.75, roughness: 0.55, grain: 0.2 },
  "enamelled-copper": { color: "#B5622F", metalness: 0.8, roughness: 0.28, grain: 0 },
  magnet: { color: "#8C9096", metalness: 0.35, roughness: 0.45, grain: 0 },
  // Building materials.
  concrete: { color: "#B9B5AA", metalness: 0, roughness: 0.9, grain: 0.7 },
  "reinforcing-steel": { color: "#4A5058", metalness: 0.75, roughness: 0.6, grain: 0.3 },
  brick: { color: "#A8462F", metalness: 0, roughness: 0.92, grain: 0.8 },
  timber: { color: "#D09A55", metalness: 0, roughness: 0.75, grain: 0.6 },
  glass: { color: "#A9D6E5", metalness: 0.2, roughness: 0.08, grain: 0 },
  soil: { color: "#5E4A36", metalness: 0, roughness: 1, grain: 1 },
  water: { color: "#2E6F95", metalness: 0.15, roughness: 0.15, grain: 0 },
  "mineral-wool": { color: "#E9C46A", metalness: 0, roughness: 1, grain: 1 },
  plaster: { color: "#EDE8DC", metalness: 0, roughness: 0.95, grain: 0.3 },
  rock: { color: "#8F8679", metalness: 0, roughness: 0.95, grain: 0.7 },
  clay: { color: "#5F7A52", metalness: 0, roughness: 0.95, grain: 0.6 },
} as const;
