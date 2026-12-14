import React, { useMemo } from "react";
import * as THREE from "three";
import { materialPresetFor, usesPhysicalMaterial, type SurfaceMaterialKind } from "../lib/materials";
import { useRenderStyle } from "./RenderStyleContext";
import { getSurfaceBumpMap, getSurfaceNormalMap, getSurfaceRoughnessMap } from "./textures";
import { toonGradient } from "./toon";

export { MATERIAL_PRESETS, materialPresetFor, usesPhysicalMaterial, type SurfaceMaterialKind, type PbrPreset } from "../lib/materials";

export type SurfaceMaterialProps = {
  color: string;
  kind?: SurfaceMaterialKind;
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
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  depthWrite?: boolean;
  vertexColors?: boolean;
  /** Disable automatic procedural normal/bump/roughness maps (e.g. for crisp signage or screens). */
  proceduralMaps?: boolean;
};

/**
 * Unified 3D surface material: renders physically-based `meshStandardMaterial` / `meshPhysicalMaterial`
 * with per-kind roughness/metalness and cached procedural tangent-space normal + roughness maps in `"pbr"` mode,
 * or falls back to legacy 3-band `meshToonMaterial` in `"toon"` mode.
 */
export const SurfaceMaterial: React.FC<SurfaceMaterialProps> = ({
  color,
  kind = "matte",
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
  transparent,
  opacity,
  side,
  depthWrite,
  vertexColors,
  proceduralMaps = true,
}) => {
  const { shadingMode } = useRenderStyle();
  const baseColor = map || vertexColors ? "#FFFFFF" : color;

  const preset = materialPresetFor(kind);
  const autoNormal =
    normalMap ??
    (shadingMode === "pbr" && !bumpMap && proceduralMaps && (preset.normalScale ?? 0) > 0
      ? getSurfaceNormalMap(kind)
      : null);
  const autoBump = autoNormal ? null : (bumpMap ?? (proceduralMaps ? getSurfaceBumpMap(kind) : null));
  const autoRough = roughnessMap ?? (proceduralMaps ? getSurfaceRoughnessMap(kind) : null);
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
        {...(emissive ? { emissive, emissiveIntensity: emissiveIntensity ?? 0.8 } : {})}
        {...(transparent !== undefined ? { transparent } : {})}
        {...(opacity !== undefined ? { opacity } : {})}
        {...(side !== undefined ? { side } : {})}
        {...(depthWrite !== undefined ? { depthWrite } : {})}
        {...(vertexColors ? { vertexColors: true } : {})}
      />
    );
  }

  if (shadingMode === "pbr" && usesPhysicalMaterial(preset)) {
    return (
      <meshPhysicalMaterial
        color={baseColor}
        roughness={roughness ?? preset.roughness}
        metalness={metalness ?? preset.metalness}
        envMapIntensity={preset.envMapIntensity}
        {...(preset.clearcoat !== undefined ? { clearcoat: preset.clearcoat, clearcoatRoughness: preset.clearcoatRoughness ?? 0.15 } : {})}
        {...(preset.sheen !== undefined ? { sheen: preset.sheen, sheenRoughness: preset.sheenRoughness ?? 0.75, sheenColor: "#F8FAFC" } : {})}
        {...(preset.ior !== undefined ? { ior: preset.ior } : {})}
        {...(map ? { map } : {})}
        {...(autoNormal ? { normalMap: autoNormal, normalScale: normalScaleVec } : {})}
        {...(autoBump ? { bumpMap: autoBump, bumpScale: bumpScale ?? preset.bumpScale } : {})}
        {...(autoRough ? { roughnessMap: autoRough } : {})}
        {...(emissive ? { emissive, emissiveIntensity: emissiveIntensity ?? 0.8 } : {})}
        {...(transparent !== undefined ? { transparent } : {})}
        {...(opacity !== undefined ? { opacity } : {})}
        {...(side !== undefined ? { side } : {})}
        {...(depthWrite !== undefined ? { depthWrite } : {})}
        {...(vertexColors ? { vertexColors: true } : {})}
      />
    );
  }

  return (
    <meshStandardMaterial
      color={baseColor}
      roughness={roughness ?? preset.roughness}
      metalness={metalness ?? preset.metalness}
      envMapIntensity={preset.envMapIntensity}
      {...(map ? { map } : {})}
      {...(autoNormal ? { normalMap: autoNormal, normalScale: normalScaleVec } : {})}
      {...(autoBump ? { bumpMap: autoBump, bumpScale: bumpScale ?? preset.bumpScale } : {})}
      {...(autoRough ? { roughnessMap: autoRough } : {})}
      {...(emissive ? { emissive, emissiveIntensity: emissiveIntensity ?? 0.8 } : {})}
      {...(transparent !== undefined ? { transparent } : {})}
      {...(opacity !== undefined ? { opacity } : {})}
      {...(side !== undefined ? { side } : {})}
      {...(depthWrite !== undefined ? { depthWrite } : {})}
      {...(vertexColors ? { vertexColors: true } : {})}
    />
  );
};
