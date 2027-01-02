/**
 * What a living world looks like on one frame, worked out from the plan alone. Events are applied in the order they
 * start, each to what the earlier ones left, at its own progress: 0 changes nothing, and 1 stays for good. That is what
 * makes a change last, and lets one event take over from another half way without a jump. Pure.
 */
import { HIT_AT, isArrival } from "./actions.ts";
import { isPerson, poseOf, startJob, walk } from "./people.ts";
import { pausesOf, startReaction } from "./react.ts";
import type { LandPlace } from "./land.ts";
import { groundAt, PILE, smooth, usualWater } from "./terrain.ts";
import { bodyOf, surfaceAt, waveNow } from "./waves.ts";
import type { P3, Piece, Pit, PlannedEvent, ThingPlan, ThingState, WorldPlan, WorldState } from "./types.ts";

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mix3 = (a: P3, b: P3, k: number): P3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const gentle = (p: number) => smooth(0, 1, p);
/** A steady number from 0 to 1 for a name and a count. */
export const pick = (id: string, n: number): number => {
  let h = 2166136261 ^ n;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};

const FALL = 5;
const DOWNSTREAM = 70;
/** Kinds that stay in one piece when they fall. */
export const WHOLE: ReadonlySet<string> = new Set(["cart", "truck", "person", "bench", "crane", "boat"]);

/** Top of a thing at x, sagging with it. */
export function topAt(t: ThingState, x: number): number {
  const u = Math.min(1, Math.abs(x - t.at[0]) / (t.size[0] / 2));
  return t.at[1] + t.size[1] - t.bend * (1 - u * u);
}

/** Height of what stands at x: on what it crosses, or on the ground. Wheels get a ramp between, and people (`onFoot`) one step. */
function footing(plan: WorldPlan, s: WorldState, over: readonly string[], x: number, z: number, evenBroken = false, onFoot = false): number {
  const ground = groundAt(plan.place, s.pits, x, z);
  const spans = s.things.filter(t => over.includes(t.id) && t.scale > 0 && (evenBroken || !t.pieces));
  if (!spans.length) return ground;
  const inside = (t: ThingState) => t.size[0] / 2 - Math.abs(x - t.at[0]);
  const under = spans.reduce((a, b) => (inside(b) > inside(a) ? b : a));
  const [from, to] = [Math.min(...spans.map(t => t.at[0] - t.size[0] / 2)), Math.max(...spans.map(t => t.at[0] + t.size[0] / 2))];
  return mix(ground, topAt(under, x), smooth(onFoot ? -0.3 : 0, onFoot ? 0.3 : 1.5, Math.min(x - from, to - x)));
}

/** Height under one foot: the top of what it treads on right up to the edge, or the ground. */
function tread(plan: WorldPlan, s: WorldState, over: readonly string[], x: number, z: number): number {
  const tops = s.things.filter(t => over.includes(t.id) && t.scale > 0 && !t.pieces && Math.abs(x - t.at[0]) < t.size[0] / 2).map(t => topAt(t, x));
  return Math.max(groundAt(plan.place, s.pits, x, z), ...tops);
}

/** Where each stone of a heap lies, from the bottom up, with its radius. */
export function heap({ id, size: [l, h, w], at }: Pick<ThingState, "id" | "size" | "at">): { at: P3; r: number; turn: P3 }[] {
  const count = 34;
  return Array.from({ length: count }, (_, i) => {
    const up = i / count;
    const spread = 1 - up * 0.45;
    const r = Math.min(l, h, w) * (0.2 + 0.1 * pick(id, i));
    return { r, turn: [i, i * 2, 0], at: [at[0] + (pick(id, i + 100) - 0.5) * (l - r) * spread, at[1] + r * 0.6 + up * (h - r * 1.4), at[2] + (pick(id, i + 200) - 0.5) * (w - r) * spread] };
  });
}

