/** Structures: foundations, columns, beams, slabs, framed members, and the parts of a suspension bridge. */
import { add, length, registerPart, scale, sub, unit, type PartContext, type Shape, type Vec } from "./registry.ts";
import { sagAt } from "./suspension.ts";

const box = (at: Vec, x: number, y: number, z: number, slot?: string): Shape =>
  ({ type: "box", at, half: [x / 2, y / 2, z / 2], ...(slot ? { slot } : {}) });

/** A round rod from one point to another. */
function rod(from: Vec, to: Vec, radius: number, slot?: string): Shape {
  const along = sub(to, from);
  const span = length(along);
  return { type: "cylinder", at: scale(add(from, to), 0.5), axis: span ? scale(along, 1 / span) : unit("x"), radius, half: span / 2, ...(slot ? { slot } : {}) };
}

const faces = (x: number, y: number, z: number) => ({
  middle: [0, 0, 0] as Vec, top: [0, y, 0] as Vec, base: [0, -y, 0] as Vec,
  left: [-x, 0, 0] as Vec, right: [x, 0, 0] as Vec, face: [0, 0, z] as Vec, back: [0, 0, -z] as Vec,
});

registerPart("foundation", {
  summary: "A concrete base that spreads a load into the ground.",
  sizes: ["length", "height", "width"],
  material: "concrete",
  points: ({ size }) => faces(size.length! / 2, size.height! / 2, size.width! / 2),
  shapes: ({ size }) => [box([0, 0, 0], size.length!, size.height!, size.width!)],
});

registerPart("column", {
  summary: "An upright that carries load downward.",
  sizes: ["width", "height", "depth"],
  material: "concrete",
  points: ({ size }) => faces(size.width! / 2, size.height! / 2, size.depth! / 2),
  shapes: ({ size }) => [box([0, 0, 0], size.width!, size.height!, size.depth!)],
});

registerPart("slab", {
  summary: "A flat floor or roadway.",
  sizes: ["length", "thickness", "width"],
  material: "concrete",
  points: ({ size }) => faces(size.length! / 2, size.thickness! / 2, size.width! / 2),
  shapes: ({ size }) => [box([0, 0, 0], size.length!, size.thickness!, size.width!)],
});

registerPart("beam", {
  summary: "A beam or truss member between two joints; `joint` says whether it is pinned (pull or push only) or rigid. Give `modulus`, its material's stiffness.",
  sizes: ["depth", "width"],
  values: { modulus: "pressure" },
  options: { joint: ["rigid", "pinned"] },
  spans: true,
  // Members run into one another at their joints.
  nests: true,
  material: "forged-steel",
  points: ({ ends }) => ({ start: ends![0], end: ends![1], middle: scale(add(ends![0], ends![1]), 0.5) }),
  shapes: ({ size, ends }) => [rod(ends![0], ends![1], size.depth! / 2)],
});

registerPart("joint", {
  summary: "A point in space where members meet; placed with `offset` and `rise` from another joint.",
  sizes: ["size"],
  options: { support: ["none", "pin", "roller", "fixed"] },
  material: "forged-steel",
  points: () => ({ centre: [0, 0, 0] }),
  // A support is drawn under its joint; a plain joint is a small knuckle.
  shapes: ({ size, options }) => [
    { type: "cylinder", at: [0, 0, 0], axis: [0, 0, 1], radius: size.size! / 2, half: size.size! / 2 },
    ...(options.support === "pin" || options.support === "roller" || options.support === "fixed"
      ? [box([0, -size.size! * 1.1, 0], size.size! * 2, size.size! * (options.support === "roller" ? 0.5 : 1.2), size.size! * 2, "support")] : []),
  ],
});

registerPart("truck", {
  summary: "A loaded lorry standing or driving on a deck; give `mass`.",
  sizes: ["length", "height", "width"],
  values: { mass: "mass" },
  material: "aluminium",
  points: ({ size }) => faces(size.length! / 2, size.height! / 2, size.width! / 2),
  shapes: ({ size }) => {
    const [l, h, w] = [size.length!, size.height!, size.width!];
    const wheel = h * 0.14;
    return [
      box([-l * 0.12, h * 0.11, 0], l * 0.72, h * 0.72, w, "load"),
      box([l * 0.38, -h * 0.02, 0], l * 0.22, h * 0.48, w * 0.96, "cab"),
      ...[-0.36, -0.14, 0.36].flatMap(x => [-1, 1].map((side): Shape =>
        ({ type: "cylinder", at: [l * x, -h / 2 + wheel, side * w * 0.42], axis: [0, 0, 1], radius: wheel, half: w * 0.07, slot: "wheel" }))),
    ];
  },
});

