/** Transformers, lines and the buildings of a power grid. Pure. */
import { add, length, registerPart, scale, sub, type Shape, type Vec } from "./registry.ts";

const box = (at: Vec, half: Vec): Shape => ({ type: "box", at, half });

registerPart("transformer", {
  summary: "A transformer's iron core, with terminals `p1`, `p2`, `s1`, `s2`. It passes alternating current in the turns ratio and no steady current (`resistance` is the primary's).",
  sizes: ["width"],
  values: { primaryTurns: "count", secondaryTurns: "count", resistance: "resistance" },
  material: "laminated-steel",
  points: ({ size }) => {
    const w = size.width!;
    return { p1: [-w / 2, w * 0.3, 0], p2: [-w / 2, -w * 0.3, 0], s1: [w / 2, w * 0.3, 0], s2: [w / 2, -w * 0.3, 0], left: [-w * 0.35, 0, 0], right: [w * 0.35, 0, 0], middle: [0, 0, 0] };
  },
  // A window: two upright limbs and the yokes that join them.
  shapes: ({ size }) => {
    const w = size.width!;
    return [-0.35, 0.35].map(x => box([w * x, 0, 0], [w * 0.08, w * 0.36, w * 0.09]))
      .concat([-0.42, 0.42].map(y => box([0, w * y, 0], [w * 0.43, w * 0.08, w * 0.09])));
  },
});

registerPart("coil", {
  summary: "A transformer coil round a limb of its core: `turns` real, `drawn` shown.",
  sizes: ["diameter", "length"],
  values: { turns: "count", drawn: "count" },
  material: "enamelled-copper",
  nests: true,
  points: () => ({ middle: [0, 0, 0] }),
  shapes: ({ size, values }) => {
    const n = Math.max(1, Math.round(values.drawn!));
    const thick = Math.min(size.length! / n / 2, size.diameter! * 0.09);
    return Array.from({ length: n }, (_, k): Shape => ({
      type: "cylinder", at: [0, size.length! * ((k + 0.5) / n - 0.5), 0], axis: [0, 1, 0],
      radius: size.diameter! / 2, inner: size.diameter! / 2 - thick * 2, half: thick * 0.85,
    }));
  },
});

registerPart("line", {
  summary: "A power line between two terminals, with its own `resistance`.",
  sizes: ["diameter"],
  values: { resistance: "resistance" },
  options: { role: ["live", "neutral"] },
  spans: true,
  nests: true,
  material: "aluminium",
  points: ({ ends: e }) => ({ start: e![0], end: e![1], middle: scale(add(e![0], e![1]), 0.5) }),
  shapes: ({ size, ends: e }) => {
    const along = sub(e![1], e![0]);
    const span = length(along);
    return [{ type: "cylinder", at: scale(add(e![0], e![1]), 0.5), axis: span ? scale(along, 1 / span) : [1, 0, 0], radius: size.diameter! / 2, half: span / 2 }];
  },
});

registerPart("pylon", {
  summary: "A transmission tower, drawn as a symbol.",
  sizes: ["height"],
  material: "steel",
  symbolic: true,
  nests: true,
  points: ({ size }) => ({ top: [0, size.height! / 2, 0], middle: [0, 0, 0] }),
  shapes: ({ size }) => {
    const h = size.height!;
    return [-1, 1].map((side): Shape => ({ type: "cylinder", at: [side * h * 0.11, 0, 0], axis: [-side * 0.2, 0.98, 0], radius: h * 0.018, half: h / 2 }))
      .concat([0.45, 0.25].map(y => box([0, h * y, 0], [h * 0.22, h * 0.018, h * 0.018])));
  },
});

registerPart("plant", {
  summary: "A power station, drawn as a symbol.",
  sizes: ["width"],
  material: "cast-iron",
  symbolic: true,
  points: ({ size }) => ({ middle: [0, 0, 0], top: [0, size.width! * 0.5, 0] }),
  shapes: ({ size }) => {
    const w = size.width!;
    return [box([0, -w * 0.15, 0], [w / 2, w * 0.2, w * 0.25]),
      ...[-0.25, 0.1].map((x): Shape => ({ type: "cylinder", at: [w * x, w * 0.3, 0], axis: [0, 1, 0], radius: w * 0.09, end: w * 0.06, half: w * 0.25 }))];
  },
});

registerPart("house", {
  summary: "A home, drawn as a symbol.",
  sizes: ["width"],
  material: "brass",
  symbolic: true,
  points: ({ size }) => ({ middle: [0, 0, 0], top: [0, size.width! * 0.6, 0] }),
  shapes: ({ size }) => {
    const w = size.width!;
    return [box([0, -w * 0.1, 0], [w * 0.4, w * 0.3, w * 0.3]),
      { type: "cylinder", at: [0, w * 0.38, 0], axis: [0, 1, 0], radius: w * 0.55, end: w * 0.02, half: w * 0.18 }];
  },
});

registerPart("gauge", {
  summary: "A frequency gauge: a state sets `<id>.demand` to `more`, `less` or `matched`, and `options.needle` falls, rises or centres. How far is illustrative.",
  sizes: ["width"],
  options: { needle: [] },
  material: "aluminium",
  points: ({ size }) => ({ middle: [0, 0, 0], mark: [0, size.width! * 0.18, 0] }),
  shapes: ({ size }) => {
    const w = size.width!;
    return [box([0, 0, 0], [w / 2, w * 0.1, w * 0.05]), box([0, -w * 0.16, 0], [w * 0.012, w * 0.07, w * 0.05])];
  },
});

registerPart("needle", {
  summary: "The pointer of a gauge.",
  sizes: ["width"],
  material: "brass",
  nests: true,
  points: () => ({ middle: [0, 0, 0] }),
  shapes: ({ size }) => [box([0, 0, 0], [size.width! * 0.025, size.width! * 0.14, size.width! * 0.03])],
});
