/** Lithium-ion cells opened out into their layers, their casings, and packs of them. Pure. */
import { registerPart, type Shape, type Vec } from "./registry.ts";

const box = (at: Vec, half: Vec): Shape => ({ type: "box", at, half });

/** Layers from the negative side to the positive, as shares of the cell's width: middle and thickness. */
export const LAYERS = {
  copper: [-0.46, 0.06], anode: [-0.25, 0.32], separator: [0, 0.06], cathode: [0.25, 0.32], aluminium: [0.46, 0.06],
} as const;
export type Layer = keyof typeof LAYERS;

registerPart("cell", {
  summary: "One lithium-ion cell opened flat, a supply with `live` (+) and `neutral` (−) terminals. States set `<id>.charging`, `<id>.level` (0 to 1) and `<id>.failing` (illustrative). Put a `layer` of each kind on it.",
  sizes: ["width", "height"],
  values: { voltage: "voltage" },
  options: { charging: ["true", "false"] },
  material: "cast-iron",
  points: ({ size }) => ({
    neutral: [size.width! * LAYERS.copper[0], size.height!, 0], live: [size.width! * LAYERS.aluminium[0], size.height!, 0],
    middle: [0, 0, 0], core: [0, size.height! / 2, 0],
  }),
  shapes: ({ size }) => [box([0, -size.height! * 0.04, 0], [size.width! / 2, size.height! * 0.04, size.width! * 0.12])],
});

registerPart("layer", {
  summary: "One layer of a cell: `copper` and `aluminium` collectors, `anode`, `separator` (soaked in electrolyte) and `cathode`, placed on the cell's `core`.",
  sizes: ["width", "height"],
  options: { layer: ["copper", "anode", "separator", "cathode", "aluminium"] },
  material: "aluminium",
  nests: true,
  tint: options => ({ copper: "insulation_brown", anode: "dimension_line", separator: "insulation_white", cathode: "insulation_green", aluminium: undefined } as const)[(options.layer ?? "anode") as Layer],
  points: () => ({ middle: [0, 0, 0] }),
  // `width` is the whole cell's, so that every layer takes its own place in it. Thin in depth, to leave the ions in view.
  anchor: ({ size, options }) => [size.width! * LAYERS[(options.layer ?? "anode") as Layer][0], size.height! * 0.3, 0],
  shapes: ({ size, options }) => {
    const [at, thick] = LAYERS[(options.layer ?? "anode") as Layer];
    return [box([size.width! * at, 0, -size.width! * 0.05], [(size.width! * thick) / 2, size.height! / 2, size.width! * 0.03])];
  },
});

registerPart("casing", {
  summary: "A finished cell in one of three forms: a can, or flat stacked sheets. A state sets `<id>.open` to lift it off what is inside.",
  sizes: ["width", "height"],
  options: { form: ["cylindrical", "pouch", "prismatic"] },
  material: "steel",
  nests: true,
  points: ({ size }) => ({ middle: [0, 0, 0], top: [0, size.height! / 2, 0] }),
  shapes: ({ size, options }) => {
    const [w, h] = [size.width!, size.height!];
    if ((options.form ?? "cylindrical") === "cylindrical") {
      return [{ type: "cylinder" as const, at: [0, 0, 0] as Vec, axis: [0, 1, 0] as Vec, radius: w / 2, inner: w * 0.46, half: h / 2 }];
    }
    const deep = options.form === "pouch" ? w * 0.16 : w * 0.36;
    return [-1.5, -0.5, 0.5, 1.5].map(n => box([0, 0, (deep / 4) * n], [w / 2, h / 2, deep / 11]));
  },
});

/** The order the wound layers repeat in, from the middle outwards. */
export const WOUND: Layer[] = ["copper", "anode", "separator", "cathode", "aluminium", "separator"];

registerPart("roll", {
  summary: "One of the wound layers of a cylindrical cell, drawn twice round; `options.layer` sets which and so how far out. Put one of each, and a second `separator` with `options.wrap: \"outer\"`, in a `casing`.",
  sizes: ["width", "height"],
  options: { layer: ["copper", "anode", "separator", "cathode", "aluminium"], wrap: ["outer"] },
  material: "aluminium",
  nests: true,
  tint: options => ({ copper: "insulation_brown", anode: "dimension_line", separator: "insulation_white", cathode: "insulation_green", aluminium: undefined } as const)[(options.layer ?? "anode") as Layer],
  points: () => ({ middle: [0, 0, 0] }),
  anchor: ({ size, options }) => [rollRadius(options) * size.width!, size.height! * (0.5 - (rollPlace(options) + 1) * 0.09), 0],
  shapes: ({ size, options }) => [0, 1].map((turn): Shape => {
    const r = (rollRadius(options) + turn * WOUND.length * STEP) * size.width!;
    // Each layer outwards stands a step lower, so that all of them show.
    const tall = size.height! * (1 - (rollPlace(options) + 1) * 0.09);
    return { type: "cylinder", at: [0, (tall - size.height!) / 2, 0], axis: [0, 1, 0], radius: r, inner: r - size.width! * STEP * 0.8, half: tall / 2 };
  }),
});

/** Ring spacing, as a share of the can's width. */
const STEP = 0.034;
const rollPlace = (options: Record<string, string>) => (options.wrap === "outer" ? 5 : WOUND.indexOf((options.layer ?? "anode") as Layer));
function rollRadius(options: Record<string, string>): number {
  return 0.06 + (rollPlace(options) + 1) * STEP;
}

registerPart("pack", {
  summary: "Cells joined into a pack: `series` of them in a row for voltage, `parallel` rows for capacity, all drawn.",
  sizes: ["diameter", "height"],
  values: { series: "count", parallel: "count" },
  material: "steel",
  points: () => ({ middle: [0, 0, 0] }),
  shapes: ({ size, values }) => {
    const [series, parallel, d] = [Math.round(values.series!), Math.round(values.parallel!), size.diameter!];
    // A long string is folded into columns, so that it reads on an upright screen.
    const across = Math.max(1, Math.min(series, Math.round(Math.sqrt((series * size.height!) / (parallel * d)))));
    const down = Math.ceil(series / across);
    return Array.from({ length: Math.min(600, series * parallel) }, (_, n): Shape => {
      const [row, place] = [n % parallel, Math.floor(n / parallel)];
      const x = (place % across) * parallel * d * 1.1 + row * d * 1.02 + Math.floor(row) * 0;
      return { type: "cylinder", at: [x - (across * parallel * d * 1.1) / 2, ((down - 1) / 2 - Math.floor(place / across)) * size.height! * 1.15, 0], axis: [0, 1, 0], radius: d / 2, half: size.height! / 2 };
    });
  },
});