/** Walls and the two halves of the roof, which a house is drawn from and comes apart into. The front looks along z. */
export function houseParts({ size: [l, h, w], at: [x, y, z] }: Pick<ThingState, "size" | "at">): Piece[] {
  const wall = h * 0.62, thick = 0.2, up = h - wall, slope = Math.atan2(up, w / 2), long = Math.hypot(up, w / 2) * 1.16;
  const roof = (s: 1 | -1): Piece => ({ at: [x, y + wall + up * 0.46, z + (s * w) / 4 * 1.08], size: [l * 1.1, 0.16, long], turn: [s * slope, 0, 0] });
  const side = (s: 1 | -1): Piece => ({ at: [x + s * (l / 2 - thick / 2), y + wall / 2, z], size: [thick, wall, w], turn: [0, 0, 0] });
  const face = (s: 1 | -1): Piece => ({ at: [x, y + wall / 2, z + s * (w / 2 - thick / 2)], size: [l - 2 * thick, wall, thick], turn: [0, 0, 0] });
  return [face(1), face(-1), side(1), side(-1), roof(1), roof(-1)];
}

function breakUp(t: ThingState): Piece[] {
  if (t.kind === "stones") return heap(t).map(s => ({ at: s.at, size: [s.r * 2, s.r * 2, s.r * 2], turn: s.turn }));
  if (t.kind === "house") return houseParts(t);
  if (WHOLE.has(t.kind)) return [{ at: [t.at[0], t.at[1] + t.size[1] / 2, t.at[2]], size: t.size, turn: [0, 0, 0] }];
  const upright = t.size[1] > t.size[0];
  const n = t.kind === "log" ? 2 : upright ? 4 : 5;
  return Array.from({ length: n }, (_, i): Piece => {
    const k = (i + 0.5) / n - 0.5;
    if (upright) return { at: [t.at[0], t.at[1] + t.size[1] * (k + 0.5), t.at[2]], size: [t.size[0], t.size[1] / n, t.size[2]], turn: [0, 0, 0] };
    // Straight between where the sagging piece starts and ends.
    const [a, b] = [t.at[0] + t.size[0] * (i / n - 0.5), t.at[0] + t.size[0] * ((i + 1) / n - 0.5)];
    const [ya, yb] = [topAt(t, a), topAt(t, b)];
    return { at: [(a + b) / 2, (ya + yb) / 2 - t.size[1] / 2, t.at[2]], size: [Math.hypot(b - a, yb - ya), t.size[1], t.size[2]], turn: [0, 0, Math.atan2(yb - ya, b - a)] };
  });
}

/** How far a turned box reaches below its middle. */
const reach = ({ size: [l, h, w], turn: [x, y, z] }: Piece): number => {
  const [sx, cx, sy, cy, sz, cz] = [Math.sin(x), Math.cos(x), Math.sin(y), Math.cos(y), Math.sin(z), Math.cos(z)];
  return (Math.abs(cx * sz + sx * sy * cz) * l + Math.abs(cx * cz - sx * sy * sz) * h + Math.abs(sx * cy) * w) / 2;
};

