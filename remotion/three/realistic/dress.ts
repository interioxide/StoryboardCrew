/** Gives a material that draws nothing of its own the realistic surface of what it is made of. */
import * as THREE from "three";
import type { SurfaceMaterialKind } from "../../lib/materials.ts";
import { realisticSurface } from "./surface.ts";

const plainCompile = THREE.Material.prototype.onBeforeCompile;
export function dressMaterial(m: THREE.Material, clean = false, rich = false): boolean {
  if (!(m instanceof THREE.MeshStandardMaterial) || m.onBeforeCompile !== plainCompile) return false;
  // Glass, screens and lamps keep their clean face.
  if (m.transparent || m.emissiveMap || (m.emissiveIntensity > 0.3 && m.emissive.getHex() !== 0)) return false;
  // The standard finish keeps guessing, so that videos already made look the same.
  const surface = rich ? m.userData.surface as SurfaceMaterialKind | undefined : undefined;
  if (surface) Object.assign(m, realisticSurface(surface, Boolean(m.map), clean ? 0 : 0.4, undefined, { soak: { value: 0 } }));
  else Object.assign(m, realisticSurface(m.metalness > 0.5 ? (clean ? "brushed-metal" : "metal") : clean ? "plastic" : "plaster", Boolean(m.map), clean ? 0 : 0.4, undefined, rich ? { soak: { value: 0 } } : undefined));
  m.needsUpdate = true;
  return true;
}
