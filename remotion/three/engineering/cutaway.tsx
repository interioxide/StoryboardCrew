/** What the river and dam cutaways share: paint for their solids, and shaders kept in step with the camera. */
import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { hash2i, tileFbm2D } from "../../lib/noise";
import { weathered, type CutawayUniforms, type Finish } from "./cutawayMaterials";

export const FAR = 1500;
/** A fixed scatter: the same numbers in every browser tab that renders a frame. */
export const scatter = (n: number, seed: number) => hash2i(n, seed, 71);
export const lumps = (x: number, z: number, size: number, seed: number) => tileFbm2D(x / size + 64, z / size + 64, 128, 128, 4, seed);

export type V3 = [number, number, number];
/** A finish and colour, made once and shared by everything that wears it. */
export type Paint = (finish: Finish, color: string) => THREE.MeshStandardMaterial;

/** Holes and thin sheets are seen from both sides. */
const TWO_SIDED = ["#6F5A4B", "#7B7F80"];

export const usePaint = (u: CutawayUniforms): Paint => useMemo(() => {
  const made = new Map<string, THREE.MeshStandardMaterial>();
  return (finish, color) => {
    const key = finish + color;
    if (!made.has(key)) made.set(key, weathered(u, finish, color, { side: finish === "wall" || TWO_SIDED.includes(color) ? THREE.DoubleSide : THREE.FrontSide }));
    return made.get(key)!;
  };
}, [u]);

export const Block: React.FC<{ at: V3; size: V3; skin: THREE.Material }> = ({ at, size, skin }) => (
  <mesh position={at} material={skin} castShadow receiveShadow><boxGeometry args={size} /></mesh>
);

/** Tells the shaders where the camera is, in the metres of the group this is given to. */
export function useCutaway(u: CutawayUniforms): React.RefObject<THREE.Group | null> {
  const root = useRef<THREE.Group>(null);
  useFrame(({ camera }) => {
    if (!root.current) return;
    root.current.updateWorldMatrix(true, false);
    camera.updateMatrixWorld();
    u.uInv.value.copy(root.current.matrixWorld).invert();
    u.uUnit.value = root.current.matrixWorld.getMaxScaleOnAxis();
    u.uEye.value.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(u.uInv.value);
    const ahead = camera.getWorldDirection(new THREE.Vector3());
    u.uYaw.value = Math.atan2(-ahead.x, -ahead.z);
  });
  return root;
}