/** The two legs' centres stand `width` apart, so the deck passes between them. */
registerPart("bridge-tower", {
  summary: "A two-legged bridge tower with cross struts; the main cables pass over its saddles.",
  sizes: ["height", "width", "leg"],
  material: "forged-steel",
  points: ({ size }) => ({
    base: [0, -size.height! / 2, 0], middle: [0, 0, 0],
    saddleNear: [0, size.height! / 2, size.width! / 2], saddleFar: [0, size.height! / 2, -size.width! / 2],
  }),
  shapes: ({ size }) => {
    const [h, w, leg] = [size.height!, size.width!, size.leg!];
    return [
      ...[-1, 1].map(side => box([0, 0, (side * w) / 2], leg * 1.5, h, leg, "leg")),
      ...[-0.02, 0.22, 0.46, 0.7, 0.97].map(u => box([0, -h / 2 + h * u, 0], leg, leg * 0.8, w - leg, "strut")),
    ];
  },
});

const CABLE_PIECES = 32;
/** A point `u` of the way along a cable that hangs `sag` below the straight line between its ends. */
function cableAt({ ends, size }: PartContext, u: number): Vec {
  const p = add(ends![0], scale(sub(ends![1], ends![0]), u));
  return [p[0], p[1] - sagAt(u, size.sag!), p[2]];
}

registerPart("main-cable", {
  summary: "A cable hanging in a parabola between two points, `sag` below the straight line.",
  sizes: ["diameter", "sag"],
  spans: true,
  nests: true,
  values: { load: "massPerLength" },
  material: "forged-steel",
  along: cableAt,
  anchor: c => cableAt(c, 0.5),
  points: c => ({ start: c.ends![0], end: c.ends![1], middle: cableAt(c, 0.5) }),
  shapes: c => Array.from({ length: CABLE_PIECES }, (_, n) => rod(cableAt(c, n / CABLE_PIECES), cableAt(c, (n + 1) / CABLE_PIECES), c.size.diameter! / 2)),
});

registerPart("hanger", {
  summary: "A thin rod hanging the deck from a cable.",
  sizes: ["diameter"],
  spans: true,
  // Too thin and too many to be worth testing against what they hang through.
  air: true,
  material: "forged-steel",
  points: ({ ends }) => ({ start: ends![0], end: ends![1], middle: scale(add(ends![0], ends![1]), 0.5) }),
  shapes: ({ size, ends }) => [rod(ends![0], ends![1], size.diameter! / 2)],
});

registerPart("bridge-deck", {
  summary: "A roadway on two stiffening trusses, `panel` long per bay.",
  sizes: ["length", "depth", "width", "panel"],
  material: "forged-steel",
  along: (c, u) => [c.size.length! * (u - 0.5), 0, 0],
  points: ({ size }) => faces(size.length! / 2, size.depth! / 2, size.width! / 2),
  shapes: ({ size }) => {
    const [l, d, w] = [size.length!, size.depth!, size.width!];
    const bays = Math.max(1, Math.min(120, Math.round(l / size.panel!)));
    const r = d * 0.06;
    const sides = [-1, 1].flatMap(side => {
      const z = (side * w) / 2;
      return [
        rod([-l / 2, -d / 2, z], [l / 2, -d / 2, z], r, "chord"),
        ...Array.from({ length: bays }, (_, i) => {
          const [a, b] = [-l / 2 + (l * i) / bays, -l / 2 + (l * (i + 1)) / bays];
          return rod([a, i % 2 ? d / 2 : -d / 2, z], [b, i % 2 ? -d / 2 : d / 2, z], r * 0.7, "brace");
        }),
      ];
    });
    return [box([0, d * 0.42, 0], l, d * 0.16, w, "road"), ...sides];
  },
});

registerPart("anchorage", {
  summary: "The block of concrete that holds a main cable's end by its weight; its two cable points are half its width apart.",
  sizes: ["length", "height", "width"],
  material: "concrete",
  points: ({ size }) => ({
    ...faces(size.length! / 2, size.height! / 2, size.width! / 2),
    cableNear: [0, size.height! / 2, size.width! / 4] as Vec, cableFar: [0, size.height! / 2, -size.width! / 4] as Vec,
  }),
  shapes: ({ size }) => [box([0, 0, 0], size.length!, size.height!, size.width!)],
});
