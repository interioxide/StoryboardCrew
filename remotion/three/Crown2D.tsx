import React, { useMemo } from "react";
import { crownLayers, type CrownRole, type CrownView } from "../lib/crownShapes";
import { OutlinePart } from "./ProfileParts";

/** `hex` made lighter (factor above 1) or darker. */
export const shade = (hex: string, factor: number): string => {
  const n = parseInt(hex.replace("#", ""), 16);
  const ch = (v: number) => Math.round(factor > 1 ? v + (255 - v) * (factor - 1) : v * factor);
  return `#${((1 << 24) | (ch((n >> 16) & 255) << 16) | (ch((n >> 8) & 255) << 8) | ch(n & 255)).toString(16).slice(1)}`;
};

/** A worn royal crown: `color` is the metal (gold by default), `velvet` the cap inside it. */
export const Crown: React.FC<{ view: CrownView; color?: string; velvet?: string }> = ({ view, color = "#E6B332", velvet = "#9B1B30" }) => {
  const layers = useMemo(() => crownLayers(view), [view]);
  const colors: Record<CrownRole, string> = {
    gold: color,
    goldDark: shade(color, 0.68),
    goldLight: shade(color, 1.5),
    velvet,
    velvetLight: shade(velvet, 1.25),
    pearl: "#F6F1E4",
    ruby: "#C0182C",
    sapphire: "#1F4FB8",
    emerald: "#127A4B",
    glint: "#FFFFFF",
  };
  return (
    <>
      {layers.map((l, i) => (
        <OutlinePart key={i} pts={l.pts} color={colors[l.role]} position={[0, 0, l.z]} {...(l.ink ? {} : { ink: 0 })} />
      ))}
    </>
  );
};
