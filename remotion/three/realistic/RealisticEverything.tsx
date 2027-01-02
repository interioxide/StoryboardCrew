/**
 * Gives the realistic grain and wear to every lit object that brings its own material, so nothing in a realistic scene is
 * left with a flat cartoon surface. People stay illustrated, and materials that already draw themselves are left alone.
 */
import { useLayoutEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { dressMaterial } from "./dress";

/** Marks a group whose drawing must not change. */
export const ILLUSTRATED = { illustrated: true };

const dress = (o: THREE.Object3D, clean: boolean, rich: boolean) => {
  if (o.userData.illustrated) return;
  if (o instanceof THREE.Mesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) dressMaterial(m as THREE.Material, clean, rich);
  for (const c of o.children) dress(c, clean, rich);
};
/** Place it last in a scene. `clean`: machine parts fresh from the workshop, with no wear. `rich`: the cinematic finish. */
export const RealisticEverything: React.FC<{ clean?: boolean; rich?: boolean }> = ({ clean = false, rich = false }) => {
  const scene = useThree(s => s.scene);
  useLayoutEffect(() => dress(scene, clean, rich));
  // Things that arrive late, such as a crowd once its people are loaded, are dressed before they are first drawn.
  useFrame(() => dress(scene, clean, rich));
  return null;
};
