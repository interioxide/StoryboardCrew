/**
 * Layers of ground, plates and what sits in them. A layer is drawn from block coordinates: place every layer of a
 * block at the same point and they stack by their `bottom` and `thickness`.
 */
import { registerPart, type PartContext, type Shape, type Vec } from "./registry.ts";
import { faultX, foldAt, ROCKS } from "./terrain.ts";

/** Steps along a layer: enough for folds and for a locked fault to bend smoothly. */
const STEPS = 48;

/** The outline of a layer on the front face, clipped at the fault on the side it names. */
export function stratumOutline({ size, values, options }: PartContext): [number, number][] {
  const [bottom, top] = [values.bottom!, values.bottom! + size.thickness!];
  const fold = (x: number) => foldAt(x, values.foldHeight ?? 0, values.foldLength ?? 0);
  const end = (y: number, side: "from" | "to") => {
    const cut = options.side === "left" ? "to" : options.side === "right" ? "from" : null;
    return side === cut ? faultX(y, values.faultAt!, values.dip!) : values[side]!;
  };
  // The block's own surface stays level however its beds are folded below.
  // A sinking plate turns down past \`trench\` at \`dive\` degrees; the plate over it rests on that slope.
  const down = (x: number) => (values.dive ? Math.max(0, x - values.trench!) * Math.tan((values.dive * Math.PI) / 180) : 0);
  const lift = (y: number, x: number) => {
    if (options.dive === "plate") return Math.max(values.floor!, y - down(x));
    if (options.dive === "over") return y === bottom ? Math.max(values.floor!, Math.min(top, y - down(x))) : y;
    return y + (options.surface === "flat" && y === top ? 0 : fold(x));
  };
  const edge = (y: number) => Array.from({ length: STEPS + 1 }, (_, i): [number, number] => {
    const x = end(y, "from") + ((end(y, "to") - end(y, "from")) * i) / STEPS;
    return [x, lift(y, x)];
  });
  return [...edge(bottom), ...edge(top).reverse()];
}

const extrude = (outline: [number, number][], depth: number): Shape => {
  const xs = outline.map(p => p[0]);
  const ys = outline.map(p => p[1]);
  const [cx, cy] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const half: Vec = [(Math.max(...xs) - Math.min(...xs)) / 2, (Math.max(...ys) - Math.min(...ys)) / 2, depth / 2];
  return {
    type: "extrude", at: [cx, cy, 0], axis: [0, 0, 1], radius: Math.max(half[0], half[1]), half: depth / 2,
    outline: outline.map(([x, y]) => [x - cx, y - cy]), turn: 0, twist: 0, extent: half,
  };
};

registerPart("stratum", {
  summary: "One layer of rock from `from` to `to`, `bottom` above the block's middle. `options.rock` picks its colour and pattern; `options.side` of `left` or `right` ends it at the fault.",
  sizes: ["thickness", "depth"],
  values: { bottom: "length", from: "length", to: "length", faultAt: "length", dip: "angle", foldHeight: "length", foldLength: "length", trench: "length", dive: "angle", floor: "length" },
  options: { rock: [...ROCKS], side: ["whole", "left", "right"], surface: ["flat"], dive: ["plate", "over"] },
  air: true,
  material: "rock",
  points: c => {
    const outline = stratumOutline(c);
    const xs = outline.map(p => p[0]);
    const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
    const y = c.values.bottom! + c.size.thickness! / 2;
    return { middle: [0, 0, 0], label: [mid, y, c.size.depth! / 2] };
  },
  // Labels point into the layer's own face.
  anchor: c => {
    const xs = stratumOutline(c).map(p => p[0]);
    return [Math.min(...xs) + (Math.max(...xs) - Math.min(...xs)) * 0.3, c.values.bottom! + c.size.thickness! / 2, c.size.depth! / 2];
  },
  shapes: c => [extrude(stratumOutline(c), c.size.depth!)],
});

registerPart("ground-mark", {
  summary: "A small post on the ground, or the point underground where a quake starts.",
  sizes: ["size"],
  values: { x: "length", y: "length", z: "length" },
  air: true,
  material: "brass",
  points: ({ values }) => ({ middle: [0, 0, 0], at: [values.x!, values.y!, values.z!] }),
  anchor: ({ values }) => [values.x!, values.y!, values.z!],
  shapes: ({ size, values }) => [{ type: "cylinder", at: [values.x!, values.y!, values.z!], axis: [0, 1, 0], radius: size.size! / 2, half: size.size! }],
});
