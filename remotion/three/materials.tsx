import React, { useMemo } from "react";
import { SHINES } from "./finish/lights";
import * as THREE from "three";
import {
  applyFinishToPreset,
  materialPresetFor,
  resolveSurfaceFinish,
  usesPhysicalMaterial,
  type SurfaceFinish,
  type SurfaceMaterialKind,
} from "../lib/materials";
import { patternFor } from "../lib/realisticSurface";
import { realisticSurface } from "./realistic/surface";
import { useRenderStyle } from "./RenderStyleContext";
import { getSurfaceBumpMap, getSurfacePbrSet } from "./textures";
import { toonGradient } from "./toon";

export {
  MATERIAL_PRESETS,
  applyFinishToPreset,
  materialPresetFor,
  resolveSurfaceFinish,
  usesPhysicalMaterial,
  type SurfaceFinish,
  type SurfaceMaterialKind,
  type PbrPreset,
} from "../lib/materials";

export type SurfaceMaterialProps = {
  color: string;
  kind?: SurfaceMaterialKind;
  /** Optional explicit surface finish; auto-resolved from scene era/weather when omitted. */
  finish?: SurfaceFinish;
  map?: THREE.Texture | null;
  normalMap?: THREE.Texture | null;
  normalScale?: number;
  bumpMap?: THREE.Texture | null;
  bumpScale?: number;
  roughnessMap?: THREE.Texture | null;
  roughness?: number;
  metalness?: number;
  emissive?: string;
  emissiveIntensity?: number;
  emissiveMap?: THREE.Texture | null;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  depthWrite?: boolean;
  vertexColors?: boolean;
  /** True when vertex colors carry monochrome AO (preserves `color` instead of forcing white). */
  aoVertexColors?: boolean;
  /** Disable automatic procedural albedo/normal/bump/roughness maps (e.g. for crisp signage or screens). */
  proceduralMaps?: boolean;
};

/**
 * Unified 3D surface material: renders physically-based `meshStandardMaterial` / `meshPhysicalMaterial`
 * with per-kind finish-modulated roughness/metalness and synchronized procedural albedo-variation,
 * tangent-space normal, roughness, and AO maps in `"pbr"` mode, or falls back to 3-band
 * `meshToonMaterial` in `"toon"` mode.
 */
