import React, { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { buildInkCreases, buildInkHull, claimInkMeshes } from "../lib/ink3d";

/**
 * Wraps 3D meshes with a cartoon ink silhouette (inverted hull) and optional crease lines.
 * Rebuilt after every render so it follows any per-frame change in the children.
 */
export const Inked: React.FC<{ thickness?: number; creases?: boolean; children: React.ReactNode }> = ({
  thickness = 0.035, creases = true, children,
}) => {
  const body = useRef<THREE.Group>(null);
  const ink = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    const b = body.current;
    const k = ink.current;
    if (!b || !k) return;
    const owner = b.uuid;
    claimInkMeshes(b, owner);
    k.clear();
    k.add(buildInkHull(b, thickness, owner));
    if (creases) k.add(buildInkCreases(b, 35, owner));
  });
  return (
    <group>
      <group ref={body}>{children}</group>
      <group ref={ink} />
    </group>
  );
};
