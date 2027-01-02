/**
 * Houses and multi-storey buildings: walls with openings, roofs and stairs, and parts that repeat one storey up to
 * a given count. Layers are drawn through one another on purpose, so none of them is tested for collisions.
 */
import "./basicParts.ts";
import { partKind, registerPart, type PartContext, type Shape, type Vec } from "./registry.ts";

const box = (at: Vec, x: number, y: number, z: number, slot?: string): Shape =>
  ({ type: "box", at, half: [x / 2, y / 2, z / 2], ...(slot ? { slot } : {}) });

const faces = (x: number, y: number, z: number) => ({
  middle: [0, 0, 0] as Vec, top: [0, y, 0] as Vec, base: [0, -y, 0] as Vec,
  left: [-x, 0, 0] as Vec, right: [x, 0, 0] as Vec, face: [0, 0, z] as Vec, back: [0, 0, -z] as Vec,
});

/** Door to the left of the middle and window to the right, as rectangles from the wall's centre. */
function openings({ size }: PartContext) {
  const [l, h] = [size.length!, size.height!];
  const door = { x0: -l * 0.3, x1: -l * 0.3 + size.doorWidth!, y0: -h / 2, y1: -h / 2 + size.doorHeight! };
  const window = { x0: l * 0.1, x1: l * 0.1 + size.windowWidth!, y0: -h / 2 + size.sill!, y1: -h / 2 + size.sill! + size.windowHeight! };
  return [door, window];
}

/** A rectangle less the openings, as rectangles. */
function around(x0: number, x1: number, y0: number, y1: number, holes: ReturnType<typeof openings>): [number, number, number, number][] {
  const hole = holes.find(h => h.x0 < x1 - 1e-6 && h.x1 > x0 + 1e-6 && h.y0 < y1 - 1e-6 && h.y1 > y0 + 1e-6);
  if (!hole) return [[x0, x1, y0, y1]];
  const [a, b] = [Math.max(x0, hole.x0), Math.min(x1, hole.x1)];
  const rest = holes.filter(h => h !== hole);
  return [
    ...(hole.x0 > x0 ? around(x0, hole.x0, y0, y1, rest) : []),
    ...(hole.x1 < x1 ? around(hole.x1, x1, y0, y1, rest) : []),
    ...(hole.y0 > y0 ? around(a, b, y0, hole.y0, rest) : []),
    ...(hole.y1 < y1 ? around(a, b, hole.y1, y1, rest) : []),
  ];
}

registerPart("house-wall", {
  summary: "One layer of a wall with a door and a window: `options.build` `solid`, `studs` (timber frame, `module` apart) or `blocks` (hollow blocks `module` long).",
  sizes: ["length", "height", "thickness", "doorWidth", "doorHeight", "windowWidth", "windowHeight", "sill", "module"],
  options: { build: ["solid", "studs", "blocks"] },
  air: true,
  material: "concrete",
  points: ({ size }) => faces(size.length! / 2, size.height! / 2, size.thickness! / 2),
  shapes: c => {
    const { length: l, height: h, thickness: t, module: m } = c.size as Record<string, number>;
    const holes = openings(c);
    const cut = (x0: number, x1: number, y0: number, y1: number) =>
      around(x0, x1, y0, y1, holes).map(([a, b, d, e]) => box([(a + b) / 2, (d + e) / 2, 0], b - a, e - d, t!));
    if (c.options.build === "studs") {
      const stud = t! * 0.5;
      const count = Math.max(1, Math.round(l! / m!));
      return [
        ...Array.from({ length: count + 1 }, (_, i) => -l! / 2 + stud / 2 + (i * (l! - stud)) / count).flatMap(x => cut(x - stud / 2, x + stud / 2, -h! / 2, h! / 2)),
        // Plates at floor and ceiling, and a lintel and sill round each opening.
        ...cut(-l! / 2, l! / 2, -h! / 2, -h! / 2 + stud), ...cut(-l! / 2, l! / 2, h! / 2 - stud, h! / 2),
        ...holes.map(o => box([(o.x0 + o.x1) / 2, o.y1 + stud / 2, 0], o.x1 - o.x0 + stud * 2, stud, t!)),
        ...holes.filter(o => o.y0 > -h! / 2).map(o => box([(o.x0 + o.x1) / 2, o.y0 - stud / 2, 0], o.x1 - o.x0, stud, t!)),
      ];
    }
    if (c.options.build === "blocks") {
      const tall = m! / 2;
      const joint = m! * 0.03;
      const courses = Math.max(1, Math.round(h! / tall));
      const high = h! / courses;
      return Array.from({ length: courses }, (_, row) => {
        const y = -h! / 2 + row * high;
        const starts: number[] = [];
        for (let x = -l! / 2 - (row % 2 ? m! / 2 : 0); x < l! / 2 - 1e-6; x += m!) starts.push(x);
        return starts.flatMap(x => cut(Math.max(-l! / 2, x) + joint / 2, Math.min(l! / 2, x + m!) - joint / 2, y + joint / 2, y + high - joint / 2));
      }).flat();
    }
    return cut(-l! / 2, l! / 2, -h! / 2, h! / 2);
  },
});

