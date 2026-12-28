/**
 * A stratovolcano in its landscape, cut open or whole: the shape of the land, the pipe, the magma zone, where lava
 * runs and what each shot can look at. Metres; x to the right and y up from the plain at the volcano's middle, z toward
 * the viewer, with the cut at 0. Pure.
 */
import { tileFbm2D, tileRidged2D } from "../noise.ts";
import type { Assembly } from "./assemble.ts";
import type { P3 } from "./damSection.ts";

/** What the narration can bring in, each from its word. */
export const VOLCANO_EVENTS = ["open", "magma", "gas", "trap", "steam", "lava", "erupt", "grow"] as const;
export type VolcanoEvent = (typeof VOLCANO_EVENTS)[number];

/** What a shot can look at. */
export const VOLCANO_PLACES = [
  "whole", "mountain", "summit", "crater", "vent", "flank", "lava", "cut", "pipe", "gas", "zone", "pocket", "layers", "column",
] as const;
export type VolcanoPlace = (typeof VOLCANO_PLACES)[number];
/** Places only seen with the front half gone. */
export const CUT_PLACES: readonly VolcanoPlace[] = ["whole", "cut", "pipe", "gas", "zone", "pocket", "layers"];

export type VolcanoFigures = {
  /** Height, and how far the foot and the crater's rim reach from the middle. */
  height: number; radius: number; crater: number;
  pipe: number;
  zone: { depth: number; width: number; height: number };
  /** Layers of lava and ash drawn in the cut. */
  layers: number;
  /** Height of the ash column over the crater. */
  column: number;
};

export type VolcanoPlan = VolcanoFigures & {
  floor: number;
  /** The way lava runs from the crater to the plain. */
  lava: P3[];
};

const TAU = Math.PI * 2;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const smooth = (a: number, b: number, n: number) => { const x = clamp((n - a) / (b - a)); return x * x * (3 - 2 * x); };
const noise = (x: number, z: number, size: number, seed: number) => tileFbm2D(x / size + 64, z / size + 64, 128, 128, 4, seed) - 0.5;

/** Share of the summit height left at the crater's floor. */
export const CRATER_FLOOR = 0.82;
/** Share of the summit height a lava lake stands at: under the lowest of the rim, level with the break in it. */
export const LAKE = 0.885;
/** The break in the rim that lava leaves by: its way out from the middle, half its bed's width as a share of the crater, how fast the bed falls and how steep its sides are. */
const BREACH = { turn: 1.15, bed: 0.13, fall: 0.16, sides: 1.6 };
/** How far from the middle a full lake reaches. */
export const lakeEdge = (crater: number) => crater * Math.sqrt((LAKE - CRATER_FLOOR) / (1 - CRATER_FLOOR));

/** How much ground the break takes away where the land would otherwise stand `y` high. */
function breachAt(f: Pick<VolcanoFigures, "height" | "crater">, x: number, z: number, y: number): number {
  const [cx, cz] = [Math.cos(BREACH.turn), Math.sin(BREACH.turn)];
  const out = x * cx + z * cz;
  if (out <= 0) return 0;
  const side = Math.abs(x * cz - z * cx) + noise(x, z, f.crater * 0.45, 87) * f.crater * 0.22;
  const bed = f.height * LAKE - Math.max(0, out - lakeEdge(f.crater)) * BREACH.fall;
  const wall = Math.max(0, side - f.crater * BREACH.bed);
  const cut = bed + wall * BREACH.sides * smooth(0, f.crater * 0.16, wall) + Math.abs(side) * 0.04;
  return Math.min(0, cut - y);
}

/** How much of its final width the mountain has when it starts to grow. */
export const YOUNG = { foot: 0.34, crater: 0.45 };

/** How far the land is drawn, in mountain radii. No camera may stand near its end. */
export const REACH = 11;

/** The smooth cone `r` from the middle, when it stands `grown` of its full height. The shaders use the same sum. */
export function coneAt(f: Pick<VolcanoFigures, "height" | "radius" | "crater">, r: number, grown = 1): number {
  const top = f.height * grown;
  const rim = f.crater * (YOUNG.crater + (1 - YOUNG.crater) * grown);
  const foot = f.radius * (YOUNG.foot + (1 - YOUNG.foot) * grown);
  if (r <= rim) return top * (CRATER_FLOOR + (1 - CRATER_FLOOR) * (r / rim) ** 2);
  return top * Math.max(0, (foot - r) / (foot - rim)) ** 1.7;
}

