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
  | "sand";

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
};

export function materialPresetFor(kind: SurfaceMaterialKind = "matte"): PbrPreset {
  return MATERIAL_PRESETS[kind] ?? MATERIAL_PRESETS.matte;
}

/** True when a PBR preset defines physical clearcoat or sheen accents needing MeshPhysicalMaterial. */
export function usesPhysicalMaterial(preset: PbrPreset): boolean {
  return Boolean((preset.clearcoat && preset.clearcoat > 0) || (preset.sheen && preset.sheen > 0));
}
