/** Draws the vehicles of `lib/realisticVehicles.ts`. Lamps catch a little light by day and are switched on in the dark. */
import React from "react";
import * as THREE from "three";
import { buildAirliner, buildFighter, buildHelicopter, buildRotor, buildTailRotor, ROTOR, TAIL_ROTOR } from "../../lib/realisticAircraft";
import type { House } from "../../lib/realisticHouse";
import { buildBus, buildCar, buildJeepney, buildMotorcycle, buildMotorcycleWheel, MOTORCYCLE } from "../../lib/realisticVehicles";
import { buildTrack, buildTrain, RAIL_TOP } from "../../lib/realisticTrain";
import { useRenderStyle } from "../RenderStyleContext";
import { BuiltParts } from "./House";

const VEHICLE = { car: [buildCar, "#8E2A25"], bus: [buildBus, "#C98A2B"], jeepney: [buildJeepney, "#A8281F"], motorcycle: [buildMotorcycle, "#A3221E"] } satisfies Record<string, readonly [(color: string, far?: boolean) => House, string]>;
export type RealisticVehicleKind = keyof typeof VEHICLE;

/** `far`: a light version of the car for views from high up. */
export const RealisticVehicle: React.FC<{ kind: RealisticVehicleKind; color?: string | undefined; far?: boolean }> = ({ kind, color, far = false }) => {
  const [build, own] = VEHICLE[kind];
  return <BuiltParts built={build(color ?? own, far)} lit={useRenderStyle().dark ? 1 : 0.22} />;
};

const AIRCRAFT = { airplane: [buildAirliner, "#EEF0F0"], "fighter-jet": [buildFighter, "#7B848B"], helicopter: [buildHelicopter, "#274A78"] } satisfies Record<string, readonly [(color: string) => House, string]>;
export type RealisticAircraftKind = keyof typeof AIRCRAFT;
export const isAircraft = (kind: string): kind is RealisticAircraftKind => kind in AIRCRAFT;

/** The grey haze blades make when they turn faster than the eye can follow. */
const Haze: React.FC<{ inner: number; outer: number; opacity: number }> = ({ inner, outer, opacity }) => (
  <mesh>
    <ringGeometry args={[inner, outer, 64]} />
    <meshStandardMaterial color="#2A2D30" roughness={0.8} transparent opacity={opacity} depthWrite={false} side={THREE.DoubleSide} />
  </mesh>
);

export const RealisticAircraft: React.FC<{ kind: RealisticAircraftKind; color?: string | undefined; tSec: number }> = ({ kind, color, tSec }) => {
  const [build, own] = AIRCRAFT[kind];
  const lit = useRenderStyle().dark ? 1 : 0.22;
  return (
    <>
      <BuiltParts built={build(color ?? own)} lit={lit} />
      {kind === "helicopter" && (
        <>
          <group position={ROTOR}>
            <group rotation={[0, tSec * 22, 0]}><BuiltParts built={buildRotor()} /></group>
            <group rotation={[Math.PI / 2, 0, 0]}><Haze inner={0.25} outer={1.8} opacity={0.1} /></group>
          </group>
          <group position={TAIL_ROTOR}>
            <group rotation={[0, 0, tSec * 35.2]}><BuiltParts built={buildTailRotor()} /></group>
            <Haze inner={0.05} outer={0.35} opacity={0.16} />
          </group>
        </>
      )}
    </>
  );
};

/** A train car. On the ground outdoors it stands on a track that runs on past it both ways. */
export const RealisticTrain: React.FC<{ color?: string | undefined; onGround: boolean }> = ({ color = "#E9EBEB", onGround }) => {
  const { dark, outdoors } = useRenderStyle();
  const track = onGround && Boolean(outdoors);
  return (
    <>
      {track && <BuiltParts built={buildTrack()} />}
      <group position={[0, track ? RAIL_TOP : 0, 0]}><BuiltParts built={buildTrain(color)} lit={dark ? 1 : 0.22} />
      </group>
    </>
  );
};

/** A motorcycle being ridden: its wheels have turned as far as it has gone, `gone` in its own metres. */
export const RiddenMotorcycle: React.FC<{ color?: string | undefined; gone: number }> = ({ color = VEHICLE.motorcycle[1], gone }) => {
  const lit = useRenderStyle().dark ? 0.8 : 0.1;
  return (
    <>
      <BuiltParts built={buildMotorcycle(color, false)} lit={lit} />
      {([true, false] as const).map(front => (
        <group key={String(front)} position={[front ? MOTORCYCLE.front : MOTORCYCLE.back, MOTORCYCLE.r, 0]} rotation={[0, 0, -gone / MOTORCYCLE.r]}><BuiltParts built={buildMotorcycleWheel(front)} /></group>
      ))}
    </>
  );
};