function fallen(plan: WorldPlan, s: WorldState, t: ThingState, piece: Piece, i: number, n: number): Piece {
  const [a, b, c] = [pick(t.id, i), pick(t.id, i + 50), pick(t.id, i + 90)];
  // Halves of something long drop at the break and lean on their banks; other pieces tumble.
  const long = !WHOLE.has(t.kind) && t.size[0] >= t.size[1];
  if (t.kind === "stones") {
    // Stones roll outward and settle where the ground lets them.
    const out = 1.4 + 0.8 * a;
    const at: P3 = [t.at[0] + (piece.at[0] - t.at[0]) * out, 0, t.at[2] + (piece.at[2] - t.at[2]) * out + 1.2 * b];
    at[1] = groundAt(plan.place, s.pits, at[0], at[2]) + piece.size[1] * (0.35 + 0.5 * c);
    return { at, size: piece.size, turn: [piece.turn[0] + 2 * a, piece.turn[1], piece.turn[2] + 2 * b] };
  }
  if (t.kind === "house") {
    // Walls fall outward and the roof comes down on them.
    const [ox, oz] = [piece.at[0] - t.at[0], piece.at[2] - t.at[2]], wall = i < 4, alongX = Math.abs(ox) > Math.abs(oz);
    const lean = wall ? 1.35 + 0.15 * a : 0;
    const end: Piece = {
      size: piece.size, at: [piece.at[0] + (wall && alongX ? Math.sign(ox) * t.size[1] * 0.3 : (b - 0.5) * 0.8), 0, piece.at[2] + (wall && !alongX ? Math.sign(oz) * t.size[1] * 0.3 : (c - 0.5) * 0.8)],
      turn: wall ? [alongX ? 0 : Math.sign(oz) * lean, (b - 0.5) * 0.3, alongX ? -Math.sign(ox) * lean : 0] : [piece.turn[0] * 0.35 + (a - 0.5) * 0.3, (b - 0.5) * 0.5, (c - 0.5) * 0.3],
    };
    end.at[1] = groundAt(plan.place, s.pits, end.at[0], end.at[2]) + reach(end) + (wall ? 0 : 0.35);
    return end;
  }
  const side = n > 1 ? (i + 0.5) / n - 0.5 : 0;
  const turn: P3 = long
    ? [(a - 0.5) * 0.3, piece.turn[1] + (b - 0.5) * 0.3, Math.sign(side) * (0.2 + 0.25 * c)]
    // Something long and heavy lurches; it does not stand on its nose.
    : [(a - 0.5) * 0.7, piece.turn[1] + (b - 0.5) * 1.2, piece.turn[2] + (c > 0.5 ? 1 : -1) * (0.35 + 0.8 * b) * Math.min(1, (t.size[1] / t.size[0]) ** 2 * 2.2)];
  const at: P3 = [piece.at[0] - side * t.size[0] * 0.12 + (long ? 0 : (c - 0.5) * 2.5), 0, piece.at[2] + (a - 0.3) * 1.6];
  const end: Piece = { at, size: piece.size, turn };
  end.at[1] = groundAt(plan.place, s.pits, at[0], at[2]) + reach(end);
  return end;
}

function start(t: ThingPlan): ThingState {
  return { id: t.id, kind: t.kind, size: t.size, at: t.from ?? t.at, built: 1, scale: t.standing ? 1 : 0, bend: 0, crack: 0, travelled: 0, facing: 0, hanging: false, ...(t.wear ? { wear: t.wear } : {}), ...(t.person ? { person: t.person } : {}) };
}

function arrive(t: ThingState, home: P3, e: PlannedEvent, p: number): void {
  Object.assign(t, { at: home, scale: 1, built: 1, bend: 0, crack: 0, hanging: false });
  delete t.pieces;
  delete t.rides;
  if (e.do === "drop") {
    const air = Math.min(1, p / HIT_AT);
    const after = Math.max(0, (p - HIT_AT) / (1 - HIT_AT));
    t.at = [home[0], home[1] + FALL * (1 - air * air) + 0.35 * Math.sin(after * Math.PI) * (1 - after), home[2]];
  } else if (e.do === "crane-in") {
    const down = gentle(p);
    t.at = [home[0] + Math.sin(p * 9) * 0.25 * (1 - p), home[1] + 12 * (1 - down), home[2]];
    t.hanging = p < 1;
  } else t.built = e.do === "stack" ? p : gentle(p);
}

/** Water comes back into a pumped box as the box goes. */
function refill(s: WorldState, id: string, k: number): void {
  if (s.pumped[id] !== undefined) s.pumped[id]! *= 1 - k;
}

/** Soil from a hole goes to the left of whoever digs there with a shovel. */
function thrown(plan: WorldPlan, s: WorldState, spot: P3, radius: number): Pick<Pit, "pile"> {
  const work = plan.events.find(w => w.job === "dig" && w.at && Math.hypot(w.at[0] - spot[0], w.at[2] - spot[2]) < radius);
  const digger = work && s.things.find(t => t.id === work.thing);
  if (!digger) return {};
  const [dx, dz] = [spot[0] - digger.at[0], spot[2] - digger.at[2]];
  const l = Math.hypot(dx, dz) || 1, away = radius * (1 + PILE) + 0.1;
  return { pile: { x: spot[0] + (dz / l) * away, z: spot[2] - (dx / l) * away } };
}

