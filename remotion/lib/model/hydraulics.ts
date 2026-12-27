/**
 * Hydraulic brakes: connected pistons share one pressure and the fluid between them keeps its volume. Parts that stand
 * beside one another are seated by their faces, so a pad's resting gap is exactly the sheet's. Pure.
 */
import { registerConnection, registerPart, scale, unit, type Vec } from "./registry.ts";

export const pistonArea = (diameter: number) => (Math.PI / 4) * diameter ** 2;

/**
 * One input piston pushing fluid into output pistons. Forces in the units of `inputForce`, lengths as given: each
 * output takes `travel` of the fluid, and the input moves far enough to supply them all.
 */
export function press(input: number, outputs: { diameter: number; travel: number }[], inputForce: number) {
  const pressure = inputForce / pistonArea(input);
  return {
    pressure,
    forces: outputs.map(o => pressure * pistonArea(o.diameter)),
    inputTravel: outputs.reduce((sum, o) => sum + pistonArea(o.diameter) * o.travel, 0) / pistonArea(input),
  };
}

registerPart("brake-disc", {
  summary: "A brake disc with its hub and wheel studs, turning with the wheel.",
  sizes: ["diameter", "length"],
  options: { axis: ["x", "y", "z"] },
  axis: "x",
  whole: true,
  material: "cast-iron",
  points: () => ({ middle: [0, 0, 0], axis: [0, 0, 0] }),
  shapes: ({ size, axis }) => {
    const along = unit(axis);
    const [r, t] = [size.diameter! / 2, size.length!];
    const hub = scale(along, t);
    // The studs sit off the middle, so the turning can be seen.
    const studs = Array.from({ length: 5 }, (_, n) => {
      const a = (n / 5) * 2 * Math.PI;
      const [u, v] = [Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3];
      const out: Vec = axis === "x" ? [t * 2.1, u, v] : axis === "y" ? [u, t * 2.1, v] : [u, v, t * 2.1];
      return { type: "cylinder" as const, at: out, axis: along, radius: r * 0.055, half: t * 0.6, slot: "head" };
    });
    return [
      { type: "cylinder", at: [0, 0, 0], axis: along, radius: r, half: t / 2 },
      { type: "cylinder", at: hub, axis: along, radius: r * 0.45, half: t / 2 },
      ...studs,
    ];
  },
});

registerPart("brake-pad", {
  summary: "A friction pad that the caliper presses against the disc.",
  sizes: ["length", "height", "width"],
  material: "brass",
  points: () => ({ middle: [0, 0, 0] }),
  shapes: ({ size }) => [{ type: "box", at: [0, 0, 0], half: [size.length! / 2, size.height! / 2, size.width! / 2] }],
});

registerPart("piston", {
  summary: "A piston that fluid pushes, or that pushes fluid.",
  sizes: ["diameter", "length"],
  options: { axis: ["x", "y", "z"] },
  axis: "x",
  whole: true,
  material: "aluminium",
  points: ({ size, axis }) => {
    const end = scale(unit(axis), size.length! / 2);
    return { start: scale(end, -1), middle: [0, 0, 0], end };
  },
  shapes: ({ size, axis }) => [{ type: "cylinder", at: [0, 0, 0], axis: unit(axis), radius: size.diameter! / 2, half: size.length! / 2 }],
});

registerPart("caliper", {
  summary: "The clamp over a disc with its piston on the -x side: two legs joined by a bridge, sized around the `disc` thickness, resting `gap`, `pad` thickness and `piston` length.",
  sizes: ["disc", "gap", "pad", "piston", "wall", "height", "width"],
  material: "aluminium",
  points: ({ size }) => ({ middle: [0, 0, 0], inlet: [-(size.disc! / 2 + size.gap! + size.pad! + size.piston! + size.wall!), -size.height! / 2, 0] }),
  shapes: ({ size }) => {
    const { disc, gap, pad, piston, wall, height, width } = size as Record<string, number>;
    const outboard = disc! / 2 + gap! + pad!;
    const inboard = outboard + piston!;
    const leg = (x: number) => ({ type: "box" as const, at: [x, -height! / 2, 0] as Vec, half: [wall! / 2, height! / 2, width! / 2] as Vec });
    return [
      leg(-inboard - wall! / 2),
      leg(outboard + wall! / 2),
      { type: "box", at: [(outboard - inboard) / 2, wall! / 2, 0], half: [(inboard + outboard) / 2 + wall!, wall! / 2, width! / 2] },
    ];
  },
});

const sideOf = (options: Record<string, string>) => (options.side === "-" ? -1 : 1);

registerConnection("pad-gap", {
  summary: "Stands a pad beside a disc with `offset` of gap, at the rim, on the `options.side` (+ or -).",
  places: true,
  turn: "free",
  seat: (disc, pad, options, gap) => [sideOf(options) * (disc.size.length! / 2 + pad.size.length! / 2 + gap), disc.size.diameter! / 2 - pad.size.height! / 2, 0],
});

registerConnection("against", {
  summary: "Stands the second part touching the first, on the `options.side` (+ or -) of x.",
  places: true,
  turn: "free",
  seat: (from, to, options) => [sideOf(options) * ((from.size.length! + to.size.length!) / 2), 0, 0],
});

registerConnection("hydraulic", {
  summary: "Fluid joins two pistons. While `options.pressed` is \"true\" the second moves `offset` to its pad (`options.pad`; a sliding caliper `options.body` and its other pad `options.far` move the other way), and the first moves to supply the fluid, pushed by `options.rod`, with `options.pedal` moving `options.ratio` times as far. A disc named in `options.disc` stops. `options.air` adds bubbles.",
  places: false,
  turn: "free",
});
