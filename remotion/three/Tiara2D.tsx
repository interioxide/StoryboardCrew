import React, { useMemo } from "react";
import { tiaraLayers, type TiaraRole, type TiaraView } from "../lib/tiaraShapes";
import { shade } from "./Crown2D";
import { OutlinePart } from "./ProfileParts";

/** A worn tiara: `color` is the metal (silver by default), `gem` the centre stone. */
export const Tiara: React.FC<{ view: TiaraView; color?: string; gem?: string }> = ({ view, color = "#CBD5E1", gem = "#2563C9" }) => {
  const layers = useMemo(() => tiaraLayers(view), [view]);
  const colors: Record<TiaraRole, string> = {
    metal: color,
    metalDark: shade(color, 0.66),
    metalLight: shade(color, 1.55),
    gem,
    diamond: "#D9F1FF",
    glint: "#FFFFFF",
  };
  return (
    <>
      {layers.map((l, i) => <OutlinePart key={i} pts={l.pts} color={colors[l.role]} position={[0, 0, l.z]} ink={l.ink} />)}
    </>
  );
};
