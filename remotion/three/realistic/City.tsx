/** Draws the city of `lib/realisticCity.ts`. */
import React from "react";
import type { AerialBuilding } from "../../lib/aerialLayout";
import { buildCity, buildOffice, cityBlocks } from "../../lib/realisticCity";
import { useRenderStyle } from "../RenderStyleContext";
import { BuiltParts } from "./House";

export const RealisticCity: React.FC<{ plan: readonly AerialBuilding[]; lit: number }> = ({ plan, lit }) => {
  const { near, far } = React.useMemo(() => ({ near: buildCity(cityBlocks(plan, false)), far: buildCity(cityBlocks(plan, true)) }), [plan]);
  return <><BuiltParts built={near} lit={lit} /><BuiltParts built={far} lit={lit} cast={false} /></>;
};
export const RealisticOffice: React.FC<{ kind: "building" | "tower"; color?: string | undefined }> = ({ kind, color }) => (
  <BuiltParts built={buildOffice(kind, color ?? (kind === "tower" ? "#7F98A6" : "#CDBFA8"))} lit={useRenderStyle().dark ? 0.9 : 0} />
);
