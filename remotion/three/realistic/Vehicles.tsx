/** Draws the vehicles of `lib/realisticVehicles.ts`. Lamps catch a little light by day and are switched on in the dark. */
import React from "react";
import type { House } from "../../lib/realisticHouse";
import { buildBus, buildCar, buildJeepney, buildMotorcycle } from "../../lib/realisticVehicles";
import { useRenderStyle } from "../RenderStyleContext";
import { BuiltParts } from "./House";

const VEHICLE = { car: [buildCar, "#8E2A25"], bus: [buildBus, "#C98A2B"], jeepney: [buildJeepney, "#A8281F"], motorcycle: [buildMotorcycle, "#A3221E"] } satisfies Record<string, readonly [(color: string, far?: boolean) => House, string]>;
export type RealisticVehicleKind = keyof typeof VEHICLE;

/** `far`: a light version of the car for views from high up. */
export const RealisticVehicle: React.FC<{ kind: RealisticVehicleKind; color?: string | undefined; far?: boolean }> = ({ kind, color, far = false }) => {
  const [build, own] = VEHICLE[kind];
  return <BuiltParts built={build(color ?? own, far)} lit={useRenderStyle().dark ? 1 : 0.22} />;
};