/** What weather and older vents have done to the cone: gullies, a broken rim, the break lava leaves by and a shoulder on the left. */
export function wornAt(f: Pick<VolcanoFigures, "height" | "radius" | "crater">, x: number, z: number): number {
  const r = Math.hypot(x, z);
  if (r > f.radius) return 0;
  const turn = Math.atan2(z, x) / TAU + 0.5;
  const H = f.height;
  const bend = noise(x, z, f.radius * 0.16, 41) * 0.9;
  const ridge = (count: number, seed: number) => tileRidged2D(turn * count + bend, r / (f.radius * 0.55), count, 128, 3, seed);
  const slope = smooth(f.crater * 1.02, f.crater * 2.6, r) * (1 - smooth(f.radius * 0.5, f.radius * 0.95, r));
  const gullies = (ridge(16, 7) - 0.55) * 0.085 * H + (ridge(44, 19) - 0.5) * 0.03 * H * (1 - smooth(f.radius * 0.3, f.radius * 0.6, r));
  const rim = Math.exp(-(((r - f.crater) / (f.crater * 0.55)) ** 2));
  const broken = (tileFbm2D(turn * 9, 3.3, 9, 128, 3, 61) - 0.62) * 0.1 * H;
  // Weather has taken the sharp edge off the rim.
  const blunt = -0.03 * H * Math.exp(-(((r - f.crater) / (f.crater * 0.16)) ** 2));
  const shoulder = 0.075 * H * Math.exp(-(((x + f.radius * 0.27) / (f.radius * 0.085)) ** 2) - ((z / (f.radius * 0.2)) ** 2));
  const worn = gullies * slope + broken * rim + blunt + shoulder + noise(x, z, f.radius * 0.035, 23) * 0.022 * H * smooth(0, f.crater * 0.7, r);
  return worn + (r < f.crater * 5 ? breachAt(f, x, z, coneAt(f, r) + worn) : 0);
}

/** The plain and the hills beyond it. Level round the mountain's foot. */
export function plainAt(f: Pick<VolcanoFigures, "height" | "radius">, x: number, z: number): number {
  const r = Math.hypot(x, z);
  const R = f.radius;
  const near = noise(x, z, R * 0.12, 5) * 0.02 * f.height * smooth(R * 0.45, R * 1.1, r);
  // Hills stand behind and to the sides; the way in from the front stays low.
  const far = smooth(R * 1.5, R * 2.8, r) * (0.25 + 0.75 * smooth(0.55, -0.1, z / Math.max(1, r)));
  const hills = tileRidged2D(x / (R * 0.62) + 64, z / (R * 0.62) + 64, 128, 128, 5, 77);
  return near + far * (hills * 0.36 + 0.04) * f.height;
}

export const landAt = (f: Pick<VolcanoFigures, "height" | "radius" | "crater">, x: number, z: number, grown = 1): number =>
  coneAt(f, Math.hypot(x, z), grown) + wornAt(f, x, z) * grown + plainAt(f, x, z);

/** How far the pipe wanders sideways at a height. The shaders use the same sum. */
export const pipeBend = (f: Pick<VolcanoFigures, "pipe" | "zone">, y: number): number =>
  f.pipe * (0.5 * Math.sin(y / 610 + 0.7) + 0.28 * Math.sin(y / 233)) * smooth(-f.zone.depth, -f.zone.depth * 0.7, y);

/** From the lake in the crater out through the break in the rim, then downhill, always lower than the step before. */
function lavaPath(f: VolcanoFigures): P3[] {
  const step = f.radius * 0.024;
  let turn = BREACH.turn;
  let r = lakeEdge(f.crater) * 1.12;
  let low = f.height * LAKE;
  const within = lakeEdge(f.crater) * 0.55;
  const out: P3[] = [[Math.cos(turn) * within, low, Math.sin(turn) * within]];
  while (r < f.radius * 0.74 && out.length < 32) {
    // Of the ways on, the lowest: lava keeps to the gullies.
    const ways = [-0.5, -0.25, 0, 0.25, 0.5].map(k => {
      const t = turn + (k * step) / r;
      return { t, y: landAt(f, Math.cos(t) * r, Math.sin(t) * r) };
    });
    const best = ways.reduce((a, b) => (b.y < a.y ? b : a));
    if (best.y < low) {
      low = best.y;
      turn = best.t;
      out.push([Math.cos(turn) * r, best.y, Math.sin(turn) * r]);
    }
    r += step;
  }
  return out;
}

