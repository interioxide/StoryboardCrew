import React, { useMemo } from "react";
import * as THREE from "three";
import type { Scene3dSpec } from "../../src/script/scriptJson.js";
import { computeLightShafts, getLightShaftTexture } from "../lib/lightShafts";

export { computeLightShafts, getLightShaftTexture, type LightShaftSpec } from "../lib/lightShafts";

/** Reusable deterministic volumetric light shafts for indoor windows and practical cones. */
export const LightShafts3D: React.FC<{
  mode: "window-sunbeam" | "practical-cone";
  lighting: Scene3dSpec["lighting"];
  practicalGlow?: number;
  frame: number;
  anchors?: Array<[number, number, number]>;
}> = ({ mode, lighting, practicalGlow = 0.18, frame, anchors }) => {
  const tex = useMemo(() => getLightShaftTexture(), []);
  const shafts = useMemo(
    () => computeLightShafts({ mode, lighting, practicalGlow, frame, anchors }),
    [mode, lighting, practicalGlow, frame, anchors],
  );
  if (shafts.length === 0) return null;
  return (
    <group userData={{ ink: false }}>
      {shafts.map((s, i) => (
        <mesh key={i} position={s.pos} rotation={s.rot} renderOrder={2}>
          <planeGeometry args={[s.width, s.length]} />
          <meshBasicMaterial
            map={tex}
            color={s.color}
            transparent
            opacity={s.opacity}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
};
