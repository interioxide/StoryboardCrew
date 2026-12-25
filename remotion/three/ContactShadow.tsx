import React from "react";
import { useRenderStyle } from "./RenderStyleContext";
import { getContactShadowTexture, getRectContactShadowTexture } from "./textures";

export { getContactShadowTexture, getRectContactShadowTexture } from "./textures";

/**
 * Lightweight 2-triangle grounded contact-shadow decal placed slightly above a floor or tabletop.
 * Supports both `"round"` (organic props/characters) and `"rect"` (desks, crates, buildings) footprints.
 * Automatically disabled when `style_bible.yaml` sets `render_flags.contact_shadows: false`.
 */
export const ContactShadow: React.FC<{
  width: number;
  depth: number;
  position?: [number, number, number];
  opacity?: number;
  shape?: "round" | "rect";
}> = ({ width, depth, position = [0, 0.005, 0], opacity = 0.42, shape = "round" }) => {
  const { contactShadows } = useRenderStyle();
  if (!contactShadows) return null;
  const tex = shape === "rect" ? getRectContactShadowTexture() : getContactShadowTexture();
  const pad = shape === "rect" ? 1.18 : 1.25;
  return (
    <mesh
      position={position}
      rotation={[-Math.PI / 2, 0, 0]}
      renderOrder={1}
      userData={{ ink: false }}
    >
      <planeGeometry args={[Math.max(0.25, width * pad), Math.max(0.25, depth * pad)]} />
      <meshBasicMaterial
        map={tex}
        transparent
        opacity={opacity}
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-1}
      />
    </mesh>
  );
};
