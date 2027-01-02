/**
 * A night launch site: mortars in a rack, an aerial shell, its climb and where it bursts, and what each shot can look
 * at. Metres; x to the right, y up from the ground under the middle mortar, z toward the viewer, with the cut at 0. Pure.
 */
import { hash2i } from "../noise.ts";
import { aimAt, between, ease, eyeOf, from, type Angle, type Framed, type Lens, type Pose, type Seen } from "./aim.ts";
import type { Assembly } from "./assemble.ts";
import type { P3 } from "./damSection.ts";

/** What the narration can bring in, each from its word. */
export const FIREWORK_EVENTS = ["open", "lift", "fuse", "burst", "glow", "bleach"] as const;
export type FireworkEvent = (typeof FIREWORK_EVENTS)[number];

/** What a shot can look at. */
export const FIREWORK_PLACES = ["site", "rack", "mortar", "tube", "lift", "shell", "fuse", "charge", "pattern", "stars", "climb", "sky", "display"] as const;
export type FireworkPlace = (typeof FIREWORK_PLACES)[number];
/** Places only seen with the front half gone. */
export const INSIDE: readonly FireworkPlace[] = ["tube", "lift", "fuse", "charge", "pattern"];

export const BURST_PATTERNS = ["peony", "chrysanthemum", "willow", "ring", "heart"] as const;
export type BurstPattern = (typeof BURST_PATTERNS)[number];
/** Patterns whose stars are laid out flat on cardboard. */
export const FLAT: readonly BurstPattern[] = ["ring", "heart"];

/** Colours a burning star can have, named for the narration. */
export const STAR_COLOURS = ["red", "green", "yellow", "blue", "gold", "silver", "orange", "purple"] as const;
export type StarColour = (typeof STAR_COLOURS)[number];

export type FireworkFigures = {
  /** Across the shell and the mortar's bore, and the mortar's length. */
  shell: number; bore: number; tube: number;
  /** How high the shell bursts and how wide the burst opens. */
  height: number; width: number;
};

export type FireworkPlan = FireworkFigures & {
  /** Half the shell, the thickness of its paper and of the mortar's wall. */
  R: number; paper: number; wall: number;
  /** Top of the plug that closes the mortar's foot, and the depth of the bag of lifting powder. */
  plug: number; bag: number;
  /** Middle of the shell where it waits. */
  rest: number;
  /** From one mortar to the next. */
  gap: number;
  /** The four stars laid out on a crate beside the rack: middle of its top. */
  crate: P3; pellet: number;
};

export const MORTARS = 5;
/** Slope of the ground is slight; it is level round the rack. */
const LOW = 1.55;

export function fireworksSite(f: FireworkFigures): FireworkPlan {
  const R = f.shell / 2;
  const wall = f.bore * 0.055 + 0.002;
  const plug = f.bore * 0.32;
  const bag = R * 0.62;
  const gap = f.bore * 1.75;
  return { ...f, R, paper: R * 0.085, wall, plug, bag, rest: plug + bag + R, gap, crate: [gap * 2.5 + 0.62, 0.34, 0.42], pellet: 0.011 };
}

/** The view's sizes, read from the parts of an aerial shell and its mortar (millimetres), or what the model lacks. */
export function fireworksFigures(instances: Assembly["instances"], roles: { tube: string; casing: string }, height: number, width: number): FireworkFigures | { missing: string } {
  const [tube, casing] = [roles.tube, roles.casing].map(id => instances.find(i => i.part === id));
  if (tube?.context.size.bore === undefined || tube.context.size.length === undefined) return { missing: "a mortar tube" };
  if (casing?.context.size.diameter === undefined) return { missing: "a shell casing" };
  return { shell: casing.context.size.diameter / 1000, bore: tube.context.size.bore / 1000, tube: tube.context.size.length / 1000, height: height / 1000, width: width / 1000 };
}

