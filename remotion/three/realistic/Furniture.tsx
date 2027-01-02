/** Draws the furniture of `lib/realisticFurniture.ts`. Lamps are lit when it is dark, and then really light the room. */
import React from "react";
import type { DressingItemSpec, Scene3dSpec } from "../../../src/script/scriptJson.js";
import { buildFrame, buildFurniture, FURNITURE_COLOR, LAMP_HEIGHT, type Furniture } from "../../lib/realisticFurniture";
import { REALISTIC_SKY } from "../../lib/realisticLight";
import { BuiltParts } from "./House";
import { Outside } from "./Room";

/** How brightly a room's lamps burn, 0 to 1. */
export const lampsOn = (lighting: Scene3dSpec["lighting"]): number => (REALISTIC_SKY[lighting].dark >= 0.3 ? 1 : 0);

export const RealisticFurniture: React.FC<{ item: DressingItemSpec & { kind: Furniture }; seed: number; lighting: Scene3dSpec["lighting"]; children?: React.ReactNode }> = ({ item, seed, lighting, children }) => {
  const color = item.color ?? FURNITURE_COLOR[item.kind];
  if (item.kind === "poster") return <>{children}<BuiltParts built={buildFrame(FURNITURE_COLOR.poster, 1, 1.4)} indoors /></>;
  const lamp = LAMP_HEIGHT[item.kind];
  const lit = lamp === undefined ? 0 : lampsOn(lighting);
  return (
    <>
      <BuiltParts built={buildFurniture(item.kind, color, seed % 4)} lit={lit} seed={seed} indoors />
      {item.kind === "window" && <Outside sky={REALISTIC_SKY[lighting === "candlelit" ? "night" : lighting]} backdrop="none" t={0} rain={false} pane={[1.42, 1.62]} />}
      {lamp !== undefined && lit > 0 && <pointLight position={[0, lamp, 0.02]} color="#FFC078" intensity={13 * lit} distance={12} decay={1.6} />}
    </>
  );
};
