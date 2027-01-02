import React, { useMemo } from "react";
import { santaHatLayers, type SantaHatRole, type SantaHatView } from "../lib/santaHatShapes";
import { shade } from "./Crown2D";
import { OutlinePart } from "./ProfileParts";

/** A worn Santa hat: `color` is the velvet (red by default), `fur` the trim and pompom. */
export const SantaHat: React.FC<{ view: SantaHatView; color?: string; fur?: string }> = ({ view, color = "#C4202B", fur = "#F7F4EC" }) => {
  const layers = useMemo(() => santaHatLayers(view), [view]);
  const colors: Record<SantaHatRole, string> = {
    cloth: color,
    clothDark: shade(color, 0.7),
    clothLight: shade(color, 1.2),
    fur,
    furShade: shade(fur, 0.86),
  };
  return (
    <>
      {layers.map((l, i) => <OutlinePart key={i} pts={l.pts} color={colors[l.role]} position={[0, 0, l.z]} {...(l.ink ? {} : { ink: 0 })} />)}
    </>
  );
};