/** What cannot be drawn as given. */
export function fireworksErrors(f: FireworkFigures): string[] {
  return [
    ...(f.shell >= f.bore ? ["the shell is too wide for its mortar"] : []),
    ...(f.shell < f.bore * 0.8 ? ["the shell is far too small for its mortar"] : []),
    ...(f.tube < f.shell * 3 ? ["the mortar is too short for its shell"] : []),
    ...(f.height < f.width * 0.6 ? ["the burst would reach the ground"] : []),
  ];
}

/**
 * When the shell leaves and bursts, in seconds of the scene; undefined when neither happens in it. `aloft`: it had left
 * before. `slowTo`: a close shot of the launch runs in slow motion until then, since the shell is gone in a frame.
 */
export type Flight = { lift?: number | undefined; burst?: number | undefined; aloft: boolean; until: number; slowTo?: number | undefined };

/** Shots too close to follow a launch at its true speed, and how much they are slowed. */
export const CLOSE: readonly FireworkPlace[] = ["mortar", "tube", "lift"];
export const SLOW = 0.03;

/** Seconds into the scene that an event starts: below 0 when it has no timing, undefined when it is not shown. */
export const startOfEvent = (show: readonly { item: FireworkEvent; atPct?: number | undefined }[], item: FireworkEvent, durationSec: number): number | undefined => {
  const e = show.find(s => s.item === item);
  // A burst already open as the scene begins is still at its best.
  return !e ? undefined : e.atPct === undefined ? (item === "burst" ? -0.4 : -30) : e.atPct * durationSec;
};

export function flightOf(show: readonly { item: FireworkEvent; atPct?: number | undefined }[], durationSec: number, shots: readonly { look: FireworkPlace; atPct: number }[] = []): Flight {
  const [lift, burst] = [startOfEvent(show, "lift", durationSec), startOfEvent(show, "burst", durationSec)];
  const aloft = lift === undefined ? burst !== undefined : lift < 0;
  if (aloft || lift === undefined) return { lift: undefined, burst, aloft, until: durationSec };
  let n = 0;
  while (n + 1 < shots.length && shots[n + 1]!.atPct * durationSec <= lift + 1e-6) n++;
  let last = n;
  while (last + 1 < shots.length && CLOSE.includes(shots[last + 1]!.look)) last++;
  const slowTo = shots[n] && CLOSE.includes(shots[n]!.look) ? (shots[last + 1]?.atPct ?? 1) * durationSec : undefined;
  return { lift, burst, aloft, until: durationSec, ...(slowTo !== undefined ? { slowTo } : {}) };
}

/** Seconds of the climb gone by, below 0 before it. In slow motion they pass slowly, and are caught up on afterwards. */
export function launchClock({ lift, burst, slowTo }: Flight, tSec: number): number {
  if (lift === undefined) return -1;
  if (tSec < lift || slowTo === undefined) return tSec - lift;
  const slowed = (Math.min(tSec, slowTo) - lift) * SLOW;
  if (tSec <= slowTo) return slowed;
  const rate = burst !== undefined && burst > slowTo ? (burst - lift - (slowTo - lift) * SLOW) / (burst - slowTo) : 1;
  return slowed + (tSec - slowTo) * rate;
}

/** Seconds a climb takes on screen when no burst ends it. Real shells take 3 to 6. */
export const CLIMB_S = 4.2;
const SLOWING = 2.1;

/** Share of its climb the shell has made, `u` of the way through: fast at first, almost still at the top. */
export const climbed = (u: number) => 1 - (1 - Math.min(1, Math.max(0, u))) ** SLOWING;

/** Where the shell's middle is at a moment. */
export function shellAt(p: FireworkPlan, flight: Flight, tSec: number): P3 {
  const { lift, burst, aloft, until } = flight;
  if (aloft) {
    // The last of its climb, slower and slower until it bursts.
    const left = Math.max(0, (burst ?? until + 0.6) - tSec);
    return [0, p.height - Math.min(p.height * 0.4, 1.5 * left ** SLOWING), 0];
  }
  if (lift === undefined || tSec < lift) return [0, p.rest, 0];
  const long = burst !== undefined && burst > lift ? Math.max(0.6, burst - lift) : CLIMB_S;
  return [0, p.rest + (p.height - p.rest) * climbed(launchClock(flight, tSec) / long), 0];
}