registerPart("gable-roof", {
  summary: "A pitched roof whose ridge runs left to right, `rise` high over `width`.",
  sizes: ["length", "width", "rise", "thickness"],
  air: true,
  material: "cast-iron",
  points: ({ size }) => faces(size.length! / 2, size.rise! / 2, size.width! / 2),
  shapes: ({ size }) => {
    const [w, r, t] = [size.width! / 2, size.rise! / 2, size.thickness!];
    // Outline in (up, forward): the two slopes, `thickness` deep.
    const outline: [number, number][] = [[-r, -w], [r, 0], [-r, w], [-r, w - t * 1.6], [r - t, 0], [-r, -w + t * 1.6]];
    return [{ type: "extrude", at: [0, 0, 0], axis: [1, 0, 0], radius: Math.max(w, r), half: size.length! / 2, outline, turn: 0, twist: 0 }];
  },
});

// Household pipes meet at fittings and run into one another there.
registerPart("water-pipe", { ...partKind("pipe")!, summary: "A water pipe between two fittings.", nests: true });

registerPart("stairs", {
  summary: "A straight flight rising to the right, one box for each `step` of height.",
  sizes: ["length", "height", "width", "step"],
  air: true,
  material: "timber",
  points: ({ size }) => faces(size.length! / 2, size.height! / 2, size.width! / 2),
  shapes: ({ size }) => {
    const n = Math.max(2, Math.min(40, Math.round(size.height! / size.step!)));
    return Array.from({ length: n }, (_, i) =>
      box([-size.length! / 2 + ((i + 0.5) * size.length!) / n, -size.height! / 2 + (((i + 1) * size.height!) / n) / 2, 0], size.length! / n, ((i + 1) * size.height!) / n, size.width!));
  },
});

/** Parts that repeat up a building: centred on the whole height, `storeys` of `storey` each. */
function stacked(name: string, summary: string, sizes: string[], material: string, one: (c: PartContext, floor: number, y: number) => Shape[],
  /** Where a label points, as shares of the length, height and width, so stacked parts are told apart. */
  label?: Vec): void {
  const height = (c: PartContext) => c.values.storeys! * c.size.storey!;
  registerPart(name, {
    summary,
    sizes: ["length", "width", "storey", ...sizes],
    values: { storeys: "count" },
    air: true,
    material,
    ...(label ? { anchor: (c: PartContext) => [c.size.length! * label[0], height(c) * label[1], c.size.width! * label[2]] as Vec } : {}),
    points: c => faces(c.size.length! / 2, height(c) / 2, c.size.width! / 2),
    shapes: c => Array.from({ length: Math.min(200, Math.floor(c.values.storeys!)) }, (_, i) => one(c, i, -height(c) / 2 + i * c.size.storey!)).flat(),
  });
}

const columnsAt = ({ size }: PartContext) => {
  const count = (long: number) => Math.max(1, Math.round(long / size.bay!));
  const along = (long: number) => Array.from({ length: count(long) + 1 }, (_, i) => -long / 2 + size.column! / 2 + (i * (long - size.column!)) / count(long));
  return { xs: along(size.length!), zs: along(size.width!) };
};

stacked("floor-slabs", "A floor slab at the top of every storey.", ["thickness"], "concrete",
  ({ size }, _, y) => [box([0, y + size.storey! - size.thickness! / 2, 0], size.length!, size.thickness!, size.width!)], [-0.5, 0.05, 0.5]);

stacked("column-grid", "Columns on a grid `bay` apart, storey by storey.", ["column", "bay"], "concrete", (c, _, y) => {
  const { xs, zs } = columnsAt(c);
  return xs.flatMap(x => zs.map(z => box([x, y + c.size.storey! / 2, z], c.size.column!, c.size.storey!, c.size.column!)));
}, [0.48, 0.28, 0.48]);