export const volcanoSection = (f: VolcanoFigures): VolcanoPlan => ({ ...f, floor: f.height * CRATER_FLOOR, lava: lavaPath(f) });

/** The view's sizes, read from a stratovolcano's own parts (millimetres), or what the model lacks. */
export function volcanoFigures(instances: Assembly["instances"], column: number): VolcanoFigures | { missing: string } {
  const first = (summary: "crater" | "depth" | "from") => instances.filter(i => i.context.values[summary] !== undefined);
  const layers = first("crater").filter(i => i.context.options.form === "strato" && i.context.values.under !== undefined);
  // The outer skin repeats the whole mountain.
  const beds = layers.filter(i => i.context.options.rock !== undefined && !(layers.length > 1 && i.context.values.under === 0 && i.context.values.top === Math.max(...layers.map(l => l.context.values.top!))));
  const chamber = first("depth").find(i => i.context.size.width !== undefined && i.context.size.height !== undefined);
  const pipe = first("from").find(i => i.context.values.to !== undefined && i.context.size.width !== undefined);
  if (!beds.length) return { missing: "stratovolcano layers" };
  if (!chamber) return { missing: "a magma chamber" };
  if (!pipe) return { missing: "a conduit" };
  const top = beds.reduce((a, b) => (b.context.values.top! > a.context.values.top! ? b : a)).context.values;
  const m = (n: number | undefined) => n! / 1000;
  return {
    height: m(top.top), radius: m(top.radius), crater: m(top.crater), pipe: m(pipe.context.size.width),
    zone: { depth: m(chamber.context.values.depth), width: m(chamber.context.size.width), height: m(chamber.context.size.height) },
    layers: beds.length, column: column / 1000,
  };
}

/** What cannot be drawn as given. */
export function volcanoErrors(f: VolcanoFigures): string[] {
  return [
    ...(f.crater >= f.radius * 0.3 ? ["the crater is too wide for its mountain"] : []),
    ...(f.pipe >= f.crater ? ["the pipe is as wide as the crater"] : []),
    ...(f.zone.depth - f.zone.height / 2 <= f.height * 0.25 ? ["the magma zone reaches up to the foot of the mountain"] : []),
  ];
}

/** Room a place takes: its middle, half its width and half its height, facing the viewer. */
export type Framed = { at: P3; half: [number, number] };

export function placeAt(p: VolcanoPlan, place: VolcanoPlace): Framed {
  const { height: H, crater: C, zone, floor } = p;
  const between = (low: number, high: number, wide: number, x = 0, z = 0): Framed => ({ at: [x, (low + high) / 2, z], half: [wide, (high - low) / 2] });
  switch (place) {
    case "whole": return between(-zone.depth - zone.height * 0.5, H * 1.04, zone.width * 0.8);
    case "mountain": return between(0, H * 1.12, H * 0.98);
    case "summit": return between(H * 0.74, H * 1.09, H * 0.3, 0, C * 0.6);
    case "crater": return { at: [0, H * 0.93, 0], half: [C * 1.12, C * 0.72] };
    case "vent": return { at: [0, floor, 0], half: [C * 0.52, C * 0.36] };
    case "flank": { const [x, y, z] = p.lava[Math.floor(p.lava.length * 0.45)]!; return { at: [x, y, z], half: [H * 0.42, H * 0.42] }; }
    case "lava": { const [x, y, z] = p.lava[Math.floor(p.lava.length * 0.62)]!; return { at: [x, y, z], half: [H * 0.11, H * 0.11] }; }
    case "cut": return between(-H * 0.5, H * 1.04, H * 0.95);
    case "pipe": return between(-H * 1.1, H * 0.1, H * 0.3, pipeBend(p, -H * 0.5));
    case "gas": return between(-H * 0.36, -H * 0.36 + p.pipe * 1.5, p.pipe * 0.62, pipeBend(p, -H * 0.3));
    case "zone": return { at: [0, -zone.depth, 0], half: [zone.width * 0.46, zone.height * 0.5] };
    case "pocket": return { at: [zone.width * 0.19, -zone.depth - zone.height * 0.04, 0], half: [zone.width * 0.085, zone.width * 0.085] };
    case "layers": return between(H * 0.12, H * 0.86, H * 0.55, -H * 0.3);
    case "column": return between(H * 0.7, H * 3.1, H * 0.7);
  }
}

/** How full the pipe is of bubbles at a height within the length shown: size grows as the weight above falls. */
export const bubbleSize = (up: number) => 0.035 + 0.2 * clamp(up) ** 1.8;