/** How far up the delay fuse has burnt, 0 to 1, and whether it still burns: lit by its own event, or by the launch. */
export function fuseAt(show: readonly { item: FireworkEvent; atPct?: number | undefined }[], flight: Flight, durationSec: number, tSec: number): { burnt: number; alight: boolean } {
  const own = startOfEvent(show, "fuse", durationSec);
  const lit = own ?? (flight.aloft ? -2.5 : flight.lift);
  if (lit === undefined || tSec < lit) return { burnt: 0, alight: false };
  // One lit before the scene is part of the way up as it opens.
  const from = Math.max(lit, -2.5);
  const end = flight.burst !== undefined && flight.burst > from ? flight.burst : Math.max(durationSec, from + 3);
  const burnt = Math.min(1, (tSec - from) / (end - from));
  return { burnt, alight: burnt < 1 };
}

const at = (n: number, seed: number) => hash2i(n, seed, 811);
const TAU = Math.PI * 2;

/** The outline of a pattern as points about 1 from the middle, evenly spaced along it. */
export function outline(pattern: BurstPattern, count: number): [number, number][] {
  if (pattern !== "heart") return Array.from({ length: count }, (_, i) => [Math.cos((i / count) * TAU), Math.sin((i / count) * TAU)]);
  const fine = Array.from({ length: 721 }, (_, i): [number, number] => {
    const a = (i / 720) * TAU;
    return [(16 * Math.sin(a) ** 3) / 17, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5) / 17];
  });
  const along = [0];
  for (let i = 1; i < fine.length; i++) along.push(along[i - 1]! + Math.hypot(fine[i]![0] - fine[i - 1]![0], fine[i]![1] - fine[i - 1]![1]));
  let k = 0;
  return Array.from({ length: count }, (_, i) => {
    const want = (i / count) * along.at(-1)!;
    while (along[k + 1]! < want) k++;
    const s = (want - along[k]!) / (along[k + 1]! - along[k]!);
    return [0, 1].map(n => fine[k]![n]! + (fine[k + 1]![n]! - fine[k]![n]!) * s) as [number, number];
  });
}

/** One star packed in the shell: its middle and size, in metres from the shell's middle. */
export type Packed = { at: P3; size: number; id: number };
/** Where the lining of stars lies and how big each is, as shares of the shell's half width. */
export const LINING = { from: 0.79, star: 0.092 };
/** Half width of the middle that holds the burst charge, as a share of the shell's. */
export const CORE = 0.63;

/** Stars packed against the paper all round, or laid out on cardboard for a flat pattern. */
export function packed(p: FireworkPlan, pattern: BurstPattern): Packed[] {
  if (FLAT.includes(pattern)) {
    const n = pattern === "heart" ? 22 : 20;
    return outline(pattern, n).map(([x, y], i) => ({ at: [x * p.R * 0.62, y * p.R * 0.62, 0], size: p.R * 0.082 * (0.94 + 0.12 * at(i, 5)), id: i }));
  }
  const n = 430;
  return Array.from({ length: n }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / n;
    const [turn, out] = [i * Math.PI * (3 - Math.sqrt(5)), Math.sqrt(1 - y * y)];
    const r = p.R * (LINING.from + 0.03 * (at(i, 1) - 0.5));
    return { at: [Math.cos(turn) * out * r, y * r, Math.sin(turn) * out * r] as P3, size: p.R * LINING.star * (0.9 + 0.2 * at(i, 2)), id: i };
  });
}

/** Middles of the burning colour stars on the crate, left to right. */
export const laidOut = (p: FireworkPlan, count: number): P3[] =>
  Array.from({ length: count }, (_, i) => [p.crate[0] + (i - (count - 1) / 2) * p.pellet * 3.5, p.crate[1] + p.pellet * 0.92, p.crate[2] + (i % 2 ? 0.006 : -0.004)]);

