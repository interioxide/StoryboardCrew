/** Water lying along a profile, sediment it has laid down, and the line the water table stands at. */
import React, { useMemo } from "react";
import * as THREE from "three";

type Point = [number, number];

/** A flat shape on the front face, `depth` thick. */
export function Slab({ outline, depth, z = 0, color, opacity = 1 }: { outline: Point[]; depth: number; z?: number; color: string; opacity?: number }) {
  const key = outline.flat().join();
  const geometry = useMemo(
    () => new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(p => new THREE.Vector2(...p))), { depth, bevelEnabled: false }).translate(0, 0, z - depth / 2),
    [key, depth, z],
  );
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial color={color} roughness={0.6} transparent={opacity < 1} opacity={opacity} />
    </mesh>
  );
}
