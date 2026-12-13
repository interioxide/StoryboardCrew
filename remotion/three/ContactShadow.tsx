import React from "react";
import { useRenderStyle } from "./RenderStyleContext";
import { getContactShadowTexture } from "./textures";

export { getContactShadowTexture } from "./textures";

/**
 * Lightweight 2-triangle grounded contact-shadow decal placed slightly above a floor or tabletop.
 * Automatically disabled when `style_bible.yaml` sets `render_flags.contact_shadows: false`.
 */
export const ContactShadow: React.FC<{
  width: number;
  depth: number;
  position?: [number, number, number];
  opacity?: number;
}> = ({ width, depth, position = [0, 0.005, 0], opacity = 0.42 }) => {
  const { contactShadows } = useRenderStyle();
  if (!contactShadows) return null;
  const tex = getContactShadowTexture();
  return (
    <mesh
      position={position}
      rotation={[-Math.PI / 2, 0, 0]}
      renderOrder={1}
      userData={{ ink: false }}
    >
      <planeGeometry args={[Math.max(0.25, width * 1.25), Math.max(0.25, depth * 1.25)]} />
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