/** Metres that things go with a wave or a current in a described place. */
const SWEPT = 26;
/** Metres short of a wave's own end where the things it carries are left behind. */
const SHORT = 5;
/** The turn that lays a flat piece down: whichever of its sides is thinnest ends up pointing up. */
const laid = ([l, h, w]: P3): P3 => (h <= l && h <= w ? [0, 0, 0] : w <= l ? [Math.PI / 2, 0, 0] : [0, 0, Math.PI / 2]);
/** Takes a thing away with the water: the way of the wave that is passing, or of the current. */
function carried(plan: WorldPlan, place: LandPlace, s: WorldState, t: ThingState, e: PlannedEvent, p: number): void {
  const wave = plan.events.filter(o => o.do === "wave" && o.from <= e.to).at(-1);
  const way = wave ? waveNow(place, wave, 0).way : place.water.find(w => w.flow)?.flow?.toward ?? [0, 1];
  const l = Math.hypot(way[0], way[1]) || 1;
  t.pieces = (t.pieces ?? breakUp(t)).map((piece, i) => {
    const [a, b] = [pick(t.id, i + 7), pick(t.id, i + 31)];
    const free = SWEPT * p * (0.35 + 0.65 * p) * (0.75 + 0.5 * a);
    // Nothing goes further than the water that carries it.
    const room = wave?.end ? Math.max(0.5, ((wave.end[0] - piece.at[0]) * way[0] + (wave.end[2] - piece.at[2]) * way[1]) / l - SHORT - 5 * b) : Infinity;
    const gone = room === Infinity ? free : room * (1 - Math.exp(-free / room));
    const x = piece.at[0] + (way[0] / l) * gone - (way[1] / l) * (b - 0.5) * 5 * p, z = piece.at[2] + (way[1] / l) * gone + (way[0] / l) * (b - 0.5) * 5 * p;
    const flat = laid(piece.size), down = gentle(Math.min(1, p * 2.5)), rock = 0.25 * Math.sin(Math.PI * p);
    // Once a piece lies on its face, its own z is what points up, so that is what it spins about.
    const spin = (b - 0.5) * 1.6 * p;
    const turn: P3 = [mix(piece.turn[0], flat[0], down) + (a - 0.5) * rock, piece.turn[1] * (1 - down) + (flat[0] ? 0 : spin), mix(piece.turn[2], flat[2], down) + (flat[0] ? spin : (b - 0.5) * rock)];
    const half = reach({ ...piece, turn });
    // Afloat it sits half in the water; where the water has gone, it lies on the ground.
    const low = Math.max(surfaceAt(plan, s, x, z), groundAt(plan.place, s.pits, x, z) + half);
    return { size: piece.size, at: [x, mix(piece.at[1], low, Math.min(1, p * 4)), z], turn };
  });
  delete t.rides;
  // A current takes it under little by little; a wave drains away and leaves it lying there.
  if (!wave) t.scale *= 1 - smooth(0.8, 1, p);
}

