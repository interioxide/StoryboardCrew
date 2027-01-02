/** Which pattern each kind of surface gets in the realistic look. Pure, so tests can read it. */
import type { SurfaceMaterialKind } from "./materials.js";

export type SurfacePattern =
  | "wood" | "bark" | "metal" | "brushed" | "stone" | "plaster" | "asphalt" | "grains" | "paper" | "weave" | "leaf" | "sleek" | "plain";

/** Kinds missing here keep their laid pattern (bricks, tiles, thatch, fur, food) and gain only natural unevenness. */
const PATTERN: Partial<Record<SurfaceMaterialKind, SurfacePattern>> = {
  wood: "wood", bark: "bark", metal: "metal", "brushed-metal": "brushed", stone: "stone", rock: "stone", plaster: "plaster", stucco: "plaster",
  terracotta: "plaster", matte: "plain", asphalt: "asphalt", sand: "grains", snow: "grains", paper: "paper", fabric: "weave", cloth: "weave",
  foliage: "leaf", glass: "sleek", plastic: "sleek", ceramic: "sleek", "ceramic-glazed": "sleek",
};
export const patternFor = (kind: SurfaceMaterialKind): SurfacePattern | undefined => PATTERN[kind];
