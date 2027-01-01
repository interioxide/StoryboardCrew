/**
 * What a living world sounds like. Timing comes from the world itself: a step sounds when a foot comes down, and a
 * landing when the thing lands. The sounds themselves are made in src/render/worldSfx.ts. Pure.
 */
import { HIT_AT, type ThingKind } from "./actions.ts";
import { contacts } from "./jobs.ts";
import { jobClock, jobTime, pausesOf } from "./react.ts";
import { PICK_S, REACH_S } from "./people.ts";
import { worldAt } from "./state.ts";
import { groundAt, smooth } from "./terrain.ts";
import { clock, runOf, surfaceAt, waveNow, waveRise } from "./waves.ts";
import type { P3, PlannedEvent, ThingState, WorldPlan, WorldState } from "./types.ts";

type Group = "steps" | "work" | "landings" | "breaking" | "water" | "ground" | "machines";
/** Every short sound: how long it lasts, how many versions there are, and which level in the style bible it follows. */
export const SOUNDS = {
  "step-soil": { seconds: 0.26, variants: 4, group: "steps" },
  "step-wood": { seconds: 0.26, variants: 4, group: "steps" },
  "step-stone": { seconds: 0.22, variants: 4, group: "steps" },
  shovel: { seconds: 0.6, variants: 3, group: "work" },
  "soil-drop": { seconds: 0.6, variants: 3, group: "work" },
  "hammer-wood": { seconds: 0.4, variants: 4, group: "work" },
  "hammer-stone": { seconds: 0.4, variants: 4, group: "work" },
  "hammer-steel": { seconds: 0.8, variants: 4, group: "work" },
  "land-wood": { seconds: 0.9, variants: 3, group: "landings" },
  "land-stone": { seconds: 0.9, variants: 3, group: "landings" },
  "land-steel": { seconds: 1.6, variants: 3, group: "landings" },
  "stone-knock": { seconds: 0.4, variants: 4, group: "landings" },
  "creak-wood": { seconds: 1.4, variants: 2, group: "breaking" },
  "creak-stone": { seconds: 1.4, variants: 2, group: "breaking" },
  "creak-steel": { seconds: 1.4, variants: 2, group: "breaking" },
  "crack-wood": { seconds: 0.7, variants: 2, group: "breaking" },
  "crack-stone": { seconds: 0.7, variants: 2, group: "breaking" },
  "snap-wood": { seconds: 1.1, variants: 2, group: "breaking" },
  "fall-stone": { seconds: 1.7, variants: 2, group: "breaking" },
  splash: { seconds: 1.8, variants: 2, group: "water" },
  "splash-small": { seconds: 0.8, variants: 3, group: "water" },
  pump: { seconds: 2.4, variants: 1, group: "water" },
  "soil-slide": { seconds: 2.2, variants: 2, group: "ground" },
  slice: { seconds: 1.3, variants: 1, group: "ground" },
  rumble: { seconds: 4, variants: 1, group: "ground" },
  "wave-crash": { seconds: 4, variants: 1, group: "water" },
  concrete: { seconds: 2.4, variants: 2, group: "machines" },
  winch: { seconds: 2.4, variants: 1, group: "machines" },
} as const satisfies Record<string, { seconds: number; variants: number; group: Group }>;
export type Sound = keyof typeof SOUNDS;

/** Sounds that go on, with the length of one round. */
export const LOOPS = { river: 8, flood: 8, rain: 8, engine: 4, wheels: 6, sea: 8, surge: 8 } as const;
export type Loop = keyof typeof LOOPS;

export type SoundFile = `world-${string}`;
export type SoundCue = { name: SoundFile; frame: number; scene: string; seconds: number; volume: number };
/** `levels` are frames of the video with the volume there; between two of them it goes straight from one to the other. */
export type LoopCue = { name: SoundFile; from: number; to: number; levels: [number, number][] };

