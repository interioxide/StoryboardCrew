/** Dams and the water behind them. The reservoir is on the left, the river downstream on the right. */
import { registerPart, type Shape, type Vec } from "./registry.ts";

const box = (at: Vec, x: number, y: number, z: number): Shape => ({ type: "box", at, half: [x / 2, y / 2, z / 2] });
const faces = (x: number, y: number, z: number) => ({
  middle: [0, 0, 0] as Vec, top: [0, y, 0] as Vec, base: [0, -y, 0] as Vec,
  left: [-x, 0, 0] as Vec, right: [x, 0, 0] as Vec, face: [0, 0, z] as Vec, back: [0, 0, -z] as Vec,
});
/** A side outline drawn out along the crest. */
const section = (outline: [number, number][], length: number): Shape => ({
  extent: [Math.max(...outline.map(p => Math.abs(p[0]))), Math.max(...outline.map(p => Math.abs(p[1]))), length / 2],
  type: "extrude", at: [0, 0, 0], axis: [0, 0, 1], radius: Math.max(...outline.flat().map(Math.abs)), half: length / 2, outline, turn: 0, twist: 0,
});

registerPart("gravity-dam", {
  summary: "A solid dam held by its own weight: upright toward the water, sloping away from it. Its top is the gate sill.",
  sizes: ["base", "crest", "height", "length"],
  air: true,
  material: "concrete",
  points: ({ size }) => faces(size.base! / 2, size.height! / 2, size.length! / 2),
  shapes: ({ size }) => {
    const [b, h] = [size.base! / 2, size.height! / 2];
    return [section([[-b, -h], [b, -h], [-b + size.crest!, h], [-b, h]], size.length!)];
  },
});

registerPart("embankment-shell", {
  summary: "The two banks of earth and rock either side of an embankment dam's core.",
  sizes: ["base", "crest", "height", "length", "coreBase", "coreCrest"],
  air: true,
  material: "soil",
  points: ({ size }) => faces(size.base! / 2, size.height! / 2, size.length! / 2),
  shapes: ({ size }) => {
    const [b, c, h] = [size.base! / 2, size.crest! / 2, size.height! / 2];
    const [kb, kc] = [size.coreBase! / 2, size.coreCrest! / 2];
    return [-1, 1].map(s => section([[s * b, -h], [s * kb, -h], [s * kc, h], [s * c, h]], size.length!));
  },
});

registerPart("embankment-core", {
  summary: "The watertight clay core of an embankment dam.",
  sizes: ["coreBase", "coreCrest", "height", "length"],
  air: true,
  material: "clay",
  points: ({ size }) => faces(size.coreBase! / 2, size.height! / 2, size.length! / 2),
  shapes: ({ size }) => {
    const [kb, kc, h] = [size.coreBase! / 2, size.coreCrest! / 2, size.height! / 2];
    return [section([[-kb, -h], [kb, -h], [kc, h], [-kc, h]], size.length!)];
  },
});

/** Points round an arch bulging toward the water, `share` from one valley wall (-1) to the other (1). */
export const archAt = (span: number, rise: number, share: number): [x: number, z: number] => {
  const half = span / 2;
  const radius = (half * half + rise * rise) / (2 * rise);
  const angle = share * Math.asin(half / radius);
  return [-(radius * Math.cos(angle) - (radius - rise)), radius * Math.sin(angle)];
};

registerPart("arch-dam", {
  summary: "A thin wall curved toward the water, `rise` upstream of the line between the valley walls `span` apart.",
  sizes: ["span", "rise", "thickness", "height"],
  air: true,
  material: "concrete",
  points: ({ size }) => ({ ...faces(size.rise!, size.height! / 2, size.span! / 2), crown: [-size.rise!, size.height! / 2, 0] }),
  shapes: ({ size }) => {
    const n = 24;
    const [span, rise, t] = [size.span!, size.rise!, size.thickness!];
    // Outline as (across the valley, along the river) because it is drawn out upward.
    const side = (shift: number) => Array.from({ length: n + 1 }, (_, i): [number, number] => {
      const [x, z] = archAt(span, rise, (i / n) * 2 - 1);
      return [z, x + shift];
    });
    return [{ type: "extrude", at: [0, 0, 0], axis: [0, 1, 0], radius: span / 2 + t, half: size.height! / 2, extent: [rise + t, size.height! / 2, span / 2], outline: [...side(0), ...side(t).reverse()], turn: 0, twist: 0 }];
  },
});

registerPart("dam-gate", {
  summary: "A spillway gate that lifts to let water over the sill.",
  sizes: ["thickness", "height", "length"],
  air: true,
  material: "cast-iron",
  points: ({ size }) => faces(size.thickness! / 2, size.height! / 2, size.length! / 2),
  shapes: ({ size }) => [box([0, 0, 0], size.thickness!, size.height!, size.length!)],
});

registerPart("water", {
  summary: "A body of water `depth` deep; behind a dam its level is computed.",
  sizes: ["length", "depth", "width"],
  air: true,
  material: "water",
  points: ({ size }) => faces(size.length! / 2, size.depth! / 2, size.width! / 2),
  shapes: ({ size }) => [box([0, 0, 0], size.length!, size.depth!, size.width!)],
});

registerPart("sloped-water", {
  summary: "Water lying against a sloping face: `run` further along at the top than at the bed.",
  sizes: ["length", "depth", "width", "run"],
  air: true,
  material: "water",
  points: ({ size }) => faces(size.length! / 2, size.depth! / 2, size.width! / 2),
  shapes: ({ size }) => {
    const [l, h, run] = [size.length! / 2, size.depth! / 2, size.run!];
    return [section([[-l, -h], [l, -h], [l + run, h], [-l, h]], size.width!)];
  },
});

registerPart("arch-water", {
  summary: "Water lying against an arch dam that bulges `rise` into it; `length` is measured to the valley walls' line.",
  sizes: ["length", "depth", "width", "rise"],
  air: true,
  material: "water",
  points: ({ size }) => faces(size.length! / 2, size.depth! / 2, size.width! / 2),
  shapes: ({ size }) => {
    const n = 24;
    const [l, rise, span] = [size.length! / 2, size.rise!, size.width!];
    const face = Array.from({ length: n + 1 }, (_, i): [number, number] => {
      const [x, z] = archAt(span, rise, (i / n) * 2 - 1);
      return [z, l + x];
    });
    return [{ type: "extrude", at: [0, 0, 0], axis: [0, 1, 0], radius: Math.max(span / 2, l), half: size.depth! / 2, extent: [l, size.depth! / 2, span / 2], outline: [...face, [span / 2, -l], [-span / 2, -l]], turn: 0, twist: 0 }];
  },
});
