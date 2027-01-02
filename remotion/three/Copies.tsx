/** One shape drawn many times in a single draw: plants, stones, leaves, desks. */
import React from "react";
import * as THREE from "three";

export type Spot = { x: number; y: number; z: number; tall: number; wide: number; turn: number; tone: number };
/** Copies of one shape, set out once. */
export const Copies: React.FC<{ geometry: THREE.BufferGeometry; spots: readonly Spot[]; shadow?: boolean; material?: THREE.Material; tint?: boolean; children?: React.ReactNode }> = ({ geometry, spots, shadow = true, material, tint = false, children }) => {
  const ref = React.useCallback((mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return;
    const [m, q, up, c] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0), new THREE.Color()];
    spots.forEach((s, i) => {
      mesh.setMatrixAt(i, m.compose(new THREE.Vector3(s.x, s.y, s.z), q.setFromAxisAngle(up, s.turn * Math.PI * 2), new THREE.Vector3(s.wide, s.tall, s.wide)));
      if (tint) mesh.setColorAt(i, c.setRGB(0.8 + 0.42 * s.tone, 0.86 + 0.24 * s.tone, 0.75 + 0.3 * ((s.tone * 7) % 1)));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [spots, tint]);
  return spots.length === 0 ? null : <instancedMesh key={spots.length} ref={ref} args={[geometry, material, spots.length]} frustumCulled={false} castShadow={shadow} receiveShadow>{children}</instancedMesh>;
};
