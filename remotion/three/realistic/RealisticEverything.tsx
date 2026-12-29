/**
 * Gives the realistic grain and wear to every lit object that brings its own material, so nothing in a realistic scene is
 * left with a flat cartoon surface. People stay illustrated, and materials that already draw themselves are left alone.
 */
import { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { realisticSurface } from "./surface";

const plainCompile = THREE.Material.prototype.onBeforeCompile;
/** Marks a group whose drawing must not change. */
export const ILLUSTRATED = { illustrated: true };

export function dressMaterial(m: THREE.Material): boolean {
  if (!(m instanceof THREE.MeshStandardMaterial) || m.onBeforeCompile !== plainCompile) return false;
  // Glass, screens and lamps keep their clean face.
  if (m.transparent || m.emissiveMap || (m.emissiveIntensity > 0.3 && m.emissive.getHex() !== 0)) return false;
  Object.assign(m, realisticSurface(m.metalness > 0.5 ? "metal" : "plaster", Boolean(m.map), 0.4));
  m.needsUpdate = true;
  return true;
}
const dress = (o: THREE.Object3D) => {
  if (o.userData.illustrated) return;
  if (o instanceof THREE.Mesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) dressMaterial(m as THREE.Material);
  for (const c of o.children) dress(c);
};
/** Place it last in a scene. */
export const RealisticEverything: React.FC = () => {
  const scene = useThree(s => s.scene);
  useLayoutEffect(() => dress(scene));
  return null;
};
