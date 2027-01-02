/** The parts and connections every field can use. */
import { add, length, registerConnection, registerPart, scale, sub, unit, type Vec } from "./registry.ts";

const AXIS = ["x", "y", "z"] as const;

registerPart("shaft", {
  summary: "A solid rod that turns.",
  sizes: ["diameter", "length"],
  options: { axis: AXIS },
  axis: "x",
  whole: true,
  material: "forged-steel",
  points: ({ size, axis }) => {
    const end = scale(unit(axis), size.length! / 2);
    return { start: scale(end, -1), middle: [0, 0, 0], end, axis: [0, 0, 0] };
  },
  shapes: ({ size, axis }) => [{ type: "cylinder", at: [0, 0, 0], axis: unit(axis), radius: size.diameter! / 2, half: size.length! / 2 }],
});

registerPart("housing", {
  summary: "A hollow cylinder that holds what turns inside it.",
  sizes: ["diameter", "length", "wall"],
  options: { axis: AXIS },
  axis: "x",
  material: "cast-iron",
  points: ({ size, axis }) => {
    const end = scale(unit(axis), size.length! / 2);
    const top: Vec = axis === "y" ? [size.diameter! / 2, 0, 0] : [0, size.diameter! / 2, 0];
    return { input: scale(end, -1), axis: [0, 0, 0], output: end, outlet: top, foot: scale(top, -1) };
  },
  shapes: ({ size, axis }) => [{
    type: "cylinder", at: [0, 0, 0], axis: unit(axis), radius: size.diameter! / 2,
    inner: size.diameter! / 2 - size.wall!, half: size.length! / 2,
  }],
});

registerPart("plate", {
  summary: "A flat sheet facing the camera, to mount things on.",
  sizes: ["width", "height", "thickness"],
  material: "aluminium",
  points: ({ size }) => ({
    face: [0, 0, size.thickness! / 2], back: [0, 0, -size.thickness! / 2], base: [0, -size.height! / 2, 0],
    top: [0, size.height! / 2, 0],
  }),
  shapes: ({ size }) => [{ type: "box", at: [0, 0, 0], half: [size.width! / 2, size.height! / 2, size.thickness! / 2] }],
});

registerPart("block", {
  summary: "A solid box.",
  sizes: ["length", "height", "width"],
  material: "cast-iron",
  points: ({ size }) => {
    const [x, y, z] = [size.length! / 2, size.height! / 2, size.width! / 2];
    return { middle: [0, 0, 0], top: [0, y, 0], base: [0, -y, 0], left: [-x, 0, 0], right: [x, 0, 0], face: [0, 0, z], back: [0, 0, -z] };
  },
  shapes: ({ size }) => [{ type: "box", at: [0, 0, 0], half: [size.length! / 2, size.height! / 2, size.width! / 2] }],
});

registerPart("pipe", {
  summary: "A tube stretched between two points.",
  sizes: ["diameter", "wall"],
  spans: true,
  material: "copper",
  points: ({ ends }) => ({ start: ends![0], end: ends![1], middle: scale(add(ends![0], ends![1]), 0.5) }),
  shapes: ({ size, ends }) => {
    const along = sub(ends![1], ends![0]);
    const span = length(along);
    return [{
      type: "cylinder", at: scale(add(ends![0], ends![1]), 0.5), axis: span ? scale(along, 1 / span) : [1, 0, 0],
      radius: size.diameter! / 2, inner: size.diameter! / 2 - size.wall!, half: span / 2,
    }];
  },
});

registerPart("bolt", {
  summary: "A bolt with a hexagonal head.",
  sizes: ["diameter", "length"],
  options: { axis: AXIS },
  axis: "y",
  whole: true,
  material: "forged-steel",
  points: ({ size, axis }) => {
    const half = scale(unit(axis), size.length! / 2);
    return { head: half, tip: scale(half, -1) };
  },
  shapes: ({ size, axis }) => [
    { type: "cylinder", at: [0, 0, 0], axis: unit(axis), radius: size.diameter! / 2, half: size.length! / 2 },
    { type: "cylinder", at: scale(unit(axis), size.length! / 2 + size.diameter! * 0.3), axis: unit(axis), radius: size.diameter! * 0.85, half: size.diameter! * 0.3, slot: "head" },
  ],
});

registerConnection("fixed", { summary: "Joined solidly: both move as one.", places: true, turn: "rigid" });
registerConnection("bearing", { summary: "Held by a bearing: each turns by itself.", places: true, turn: "free" });
registerConnection("slider", { summary: "Slides along the other part and turns with it.", places: true, turn: "rigid" });
registerConnection("coupled", { summary: "Shafts joined end to end: they turn at one speed.", places: true, turn: "shaft" });