function apply(plan: WorldPlan, s: WorldState, e: PlannedEvent, p: number, frame: number): void {
  const t = e.thing === undefined ? undefined : s.things.find(x => x.id === e.thing);
  const k = gentle(p);
  // Someone on a sagging deck is where the deck is now, before anything new happens to them. A deck that gives way on the
  // same word still counts, or they would drop to the ground at once.
  if (t?.rides && e.do !== "cross") t.at = [t.at[0], footing(plan, s, t.rides, t.at[0], t.at[2], true, isPerson(t)), t.at[2]];
  if (t && isArrival(e.do)) delete s.pumped[t.id];
  if (t && isArrival(e.do)) return arrive(t, plan.things.find(x => x.id === t.id)!.at, e, p);
  const spot = e.at ?? t?.at ?? [0, 0, 0];
  switch (e.do) {
    case "dig":
    case "scour": {
      const radius = e.radius ?? (e.do === "dig" ? 3 : 4);
      s.pits.push({ x: spot[0], z: spot[2], radius, depth: e.depth ?? 2, amount: k, ...thrown(plan, s, spot, radius) });
      break;
    }
    case "fill":
      for (const pit of s.pits) if (!pit.rise && Math.hypot(pit.x - spot[0], pit.z - spot[2]) < pit.radius) pit.amount *= 1 - k;
      break;
    case "lift":
      s.pits.push({ x: spot[0], z: spot[2], radius: e.radius ?? 8, depth: 0, amount: k, rise: { height: e.height ?? 1, ...(e.broken === undefined ? {} : { broken: e.broken }) } });
      break;
    case "wave": {
      if (plan.place.kind !== "land") break;
      const now = waveNow(plan.place, e, p);
      s.soaked.push({ from: now.from, way: now.way, to: now.crest, high: s.waters.find(w => w.id === now.water)!.y + now.height });
      if (p < 1) s.waves.push(now);
      break;
    }
    // Quick to start, and dying away.
    case "shake": s.shake = Math.max(s.shake, (e.amount ?? 1) * smooth(0, 0.12, p) * (1 - smooth(0.55, 1, p))); break;
    case "water":
      if (plan.place.kind === "land") {
        const body = bodyOf(plan.place, e), now = s.waters.find(w => w.id === body.id)!;
        if (e.level !== undefined) now.y = mix(now.y, body.level + e.level, k);
        if (e.speed !== undefined) now.speed = mix(now.speed, e.speed, k);
        break;
      }
      s.water = {
        y: e.level === undefined ? s.water.y : mix(s.water.y, usualWater(plan.place) + e.level, k),
        speed: e.speed === undefined ? s.water.speed : mix(s.water.speed, e.speed, k),
      };
      break;
    case "pump-out": s.pumped[t!.id] = mix(s.pumped[t!.id] ?? 0, 1, k); break;
    case "bend": t!.bend = mix(t!.bend, e.amount ?? t!.size[0] * 0.08, k); break;
    case "crack": t!.crack = mix(t!.crack, 1, k); break;
    case "collapse": {
      refill(s, t!.id, k);
      const from = t!.pieces ?? breakUp(t!);
      const drop = Math.min(1, p / HIT_AT) ** 2;
      t!.pieces = from.map((piece, i) => {
        const end = fallen(plan, s, t!, piece, i, from.length);
        const now: Piece = { size: piece.size, at: mix3(piece.at, end.at, drop), turn: mix3(piece.turn, end.turn, drop) };
        // Never through the ground on the way.
        now.at[1] = Math.max(now.at[1], Math.min(piece.at[1], groundAt(plan.place, s.pits, now.at[0], now.at[2]) + reach(now)));
        return now;
      });
      delete t!.rides;
      break;
    }
    case "wash-away": {
      refill(s, t!.id, k);
      if (plan.place.kind === "land") { carried(plan, plan.place, s, t!, e, p); break; }
      const from = t!.pieces ?? breakUp(t!);
      t!.pieces = from.map((piece, i) => {
        const [a, b] = [pick(t!.id, i + 7), pick(t!.id, i + 31)];
        const away = p * p * DOWNSTREAM * (0.8 + 0.4 * a);
        const float = s.water.y + piece.size[1] * 0.1;
        return {
          size: piece.size,
          at: [piece.at[0] * (1 - 0.4 * k), mix(piece.at[1], float, Math.min(1, k * 2.5)), piece.at[2] + away],
          turn: [piece.turn[0] + (a - 0.5) * 3 * p, piece.turn[1] + (b - 0.5) * 3 * p, piece.turn[2] * (1 - k)],
        };
      });
      delete t!.rides;
      if (p >= 1) t!.scale = 0;
      break;
    }
    case "cross": {
      if (isPerson(t!)) {
        const thing = s.things.find(x => x.id === e.carry);
        const load = thing && { thing, plan: plan.things.find(x => x.id === e.carry)! };
        walk(t!, e, (frame - e.from) / plan.fps, plan.fps, (x, z) => footing(plan, s, e.over ?? [], x, z, false, true), load);
        if (e.over) t!.rides = e.over;
        break;
      }
      const end = e.end ?? [-t!.at[0], t!.at[1], t!.at[2]];
      const x = mix(t!.at[0], end[0], k), z = mix(t!.at[2], end[2], k);
      const [dx, dz] = [end[0] - t!.at[0], end[2] - t!.at[2]];
      t!.travelled += Math.hypot(x - t!.at[0], z - t!.at[2]);
      if (Math.hypot(dx, dz) > 0.01) t!.facing = Math.atan2(-dz, dx);
      t!.at = [x, footing(plan, s, e.over ?? [], x, z), z];
      if (e.over) t!.rides = e.over;
      break;
    }
    case "work": startJob(t!, e, (frame - e.from) / plan.fps, plan.fps, pausesOf(plan.events, e, plan.fps)); break;
    case "react": startReaction(t!, e, (frame - e.from) / plan.fps, plan.fps, noticed(plan, e), plan.events.some(o => o.do === "work" && o.thing === e.thing && o.from <= e.from && e.from < o.to)); break;
    case "remove": refill(s, t!.id, k); t!.scale *= 1 - k; break;
    case "slice": s.slice = mix(s.slice, 1, k); break;
    case "close-slice": s.slice = mix(s.slice, 0, k); break;
    case "daylight": s.hour = mix(s.hour, e.hour ?? 12, k); break;
    case "rain": s.rain = mix(s.rain, e.amount ?? 1, k); break;
    case "arrow":
    case "gauge":
      if (frame < e.to) s.marks.push({ do: e.do, at: spot, ...(e.end ? { end: e.end } : {}), ...(e.text ? { text: e.text } : {}), show: Math.min(1, p / 0.15, (1 - p) / 0.15) });
      break;
  }
}

