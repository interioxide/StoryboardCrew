/**
 * Water of a described place, and the waves that cross it. A wave is planned, not simulated: one rise of the surface going
 * from spot to spot, quick and low over deep water, slow and tall where it is shallow, then up the land and back. Pure.
 */
import { shoaled, waveSpeed } from "../model/tsunami.ts";
import type { LandPlace, WaterBody } from "./land.ts";
import { smooth } from "./smooth.ts";
import { groundAt, wildGround } from "./terrain.ts";
import type { PlannedEvent, WaveNow, WorldPlan, WorldState } from "./types.ts";

const STEPS = 240;
/** Share of the deepest water at which it counts as shallow. */
const SHALLOW = 0.3;
/** Share of the event in which the crest gets to its end; the rest is the water draining away. */
export const ARRIVES = 0.72;

export const bodyOf = (p: LandPlace, e: Pick<PlannedEvent, "water">): WaterBody => p.water.find(w => w.id === e.water) ?? p.water[0]!;

type Run = { from: readonly [number, number]; way: readonly [number, number]; long: number; deepest: number; /** Metres gone at even steps of time. */ gone: number[]; /** Shares of that time in which it reaches shallow water and land; 1 if it never does. */ shoal: number; shore: number };
/** A wave's timetable. It follows from the plan alone, so keeping it changes nothing. */
const runs = new WeakMap<PlannedEvent, Run>();
export function runOf(p: LandPlace, e: PlannedEvent): Run {
  const kept = runs.get(e);
  if (kept) return kept;
  const [ax, , az] = e.at!, [bx, , bz] = e.end!;
  const long = Math.max(0.1, Math.hypot(bx - ax, bz - az));
  const way = [(bx - ax) / long, (bz - az) / long] as const;
  const { level } = bodyOf(p, e);
  const depth = Array.from({ length: STEPS + 1 }, (_, i) => level - wildGround(p, ax + (way[0] * long * i) / STEPS, az + (way[1] * long * i) / STEPS));
  const deepest = Math.max(0.5, ...depth);
  // Over land it still runs on what it brings with it.
  const least = Math.max(0.3, (e.height ?? 3) * 0.35);
  const time = [0];
  for (let i = 1; i <= STEPS; i++) time.push(time[i - 1]! + 1 / waveSpeed(Math.max(least, (depth[i]! + depth[i - 1]!) / 2)));
  const all = time[STEPS]!, gone: number[] = [];
  for (let n = 0, i = 0; n <= STEPS; n++) {
    const t = (all * n) / STEPS;
    while (i < STEPS - 1 && time[i + 1]! < t) i++;
    gone.push((long * (i + (t - time[i]!) / (time[i + 1]! - time[i]!))) / STEPS);
  }
  const wet = depth.findIndex(d => d > 0.1), dry = depth.findIndex((d, i) => i > wet && d <= 0);
  // Shallow is where a wave begins to stand up: see `waveRise`.
  const low = depth.findLastIndex((d, i) => (dry < 0 || i < dry) && d > deepest * SHALLOW);
  const run = { from: [ax, az] as const, way, long, deepest, gone, shoal: dry < 0 || low < 0 ? 0 : time[low]! / all, shore: dry < 0 ? 1 : time[dry]! / all };
  runs.set(e, run);
  return run;
}

/** Share of a wave's own time that has passed at `p` of its event, and the `p` at which it gets to its end. */
export function clock(run: Pick<Run, "shoal" | "shore">, e: PlannedEvent, p: number): { t: number; end: number } {
  if (e.ashore === undefined || run.shore >= 1) return { t: Math.min(1, p / ARRIVES), end: ARRIVES };
  const share = (frame: number) => (frame - e.from) / (e.to - e.from);
  const at = Math.min(0.9, Math.max(0.1, share(e.ashore))), end = at + (1 - at) * 0.5;
  // Its times, and how far along its own way it is at each: over the deep, through the shallows, up the land.
  const marks: [number, number][] = [[0, 0], [at, run.shore], [end, 1]];
  if (e.shallows !== undefined && run.shoal > 0) marks.splice(1, 0, [Math.min(at * 0.95, Math.max(at * 0.05, share(e.shallows))), run.shoal]);
  const i = Math.max(1, marks.findIndex(m => p < m[0])), [a, b] = [marks[i - 1]!, marks[i]!];
  return { t: p >= end ? 1 : a[1] + ((p - a[0]) / (b[0] - a[0])) * (b[1] - a[1]), end };
}

