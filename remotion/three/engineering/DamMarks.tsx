/** The water's push, the dam's answer to it, and water pouring through an open gate or out of the turbines. */
import React from "react";
import * as THREE from "three";
import { add, length, scale as times, sub, type Vec } from "../../lib/model/registry";

/** One arrow from `from` to its head at `to`. */
export function Arrow({ from, to, radius, color }: { from: Vec; to: Vec; radius: number; color: string }) {
  const way = sub(to, from);
  const long = length(way);
  if (long < radius * 4) return null;
  const unit = times(way, 1 / long);
  const spin = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...unit));
  const head = radius * 6;
  return (
    <>
      <mesh position={add(from, times(unit, (long - head) / 2))} quaternion={spin} renderOrder={1004}>
        <cylinderGeometry args={[radius, radius, Math.max(0, long - head), 12]} />
        <meshBasicMaterial color={color} toneMapped={false} depthTest={false} />
      </mesh>
      <mesh position={add(to, times(unit, -head / 2))} quaternion={spin} renderOrder={1004}>
        <coneGeometry args={[radius * 2.6, head, 16]} />
        <meshBasicMaterial color={color} toneMapped={false} depthTest={false} />
      </mesh>
    </>
  );
}

/** Water in the air along a path, with white drops that run down it so it reads as moving. */
export function Stream({ path, radius, color, tSec }: { path: Vec[]; radius: number; color: string; tSec: number }) {
  const parts = path.slice(1).map((to, i) => ({ from: path[i]!, way: sub(to, path[i]!) }));
  return (
    <>
      {parts.map(({ from, way }, i) => {
        const long = length(way);
        const spin = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...times(way, 1 / long)));
        return (
          <React.Fragment key={i}>
            <mesh position={add(from, times(way, 0.5))} quaternion={spin}>
              <cylinderGeometry args={[radius, radius, long, 12]} />
              <meshStandardMaterial color={color} roughness={0.2} />
            </mesh>
            {[0, 1, 2, 3].map(k => (
              <mesh key={k} position={add(from, times(way, (k / 4 + tSec * 0.8) % 1))} renderOrder={1003}>
                <sphereGeometry args={[radius * 0.55, 10, 8]} />
                <meshBasicMaterial color="#FFFFFF" toneMapped={false} depthTest={false} />
              </mesh>
            ))}
          </React.Fragment>
        );
      })}
    </>
  );
}