/** Share of a boat's height that lies under water. */
const DRAUGHT = 0.28, /** The most it leans before it would go over, in radians. */ STEEPEST = 0.4;
/** Lays a boat on the water under it, leaning with the surface, or on the ground when the water has gone. */
function float(plan: WorldPlan, s: WorldState, t: ThingState): void {
  const [l, h, w] = t.size, [c, n] = [Math.cos(t.facing), Math.sin(t.facing)];
  const under = (u: number, v: number) => {
    const [x, z] = [t.at[0] + u * c + v * n, t.at[2] - u * n + v * c];
    return Math.max(surfaceAt(plan, s, x, z) - h * DRAUGHT, groundAt(plan.place, s.pits, x, z));
  };
  const [bow, stern, left, right] = [under(l * 0.4, 0), under(-l * 0.4, 0), under(0, -w * 0.4), under(0, w * 0.4)];
  t.at = [t.at[0], (bow + stern + left + right) / 4, t.at[2]];
  const lean = (a: number) => Math.max(-STEEPEST, Math.min(STEEPEST, a));
  t.tilt = [lean(Math.atan2(bow - stern, l * 0.8)), lean(Math.atan2(left - right, w * 0.8))];
}

/** Splinters as wood gives way, and dust or spray where something has just landed or come down. */
function puffs(plan: WorldPlan, s: WorldState, e: PlannedEvent, p: number): void {
  const wood = s.things.find(x => x.id === e.thing && (x.kind === "log" || x.kind === "beam"));
  if (e.do === "collapse" && wood && p > 0 && p < 1) {
    // They fly from where it was before it fell.
    const was = plan.things.find(x => x.id === wood.id)!;
    s.puffs.push({ kind: "chips", at: [was.at[0], was.at[1] + was.size[1] / 2 - wood.bend, was.at[2]], size: 1, p });
  }
  if (p < HIT_AT || p >= 1 || (e.do !== "drop" && e.do !== "collapse")) return;
  const t = s.things.find(x => x.id === e.thing)!;
  const level = surfaceAt(plan, s, t.at[0], t.at[2]);
  const wet = level > groundAt(plan.place, s.pits, t.at[0], t.at[2]) && (e.do === "collapse" || t.at[1] < level);
  s.puffs.push({ kind: wet ? "splash" : "dust", at: [t.at[0], wet ? level : Math.max(t.at[1], groundAt(plan.place, s.pits, t.at[0], t.at[2])), t.at[2]], size: Math.min(6, Math.max(...t.size) / 2), p: (p - HIT_AT) / (1 - HIT_AT) });
}

