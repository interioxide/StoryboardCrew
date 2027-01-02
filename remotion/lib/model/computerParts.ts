/**
 * Desktop computer parts, a chip's die and a transistor. Sizes with a published standard are built in; the rest come
 * from the fact sheet. Boards lie in x–y facing the viewer, with parts standing out in z; no brand marks. Pure.
 */
import { registerPart, type Shape, type Vec } from "./registry.ts";

const box = (at: Vec, half: Vec): Shape => ({ type: "box", at, half });
const INCH = 25.4;

/**
 * The ATX board and its nine mounting holes: Intel ATX Specification 2.2, figures 2 and 3
 * (https://xdevs.com/doc/_PC_HW/Form_factors/atx2_2.pdf). Holes are measured from the rear left corner.
 */
export const ATX = {
  width: 12 * INCH, depth: 9.6 * INCH, holeDiameter: 0.156 * INCH,
  holes: [[0, 0], [4.9, 0], [11.1, 0.9], [0, 6.1], [4.9, 6.1], [11.1, 6.1], [0, 8.95], [4.9, 8.95], [11.1, 8.95]]
    .map(([u, v]) => [(0.65 + u!) * INCH, (0.4 + v!) * INCH] as [number, number]),
};
/** JEDEC DDR4 module height and the standard DIMM length (https://en.wikipedia.org/wiki/DIMM). */
export const DIMM = { length: 133.35, height: 31.25, thickness: 4 };
/** M.2 module code 2280: 22 mm wide, 80 mm long (https://en.wikipedia.org/wiki/M.2). */
export const M2 = { width: 22, length: 80, thickness: 3 };
/** ATX power supply (https://en.wikipedia.org/wiki/ATX). */
export const PSU = { width: 150, height: 86, depth: 140 };
const PCB = 1.6;

/** A place on the board, given from its rear left corner; the rear is the top. */
const onBoard = (x: number, y: number, z = PCB / 2): Vec => [x - ATX.width / 2, ATX.depth / 2 - y, z];
const BOARD = {
  cpu: onBoard(185, 80), dimm1: onBoard(250, 90), dimm2: onBoard(262, 90), drive: onBoard(150, 150),
  slot: onBoard(105, 180), power: onBoard(295, 90),
};

registerPart("computer-case", {
  summary: "The back plate of a case, holding the board (`board` point) and power supply (`psu` point).",
  sizes: ["width", "height"],
  material: "steel",
  points: ({ size }) => ({ board: [0, size.height! / 2 - ATX.depth / 2 - 12, 2 + PCB / 2], psu: [0, -size.height! / 2 + PSU.height / 2 + 8, 2 + PSU.depth / 2], middle: [0, 0, 0] }),
  shapes: ({ size }) => [box([0, 0, 0], [size.width! / 2, size.height! / 2, 2]), ...[-1, 1].map(s => box([(s * size.width!) / 2, 0, 30], [2, size.height! / 2, 30]))],
});

registerPart("motherboard", {
  summary: "A full-size ATX board, 305 by 244 mm. Its points `cpu`, `dimm1`, `dimm2`, `drive`, `slot` and `power` hold the parts.",
  sizes: [],
  material: "steel",
  nests: true,
  tint: () => "insulation_green",
  points: () => ({ base: [0, 0, 0], middle: [0, 0, 0], ...BOARD }),
  shapes: () => [box([0, 0, 0], [ATX.width / 2, ATX.depth / 2, PCB / 2]),
    // Sockets and slots, as plain blocks.
    ...[BOARD.dimm1, BOARD.dimm2].map(([x, y]) => box([x, y, PCB / 2 + 1.5], [3.5, DIMM.length / 2 + 4, 1.5])),
    box([BOARD.slot[0], BOARD.slot[1], PCB / 2 + 2], [45, 4, 2]), box([BOARD.cpu[0], BOARD.cpu[1], PCB / 2 + 0.6], [27, 27, 0.6])],
  anchor: () => onBoard(40, 40),
});

