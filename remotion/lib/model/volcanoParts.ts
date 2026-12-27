/**
 * A volcano cut open: its back half is drawn, so the flat face shows the chamber, the pipe and the layers. Every
 * part is placed at the same point; `bottom` and `from` are measured from the ground.
 */
import { registerPart, type PartContext, type Shape, type Vec } from "./registry.ts";
import { ROCKS } from "./terrain.ts";
import { ballRadius, coneHeight, type Form } from "./volcano.ts";

const FORMS: Form[] = ["shield", "strato", "cinder", "caldera"];
const STEPS = 40;

/** Turned round the upright axis: `half` is the back half, seen cut; `front` is the other. */
export function revolve(profile: [number, number][], options: { front?: boolean; lift?: number } = {}): Shape {
  const radius = Math.max(...profile.map(p => p[0]));
  const ys = profile.map(p => p[1]);
  const [low, high] = [Math.min(...ys), Math.max(...ys)];
  const mid = (low + high) / 2;
  return {
    type: "revolve", at: [0, mid, options.lift ?? 0], axis: [0, 1, 0], radius, half: (high - low) / 2,
    profile: profile.map(([r, y]) => [r, y - mid]), front: options.front ?? false,
    extent: [radius, (high - low) / 2, radius],
  };
}

const radii = (from: number, to: number, crater: number) => {
  const list = Array.from({ length: STEPS + 1 }, (_, i) => from + ((to - from) * i) / STEPS);
  return [...new Set([...list, crater])].filter(r => r >= from && r <= to).sort((a, b) => a - b);
};

/** A shell of the cone: between the ground as it was when the summit was `under` high and as it was at `top`. */
export function layerProfile({ values, options }: PartContext): [number, number][] {
  const form = options.form as Form;
  const { radius, crater, conduit, under, top } = values as Record<string, number>;
  const at = (r: number, summit: number) => (summit ? coneHeight(form, r, radius!, crater!, summit) : 0);
  const rs = radii(conduit!, radius!, crater!);
  return [...rs.map((r): [number, number] => [r, at(r, under!)]), ...[...rs].reverse().slice(1).map((r): [number, number] => [r, at(r, top!)])];
}

const CONE_VALUES = { radius: "length", crater: "length", conduit: "length", under: "length", top: "length" } as const;

registerPart("volcano-layer", {
  summary: "One eruption's layer of a volcano, cut open. `under` and `top` are the summit heights below and above it; `options.form` is the kind of volcano.",
  sizes: [],
  values: CONE_VALUES,
  options: { form: FORMS, rock: [...ROCKS] },
  air: true,
  material: "rock",
  anchor: c => {
    const r = c.values.conduit! + (c.values.radius! - c.values.conduit!) * 0.45;
    const y = (s: number) => (s ? coneHeight(c.options.form as Form, r, c.values.radius!, c.values.crater!, s) : 0);
    return [-r, (y(c.values.under!) + y(c.values.top!)) / 2, 0];
  },
  points: () => ({ middle: [0, 0, 0] }),
  shapes: c => [revolve(layerProfile(c))],
});

registerPart("volcano-skin", {
  summary: "The near half of a volcano's surface, to be peeled away so that the cut shows.",
  sizes: [],
  values: CONE_VALUES,
  options: { form: FORMS, rock: [...ROCKS] },
  air: true,
  material: "rock",
  anchor: c => [0, c.values.top! / 2, c.values.radius! / 2],
  points: () => ({ middle: [0, 0, 0] }),
  shapes: c => [revolve([
    ...radii(c.values.conduit!, c.values.radius!, c.values.crater!).map((r): [number, number] => [r, 0]),
    ...radii(c.values.conduit!, c.values.radius!, c.values.crater!).reverse()
      .map((r): [number, number] => [r, coneHeight(c.options.form as Form, r, c.values.radius!, c.values.crater!, c.values.top!)]),
  ], { front: true })],
});

/** The cut faces stand a little proud of the ground's, so that they are not drawn in the same plane. */
registerPart("magma-chamber", {
  summary: "The pool of molten rock under a volcano, `width` across and `height` tall, its middle `depth` below the ground.",
  sizes: ["width", "height"],
  values: { depth: "length" },
  air: true,
  material: "rock",
  anchor: c => [-c.size.width! / 4, -c.values.depth!, 0],
  points: ({ values }) => ({ middle: [0, 0, 0], centre: [0, -values.depth!, 0] }),
  shapes: ({ size, values }) => [revolve(
    Array.from({ length: STEPS + 1 }, (_, i): [number, number] => {
      const a = -Math.PI / 2 + (Math.PI * i) / STEPS;
      return [(size.width! / 2) * Math.cos(a), -values.depth! + (size.height! / 2) * Math.sin(a)];
    }),
    { lift: size.width! / 400 },
  )],
});

registerPart("conduit", {
  summary: "The pipe magma rises through, from `from` below the ground to `to` above it.",
  sizes: ["width"],
  values: { from: "length", to: "length" },
  air: true,
  material: "rock",
  anchor: c => [0, (c.values.from! + c.values.to!) / 2, c.size.width! / 2],
  points: ({ values }) => ({ middle: [0, 0, 0], vent: [0, values.to!, 0] }),
  shapes: ({ size, values }) => [revolve(
    [[0, values.from!], [size.width! / 2, values.from!], [size.width! / 2, values.to!], [0, values.to!]],
    { lift: size.width! / 8 },
  )],
});

registerPart("volcano-ground", {
  summary: "The rock a volcano stands on, `depth` thick and reaching `radius` out, cut open.",
  sizes: ["depth"],
  values: { radius: "length" },
  options: { rock: [...ROCKS] },
  air: true,
  material: "rock",
  anchor: c => [c.values.radius! * 0.7, -c.size.depth! / 3, 0],
  // `east` is where a second volcano stands clear of this one.
  points: ({ values }) => ({ middle: [0, 0, 0], east: [values.radius! * 1.65, 0, 0] }),
  shapes: ({ size, values }) => [revolve([[0, -size.depth!], [values.radius!, -size.depth!], [values.radius!, 0], [0, 0]])],
});

registerPart("eruption-volume", {
  summary: "A half ball holding exactly half of `volume`, `x` from the middle, to compare eruptions by size.",
  sizes: [],
  values: { volume: "volume", x: "length" },
  options: { rock: [...ROCKS] },
  air: true,
  material: "rock",
  anchor: c => [c.values.x!, ballRadiusMm(c) / 2, 0],
  points: ({ values }) => ({ middle: [0, 0, 0], foot: [values.x!, 0, 0] }),
  shapes: c => {
    const r = ballRadiusMm(c);
    const dome = revolve(Array.from({ length: STEPS / 2 + 1 }, (_, i): [number, number] => {
      const a = (Math.PI * i) / STEPS;
      return [r * Math.cos(a), r * Math.sin(a)];
    }).concat([[0, 0]]), {});
    const at: Vec = [c.values.x!, dome.at[1], 0];
    return [{ ...dome, at }];
  },
});

/** Volumes are in cubic metres and models in millimetres. */
function ballRadiusMm(c: PartContext) {
  return ballRadius(c.values.volume!) * 1000;
}