export function placeAt(p: FireworkPlan, place: FireworkPlace, shell: P3): Framed {
  const { R, tube, height: H, width: W } = p;
  const near = (x: number, y: number, half: [number, number]): Framed => ({ at: [shell[0] + x * R, shell[1] + y * R, shell[2]], half: [half[0] * R, half[1] * R] });
  switch (place) {
    case "site": return { at: [0, tube * 0.95, 0], half: [p.gap * 2.9, tube * 1.05] };
    case "rack": return { at: [0, tube * 0.52, 0], half: [p.gap * 1.7, tube * 0.6] };
    case "mortar": return { at: [0, tube * 0.54, 0], half: [p.bore * 1.15, tube * 0.6] };
    case "tube": return { at: [0, p.rest * 0.98, 0], half: [p.bore * 0.72, p.rest * 1.02] };
    case "lift": return { at: [0, p.plug + p.bag * 0.55, 0], half: [R * 0.95, R * 0.72] };
    case "shell": return near(0, -0.16, [1.12, 1.34]);
    case "fuse": return near(0, -0.52, [0.6, 0.66]);
    case "charge": return near(0, 0, [0.76, 0.76]);
    case "pattern": return near(0, 0, [1.06, 1.06]);
    case "stars": return { at: [p.crate[0], p.crate[1] + p.pellet * 1.4, p.crate[2]], half: [p.pellet * 6.9, p.pellet * 5] };
    case "climb": return { at: [shell[0], shell[1] + R * 0.8, shell[2]], half: [R * 3.4, R * 4.8] };
    case "sky": return { at: [0, H - W * 0.05, 0], half: [W * 0.52, W * 0.58] };
    case "display": return { at: [0, (H + W * 0.62) / 2, 0], half: [W * 0.95, (H + W * 0.62) / 2] };
  }
}

/** Exact places a label can point at, besides the parts: the colour stars on the crate, the main burst, and the card in a ring or heart shell. */
export const FIREWORK_SPOTS = ["star-1", "star-2", "star-3", "star-4", "burst", "card"] as const;
export type FireworkSpot = (typeof FIREWORK_SPOTS)[number];
export type FireworkRole = "tube" | "casing" | "lift" | "fuse" | "charge" | "stars";

/** Where a label's line ends: on the part as it is cut open, wherever the shell is now. */
export function labelPoint(p: FireworkPlan, of: FireworkRole | FireworkSpot, shell: P3, count: number, open: boolean, pattern: BurstPattern = "peony"): P3 {
  const { R } = p;
  const on = (x: number, y: number, z = 0): P3 => [shell[0] + x * R, shell[1] + y * R, shell[2] + z * R];
  switch (of) {
    case "tube": return open ? [-(p.bore + p.wall) / 2, Math.min(p.tube * 0.62, p.rest + R * 1.5), 0] : [-p.bore * 0.3, p.tube * 0.66, p.bore / 2 + p.wall * 0.8];
    case "casing": return open ? on(-0.68, 0.68) : on(-0.45, 0.35, 0.82);
    case "lift": return [R * 0.28, p.plug + p.bag * 0.5, open ? 0 : R * 0.6];
    case "fuse": return on(0.03, -0.62, 0.07);
    case "charge": return on(0.3, -0.14);
    case "stars": {
      if (!FLAT.includes(pattern)) return on(0.57, 0.55);
      const [x, y] = packed(p, pattern)[3]!.at;
      return [shell[0] + x, shell[1] + y, shell[2]];
    }
    case "card": return on(-0.12, -0.08, -0.05);
    case "burst": return [0, p.height, 0];
    default: return laidOut(p, count)[Math.min(count, Number(of.slice(5))) - 1]!;
  }
}

