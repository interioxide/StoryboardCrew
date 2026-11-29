import React from "react";
import { Box, Cyl, Sph, type KindProps } from "./prims";

const DARK = "#2B2D34";

export const Door: React.FC<KindProps> = ({ color = "#2E86C1" }) => (
  <group>
    <Box s={[1.35, 3.1, 0.1]} p={[0, 1.55, 0]} c="#F7F4EC" />
    <Box s={[1.15, 2.95, 0.06]} p={[0, 1.48, 0.04]} c={color} />
    <Box s={[0.8, 0.9, 0.02]} p={[0, 2.2, 0.08]} c={color} />
    <Box s={[0.8, 0.9, 0.02]} p={[0, 0.9, 0.08]} c={color} />
    <Sph rad={0.06} p={[0.42, 1.45, 0.1]} c="#F4B942" seg={10} />
  </group>
);

export const Fence: React.FC<KindProps> = ({ color = "#F7F4EC" }) => (
  <group>
    {Array.from({ length: 8 }, (_, i) => (
      <Box key={i} s={[0.22, 1.3, 0.08]} p={[-1.4 + i * 0.4, 0.65, 0]} c={color} />
    ))}
    <Box s={[3.0, 0.12, 0.06]} p={[0, 0.4, -0.06]} c={color} />
    <Box s={[3.0, 0.12, 0.06]} p={[0, 1.0, -0.06]} c={color} />
  </group>
);

export const Bush: React.FC<KindProps> = ({ color = "#3E9B4F" }) => (
  <group>
    <Sph rad={0.55} p={[-0.35, 0.5, 0]} c={color} seg={10} />
    <Sph rad={0.6} p={[0.3, 0.55, 0.05]} c={color} seg={10} />
    <Sph rad={0.45} p={[0, 0.8, -0.1]} c={color} seg={10} />
  </group>
);

export const Car: React.FC<KindProps> = ({ color = "#E74C3C" }) => (
  <group>
    <Box s={[4.5, 0.9, 2.2]} p={[0, 0.85, 0]} c={color} />
    <Box s={[2.4, 0.8, 2.0]} p={[-0.2, 1.65, 0]} c={color} />
    <Box s={[2.2, 0.6, 2.02]} p={[-0.2, 1.68, 0]} c="#9FD4F5" />
    {[[-1.45, 1.05], [1.45, 1.05], [-1.45, -1.05], [1.45, -1.05]].map(([x, z]) => (
      <Cyl key={`${x}${z}`} rt={0.42} h={0.3} p={[x!, 0.42, z!]} c={DARK} r={[Math.PI / 2, 0, 0]} seg={16} />
    ))}
    <Box s={[0.1, 0.25, 0.4]} p={[2.26, 0.95, 0.65]} c="#FFF6C8" emissive="#FFF6C8" />
    <Box s={[0.1, 0.25, 0.4]} p={[2.26, 0.95, -0.65]} c="#FFF6C8" emissive="#FFF6C8" />
  </group>
);

export const Streetlight: React.FC<KindProps> = ({ color = DARK }) => (
  <group>
    <Cyl rt={0.08} rb={0.14} h={5.6} p={[0, 2.8, 0]} c={color} seg={10} />
    <Box s={[1.0, 0.1, 0.12]} p={[0.45, 5.6, 0]} c={color} />
    <Box s={[0.5, 0.18, 0.35]} p={[0.85, 5.48, 0]} c="#FFF1C1" emissive="#FFE29A" />
  </group>
);
