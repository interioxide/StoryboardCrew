/** A river's long profile, a waterfall and a cave, each seen from the side. */
import { registerPart, type PartContext, type Shape, type Vec } from "./registry.ts";
import { ROCKS } from "./terrain.ts";
import { undercut } from "./water.ts";

const slab = (outline: [number, number][], depth: number, lift = 0): Shape => {
  const xs = outline.map(p => p[0]);
  const ys = outline.map(p => p[1]);
  const [cx, cy] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const half: Vec = [(Math.max(...xs) - Math.min(...xs)) / 2, (Math.max(...ys) - Math.min(...ys)) / 2, depth / 2];
  return { type: "extrude", at: [cx, cy, lift], axis: [0, 0, 1], radius: Math.max(half[0], half[1]), half: half[2], outline: outline.map(([x, y]) => [x - cx, y - cy]), turn: 0, twist: 0, extent: half };
};

/** Heights of the six stations, evenly spaced from `from` to `to`. */
export const stations = (v: Record<string, number>): [number, number][] =>
  Array.from({ length: 6 }, (_, i) => [v.from! + ((v.to! - v.from!) * i) / 5, v[`h${i}`]!]);

/** Fine steps along the profile, so that a reach can be reshaped. */
export function riverOutline({ values }: PartContext): [number, number][] {
  const at = stations(values);
  const top = at.slice(1).flatMap(([x, y], i) => {
    const [px, py] = at[i]!;
    return Array.from({ length: 8 }, (_, k): [number, number] => [px + ((x - px) * k) / 8, py + ((y - py) * k) / 8]);
  });
  top.push(at.at(-1)!);
  return [[values.from!, values.base!], [values.to!, values.base!], ...top.reverse()];
}

registerPart("river-land", {
  summary: "Land along a river from `from` upstream to `to`, with its height at six even stations, `h0` to `h5`, above `base`.",
  sizes: ["depth"],
  values: { from: "length", to: "length", base: "length", h0: "length", h1: "length", h2: "length", h3: "length", h4: "length", h5: "length" },
  options: { rock: [...ROCKS] },
  air: true,
  material: "rock",
  anchor: c => [c.values.from! + (c.values.to! - c.values.from!) * 0.25, (c.values.base! + c.values.h3!) / 2, c.size.depth! / 2],
  points: () => ({ middle: [0, 0, 0] }),
  shapes: c => [slab(riverOutline(c), c.size.depth!)],
});

/**
 * A fall seen from the side, the river coming from the left: a hard cap over softer rock. The points of the face
 * are those at `lip` and in the scoop under it, so that the whole face can move upstream.
 */
export function fallOutline({ size, values }: PartContext): [number, number][] {
  const { from, to, lip, height, base, capHardness, underHardness } = values as Record<string, number>;
  const scoop = undercut(height!, capHardness!, underHardness!);
  const under = height! - size.cap!;
  return [
    [from!, base!], [to!, base!], [to!, 0], [lip!, 0],
    ...Array.from({ length: 9 }, (_, i): [number, number] => {
      const up = i / 8;
      return [lip! - scoop * Math.sin(Math.PI * Math.min(1, up * 1.15)), up * under];
    }),
    // The cap above is its own part.
    [from!, under],
  ];
}

const FALL_VALUES = { from: "length", to: "length", lip: "length", height: "length", base: "length", capHardness: "ratio", underHardness: "ratio" } as const;

registerPart("waterfall", {
  summary: "A waterfall `height` tall at `lip`: a `cap` of hard rock over softer rock, `hardness` of each on one scale.",
  sizes: ["depth", "cap"],
  values: FALL_VALUES,
  options: { rock: [...ROCKS] },
  air: true,
  material: "rock",
  anchor: c => [c.values.from! + (c.values.lip! - c.values.from!) * 0.5, (c.values.height! - c.size.cap!) / 2, c.size.depth! / 2],
  points: () => ({ middle: [0, 0, 0] }),
  shapes: c => [slab(fallOutline(c), c.size.depth!)],
});

export const capOutline = ({ size, values }: PartContext): [number, number][] => [
  [values.from!, values.height! - size.cap!], [values.lip!, values.height! - size.cap!], [values.lip!, values.height!], [values.from!, values.height!],
];

registerPart("cap-rock", {
  summary: "The hard layer a waterfall pours over, drawn on its face; the same figures as the fall.",
  sizes: ["depth", "cap"],
  values: FALL_VALUES,
  options: { rock: [...ROCKS] },
  air: true,
  material: "rock",
  anchor: c => [c.values.from! + (c.values.lip! - c.values.from!) * 0.5, c.values.height! - c.size.cap! / 2, c.size.depth! / 2],
  points: () => ({ middle: [0, 0, 0] }),
  shapes: c => [slab(capOutline(c), c.size.depth!)],
});

registerPart("cave", {
  summary: "A space dissolved out of rock, `width` by `height`, its middle at `x`, `y`; drawn on the cut face at `front`.",
  sizes: ["width", "height"],
  values: { x: "length", y: "length", front: "length" },
  air: true,
  material: "rubber",
  anchor: ({ values }) => [values.x!, values.y!, values.front!],
  points: () => ({ middle: [0, 0, 0] }),
  shapes: ({ size, values }) => [slab(
    Array.from({ length: 32 }, (_, i): [number, number] => {
      const a = (i / 32) * Math.PI * 2;
      // A flattened oval, rougher than a ring.
      const rough = 1 - 0.08 * Math.abs(Math.sin(a * 5));
      return [values.x! + (size.width! / 2) * Math.cos(a) * rough, values.y! + (size.height! / 2) * Math.sin(a) * rough];
    }),
    size.width! / 50, values.front!,
  )],
});
