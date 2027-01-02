/** Supplies, wires, switches, breakers, loads and faults: the parts a circuit is wired from. Pure. */
import { add, length, registerPart, scale, sub, type Shape, type Vec } from "./registry.ts";

const box = (at: Vec, half: Vec): Shape => ({ type: "box", at, half });
const post = (at: Vec, radius: number, half: number): Shape => ({ type: "cylinder", at, axis: [0, 1, 0], radius, half });

/** Terminals left and right of a part `width` wide. */
const ends = (width: number): Record<string, Vec> => ({ a: [-width / 2, 0, 0], b: [width / 2, 0, 0], middle: [0, 0, 0], top: [0, width / 2, 0] });

registerPart("supply", {
  summary: "Where the power comes from, `voltage` across its `live` and `neutral` terminals; give a `frequency` for alternating current.",
  sizes: ["width"],
  values: { voltage: "voltage", frequency: "frequency" },
  material: "cast-iron",
  points: ({ size }) => ({ live: [-size.width! * 0.25, size.width! * 0.6, 0], neutral: [size.width! * 0.25, size.width! * 0.6, 0], earth: [0, -size.width! * 0.6, 0], middle: [0, 0, 0] }),
  shapes: ({ size }) => [box([0, 0, 0], [size.width! / 2, size.width! * 0.6, size.width! / 4])],
});

registerPart("wire", {
  summary: "An insulated wire between two terminals. `options.role` (`live`, `neutral`, `earth`) colours it; `options.insulation` of `region` takes the colours of the sheet's `wiring` block.",
  sizes: ["diameter"],
  options: { role: ["live", "neutral", "earth"], insulation: ["region"] },
  // Wires meet at shared terminals.
  nests: true,
  spans: true,
  material: "rubber",
  tint: options => `wire_${(options.role ?? "live") as "live" | "neutral" | "earth"}`,
  points: ({ ends: e }) => ({ start: e![0], end: e![1], middle: scale(add(e![0], e![1]), 0.5) }),
  shapes: ({ size, ends: e }) => {
    const along = sub(e![1], e![0]);
    const span = length(along);
    return [{ type: "cylinder", at: scale(add(e![0], e![1]), 0.5), axis: span ? scale(along, 1 / span) : [1, 0, 0], radius: size.diameter! / 2, half: span / 2 }];
  },
});

registerPart("switch", {
  summary: "A switch between terminals `a` and `b`; `options.blade` names the part that lifts when it opens. A state sets `<id>.open`.",
  sizes: ["width"],
  options: { open: ["true", "false"], blade: [] },
  material: "aluminium",
  points: ({ size }) => ({ ...ends(size.width!), hinge: [0, size.width! * 0.16, 0] }),
  shapes: ({ size }) => {
    const w = size.width!;
    return [box([0, -w * 0.14, 0], [w / 2, w * 0.08, w * 0.2]), post([-w * 0.4, 0, 0], w * 0.07, w * 0.08), post([w * 0.4, 0, 0], w * 0.07, w * 0.08)];
  },
});

registerPart("blade", {
  summary: "The moving contact or lever of a switch or breaker.",
  sizes: ["width"],
  material: "brass",
  points: () => ({ middle: [0, 0, 0] }),
  shapes: ({ size }) => [box([0, 0, 0], [size.width! * 0.45, size.width! * 0.05, size.width! * 0.08])],
});

registerPart("breaker", {
  summary: "A circuit breaker: trips when more than `rating` amps flows, at once above `instant` times that, else in `trip` seconds at double. `<id>.reset` puts it back.",
  sizes: ["width"],
  values: { rating: "current", instant: "ratio", trip: "time" },
  options: { blade: [] },
  material: "aluminium",
  points: ({ size }) => ({ ...ends(size.width!), hinge: [0, size.width! * 0.62, 0] }),
  shapes: ({ size }) => [box([0, 0, 0], [size.width! / 2, size.width! * 0.5, size.width! * 0.3])],
});

registerPart("lamp", {
  summary: "A lamp rated `power` at `voltage`.",
  sizes: ["width"],
  values: { power: "power", voltage: "voltage" },
  glows: true,
  material: "aluminium",
  points: ({ size }) => ends(size.width!),
  shapes: ({ size }) => {
    const w = size.width!;
    return [box([0, -w * 0.1, 0], [w / 2, w * 0.1, w * 0.2]), post([0, w * 0.12, 0], w * 0.14, w * 0.12),
      { type: "cylinder", at: [0, w * 0.52, 0], axis: [0, 0, 1], radius: w * 0.34, half: w * 0.2, slot: "glow" }];
  },
});

registerPart("appliance", {
  summary: "Anything else that uses power, rated `power` at `voltage`.",
  sizes: ["width"],
  values: { power: "power", voltage: "voltage" },
  material: "cast-iron",
  // `case` is where the protective earth is joined.
  points: ({ size }) => ({ ...ends(size.width!), case: [0, -size.width! * 0.55, 0] }),
  shapes: ({ size }) => [box([0, 0, 0], [size.width! / 2, size.width! * 0.55, size.width! * 0.3])],
});

registerPart("fault", {
  summary: "Damage that joins `a` to `b` through `resistance` once a state sets `<id>.active`.",
  sizes: ["width"],
  values: { resistance: "resistance" },
  options: { active: ["true", "false"] },
  material: "brass",
  points: ({ size }) => ends(size.width!),
  shapes: ({ size }) => [post([0, 0, 0], size.width! * 0.12, size.width! * 0.12)],
});
