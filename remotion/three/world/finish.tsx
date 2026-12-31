/** The one switch between a draft's plain colours and the finished surfaces, for everything standing in a living world. */
import React from "react";
import * as THREE from "three";
import type { SurfaceMaterialKind } from "../../lib/materials";
import type { WorldStyle } from "../../lib/world/types";
import { realisticSurface } from "../realistic/surface";

export type Stuff = "timber" | "bark" | "cut-wood" | "concrete" | "steel" | "paint" | "stone" | "cloth" | "leather" | "skin" | "hat" | "rubber";
const STUFF: Record<Stuff, { kind: SurfaceMaterialKind; rough: number; metal?: number; wear?: number }> = {
  timber: { kind: "wood", rough: 0.78 }, "cut-wood": { kind: "wood", rough: 0.85, wear: 0 }, bark: { kind: "bark", rough: 0.95 },
  concrete: { kind: "plaster", rough: 0.86, wear: 0.7 }, stone: { kind: "stone", rough: 0.88 },
  steel: { kind: "metal", rough: 0.62, metal: 0.45, wear: 0.9 }, paint: { kind: "metal", rough: 0.42, metal: 0.15, wear: 0.35 },
  cloth: { kind: "cloth", rough: 0.92 }, leather: { kind: "matte", rough: 0.62 }, skin: { kind: "ceramic", rough: 0.52 },
  hat: { kind: "plastic", rough: 0.3 }, rubber: { kind: "matte", rough: 0.85 },
};

/** `colours` is absent in a draft. `wet`: 0 dry to 1 soaked by rain. */
export type Finish = { colours: WorldStyle["finish"]; wet: number; /** The cinematic finish. */ rich?: boolean } | null;
export const FinishContext = React.createContext<Finish>(null);
export const useFinish = (): Finish => React.useContext(FinishContext);

/**
 * `colour` is what a draft shows; `real` replaces it in the finished look. `seed`, 0 to 1, keeps a thing's grain its own
 * for the whole video, whatever appears or breaks around it. `flat`: the shape was bent after its grain was laid out, and
 * the attribute `aFlat` holds where each point lay before.
 */
export const Surface: React.FC<{ colour: string; clip: THREE.Plane[]; stuff: Stuff; real?: string | undefined; seed?: number; shine?: number; flat?: boolean; dull?: number }> =
  ({ colour, clip, stuff, real, seed = 0, shine = 0, flat = false, dull = 0.9 }) => {
    const finish = useFinish();
    const { kind, rough, metal = 0, wear = 0.5 } = STUFF[stuff];
    const rich = Boolean(finish?.rich), soak = React.useMemo(() => ({ value: 0 }), []);
    soak.value = stuff === "skin" || stuff === "hat" ? 0 : finish?.wet ?? 0;
    const patch = React.useMemo(() => {
      const p = realisticSurface(kind, false, wear, seed, rich ? { soak } : undefined);
      if (!flat) return p;
      return {
        ...p, customProgramCacheKey: () => `${p.customProgramCacheKey.call(undefined as never)}-flat`,
        onBeforeCompile: (...[shader, gl]: Parameters<THREE.Material["onBeforeCompile"]>) => {
          p.onBeforeCompile.call(undefined as never, shader, gl);
          shader.vertexShader = shader.vertexShader.replace("varying vec3 vMetres, vSide;", "varying vec3 vMetres, vSide; attribute vec3 aFlat;").replace("vMetres = position *", "vMetres = aFlat *");
        },
      };
    }, [kind, wear, seed, flat, rich, soak]);
    if (!finish) return <meshStandardMaterial color={colour} roughness={dull - shine} side={THREE.DoubleSide} clippingPlanes={clip} clipShadows />;
    const base = new THREE.Color(real ?? colour).multiplyScalar(1 - 0.28 * finish.wet * (stuff === "skin" || stuff === "hat" ? 0 : 1));
    return <meshStandardMaterial key="real" color={base} roughness={rough * (1 - 0.45 * finish.wet)} metalness={metal} side={THREE.DoubleSide} clippingPlanes={clip} clipShadows {...patch} />;
  };
