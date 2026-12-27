/**
 * A tunnel boring machine boring to the right, its lining rings and the ground round it. Round parts are drawn as
 * their far half, so the machine is seen cut along its length.
 */
import { registerPart, type Shape, type Vec } from "./registry.ts";

const box = (at: Vec, x: number, y: number, z: number): Shape => ({ type: "box", at, half: [x / 2, y / 2, z / 2] });
const faces = (x: number, y: number, z: number) => ({
  middle: [0, 0, 0] as Vec, top: [0, y, 0] as Vec, base: [0, -y, 0] as Vec,
  left: [-x, 0, 0] as Vec, right: [x, 0, 0] as Vec, face: [0, 0, z] as Vec, back: [0, 0, -z] as Vec,
});

/** A piece of the far half of a tube along x, between two angles measured from the floor to the roof. */
function arc(x: number, length: number, outer: number, thick: number, from: number, to: number): Shape {
  const n = 8;
  // The outline is (height, toward the camera).
  const at = (r: number, a: number): [number, number] => [-r * Math.cos(a), -r * Math.sin(a)];
  const side = (r: number) => Array.from({ length: n + 1 }, (_, i) => at(r, from + ((to - from) * i) / n));
  return {
    type: "extrude", at: [x, 0, 0], axis: [1, 0, 0], radius: outer, half: length / 2, turn: 0, twist: 0,
    outline: [...side(outer), ...side(outer - thick).reverse()], extent: [length / 2, outer, outer],
  };
}

/** Segments in the half of a ring that is drawn. */
export const SEGMENTS = 4;

registerPart("tbm-shield", {
  summary: "The steel tube that holds the ground up while the machine works inside it.",
  sizes: ["length", "diameter", "thickness"],
  air: true,
  material: "cast-iron",
  points: ({ size }) => faces(size.length! / 2, size.diameter! / 2, size.diameter! / 2),
  anchor: ({ size }) => [size.length! * 0.2, size.diameter! * 0.47, 0],
  shapes: ({ size }) => [arc(0, size.length!, size.diameter! / 2, size.thickness!, 0, Math.PI)],
});

registerPart("cutterhead", {
  summary: "The turning face that cuts the ground: a rim and spokes.",
  sizes: ["diameter", "depth"],
  air: true,
  material: "forged-steel",
  points: ({ size }) => faces(size.depth! / 2, size.diameter! / 2, size.diameter! / 2),
  shapes: ({ size }) => {
    const [r, d] = [size.diameter! / 2, size.depth!];
    return [
      { type: "cylinder", at: [0, 0, 0], axis: [1, 0, 0], radius: r, inner: r * 0.86, half: d / 2 },
      { type: "cylinder", at: [0, 0, 0], axis: [1, 0, 0], radius: r * 0.22, half: d / 2 },
      box([0, 0, 0], d * 0.7, r * 1.8, r * 0.17), box([0, 0, 0], d * 0.7, r * 0.17, r * 1.8),
    ];
  },
});

registerPart("cutter-tools", {
  summary: "Disc cutters standing proud of the cutterhead's spokes.",
  sizes: ["diameter", "tool"],
  air: true,
  material: "brass",
  points: ({ size }) => faces(size.tool! / 2, size.diameter! / 2, size.diameter! / 2),
  anchor: ({ size }) => [0, size.diameter! * 0.36, 0],
  shapes: ({ size }) => [0.3, 0.52, 0.74].flatMap(k => [0, 1, 2, 3].map((q): Shape => {
    const [r, a] = [(size.diameter! / 2) * k, (q * Math.PI) / 2];
    return { type: "cylinder", at: [0, r * Math.cos(a), r * Math.sin(a)], axis: [1, 0, 0], radius: size.tool! / 2, half: size.tool! * 0.3 };
  })),
});

registerPart("thrust-jacks", {
  summary: "Hydraulic rams round the shield that push the machine off the last ring.",
  sizes: ["length", "diameter", "rod"],
  air: true,
  material: "aluminium",
  points: ({ size }) => faces(size.length! / 2, size.diameter! / 2, size.diameter! / 2),
  anchor: ({ size }) => [0, -size.diameter! * 0.46, 0],
  shapes: ({ size }) => [0.08, 0.3, 0.5, 0.7, 0.92].map((k): Shape => {
    const [r, a] = [size.diameter! / 2 - size.rod!, k * Math.PI];
    return { type: "cylinder", at: [0, -r * Math.cos(a), -r * Math.sin(a)], axis: [1, 0, 0], radius: size.rod! / 2, half: size.length! / 2 };
  }),
});

