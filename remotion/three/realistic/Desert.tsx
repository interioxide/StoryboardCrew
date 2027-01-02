/** Draws the cactuses and boulders of `lib/realisticDesert.ts`. */
import React from "react";
import { buildCactus, buildRock } from "../../lib/realisticDesert";
import { BuiltParts } from "./House";

type Place = { position: [number, number, number]; scale?: number; turn?: number };
export const RealisticCactus: React.FC<Place & { kind: number }> = ({ kind, position, scale = 1, turn = 0 }) => (
  <group position={position} scale={scale} rotation={[0, turn, 0]}><BuiltParts built={buildCactus(kind)} seed={kind} /></group>
);
/** `size` is about half its width. It stands in the ground at `position`. */
export const RealisticRock: React.FC<Place & { color: string; size: number; seed: number }> = ({ color, size, seed, position, scale = 1, turn = 0 }) => (
  <group position={position} scale={scale} rotation={[0, turn, 0]}><BuiltParts built={buildRock(color, size, seed)} seed={seed} /></group>
);