type Stuff = "wood" | "stone" | "steel";
const MADE_OF: Record<ThingKind, Stuff | undefined> = {
  log: "wood", beam: "wood", bench: "wood", cart: "wood",
  stones: "stone", footing: "stone", pier: "stone", deck: "stone",
  "wall-box": "steel", girder: "steel", truck: "steel", crane: "steel", house: "wood", boat: "wood",
  person: undefined,
};

type Eye = (frame: number) => { pos: P3 };
const from = (a: P3, b: P3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Quieter with distance, but never lost: what the voice is talking about is still heard from far off. */
const carries = (plan: WorldPlan, away: number): number => Math.max(plan.style.sound.far_least, Math.min(1, plan.style.sound.near_m / Math.max(0.1, away)));
const round = (n: number) => Math.round(n * 1000) / 1000;

type Raw = { sound: Sound; at: number; e: PlannedEvent; spot: P3; gain?: number; most?: number };

/** The frames on which someone's feet come down during a walk, with what is underfoot. */
function steps(plan: WorldPlan, e: PlannedEvent): Raw[] {
  const out: Raw[] = [];
  let before: ThingState | undefined;
  for (let f = e.from; f <= Math.min(e.to + 1, plan.durationFrames - 1); f++) {
    const s = worldAt(plan, f), t = s.things.find(x => x.id === e.thing);
    const was = before?.feet;
    if (t?.feet && was) t.feet.forEach((foot, i) => {
      if (foot.between || !was[i]!.between) return;
      const under = s.things.find(x => e.over?.includes(x.id) && !x.pieces && Math.abs(foot.x - x.at[0]) < x.size[0] / 2 && Math.abs(foot.z - x.at[2]) < x.size[2] / 2);
      const stuff = under && MADE_OF[under.kind];
      out.push({ sound: stuff === "wood" ? "step-wood" : stuff ? "step-stone" : "step-soil", at: f, e, spot: t.at });
    });
    before = t;
  }
  return out;
}

const wet = (plan: WorldPlan, s: WorldState, at: P3): boolean => {
  const level = surfaceAt(plan, s, at[0], at[2]);
  return level > groundAt(plan.place, s.pits, at[0], at[2]) && at[1] < level;
};

function made(plan: WorldPlan, e: PlannedEvent): Raw[] {
  const long = e.to - e.from, seconds = long / plan.fps;
  const thing = plan.things.find(t => t.id === e.thing);
  const spot: P3 = e.at ?? thing?.at ?? [0, 0, 0];
  const stuff = thing && MADE_OF[thing.kind];
  const one = (sound: Sound, at: number, more: Partial<Raw> = {}): Raw => ({ sound, at, e, spot, ...more });
  /** Something small does not land like a log. */
  const heavy = thing ? Math.max(0.45, Math.min(1, Math.cbrt(thing.size[0] * thing.size[1] * thing.size[2]) / 1.6)) : 1;
  const lands = (at: number): Raw[] => {
    const s = worldAt(plan, at + 1), now = s.things.find(t => t.id === e.thing);
    const low: P3 = now?.pieces ? now.pieces.reduce((a, p) => (p.at[1] < a[1] ? p.at : a), now.pieces[0]!.at) : now?.at ?? spot;
    const inWater = wet(plan, s, low);
    return [
      ...(stuff ? [one(`land-${stuff}`, at, { spot: low, gain: heavy * (inWater ? 0.45 : 1) })] : []),
      ...(inWater ? [one(heavy > 0.6 ? "splash" : "splash-small", at, { spot: low })] : []),
    ];
  };
  const hit = Math.round(e.from + long * HIT_AT);
  const every = (sound: Sound, gap: number, more: Partial<Raw> = {}): Raw[] => {
    const n = Math.max(1, Math.round(seconds / gap));
    return Array.from({ length: n }, (_, i) => one(sound, Math.round(e.from + ((i + 0.6) / n) * long), more));
  };
  switch (e.do) {
    case "drop": return lands(hit);
    case "crane-in": return [one("winch", e.from, { most: seconds }), ...lands(e.to)];
    case "stack": return every(stuff === "stone" ? "stone-knock" : `land-${stuff ?? "wood"}`, 0.2, { gain: 0.8 });
    case "pour": return [one("concrete", e.from, { most: seconds + 0.3 })];
    // A worker's shovel makes the sound of a hole they dig themselves.
    case "dig": return plan.events.some(w => w.job === "dig" && w.at && from(w.at, spot) < (e.radius ?? 3)) ? [] : [...every("shovel", 0.55), ...every("soil-drop", 0.55, { gain: 0.8 }).map(r => ({ ...r, at: r.at + Math.round(plan.fps * 0.25) }))];
    case "scour": return [one("soil-slide", e.from, { most: seconds + 0.2 })];
    case "fill": return [one("soil-slide", e.from, { most: seconds + 0.2, gain: 0.6 })];
    case "pump-out": return [one("pump", e.from, { most: seconds + 0.2 })];
    // Straightening out again is quiet.
    case "bend": return stuff && (e.amount ?? 1) > 0 ? [one(`creak-${stuff}`, e.from, { most: seconds + 0.2 })] : [];
    case "crack": return stuff ? [one(stuff === "wood" ? "crack-wood" : "crack-stone", e.from)] : [];
    case "collapse": return stuff ? [one(stuff === "wood" ? "snap-wood" : "fall-stone", e.from, { gain: thing.kind === "cart" ? 0.5 : 1 }), ...lands(hit)] : [];
    case "wash-away": return [one("splash", e.from, { gain: 0.7 })];
    case "shake": return [one("rumble", e.from, { most: seconds + 0.3, gain: 0.5 + 0.5 * (e.amount ?? 1) })];
    // The ground that jumps in an earthquake is heard as part of it.
    case "lift": return plan.events.some(o => o.do === "shake" && o.from <= e.to && o.to >= e.from) ? [] : [one("rumble", e.from, { most: seconds + 0.6, gain: 0.8 })];
    case "wave": {
      if (plan.place.kind !== "land") return [];
      // It crashes where it reaches the shore.
      const run = runOf(plan.place, e), at = Array.from({ length: long + 1 }, (_, i) => e.from + i).find(f => clock(run, e, (f - e.from) / long).t >= run.shore);
      if (at === undefined || run.shore >= 1) return [];
      const now = waveNow(plan.place, e, (at - e.from) / long);
      return [one("wave-crash", at, { spot: [now.from[0] + now.way[0] * now.crest, 0, now.from[1] + now.way[1] * now.crest] })];
    }
    case "slice":
    case "close-slice": return [one("slice", e.from, { most: seconds })];
    case "cross": {
      if (thing?.kind !== "person") return [];
      const load = plan.things.find(t => t.id === e.carry), held = load && MADE_OF[load.kind];
      const down = e.end ?? spot;
      return [...steps(plan, e), ...(held ? [one(`land-${held}`, Math.round(e.from + REACH_S * plan.fps), { gain: 0.15, spot: thing.from ?? thing.at }), one(`land-${held}`, Math.round(e.to - (PICK_S - REACH_S) * plan.fps), { gain: 0.35, spot: down })] : [])];
    }
    case "work": {
      const at = (t: number) => Math.round(e.from + t * plan.fps);
      const pauses = pausesOf(plan.events, e, plan.fps), hits = contacts(e.job!, jobClock(seconds, pauses)).map(t => jobTime(t, pauses, seconds));
      if (e.job === "dig") return hits.flatMap(t => [one("shovel", at(t)), one("soil-drop", at(t + 0.7), { gain: 0.8 })]);
      if (e.job !== "hammer") return [];
      const struck = worldAt(plan, e.from).things.filter(t => MADE_OF[t.kind] && [0, 2].every(i => Math.abs(spot[i]! - t.at[i]!) < t.size[i]! / 2 + 0.15)).sort((a, b) => from(a.at, spot) - from(b.at, spot))[0];
      return hits.map(t => one(`hammer-${(struck && MADE_OF[struck.kind]) ?? "wood"}`, at(t)));
    }
    default: return [];
  }
}

/** Every short sound of the video, in order. No version of a sound comes twice in a row. */
export function worldCues(plan: WorldPlan, eye: Eye, lead = 0): SoundCue[] {
  const turn: Partial<Record<Sound, number>> = {};
  const all = plan.events.flatMap(e => made(plan, e)).filter(r => r.at < plan.durationFrames).sort((a, b) => a.at - b.at);
  const kept: (Raw & { volume: number })[] = [];
  for (const r of all) {
    const volume = plan.style.sound.levels[SOUNDS[r.sound].group] * (r.gain ?? 1) * carries(plan, from(eye(r.at).pos, r.spot));
    // Two of the same at once are one, louder sound.
    const twin = kept.find(k => k.sound === r.sound && r.at - k.at <= 2);
    if (twin) twin.volume = Math.max(twin.volume, volume);
    else kept.push({ ...r, volume });
  }
  return kept.map(r => {
    const n = (turn[r.sound] = (turn[r.sound] ?? -1) + 1) % SOUNDS[r.sound].variants;
    return { name: `world-${r.sound}-${n + 1}`, frame: Math.max(0, r.at - lead), scene: r.e.scene, seconds: round(Math.min(SOUNDS[r.sound].seconds, r.most ?? Infinity)), volume: round(r.volume) };
  });
}

const EVERY = 3;
/** The river, the rain, engines and wheels, each as loud as it should be from where the camera is. */
export function worldLoops(plan: WorldPlan, eye: Eye): LoopCue[] {
  const last = plan.durationFrames - 1;
  const frames = Array.from({ length: Math.ceil(last / EVERY) + 1 }, (_, i) => Math.min(last, i * EVERY));
  const world = frames.map(f => ({ f, s: worldAt(plan, f), eye: eye(f).pos }));
  const { levels } = plan.style.sound;
  const loops: { name: Loop; levels: [number, number][] }[] = [];
  const add = (name: Loop, at: (w: (typeof world)[number], i: number) => number) => loops.push({ name, levels: world.map((w, i) => [w.f, round(levels[name] * at(w, i))]) });

  const river = (w: (typeof world)[number]) => plan.place.kind !== "river" ? 0 : carries(plan, Math.hypot(Math.max(0, Math.abs(w.eye[0]) - plan.place.width / 2), w.eye[1] - w.s.water.y));
  const wild = (s: WorldState) => smooth(1, 3.5, s.water.speed);
  add("river", w => river(w) * (1 - 0.7 * wild(w.s)));
  add("flood", w => river(w) * wild(w.s));
  add("rain", w => w.s.rain);
  if (plan.place.kind === "land" && plan.place.water.length) {
    const land = plan.place;
    /** Metres from the eye to the nearest water that is in the open, looked for all round it. */
    const nearest = (w: (typeof world)[number], kinds: readonly string[]) => {
      if (!land.water.some(b => kinds.includes(b.kind))) return Infinity;
      let best = Infinity;
      for (const out of [0, 8, 18, 34, 60]) for (let i = 0; i < (out ? 12 : 1); i++) {
        const [x, z] = [w.eye[0] + out * Math.cos(i * 0.5236), w.eye[2] + out * Math.sin(i * 0.5236)], y = surfaceAt(plan, w.s, x, z);
        if (y > groundAt(land, w.s.pits, x, z) && land.water.some(b => kinds.includes(b.kind) && (!b.area || (Math.abs(x - b.area.at[0]) < b.area.size[0] / 2 && Math.abs(z - b.area.at[1]) < b.area.size[1] / 2)))) best = Math.min(best, Math.hypot(out, w.eye[1] - y));
      }
      return best;
    };
    const heard = (away: number) => (away === Infinity ? 0 : carries(plan, away));
    add("sea", w => heard(nearest(w, ["sea"])));
    if (land.water.some(b => b.kind === "river")) add("river", w => heard(nearest(w, ["river"])));
    // A wave roars as it grows: barely over deep water, fully where it breaks.
    add("surge", w => w.s.waves.reduce((most, v) => {
      const at = [v.from[0] + v.way[0] * v.crest, v.from[1] + v.way[1] * v.crest] as const, level = w.s.waters.find(b => b.id === v.water)!.y, depth = level - groundAt(land, w.s.pits, ...at);
      const tall = Math.min(1, waveRise(v, ...at, depth) / Math.max(1, v.height)), ahead = (w.eye[0] - at[0]) * v.way[0] + (w.eye[2] - at[1]) * v.way[1];
      return Math.max(most, smooth(0.3, 1, tall) * v.show * carries(plan, Math.hypot(ahead, w.eye[1] - level)));
    }, 0));
  }
  for (const t of plan.things.filter(x => x.kind === "truck" || x.kind === "cart")) {
    const trips = plan.events.filter(e => e.do === "cross" && e.thing === t.id);
    if (!trips.length) continue;
    const [first, end] = [Math.min(...trips.map(e => e.from)), Math.max(...trips.map(e => e.to))];
    const speed = (i: number) => {
      const [a, b] = [world[Math.max(0, i - 1)]!, world[Math.min(world.length - 1, i + 1)]!];
      const gone = (w: typeof a) => w.s.things.find(x => x.id === t.id)?.travelled ?? 0;
      return b.f > a.f ? Math.abs(gone(b) - gone(a)) / ((b.f - a.f) / plan.fps) : 0;
    };
    add(t.kind === "truck" ? "engine" : "wheels", (w, i) => {
      const now = w.s.things.find(x => x.id === t.id);
      if (!now || now.pieces) return 0;
      const goes = smooth(0, t.kind === "truck" ? 8 : 2.5, speed(i));
      // An engine keeps turning over between trips; wheels are only heard rolling.
      const on = t.kind === "truck" ? smooth(first - 8, first + 4, w.f) * (1 - smooth(end, end + 20, w.f)) * (0.4 + 0.6 * goes) : goes;
      return on * carries(plan, from(w.eye, now.at));
    });
  }
  return loops.flatMap(({ name, levels: all }) => {
    const [a, b] = [all.findIndex(l => l[1] > 0), all.findLastIndex(l => l[1] > 0)];
    if (a < 0) return [];
    // One silent point on each side, so it fades instead of starting.
    const kept = all.slice(Math.max(0, a - 1), b + 2);
    // Points on a straight line say nothing new.
    const levels = kept.filter((l, i) => i === 0 || i === kept.length - 1 || Math.abs(l[1] - (kept[i - 1]![1] + kept[i + 1]![1]) / 2) > 0.0005);
    return [{ name: `world-${name}` as const, from: levels[0]![0], to: levels.at(-1)![0] + 1, levels }];
  });
}

/** A loop's volume on a frame of the video. */
export function levelAt(levels: readonly (readonly [number, number])[], frame: number): number {
  const i = levels.findIndex(l => l[0] >= frame);
  if (i < 0) return levels.at(-1)?.[1] ?? 0;
  const [b, a] = [levels[i]!, levels[i - 1]];
  return a ? a[1] + ((b[1] - a[1]) * (frame - a[0])) / (b[0] - a[0]) : b[1];
}

/** A sound cut short by the end of what makes it fades over its last frames. */
export const cueVolume = (frame: number, frames: number, volume = 1): number => volume * Math.max(0, Math.min(1, (frames - frame) / Math.min(5, frames)));

/** The files a list of cues needs, without repeats. */
export const soundFiles = (cues: readonly { name: string }[]): SoundFile[] => [...new Set(cues.map(c => c.name))].filter((n): n is SoundFile => n.startsWith("world-")).sort();
/** Every file there is. */
export const ALL_SOUNDS: SoundFile[] = [
  ...Object.entries(SOUNDS).flatMap(([name, { variants }]) => Array.from({ length: variants }, (_, i): SoundFile => `world-${name}-${i + 1}`)),
  ...Object.keys(LOOPS).map((name): SoundFile => `world-${name}`),
];
