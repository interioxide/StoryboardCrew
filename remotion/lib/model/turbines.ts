/** Blade rows, cones and gas streams: what jet engines, wind turbines and steam turbines add. Pure. */
import { add, length, registerPart, scale, sub, unit, type PartContext, type Vec } from "./registry.ts";

/**
 * Which way a row's blades lean and curve: a turbine curves against a compressor, and fixed blades mirror the
 * turning ones next to them.
 */
export const bladeSense = (options: Record<string, string>) => (options.job === "turbine" ? -1 : 1) * (options.row === "stator" ? -1 : 1);

/** Gas markers drawn for a stream: three for each share of the flow, so shares compare true (at most 60). */
export const streamMarkers = (weight: number) => Math.max(1, Math.min(60, Math.round(3 * weight)));

registerPart("blade-row", {
  summary: "A ring of curved blades. `tip` and `hub` are diameters. `options.job` (fan, compressor, turbine, wind) and `options.row` (rotor, stator) set which way they curve.",
  sizes: ["tip", "hub", "chord"],
  values: { blades: "count", stagger: "angle" },
  options: { axis: ["x", "y", "z"], job: ["fan", "compressor", "turbine", "wind"], row: ["rotor", "stator"] },
  axis: "x",
  whole: true,
  material: "aluminium",
  points: () => ({ middle: [0, 0, 0], axis: [0, 0, 0] }),
  shapes: ({ size, values, options, axis, turn }) => {
    const sense = bladeSense(options);
    return [{
      type: "blades", at: [0, 0, 0], axis: unit(axis), radius: size.tip! / 2, inner: size.hub! * 0.45, half: size.chord! / 2,
      count: Math.round(values.blades!), stagger: (sense * values.stagger! * Math.PI) / 180, camber: sense * 0.12, turn: turn ?? 0,
    }];
  },
});

registerPart("cone", {
  summary: "A hollow cone, such as a spinner or an exhaust nozzle: `diameter` at its start, `end` at its far end.",
  sizes: ["diameter", "end", "length", "wall"],
  options: { axis: ["x", "y", "z"] },
  axis: "x",
  material: "aluminium",
  points: ({ size, axis }) => {
    const half = scale(unit(axis), size.length! / 2);
    return { input: scale(half, -1), axis: [0, 0, 0], output: half };
  },
  shapes: ({ size, axis }) => [{
    type: "cylinder", at: [0, 0, 0], axis: unit(axis), radius: size.diameter! / 2, inner: size.diameter! / 2 - size.wall!,
    half: size.length! / 2, end: size.end! / 2,
  }],
});

const way = ({ ends }: PartContext) => {
  const along = sub(ends![1], ends![0]);
  const span = length(along);
  return { span, axis: (span ? scale(along, 1 / span) : [1, 0, 0]) as Vec };
};

registerPart("stream", {
  summary: "The path gas takes, shown only by moving markers on a ring of `diameter`; `weight` is its share of the flow.",
  sizes: ["diameter"],
  values: { weight: "ratio" },
  options: { gas: ["air", "hot", "steam", "power"] },
  spans: true,
  ghost: true,
  material: "aluminium",
  points: ({ ends }) => ({ start: ends![0], end: ends![1], middle: scale(add(ends![0], ends![1]), 0.5) }),
  shapes: c => [{ type: "cylinder", at: scale(add(c.ends![0], c.ends![1]), 0.5), axis: way(c).axis, radius: c.size.diameter! / 2, half: way(c).span / 2 }],
});