registerPart("standoffs", {
  summary: "The board's nine mounting screws, where the ATX standard puts them; place on the board's `middle`.",
  sizes: [],
  material: "brass",
  nests: true,
  points: () => ({ middle: [0, 0, 0] }),
  anchor: () => onBoard(...ATX.holes[0]!, 3),
  shapes: () => ATX.holes.map(([x, y]): Shape => ({ type: "cylinder", at: onBoard(x, y, PCB / 2 + 0.8), axis: [0, 0, 1], radius: ATX.holeDiameter, inner: ATX.holeDiameter / 2, half: 0.8 })),
});

registerPart("processor", {
  summary: "A processor package under its metal lid.",
  sizes: ["width"],
  material: "aluminium",
  nests: true,
  points: ({ size }) => ({ base: [0, 0, -size.width! * 0.07], top: [0, 0, size.width! * 0.07], middle: [0, 0, 0], data: [0, 0, size.width! * 0.1] }),
  shapes: ({ size }) => [box([0, 0, -size.width! * 0.05], [size.width! / 2, size.width! / 2, size.width! * 0.02]), box([0, 0, size.width! * 0.02], [size.width! * 0.4, size.width! * 0.4, size.width! * 0.05])],
});

registerPart("cooler", {
  summary: "A finned heat sink that sits on the processor, taking its heat away.",
  sizes: ["width", "height"],
  material: "steel",
  nests: true,
  points: ({ size }) => ({ base: [0, 0, -size.height! / 2], middle: [0, 0, 0] }),
  shapes: ({ size }) => {
    const [w, h] = [size.width!, size.height!];
    return [box([0, 0, -h * 0.42], [w * 0.3, w * 0.3, h * 0.08]), ...Array.from({ length: 11 }, (_, k) => box([(k - 5) * w * 0.09, 0, h * 0.08], [w * 0.015, w / 2, h * 0.42]))];
  },
});

registerPart("memory", {
  summary: "A DDR4 memory module, standing in a slot.",
  sizes: [],
  material: "cast-iron",
  nests: true,
  points: () => ({ base: [0, 0, -DIMM.height / 2], middle: [0, 0, 0], data: [0, 0, DIMM.height / 2] }),
  shapes: () => [box([0, 0, 0], [DIMM.thickness / 4, DIMM.length / 2, DIMM.height / 2]),
    ...Array.from({ length: 8 }, (_, k) => box([0, ((k - 3.5) * DIMM.length) / 9, 2], [DIMM.thickness / 2, DIMM.length / 24, DIMM.height / 4]))],
});

registerPart("drive", {
  summary: "A solid-state drive on an M.2 2280 module.",
  sizes: [],
  material: "cast-iron",
  nests: true,
  points: () => ({ base: [0, 0, -M2.thickness / 2], middle: [0, 0, 0], data: [0, 0, M2.thickness] }),
  shapes: () => [box([0, 0, -M2.thickness / 4], [M2.length / 2, M2.width / 2, M2.thickness / 4]),
    ...[-22, 0, 22].map(x => box([x, 0, M2.thickness / 4], [9, M2.width * 0.38, M2.thickness / 4]))],
});

registerPart("graphics-card", {
  summary: "A graphics card, standing in the long slot with its fans towards the front.",
  sizes: ["length", "height"],
  material: "cast-iron",
  nests: true,
  points: ({ size }) => ({ base: [0, 0, -size.height! / 2], middle: [0, 0, 0], data: [0, 0, size.height! / 2] }),
  shapes: ({ size }) => {
    const [l, h] = [size.length!, size.height!];
    return [box([0, 0, 0], [l / 2, 2, h / 2]), box([0, -12, 2], [l * 0.48, 10, h * 0.44]),
      ...[-0.24, 0.24].map((x): Shape => ({ type: "cylinder", at: [l * x, -24, 2], axis: [0, 1, 0], radius: h * 0.34, inner: h * 0.1, half: 2 }))];
  },
});

