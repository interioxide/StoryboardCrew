import React, { useMemo } from "react";
import { Box, Cyl, Sph, textTexture, type KindProps } from "./prims";
import { getWindowPaneTexture } from "../textures";

const DARK = "#2B2D34";

export const Poster: React.FC<KindProps> = ({ color = "#F4B942", text = "" }) => (
  <group>
    <Box s={[1.0, 1.4, 0.05]} p={[0, 0, 0]} c={color} map={text ? textTexture(text, color, "#1D1D1F", 1 / 1.4) : undefined} />
  </group>
);

export const Calendar: React.FC<KindProps> = ({ color = "#F7F4EC", text = "OCT" }) => (
  <group>
    <Box s={[0.6, 0.25, 0.03]} p={[0, 0.32, 0]} c="#D94F30" map={textTexture(text, "#D94F30", "#FFFFFF", 2.4, false)} />
    <Box s={[0.6, 0.62, 0.025]} p={[0, -0.12, 0]} c={color} />
    {[0, 1, 2, 3].map(r => (
      <Box key={r} s={[0.5, 0.02, 0.03]} p={[0, 0.05 - r * 0.12, 0.003]} c="#94A3B8" />
    ))}
  </group>
);

export const WallPhone: React.FC<KindProps> = ({ color = "#D94F30" }) => (
  <group>
    <Box s={[0.3, 0.45, 0.1]} p={[0, 0, 0]} c={color} />
    <Box s={[0.1, 0.38, 0.08]} p={[-0.16, 0, 0.08]} c={color} />
    <Cyl rt={0.07} h={0.02} p={[0.04, 0.06, 0.06]} c="#F7F4EC" r={[Math.PI / 2, 0, 0]} />
  </group>
);

export const Clock: React.FC<KindProps> = ({ color = "#F7F4EC", text }) => (
  <group>
    <Cyl rt={0.25} h={0.08} p={[0, 0, 0]} c={DARK} r={[Math.PI / 2, 0, 0]} seg={28} />
    {text ? (
      <Box s={[0.36, 0.2, 0.02]} p={[0, 0, 0.05]} c="#0F172A" map={textTexture(text, "#0F172A", "#5BE3FF", 1.8, false)} />
    ) : (
      <>
        <Cyl rt={0.21} h={0.02} p={[0, 0, 0.045]} c={color} r={[Math.PI / 2, 0, 0]} seg={28} />
        <Box s={[0.025, 0.15, 0.01]} p={[0, 0.06, 0.06]} c={DARK} />
        <Box s={[0.11, 0.025, 0.01]} p={[0.05, 0, 0.06]} c={DARK} />
      </>
    )}
  </group>
);

export const Window: React.FC<KindProps> = ({ color = "#9FD4F5" }) => {
  const glassTex = useMemo(() => {
    const c = color.toLowerCase();
    const isNight = c.startsWith("#0") || c.startsWith("#1") || c.startsWith("#2");
    const isGolden = c.startsWith("#f") || c.startsWith("#e") || c.startsWith("#d");
    return getWindowPaneTexture({
      lighting: isNight ? "night" : isGolden ? "golden" : "day",
      backdrop: "none",
      variant: 1,
    });
  }, [color]);

  const frame = "#F1EDE4";
  const drape = "#C26D3A";
  return (
    <group>
      {/* Illustrated exterior-view glass pane */}
      <mesh position={[0, 0, 0.025]}>
        <planeGeometry args={[1.42, 1.62]} />
        <meshBasicMaterial map={glassTex} />
      </mesh>
      {/* 4-sided recessed casing + protruding sill & lower apron */}
      <Box s={[1.66, 0.1, 0.12]} p={[0, 0.86, 0.04]} c={frame} />
      <Box s={[1.82, 0.11, 0.18]} p={[0, -0.86, 0.07]} c={frame} />
      <Box s={[1.62, 0.06, 0.09]} p={[0, -0.94, 0.03]} c="#DDD6C7" />
      <Box s={[0.1, 1.62, 0.12]} p={[-0.78, 0, 0.04]} c={frame} />
      <Box s={[0.1, 1.62, 0.12]} p={[0.78, 0, 0.04]} c={frame} />
      {/* Double-hung meeting rail + vertical/horizontal muntins */}
      <Box s={[1.44, 0.065, 0.08]} p={[0, 0.04, 0.055]} c={frame} />
      <Box s={[0.045, 1.62, 0.07]} p={[0, 0, 0.05]} c={frame} />
      <Box s={[1.44, 0.038, 0.065]} p={[0, 0.44, 0.05]} c={frame} />
      <Box s={[1.44, 0.038, 0.065]} p={[0, -0.4, 0.05]} c={frame} />
      {/* Curtain rod + spherical finials */}
      <Cyl rt={0.024} h={2.25} p={[0, 1.0, 0.14]} c={DARK} r={[0, 0, Math.PI / 2]} seg={12} />
      <Sph rad={0.052} p={[-1.15, 1.0, 0.14]} c={DARK} seg={10} />
      <Sph rad={0.052} p={[1.15, 1.0, 0.14]} c={DARK} seg={10} />
      {/* Sculpted multi-fold pleated drapes with tie-back bands */}
      {([-1, 1] as const).map(side => (
        <group key={side}>
          <Box s={[0.14, 1.98, 0.08]} p={[side * 0.78, -0.02, 0.13]} c={drape} />
          <Box s={[0.14, 1.98, 0.11]} p={[side * 0.91, -0.02, 0.15]} c={drape} />
          <Box s={[0.14, 1.98, 0.08]} p={[side * 1.04, -0.02, 0.13]} c={drape} />
          <Box s={[0.42, 0.06, 0.14]} p={[side * 0.91, -0.32, 0.15]} c={frame} />
        </group>
      ))}
    </group>
  );
};

export const StickyNote: React.FC<KindProps> = ({ color = "#FFE14D", text = "" }) => (
  <Box s={[0.25, 0.25, 0.01]} p={[0, 0, 0]} c={color} map={textTexture(text || " ", color, "#C0392B", 1, false)} r={[0, 0, 0.06]} />
);