/** Where a wave is once `p` (0 to 1) of its event has gone by. */
export function waveNow(place: LandPlace, e: PlannedEvent, p: number): WaveNow {
  const run = runOf(place, e), { t, end } = clock(run, e, p), n = t * STEPS, i = Math.min(STEPS - 1, Math.floor(n));
  const crest = run.gone[i]! + (run.gone[i + 1]! - run.gone[i]!) * (n - i);
  return {
    water: bodyOf(place, e).id, from: run.from, way: run.way, crest, deepest: run.deepest, height: e.height ?? 3, trough: e.lead === "trough",
    // It swells at the start and drains at the end, so it neither appears nor vanishes.
    show: smooth(0, 0.1, p) * (1 - smooth(end + (1 - end) * 0.1, 1, p)),
  };
}

/**
 * A place is drawn at the scale of its houses, so its deep water is squeezed much more than its shore: 24 m drawn may stand
 * for 4 km, but 1 m drawn is about 1 m. This gives a drawn depth's share of the real one, and the share at which a wave is at its full height.
 */
const SQUEEZE = 2.6, SHORE = 0.001;

/** What a wave adds to the water's level at a spot over water `depth` deep (negative over land). */
export function waveRise(w: WaveNow, x: number, z: number, depth: number): number {
  const along = (x - w.from[0]) * w.way[0] + (z - w.from[1]) * w.way[1];
  const side = (z - w.from[1]) * w.way[0] - (x - w.from[0]) * w.way[1];
  // The crest is a long, uneven line, not a ruler.
  const ahead = along - w.crest + 0.5 * Math.sin(side * 0.11) + 0.25 * Math.sin(side * 0.31 + 1);
  const d = Math.max(0, depth);
  // `height` is how high it stands at the shore; over deep water it is the same wave, spread out and low.
  const tall = w.height * shoaled(1, SHORE, Math.max(SHORE, (d / w.deepest) ** SQUEEZE));
  const shallow = 1 - smooth(0, w.deepest * 0.6, d);
  const front = 7 - 3.6 * shallow, back = 9 + 9 * shallow;
  const crest = tall * Math.exp(-((ahead / (ahead > 0 ? front : back)) ** 2));
  // The sea is drawn out for a good while before the wave: the dip is much longer than the wave's own front.
  const dip = w.trough ? 0.6 * tall * smooth(front * 0.6, front * 2, ahead) * (1 - smooth(front * 4.5, front * 9, ahead)) : 0;
  return (crest - dip) * w.show;
}

/** How white a wave is at a spot, 0 to 1: it breaks where it stands tall for the depth of the water under it. */
export function breaking(w: WaveNow, x: number, z: number, depth: number): number {
  const d = Math.max(0, depth), tall = w.height * shoaled(1, SHORE, Math.max(SHORE, (d / w.deepest) ** SQUEEZE)) * w.show;
  const ahead = (x - w.from[0]) * w.way[0] + (z - w.from[1]) * w.way[1] - w.crest;
  return smooth(0.45, 0.95, tall / (d + 0.6 * Math.max(0.5, tall))) * smooth(0.4, 1.5, tall) * smooth(-9, -1.5, ahead) * (1 - smooth(4, 8, ahead));
}

const covers = (b: WaterBody, x: number, z: number) => !b.area || (Math.abs(x - b.area.at[0]) <= b.area.size[0] / 2 && Math.abs(z - b.area.at[1]) <= b.area.size[1] / 2);

/** Height of one body's surface at a spot, waves included. */
export function bodyHeight(plan: Pick<WorldPlan, "place">, s: WorldState, id: string, x: number, z: number): number {
  const now = s.waters.find(w => w.id === id)!;
  if (plan.place.kind === "river" || !s.waves.some(w => w.water === id)) return now.y;
  const depth = now.y - groundAt(plan.place, s.pits, x, z);
  return s.waves.reduce((y, w) => (w.water === id ? y + waveRise(w, x, z, depth) : y), now.y);
}

/** Height of the water at a spot, whether or not the ground is higher; minus infinity where there is none. */
export function surfaceAt(plan: Pick<WorldPlan, "place">, s: WorldState, x: number, z: number): number {
  const { place } = plan;
  if (place.kind === "river") return s.water.y;
  return place.water.reduce((y, b) => {
    // A wave runs over the edge of its own area.
    if (!covers(b, x, z) && !s.waves.some(w => w.water === b.id)) return y;
    const here = bodyHeight(plan, s, b.id, x, z);
    return covers(b, x, z) || here > s.waters.find(w => w.id === b.id)!.y + 0.02 ? Math.max(y, here) : y;
  }, -Infinity);
}