const spots = new WeakMap<PlannedEvent, P3>();
/** Where the thing a `react` is about was when it began, so that feet are not set by something that moves on. */
function noticed(plan: WorldPlan, e: PlannedEvent): P3 {
  let at = spots.get(e);
  if (!at) {
    const t = e.toward ? worldAt(plan, e.from - 1).things.find(x => x.id === e.toward) ?? plan.things.find(x => x.id === e.toward)! : undefined;
    spots.set(e, (at = t ? [t.at[0], t.at[1] + t.size[1] / 2, t.at[2]] : e.at!));
  }
  return at;
}

/** The world on one frame of the video. */
export function worldAt(plan: WorldPlan, frame: number): WorldState {
  const s: WorldState = {
    things: plan.things.map(start), pits: [], water: { y: plan.place.kind === "river" ? usualWater(plan.place) : -Infinity, speed: 1 },
    waters: plan.place.kind === "land" ? plan.place.water.map(w => ({ id: w.id, y: w.level, speed: 1 })) : [], waves: [], soaked: [], shake: 0,
    pumped: {}, left: {}, slice: 0, hour: 10, rain: 0, marks: [], puffs: [],
  };
  const begun = plan.events.map((e, i) => ({ e, i })).filter(({ e }) => frame >= e.from).sort((a, b) => a.e.from - b.e.from || a.i - b.i);
  for (const { e } of begun) {
    const p = Math.min(1, (frame - e.from) / Math.max(1, e.to - e.from));
    // Someone sent off again before arriving starts from where they are.
    const cut = e.do === "cross" && isPerson(s.things.find(t => t.id === e.thing)!) ? begun.find(o => o.e !== e && o.e.thing === e.thing && o.e.from > e.from && o.e.do === "cross")?.e.from : undefined;
    apply(plan, s, e, p, isPerson(s.things.find(t => t.id === e.thing) ?? { kind: "log" }) ? Math.min(frame, e.to, cut ?? Infinity) : frame);
    puffs(plan, s, e, p);
  }
  for (const t of s.things)
    if (t.rides) t.at = [t.at[0], footing(plan, s, t.rides, t.at[0], t.at[2], false, isPerson(t)), t.at[2]];
  for (const t of s.things) if (t.kind === "boat" && !t.pieces && !t.hanging) float(plan, s, t);
  // They go on looking at it while it moves.
  for (const t of s.things) if (t.reacts) {
    const about = plan.events.filter(e => e.do === "react" && e.thing === t.id && e.from <= frame).sort((a, b) => a.from - b.from);
    t.reacts = t.reacts.map((r, i) => { const x = s.things.find(o => o.id === about[i]?.toward), p = x?.pieces; return !x ? r : { ...r, at: p?.length ? [0, 1, 2].map(k => p.reduce((sum, q) => sum + q.at[k]!, 0) / p.length) as unknown as P3 : [x.at[0], x.at[1] + x.size[1] / 2, x.at[2]] }; });
  }
  for (const t of s.things) if (isPerson(t) && !t.pieces) t.posed = poseOf(t, (x, z) => tread(plan, s, t.rides ?? [], x, z));
  for (const t of s.things) if (t.scale <= 0 && t.travelled > 0) s.left[t.id] = t.at;
  s.things = s.things.filter(t => t.scale > 0);
  return s;
}
