/** Draws the spaceship and space station of `lib/realisticSpace.ts`. */
import React from "react";
import { buildSpaceship, buildSpaceStation, SHIP_ENGINES, TAIL_X } from "../../lib/realisticSpace";
import { BuiltParts } from "./House";
import { Plume } from "./Machines";

export const RealisticSpaceship: React.FC<{ color: string; tSec: number }> = ({ color, tSec }) => {
  const push = 1 + 0.03 * Math.sin(tSec * 41) + 0.02 * Math.sin(tSec * 67 + 1);
  return (
    <>
      <BuiltParts built={buildSpaceship(color)} indoors />
      {SHIP_ENGINES.map(([y, z, r], i) => <group key={i} position={[TAIL_X + 0.01, y, z]} scale={[push, 1, 1]}><Plume wide={r * 0.86} long={0.6} t={tSec} seed={i} cool /></group>)}
      <pointLight position={[TAIL_X - 0.2, 0, 0]} color="#8FC2FF" intensity={0.6} distance={1.6} />
    </>
  );
};
export const RealisticSpaceStation: React.FC<{ color: string }> = ({ color }) => <BuiltParts built={buildSpaceStation(color)} indoors />;
