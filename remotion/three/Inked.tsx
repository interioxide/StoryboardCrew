import React, { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { buildInkCreases, buildInkHull, claimInkMeshes, inkOutlinePlan } from "../lib/ink3d";
import { useRenderStyle } from "./RenderStyleContext";

/**
 * Wraps 3D meshes with optional ink silhouette (inverted hull) and crease lines,
 * governed by `style_bible.yaml` `render_flags.ink_outlines` ("off" | "subtle" | "toon").
 */
export const Inked: React.FC<{ thickness?: number; creases?: boolean; children: React.ReactNode }> = ({
  thickness = 0.035, creases = true, children,
}) => {
  const { inkOutlines } = useRenderStyle();
  const plan = inkOutlinePlan(inkOutlines, creases);
  const body = useRef<THREE.Group>(null);
  const ink = useRef<THREE.Group>(null);

  useLayoutEffect(() => {
    const b = body.current;
    const k = ink.current;
    if (!b || !k) return;
    k.clear();
    if (!plan.hull && !plan.creases) return;
    const owner = b.uuid;
    claimInkMeshes(b, owner);
    if (plan.hull) k.add(buildInkHull(b, thickness, owner));
    if (plan.creases) k.add(buildInkCreases(b, plan.thresholdDeg, owner, plan.subtle));
  });

  if (!plan.hull && !plan.creases) {
    return <>{children}</>;
  }

  return (
    <group>
      <group ref={body}>{children}</group>
      <group ref={ink} />
    </group>
  );
};