registerPart("power-supply", {
  summary: "An ATX power supply, 150 by 86 by 140 mm.",
  sizes: [],
  material: "steel",
  nests: true,
  points: () => ({ middle: [0, 0, 0] }),
  shapes: () => [box([0, 0, 0], [PSU.width / 2, PSU.height / 2, PSU.depth / 2]),
    { type: "cylinder", at: [0, 0, PSU.depth / 2 + 2], axis: [0, 0, 1], radius: PSU.height * 0.38, inner: PSU.height * 0.1, half: 2 }],
});

registerPart("datapath", {
  summary: "A route data takes between two parts' `data` points, drawn only as markers while a state sets `<id>.active`; `rate` sets how fast they look.",
  sizes: [],
  values: { rate: "dataRate" },
  spans: true,
  ghost: true,
  material: "brass",
  points: ({ ends: e }) => ({ start: e![0], end: e![1] }),
  // Never drawn; a speck at its start gives it bounds.
  shapes: ({ ends: e }) => [{ type: "box", at: e![0], half: [0.1, 0.1, 0.1] }],
});

registerPart("die", {
  summary: "The chip itself, its blocks laid out as a simplified, illustrative plan (`core` points at one core).",
  sizes: ["width"],
  material: "steel",
  points: ({ size }) => ({ middle: [0, 0, 0], core: [-size.width! * 0.22, size.width! * 0.22, size.width! * 0.03] }),
  anchor: ({ size }) => [-size.width! * 0.22, size.width! * 0.22, size.width! * 0.05],
  shapes: ({ size }) => {
    const w = size.width!;
    return [box([0, 0, 0], [w / 2, w / 2, w * 0.02]),
      ...[-0.22, 0.22].flatMap(x => [0.22, -0.04].map(y => box([w * x, w * y, w * 0.035], [w * 0.19, w * 0.11, w * 0.015]))),
      box([0, -w * 0.31, w * 0.03], [w * 0.41, w * 0.12, w * 0.01])];
  },
});

registerPart("transistor", {
  summary: "One transistor, enormously magnified, between terminals `a` (source) and `b` (drain). A state sets `<id>.gate` to `on` or `off`: an `n` type conducts with its gate on, a `p` type with it off. `gate` is its real gate length.",
  sizes: ["width"],
  values: { gate: "length" },
  options: { type: ["n", "p"] },
  material: "cast-iron",
  microscopic: true,
  points: ({ size }) => {
    const w = size.width!;
    return { a: [-w * 0.32, w * 0.06, 0], b: [w * 0.32, w * 0.06, 0], channel: [0, -w * 0.01, w * 0.14], control: [0, w * 0.2, 0], middle: [0, 0, 0] };
  },
  anchor: ({ size }) => [0, -size.width! * 0.14, size.width! * 0.12],
  // The silicon it sits in, with its source and drain wells.
  shapes: ({ size }) => {
    const w = size.width!;
    return [box([0, -w * 0.14, 0], [w / 2, w * 0.12, w * 0.12]), box([-w * 0.32, w * 0.02, 0], [w * 0.12, w * 0.04, w * 0.12]), box([w * 0.32, w * 0.02, 0], [w * 0.12, w * 0.04, w * 0.12])];
  },
});

registerPart("gate-electrode", {
  summary: "A transistor's gate, over the middle of the channel; place on its `middle`.",
  sizes: ["width"],
  material: "aluminium",
  nests: true,
  points: () => ({ middle: [0, 0, 0] }),
  anchor: ({ size }) => [0, size.width! * 0.14, size.width! * 0.12],
  shapes: ({ size }) => [box([0, size.width! * 0.12, 0], [size.width! * 0.2, size.width! * 0.05, size.width! * 0.12])],
});