registerPart("screw-conveyor", {
  summary: "Carries the cut soil from behind the face back and up onto the belt.",
  sizes: ["length", "rise", "diameter"],
  air: true,
  material: "reinforcing-steel",
  points: ({ size }) => ({ ...faces(size.length! / 2, size.rise! / 2, size.diameter! / 2), low: [size.length! / 2, -size.rise! / 2, 0], high: [-size.length! / 2, size.rise! / 2, 0] }),
  shapes: ({ size }) => {
    const [l, r] = [size.length!, size.rise!];
    const long = Math.hypot(l, r);
    return [{ type: "cylinder", at: [0, 0, 0], axis: [-l / long, r / long, 0], radius: size.diameter! / 2, half: long / 2 }];
  },
});

registerPart("segment-erector", {
  summary: "The turning arm that lifts each lining segment into place.",
  sizes: ["diameter", "arm"],
  air: true,
  material: "brass",
  points: ({ size }) => faces(size.arm!, size.diameter! / 2, size.diameter! / 2),
  anchor: ({ size }) => [0, size.diameter! * 0.3, 0],
  shapes: ({ size }) => {
    const [r, a] = [size.diameter! / 2, size.arm!];
    return [
      { type: "cylinder", at: [0, 0, 0], axis: [1, 0, 0], radius: a, half: a * 0.8 },
      box([0, r * 0.36, -r * 0.1], a, r * 0.72, a * 0.7), box([0, r * 0.72, -r * 0.1], a * 2.4, a * 0.6, r * 0.34),
    ];
  },
});

registerPart("tunnel-lining", {
  summary: "Concrete rings behind the machine, `rings` of them to start with and `spare` more to be built.",
  sizes: ["width", "diameter", "thickness"],
  values: { rings: "count", spare: "count" },
  air: true,
  material: "concrete",
  points: ({ size, values }) => faces((size.width! * (values.rings! + values.spare!)) / 2, size.diameter! / 2, size.diameter! / 2),
  // The label stays on the rings that are there from the start.
  anchor: ({ size, values }) => [-(size.width! * values.spare!) / 2, size.diameter! * 0.48, 0],
  shapes: ({ size, values }) => {
    const [w, all] = [size.width!, values.rings! + values.spare!];
    return Array.from({ length: all }, (_, ring) => Array.from({ length: SEGMENTS }, (_, s) =>
      arc(-(w * all) / 2 + (ring + 0.5) * w, w * 0.94, size.diameter! / 2, size.thickness!, (s / SEGMENTS) * Math.PI + 0.012, ((s + 1) / SEGMENTS) * Math.PI - 0.012))).flat();
  },
});

registerPart("trailing-gear", {
  summary: "The wagons towed behind: power, grout and the soil belt.",
  sizes: ["length", "diameter"],
  air: true,
  material: "aluminium",
  points: ({ size }) => faces(size.length! / 2, size.diameter! / 2, size.diameter! / 2),
  anchor: () => [0, 0, 0],
  shapes: ({ size }) => {
    const [l, r] = [size.length!, size.diameter! / 2];
    return [
      ...[-0.33, 0, 0.33].map(k => box([l * k, -r * 0.42, -r * 0.3], l * 0.26, r * 0.42, r * 0.7)),
      box([0, -r * 0.68, -r * 0.25], l, r * 0.08, r * 0.9),
      // The belt that takes the soil out.
      box([0, r * 0.12, -r * 0.45], l, r * 0.05, r * 0.3),
    ];
  },
});

registerPart("ground", {
  summary: "A layer of ground, cut to show what is inside; `options.ahead` marks the ground still to be bored.",
  sizes: ["length", "height", "width"],
  options: { ahead: ["true", "false"] },
  air: true,
  material: "soil",
  points: ({ size }) => faces(size.length! / 2, size.height! / 2, size.width! / 2),
  shapes: ({ size }) => [box([0, 0, 0], size.length!, size.height!, size.width!)],
});