stacked("girders", "Beams under each floor along the outer column lines.", ["depth", "column"], "reinforcing-steel", ({ size }, _, y) => {
  const [x, z] = [size.length! / 2 - size.column! / 2, size.width! / 2 - size.column! / 2];
  const at = y + size.storey! - size.depth!;
  return [
    ...[-z, z].map(side => box([0, at, side], size.length!, size.depth!, size.column! * 0.7)),
    ...[-x, x].map(side => box([side, at, 0], size.column! * 0.7, size.depth!, size.width!)),
  ];
});

stacked("service-core", "The walled shaft holding stairs and lifts, open to the front.", ["wall"], "concrete", ({ size }, _, y) => {
  const [l, w, t, h] = [size.length!, size.width!, size.wall!, size.storey!];
  return [
    box([0, y + h / 2, -w / 2 + t / 2], l, h, t),
    ...[-1, 0, 1].map(k => box([(k * (l - t)) / 2, y + h / 2, 0], t, h, w)),
  ];
}, [0, -0.22, 0.5]);

stacked("stair-flights", "Two flights in every storey, turning back on themselves.", ["step"], "reinforcing-steel", ({ size }, _, y) => {
  const n = Math.max(4, Math.min(20, Math.round(size.storey! / 2 / size.step!)));
  return [0, 1].flatMap(flight => Array.from({ length: n }, (_, i) => {
    const u = (i + 0.5) / n;
    const x = (flight ? 0.5 - u : u - 0.5) * size.length!;
    return box([x, y + size.storey! * ((flight + u) / 2), (flight ? 1 : -1) * size.width! * 0.25], size.length! / n, size.step! * 0.6, size.width! * 0.45);
  }));
});

stacked("curtain-wall", "A glass outer wall: a pane between mullions `pane` apart, and a band at each floor.", ["pane", "thickness"], "glass", ({ size }, _, y) => {
  const [l, w, t, h, p] = [size.length!, size.width!, size.thickness!, size.storey!, size.pane!];
  const panes = (long: number) => {
    const n = Math.max(1, Math.round(long / p));
    return Array.from({ length: n }, (_, i) => ({ at: -long / 2 + ((i + 0.5) * long) / n, wide: (long / n) * 0.88 }));
  };
  return [
    ...[-1, 1].flatMap(side => panes(l).map(a => box([a.at, y + h * 0.55, (side * w) / 2], a.wide, h * 0.8, t, "pane"))),
    ...[-1, 1].flatMap(side => panes(w).map(a => box([(side * l) / 2, y + h * 0.55, a.at], t, h * 0.8, a.wide, "pane"))),
    ...[-1, 1].map(side => box([0, y + h * 0.08, (side * w) / 2], l, h * 0.16, t * 1.4, "band")),
    ...[-1, 1].map(side => box([(side * l) / 2, y + h * 0.08, 0], t * 1.4, h * 0.16, w, "band")),
  ];
});

registerPart("tuned-mass", {
  summary: "The heavy mass of a tuned mass damper, hung near the top of a building.",
  sizes: ["diameter"],
  air: true,
  material: "brass",
  points: () => ({ middle: [0, 0, 0] }),
  shapes: ({ size }) => [
    { type: "cylinder", at: [0, 0, 0], axis: [0, 1, 0], radius: size.diameter! / 2, half: size.diameter! * 0.35 },
    { type: "cylinder", at: [0, size.diameter!, 0], axis: [0, 1, 0], radius: size.diameter! * 0.04, half: size.diameter! * 0.65, slot: "cable" },
  ],
});

registerPart("isolators", {
  summary: "Rubber bearings between a building and its foundation, `length` by `width` overall.",
  sizes: ["length", "width", "height"],
  air: true,
  material: "rubber",
  points: ({ size }) => faces(size.length! / 2, size.height! / 2, size.width! / 2),
  shapes: ({ size }) => [-0.45, -0.15, 0.15, 0.45].flatMap(x => [-0.45, 0, 0.45].map((z): Shape =>
    ({ type: "cylinder", at: [size.length! * x, 0, size.width! * z], axis: [0, 1, 0], radius: size.length! * 0.035, half: size.height! / 2 }))),
});

registerPart("lift-car", { ...partKind("block")!, summary: "A lift car; its drive carries it up its shaft.", axis: "y", air: true });
