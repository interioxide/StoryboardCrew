import React from "react";
import * as THREE from "three";
import { buildShrubData, type ShrubOptions } from "../lib/terrain3d";
import { SurfaceMaterial } from "./materials";

const shrubGeoCache = new Map<string, THREE.BufferGeometry>();

function shrubGeometry(opts: ShrubOptions): THREE.BufferGeometry {
  const key = `${opts.baseHex}|${opts.tipHex ?? ""}|${opts.shadowHex ?? ""}|${opts.seed ?? 7}|${opts.lobes ?? 5}|${opts.leaves ?? 90}`;
  const hit = shrubGeoCache.get(key);
  if (hit) return hit;
  const data = buildShrubData(opts);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(data.positions, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(data.normals, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(data.colors, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(data.uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(data.indices, 1));
  geo.computeBoundingSphere();
  shrubGeoCache.set(key, geo);
  return geo;
}

/** Woody stems peeking out under the crown so the shrub reads as rooted in the soil. */
const STEMS: Array<{ x: number; z: number; lean: number; yaw: number; h: number }> = [
  { x: -0.12, z: 0.06, lean: 0.38, yaw: 0.4, h: 0.34 },
  { x: 0.1, z: -0.04, lean: 0.32, yaw: 2.6, h: 0.32 },
  { x: 0.02, z: 0.1, lean: 0.22, yaw: -1.4, h: 0.3 },
];

/**
 * Realistic low shrub (leafy lobes + leaf-card fringe + woody stems), ~1.5 wide and 0.9 tall
 * at scale 1, base on y = 0. Used for every bush in the engine: scattered wilderness
 * undergrowth and the `bush` dressing kind.
 */
export const Shrub3D: React.FC<{
  color: string;
  seed?: number;
  tipColor?: string;
  shadowColor?: string;
  stemColor?: string;
  lobes?: number;
  leaves?: number;
  castShadow?: boolean;
}> = ({ color, seed = 7, tipColor, shadowColor, stemColor = "#4A3724", lobes, leaves, castShadow = true }) => {
  const geo = shrubGeometry({ baseHex: color, tipHex: tipColor, shadowHex: shadowColor, seed, lobes, leaves });
  return (
    <group>
      {STEMS.map((s, i) => (
        <mesh key={i} position={[s.x, s.h * 0.45, s.z]} rotation={[Math.sin(s.yaw) * s.lean, 0, Math.cos(s.yaw) * s.lean]}>
          <cylinderGeometry args={[0.018, 0.036, s.h, 5]} />
          <SurfaceMaterial kind="bark" color={stemColor} />
        </mesh>
      ))}
      <mesh geometry={geo} castShadow={castShadow} receiveShadow>
        <SurfaceMaterial kind="foliage" color="#FFFFFF" vertexColors />
      </mesh>
    </group>
  );
};