export const SurfaceMaterial: React.FC<SurfaceMaterialProps> = ({
  color,
  kind = "matte",
  finish,
  map,
  normalMap,
  normalScale,
  bumpMap,
  bumpScale,
  roughnessMap,
  roughness,
  metalness,
  emissive,
  emissiveIntensity,
  emissiveMap,
  transparent,
  opacity,
  side,
  depthWrite,
  vertexColors,
  aoVertexColors,
  proceduralMaps = true,
}) => {
  const { look, shadingMode, sceneEra, weatherKind, enclosureType, surfaceWear, finish: cinematic } = useRenderStyle();

  const resolvedFinish = resolveSurfaceFinish({
    kind,
    explicitFinish: finish,
    era: sceneEra,
    weatherKind,
    enclosureType,
    surfaceWear,
  });
  const preset = applyFinishToPreset(materialPresetFor(kind), kind, resolvedFinish);

  const realistic = look === "realistic" && shadingMode === "pbr";
  const laid = Boolean(map) || !patternFor(kind);
  const wear = resolvedFinish === "clean" ? 0 : resolvedFinish === "aged" ? 1 : 0.5;
  const soak = resolvedFinish === "wet" ? 0.8 : 0, full = Boolean(cinematic);
  const patch = useMemo(() => (realistic ? realisticSurface(kind, laid, wear, undefined, full ? { soak: { value: soak } } : undefined) : {}), [realistic, kind, laid, wear, full, soak]);
  const pbrSet =
    shadingMode === "pbr" && proceduralMaps && (!realistic || laid)
      ? getSurfacePbrSet(kind, resolvedFinish)
      : null;

  // Custom diffuse maps or colored vertexColors bake their own albedo; procedural neutral albedo & aoVertexColors multiply `color`.
  const useCustomMap = Boolean(map);
  const resolvedMap = map ?? (pbrSet && !vertexColors ? pbrSet.map : null);
  const baseColor = useCustomMap || (vertexColors && !aoVertexColors) ? "#FFFFFF" : color;
  const useVertexColors = Boolean(vertexColors || aoVertexColors);

  const autoNormal =
    normalMap ??
    (shadingMode === "pbr" && !bumpMap && pbrSet && (preset.normalScale ?? 0) > 0
      ? pbrSet.normalMap
      : null);
  const autoBump = autoNormal ? null : (bumpMap ?? (proceduralMaps && (!realistic || laid) ? getSurfaceBumpMap(kind) : null));
  const autoRough = roughnessMap ?? (pbrSet ? pbrSet.roughnessMap : null);
  const resolvedNormalScale = normalScale ?? preset.normalScale ?? 0.5;
  const normalScaleVec = useMemo(
    () => new THREE.Vector2(resolvedNormalScale, resolvedNormalScale),
    [resolvedNormalScale],
  );

  if (shadingMode === "toon" && kind !== "metal" && kind !== "glass" && kind !== "water" && kind !== "membrane") {
    return (
      <meshToonMaterial
        color={baseColor}
        gradientMap={toonGradient(3)}
        {...(map ? { map } : {})}
        {...(bumpMap ? { bumpMap, bumpScale: bumpScale ?? 0.03 } : {})}
        {...(emissive ? { emissive, emissiveIntensity: emissiveIntensity ?? 0.8, ...(emissiveMap ? { emissiveMap } : {}), ...(emissiveMap ? {} : { userData: SHINES }) } : {})}
        {...(transparent !== undefined ? { transparent } : {})}
        {...(opacity !== undefined ? { opacity } : {})}
        {...(side !== undefined ? { side } : {})}
        {...(depthWrite !== undefined ? { depthWrite } : {})}
        {...(useVertexColors ? { vertexColors: true } : {})}
      />
    );
  }

  if (shadingMode === "pbr" && usesPhysicalMaterial(preset)) {
    return (
      <meshPhysicalMaterial
        {...patch}
        color={baseColor}
        roughness={roughness ?? preset.roughness}
        metalness={(metalness ?? preset.metalness) * (realistic && preset.metalness > 0.5 ? 0.72 : 1)}
        envMapIntensity={preset.envMapIntensity * (realistic && preset.metalness > 0.5 ? 1.9 : 1)}
        {...(preset.clearcoat !== undefined ? { clearcoat: preset.clearcoat, clearcoatRoughness: preset.clearcoatRoughness ?? 0.15 } : {})}
        {...(preset.sheen !== undefined ? { sheen: preset.sheen, sheenRoughness: preset.sheenRoughness ?? 0.75, sheenColor: "#F8FAFC" } : {})}
        {...(preset.ior !== undefined ? { ior: preset.ior } : {})}
        {...(resolvedMap ? { map: resolvedMap } : {})}
        {...(autoNormal ? { normalMap: autoNormal, normalScale: normalScaleVec } : {})}
        {...(autoBump ? { bumpMap: autoBump, bumpScale: bumpScale ?? preset.bumpScale } : {})}
        {...(autoRough ? { roughnessMap: autoRough } : {})}
        {...(emissive ? { emissive, emissiveIntensity: emissiveIntensity ?? 0.8, ...(emissiveMap ? { emissiveMap } : {}), ...(emissiveMap || kind === "membrane" ? {} : { userData: SHINES }) } : {})}
        {...(transparent !== undefined ? { transparent } : {})}
        {...(opacity !== undefined ? { opacity } : {})}
        {...(side !== undefined ? { side } : {})}
        {...(depthWrite !== undefined ? { depthWrite } : {})}
        {...(useVertexColors ? { vertexColors: true } : {})}
      />
    );
  }

  return (
    <meshStandardMaterial
      {...patch}
      color={baseColor}
      roughness={roughness ?? preset.roughness}
      metalness={(metalness ?? preset.metalness) * (realistic && preset.metalness > 0.5 ? 0.72 : 1)}
      envMapIntensity={preset.envMapIntensity * (realistic && preset.metalness > 0.5 ? 1.9 : 1)}
      {...(resolvedMap ? { map: resolvedMap } : {})}
      {...(autoNormal ? { normalMap: autoNormal, normalScale: normalScaleVec } : {})}
      {...(autoBump ? { bumpMap: autoBump, bumpScale: bumpScale ?? preset.bumpScale } : {})}
      {...(autoRough ? { roughnessMap: autoRough } : {})}
      {...(emissive ? { emissive, emissiveIntensity: emissiveIntensity ?? 0.8, ...(emissiveMap ? { emissiveMap } : {}), ...(emissiveMap || kind === "membrane" ? {} : { userData: SHINES }) } : {})}
      {...(transparent !== undefined ? { transparent } : {})}
      {...(opacity !== undefined ? { opacity } : {})}
      {...(side !== undefined ? { side } : {})}
      {...(depthWrite !== undefined ? { depthWrite } : {})}
      {...(useVertexColors ? { vertexColors: true } : {})}
    />
  );
};