/** Where each place is best seen from. */
const VIEW: Record<FireworkPlace, Angle> = {
  site: { azimuth: 16, elevation: 2, low: 0.62 }, rack: { azimuth: 24, elevation: 11 }, mortar: { azimuth: 15, elevation: 8 },
  tube: { azimuth: 9, elevation: 5 }, lift: { azimuth: 8, elevation: 7 }, shell: { azimuth: 17, elevation: 9 }, fuse: { azimuth: 7, elevation: 4 },
  charge: { azimuth: 6, elevation: 4 }, pattern: { azimuth: 7, elevation: 3 }, stars: { azimuth: 8, elevation: 17 }, climb: { azimuth: 14, elevation: -7 },
  sky: { azimuth: 4, elevation: 0, low: LOW }, display: { azimuth: 3, elevation: 0, low: LOW },
};

export const FIREWORK_MOVES = ["drift", "push", "pull-back", "orbit", "descend", "rise", "follow", "hero"] as const;
export type FireworkMove = (typeof FIREWORK_MOVES)[number];
export type FireworkShot = { look: FireworkPlace; move: FireworkMove; atPct: number; join: boolean };

/** The camera never comes nearer the ground than this. */
export const CLEARANCE = 0.12;

/** The pose from which a place fills the clear part of the frame, with the shell where it is now. */
export const solve = (p: FireworkPlan, look: FireworkPlace, lens: Lens, shell: P3): Pose => {
  const view = VIEW[look];
  // Looked at from below only when there is room under it.
  const angle = look === "climb" ? { ...view, elevation: view.elevation + 14 * Math.max(0, 1 - (shell[1] - p.rest) / 6) } : view;
  return aimAt(placeAt(p, look, shell), angle, lens, () => 0);
};

/** Where a move sets off from, to finish at `end`. Far shots move by less, since the ground and the city are in them. */
function startOf(move: FireworkMove, end: Pose, far: boolean): Pose {
  const k = far ? 0.35 : 1;
  switch (move) {
    case "drift": return from(end, { azimuth: -7 * k, times: 1 + 0.07 * k });
    case "push": return from(end, { azimuth: -9 * k, elevation: far ? 0 : 3, times: 1 + 0.6 * k });
    case "pull-back": return from(end, { azimuth: 9 * k, elevation: far ? 0 : -1, times: far ? 0.72 : 0.42 });
    case "orbit": return from(end, { azimuth: -40 * k, elevation: far ? 0 : 3, times: 1.05, roll: -1 * k });
    case "descend": return from(end, { azimuth: 7 * k, elevation: far ? 0 : 6, times: 1.12, lift: 0.3 * k });
    case "rise": return from(end, { azimuth: 5 * k, elevation: far ? 0 : -2, times: 1.1, lift: -0.22 * k });
    case "follow": return from(end, { azimuth: -14 * k, times: 1.16, roll: 1.2 * k });
    case "hero": return from(end, { azimuth: 13 * k, elevation: far ? 0 : -2, times: 0.82, roll: 2 * k });
  }
}

/** Where the camera is, `t` of the way through the scene, with the shell where it is then. */
export function fireworksCamera(p: FireworkPlan, shots: readonly FireworkShot[], lens: Lens, t: number, shell: P3): Seen {
  let n = 0;
  while (n + 1 < shots.length && t >= shots[n + 1]!.atPct) n++;
  const shot = shots[n]!;
  const begin = n ? shot.atPct : 0;
  const u = ease((t - begin) / Math.max(1e-6, (shots[n + 1]?.atPct ?? 1) - begin));
  const end = solve(p, shot.look, lens, shell);
  const start = shot.join && n ? solve(p, shots[n - 1]!.look, lens, shell) : startOf(shot.move, end, shot.look === "sky" || shot.look === "display");
  const pose = between(start, end, u);
  const [x, y, z] = eyeOf(pose);
  // Seen from far off, the eye stays at a person's height, or the ground at its feet would be cut away.
  const away = Math.min(1, Math.max(0, (Math.hypot(x - pose.target[0], y - pose.target[1], z - pose.target[2]) - 4) / 40));
  return { pos: [x, Math.max(CLEARANCE + (LOW - CLEARANCE) * away, y), z], lookAt: pose.target, roll: pose.roll };
}
