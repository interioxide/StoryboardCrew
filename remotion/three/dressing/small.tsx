import React from "react";
import { Box, Cyl, Sph, textTexture, type KindProps } from "./prims";

export const Mug: React.FC<KindProps> = ({ color = "#F7F4EC" }) => (
  <group>
    <Cyl rt={0.075} h={0.17} p={[0, 0.085, 0]} c={color} seg={14} />
    <Box s={[0.03, 0.09, 0.03]} p={[0.09, 0.09, 0]} c={color} />
  </group>
);

export const Pumpkin: React.FC<KindProps> = ({ color = "#F28C28" }) => (
  <group>
    <Sph rad={0.25} p={[0, 0.2, 0]} c={color} sc={[1.1, 0.8, 1.1]} seg={12} />
    <Cyl rt={0.03} h={0.12} p={[0, 0.42, 0]} c="#4E7A2E" seg={6} />
  </group>
);

export const Crate: React.FC<KindProps> = ({ color = "#B8834A" }) => (
  <group>
    <Box s={[1.0, 1.0, 1.0]} p={[0, 0.5, 0]} c={color} />
    <Box s={[1.02, 0.1, 1.02]} p={[0, 0.2, 0]} c="#8B5A2B" />
    <Box s={[1.02, 0.1, 1.02]} p={[0, 0.8, 0]} c="#8B5A2B" />
  </group>
);

export const TrashCan: React.FC<KindProps> = ({ color = "#7B8794" }) => (
  <group>
    <Cyl rt={0.35} rb={0.3} h={1.15} p={[0, 0.58, 0]} c={color} seg={16} />
    <Cyl rt={0.38} h={0.1} p={[0, 1.2, 0]} c="#5B6470" seg={16} />
  </group>
);

export const Sign: React.FC<KindProps> = ({ color = "#F7F4EC", text = "FOR SALE" }) => (
  <group>
    <Box s={[0.1, 2.2, 0.1]} p={[-0.55, 1.1, 0]} c="#F7F4EC" />
    <Box s={[1.4, 0.08, 0.08]} p={[0, 2.1, 0]} c="#F7F4EC" />
    <Box s={[1.2, 0.8, 0.06]} p={[0.05, 1.55, 0]} c={color} map={textTexture(text, color, "#C0392B", 1.5)} />
  </group>
);
