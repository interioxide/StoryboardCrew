/** Arrowheads on parts under load: apart for a pull, together for a push, so colour is never the only sign. */
import React from "react";
import * as THREE from "three";
import { add, length, scale as times, sub, type Vec } from "../../lib/model/registry";

export type ForceMark = { key: string; at: Vec; along: Vec; pull: boolean };

export function ForceArrows({ marks, size, color }: { marks: ForceMark[]; size: number; color: string }) {
  return (
    <>
      {marks.flatMap(mark => {
        const long = length(mark.along);
        if (!long) return [];
        const way = times(mark.along, 1 / long);
        return [-1, 1].map(end => {
          const points = times(way, mark.pull ? end : -end);
          const spin = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...points));
          return (
            <mesh key={`${mark.key}-${end}`} position={add(mark.at, times(way, end * size * 1.5))} quaternion={spin} renderOrder={1004}>
              <coneGeometry args={[size, size * 2, 12]} />
              <meshBasicMaterial color={color} toneMapped={false} depthTest={false} />
            </mesh>
          );
        });
      })}
    </>
  );
}

/** A straight run between two points, drawn where a member has bent. */
export function Run({ from, to, radius, color }: { from: Vec; to: Vec; radius: number; color: string }) {
  const way = sub(to, from);
  const long = length(way);
  if (!long) return null;
  const spin = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...times(way, 1 / long)));
  return (
    <mesh position={add(from, times(way, 0.5))} quaternion={spin}>
      <cylinderGeometry args={[radius, radius, long, 12]} />
      <meshStandardMaterial color={color} metalness={0.3} roughness={0.55} />
    </mesh>
  );
}
