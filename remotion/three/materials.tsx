import React from "react";
import * as THREE from "three";
import { materialPresetFor, usesPhysicalMaterial, type SurfaceMaterialKind } from "../lib/materials";
import { useRenderStyle } from "./RenderStyleContext";
import { getSurfaceBumpMap, getSurfaceRoughnessMap } from "./textures";
import { toonGradient } from "./toon";

export { MATERIAL_PRESETS, materialPresetFor, usesPhysicalMaterial, type SurfaceMaterialKind, type PbrPreset } from "../lib/materials";

export type SurfaceMaterialProps = {
  color: string;
  kind?: SurfaceMaterialKind;
  map?: THREE.Texture | null;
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
  /** Disable automatic procedural bump/roughness maps (e.g. for crisp signage or screens). */
  proceduralMaps?: boolean;
};

/**
 * Unified 3D surface material: renders physically-based `meshStandardMaterial` with per-kind
 * roughness/metalness and cached procedural bump/roughness maps in `"pbr"` mode, or falls back
 * to legacy 3-band `meshToonMaterial` in `"toon"` mode.
 */
export const SurfaceMaterial: React.FC<SurfaceMaterialProps> = ({
  color,
  kind = "matte",
  map,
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
  proceduralMaps = true,
}) => {
  const { shadingMode } = useRenderStyle();
  const baseColor = map ? "#FFFFFF" : color;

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
      />
    );
  }

  const preset = materialPresetFor(kind);
  const autoBump = bumpMap ?? (proceduralMaps ? getSurfaceBumpMap(kind) : null);
  const autoRough = roughnessMap ?? (proceduralMaps ? getSurfaceRoughnessMap(kind) : null);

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
        {...(autoBump ? { bumpMap: autoBump, bumpScale: bumpScale ?? preset.bumpScale } : {})}
        {...(autoRough ? { roughnessMap: autoRough } : {})}
        {...(emissive ? { emissive, emissiveIntensity: emissiveIntensity ?? 0.8 } : {})}
        {...(transparent !== undefined ? { transparent } : {})}
        {...(opacity !== undefined ? { opacity } : {})}
        {...(side !== undefined ? { side } : {})}
        {...(depthWrite !== undefined ? { depthWrite } : {})}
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
      {...(autoBump ? { bumpMap: autoBump, bumpScale: bumpScale ?? preset.bumpScale } : {})}
      {...(autoRough ? { roughnessMap: autoRough } : {})}
      {...(emissive ? { emissive, emissiveIntensity: emissiveIntensity ?? 0.8 } : {})}
      {...(transparent !== undefined ? { transparent } : {})}
      {...(opacity !== undefined ? { opacity } : {})}
      {...(side !== undefined ? { side } : {})}
      {...(depthWrite !== undefined ? { depthWrite } : {})}
    />
  );
};
