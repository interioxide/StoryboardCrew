import React from "react";
import { Box, Cyl, textTexture, type KindProps } from "./prims";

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

export const Window: React.FC<KindProps> = ({ color = "#9FD4F5" }) => (
  <group>
    <Box s={[1.6, 1.8, 0.08]} p={[0, 0, 0]} c="#F7F4EC" />
    <Box s={[1.4, 1.6, 0.04]} p={[0, 0, 0.03]} c={color} emissive={color} />
    <Box s={[1.4, 0.06, 0.06]} p={[0, 0, 0.06]} c="#F7F4EC" />
    <Box s={[0.06, 1.6, 0.06]} p={[0, 0, 0.06]} c="#F7F4EC" />
    <Box s={[0.42, 1.95, 0.06]} p={[-0.95, 0.02, 0.08]} c="#F4B942" />
    <Box s={[0.42, 1.95, 0.06]} p={[0.95, 0.02, 0.08]} c="#F4B942" />
  </group>
);

export const StickyNote: React.FC<KindProps> = ({ color = "#FFE14D", text = "" }) => (
  <Box s={[0.25, 0.25, 0.01]} p={[0, 0, 0]} c={color} map={textTexture(text || " ", color, "#C0392B", 1, false)} r={[0, 0, 0.06]} />
);
