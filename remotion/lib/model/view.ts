/** Sizes on the stage: how far parts reach, how large to draw them and what one grid square stands for. Pure. */
import type { Instance } from "./assemble.ts";
import { add, type Shape, type Vec } from "./registry.ts";

export type Bounds = { min: Vec; max: Vec };

/** Stage units the longest side of a fitted model takes; about what the engine takes. */
const DRAWN = 3;
/** Stage units one grid square aims for. */
const SQUARE = 0.48;
const UNITS_PER_METRE = 1.6;

export function shapeBounds(shape: Shape, origin: Vec): Bounds {
  const at = add(origin, shape.at);
  const half: Vec = shape.type === "box"
    ? shape.half
    : ((shape.type === "extrude" || shape.type === "revolve") && shape.extent) || (shape.axis.map(a => shape.half * Math.abs(a) + shape.radius * Math.sqrt(Math.max(0, 1 - a * a))) as Vec);
  return { min: [at[0] - half[0], at[1] - half[1], at[2] - half[2]], max: [at[0] + half[0], at[1] + half[1], at[2] + half[2]] };
}

export const union = (a: Bounds, b: Bounds): Bounds => ({
  min: [Math.min(a.min[0], b.min[0]), Math.min(a.min[1], b.min[1]), Math.min(a.min[2], b.min[2])],
  max: [Math.max(a.max[0], b.max[0]), Math.max(a.max[1], b.max[1]), Math.max(a.max[2], b.max[2])],
});

export const instanceBounds = (i: Instance): Bounds => i.kind.shapes(i.context).map(s => shapeBounds(s, i.position)).reduce(union);

/** The nearest of 1, 2 or 5 times a power of ten. */
export function round125(x: number): number {
  const power = 10 ** Math.floor(Math.log10(x));
  const best = [1, 2, 5, 10].reduce((a, b) => (Math.abs(Math.log(b * power / x)) < Math.abs(Math.log(a * power / x)) ? b : a));
  return Number((best * power).toPrecision(1));
}

/** How many times life size to draw something `extentMm` long so that it fills the frame. */
export const fitScale = (extentMm: number) => round125(DRAWN / (UNITS_PER_METRE * (extentMm / 1000)));

/** A round real length for one grid square, and how to write it. */
export function gridFor(displayScale: number): { mm: number; label: string } {
  const mm = round125(SQUARE / ((displayScale / 1000) * UNITS_PER_METRE));
  const [size, unit] = mm < 0.001 ? [mm * 1e6, "nm"] : mm < 1 ? [mm * 1000, "µm"] : mm < 1000 ? [mm, "mm"]
    : mm < 1e6 ? [mm / 1000, "m"] : [mm / 1e6, "km"];
  return { mm, label: `${Number((size as number).toPrecision(3)).toLocaleString("en-US")} ${unit}` };
}
