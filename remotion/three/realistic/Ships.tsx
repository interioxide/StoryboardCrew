/** Draws the boats and ships of `lib/realisticShips.ts`. Cabin windows and lanterns are lit when it is dark. */
import React from "react";
import type { Prop3dSpec } from "../../../src/script/scriptJson.js";
import type { House } from "../../lib/realisticHouse";
import { buildAtakebune, buildContainerShip, buildFishingBoat, buildFoam, buildGalleon, buildLiner, buildPanokseon, buildSkiff, buildTurtleShip, buildWarship, buildYacht, hullEdge, type Boarding, type ShipKind } from "../../lib/realisticShips";
import { VEHICLE_SCALE_TABLE } from "../../lib/vehicleScale";
import { useRenderStyle } from "../RenderStyleContext";
import { VesselBoardingFitting } from "../Watercraft3D";
import { BuiltParts } from "./House";

const SHIP = {
  skiff: [buildSkiff, "#8A6238"], "fishing-boat": [buildFishingBoat, "#7A5230"],
  galleon: [(c, gap) => buildGalleon(c, false, gap), "#7A5434"], "war-galleon": [(c, gap) => buildGalleon(c, true, gap), "#6A4A30"],
  liner: [buildLiner, "#E8EAEA"], "container-ship": [buildContainerShip, "#23344A"], warship: [buildWarship, "#7D868C"], yacht: [buildYacht, "#F0F1F0"],
  "turtle-ship": [buildTurtleShip, "#7B5836"], panokseon: [buildPanokseon, "#80603C"], atakebune: [buildAtakebune, "#4A413A"],
} satisfies Record<ShipKind, readonly [(color: string, gap: Boarding) => House, string]>;
export type RealisticShipKind = ShipKind;

/** The realistic ship for a boat prop. */
export const shipFor = (type: Prop3dSpec["type"], historic: boolean): RealisticShipKind | undefined =>
  type === "wooden-skiff" ? "skiff" : type === "ship" ? (historic ? "galleon" : "liner") : type === "warship" ? (historic ? "war-galleon" : "warship")
    : type === "fishing-boat" || type === "turtle-ship" || type === "panokseon" || type === "atakebune" ? type : undefined;

export const RealisticShip: React.FC<{ kind: RealisticShipKind; color?: string | undefined; gap?: Boarding }> = ({ kind, color, gap = null }) => {
  const [build, own] = SHIP[kind];
  return <BuiltParts built={build(color ?? own, gap)} lit={useRenderStyle().dark ? 1 : 0.22} />;
};

/** The boat a prop asks for, its keel at height `bottom`, with foam at the waterline and its gangplank or ladder where `worldPlacement.ts` lets people climb. */
export const RealisticBoatProp: React.FC<{ prop: Prop3dSpec; historic: boolean; bottom: number }> = ({ prop, historic, bottom }) => {
  const { waterY } = useRenderStyle();
  const kind = shipFor(prop.type, historic);
  if (!kind) return null;
  const mode = prop.boarding ?? "none";
  const side = prop.boardingSide ?? "starboard";
  const x = prop.type === "warship" ? -4.2 : 0.2;
  const spec = prop.type === "ship" ? VEHICLE_SCALE_TABLE[historic ? "ship-historic" : "ship-modern"] : VEHICLE_SCALE_TABLE[prop.type as "warship" | "turtle-ship" | "panokseon" | "atakebune"];
  const style = kind === "liner" ? "cargo" : kind === "warship" ? "warship" : kind === "turtle-ship" || kind === "panokseon" ? "junk" : "galleon";
  const foam = waterY === undefined ? null : buildFoam(kind, (waterY - bottom) / Math.max(0.001, prop.scale));
  const boards = mode !== "none" && prop.type !== "wooden-skiff" && prop.type !== "fishing-boat";
  return (
    <>
      <RealisticShip kind={kind} color={prop.color} gap={boards && mode === "gangplank" ? { side: side === "port" ? -1 : 1, x } : null} />
      {foam && <BuiltParts built={foam} cast={false} />}
      {boards && <VesselBoardingFitting mode={mode as "gangplank" | "ladder"} side={side} style={style} length={spec.length} height={style === "galleon" ? spec.deckY / 0.492 : spec.height} beam={spec.width} deckY={spec.deckY} xPos={x} edgeAt={y => hullEdge(kind, x, y) + 0.08} />}
    </>
  );
};
