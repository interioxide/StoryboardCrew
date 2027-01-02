/** Smoke, flame and embers of a launch and its bursts, each worked out from the time alone, so any frame can be drawn first. Metres, seconds. Pure. */
import { hash2i } from "../noise.ts";
import type { P3 } from "./damSection.ts";
import { GLOW } from "./fireworksBurst.ts";
import type { FireworkPlan, StarColour } from "./fireworksSite.ts";

/** One soft billow: `turn` is how far it is rolled, `kind` which of the four drawings it uses. */
export type Billow = { at: P3; size: number; turn: number; alpha: number; kind: number };
/** One small light: a spark, a lick of flame. `colour` is its strength too. */
export type Ember = { at: P3; size: number; colour: P3 };

const at = (n: number, seed: number) => hash2i(n, seed, 677);
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const TAU = Math.PI * 2;
const tint = (c: P3, k: number): P3 => [c[0] * k, c[1] * k, c[2] * k];

/** Seconds launch smoke hangs over the mortar. */
export const SMOKE_S = 8;

/** Powder smoke thrown out of the mortar behind the shell, `since` seconds after it was lit. */
export function launchSmoke(p: FireworkPlan, since: number): Billow[] {
  if (since <= 0 || since > SMOKE_S + 0.4) return [];
  // Smoke left in the barrel, seen when it is cut open.
  const inside = Array.from({ length: 34 }, (_, i): Billow => ({
    at: [(at(i, 91) - 0.5) * p.bore * 0.45, p.plug + p.bore * 0.3 + (p.tube - p.plug) * ((i + 0.5) / 34) + 0.05 * Math.min(1, since), -p.bore * 0.14 * at(i, 92)],
    size: p.bore * (0.3 + 0.12 * at(i, 93)), turn: at(i, 94) * TAU + since * 0.5 * (at(i, 95) - 0.5), alpha: 0.34 * clamp((since - 0.006) / 0.02) * Math.exp(-since / 2.4), kind: i % 4,
  }));
  return [...inside, ...Array.from({ length: 96 }, (_, i): Billow => {
    // The shell is out first; most of the gas follows at once, the last of it idles out.
    const age = since - 0.007 - 0.3 * at(i, 1) ** 4;
    if (age <= 0) return { at: [0, 0, 0], size: 0, turn: 0, alpha: 0, kind: 0 };
    // A third of it only spills over the lip and hangs there.
    const [quick, a] = [i % 3 ? 6 + 62 * at(i, 2) ** 1.4 : 0.6 + 5 * at(i, 2), at(i, 3) * TAU];
    const up = (quick * (1 - Math.exp(-13 * age))) / 13 + 0.3 * age;
    const out = (0.02 + 0.2 * up) * Math.sqrt(at(i, 4));
    return {
      at: [Math.cos(a) * out + 0.55 * age * (0.6 + 0.4 * up), p.tube + up, Math.sin(a) * out * 0.8 - 0.1 * age],
      size: p.bore * 0.55 + 0.17 * up + 0.34 * (1 - Math.exp(-age * 0.8)) * (0.6 + 0.8 * at(i, 5)),
      turn: at(i, 6) * TAU + age * (at(i, 7) - 0.5) * 0.7,
      alpha: 0.36 * clamp(age / 0.004) * clamp((SMOKE_S * (0.45 + 0.55 * at(i, 8)) - age) / 3) * (0.35 + 0.65 * Math.exp(-age * 0.9)),
      kind: i % 4,
    };
  })].filter(b => b.alpha > 0.004);
}

/** How brightly the lifting powder burns, 0 to 1. */
export const muzzleLight = (since: number) => (since <= 0 ? 0 : Math.min(1, since / 0.0015) * Math.exp(-since / 0.055));

/** Flame in the mortar and at its mouth, below the shell's foot at height `foot`. */
export function muzzleFlame(p: FireworkPlan, since: number, foot: number): Ember[] {
  const k = muzzleLight(since);
  if (k < 0.01) return [];
  const top = p.tube + 0.75;
  return Array.from({ length: 90 }, (_, i): Ember => {
    const u = (i + at(i, 11)) / 90;
    const y = p.plug + (top - p.plug) * u;
    const above = Math.max(0, y - p.tube);
    const a = at(i, 12) * TAU + since * 40;
    const out = (p.bore * 0.16 + above * 0.16) * Math.sqrt(at(i, 13));
    return { at: [Math.cos(a) * out, y, Math.sin(a) * out - p.bore * 0.05], size: p.bore * (0.75 + 0.35 * at(i, 14)) * (1 + above * 1.1), colour: tint([1, 0.5 - 0.25 * u, 0.16 - 0.12 * u], k * 0.4 * (0.6 + 0.4 * Math.sin(since * 300 + i)) * clamp((foot - y) / (p.bore * 0.5)) * (1 - clamp(above / 0.75))) };
  });
}

/** Burning grains thrown up with the smoke, falling back. */
export function muzzleSparks(p: FireworkPlan, since: number): Ember[] {
  return Array.from({ length: 60 }, (_, i): Ember => {
    const [age, burns] = [since - 0.006 - 0.02 * at(i, 21), 0.25 + 0.7 * at(i, 22) ** 2];
    if (age <= 0 || age > burns) return { at: [0, 0, 0], size: 0, colour: [0, 0, 0] };
    const [quick, a] = [14 + 40 * at(i, 23), at(i, 24) * TAU];
    const gone = (1 - Math.exp(-5 * age)) / 5;
    const wide = 0.13 * Math.sqrt(at(i, 25));
    return { at: [Math.cos(a) * quick * wide * gone, p.tube + quick * gone - 4.9 * age * age, Math.sin(a) * quick * wide * gone], size: 0.012, colour: tint([1, 0.42, 0.1], 2.2 * (1 - age / burns)) };
  }).filter(s => s.size > 0);
}

/** The faint wake of a climbing shell: sparks from its fuse, dropped where it was a moment ago. There is no rocket flame. */
export function wake(where: (secondsAgo: number) => P3, R: number, frame: number): Ember[] {
  return Array.from({ length: 26 }, (_, i): Ember => {
    const ago = 0.012 + i * 0.013;
    const [x, y, z] = where(ago);
    return { at: [x + R * (at(i, 31) - 0.5) * (0.5 + ago * 5), y - R * 0.9 - 2 * ago * ago, z + R * (at(i, 32) - 0.5)], size: R * 0.13, colour: tint([1, 0.45, 0.13], 0.85 * (1 - i / 26) ** 1.6 * (0.55 + 0.6 * at(i + frame * 31, 33))) };
  });
}

/** Sparks spat out of the burning end of the delay fuse at `tip`, `since` seconds after it was lit. */
export function fuseSparks(tip: P3, R: number, since: number): Ember[] {
  const life = 0.34;
  return Array.from({ length: 22 }, (_, i): Ember => {
    const turn = since / life + at(i, 41);
    const [n, u] = [Math.floor(turn), turn % 1];
    const [a, quick] = [at(i + n * 53, 42) * TAU, R * (1.2 + 2.6 * at(i + n * 53, 43))];
    const age = u * life;
    return { at: [tip[0] + Math.cos(a) * quick * age, tip[1] + Math.sin(a) * quick * age - R * 3 * age * age, tip[2] + R * 0.12 + quick * 0.25 * age], size: R * 0.035, colour: tint([1, 0.55, 0.18], 2 * (1 - u)) };
  });
}

/** Colour a burning star gives. `pale` of the way through washing out, blue turns whitish; the others never change. */
export function starLight(colour: StarColour, pale: number): P3 {
  const c = GLOW[colour];
  if (colour !== "blue") return c;
  return c.map((v, n) => v + ([0.74, 0.8, 0.92][n]! - v) * clamp(pale)) as P3;
}

/** Flame round one burning star: a bright heart and licks that rise off it. */
export function starFlame(where: P3, pellet: number, colour: P3, since: number, own: number): Ember[] {
  const k = clamp(since / 0.35);
  if (k <= 0) return [];
  const hot = colour.map(v => v * 0.45 + 0.55) as P3;
  const unsteady = 0.9 + 0.06 * Math.sin(since * 23 + own * 2) + 0.04 * Math.sin(since * 41 + own * 5);
  const licks = Array.from({ length: 24 }, (_, i): Ember => {
    const u = (since * 2.6 + at(i + own * 17, 51)) % 1;
    const sway = pellet * (0.25 + 0.4 * u) * Math.sin(since * 9 + i * 2.3 + own);
    return { at: [where[0] + sway, where[1] + pellet * (0.2 + 3.9 * u), where[2] + pellet * 0.3], size: pellet * (2.5 - 1.7 * u), colour: tint(colour, 0.42 * k * Math.sin(Math.PI * Math.min(1, u * 0.88 + 0.12))) };
  });
  return [
    { at: [where[0], where[1] + pellet * 0.4, where[2] + pellet * 1.05], size: pellet * 2.7, colour: tint(hot, 1.7 * k * unsteady) },
    { at: [where[0], where[1] + pellet * 0.9, where[2] + pellet * 0.9], size: pellet * 7.5, colour: tint(colour, 0.3 * k * unsteady) },
    ...licks,
  ];
}

/** The puff of smoke a burst leaves behind, thin and drifting off. */
export function burstSmoke(middle: P3, half: number, age: number, seed: number): Billow[] {
  if (age <= 0.03 || age > 6) return [];
  return Array.from({ length: 34 }, (_, i): Billow => {
    const own = i + seed * 101;
    const y = 1 - (2 * (i + 0.5)) / 34;
    const [turn, out] = [i * 2.39996, Math.sqrt(1 - y * y)];
    const r = half * 0.34 * (1 - Math.exp(-2.4 * age)) * (0.4 + 0.75 * at(own, 61));
    return {
      at: [middle[0] + Math.cos(turn) * out * r + 2.4 * age, middle[1] + y * r - 0.5 * age, middle[2] + Math.sin(turn) * out * r],
      size: half * (0.07 + 0.13 * (1 - Math.exp(-age))) * (0.6 + 0.8 * at(own, 62)), turn: at(own, 63) * TAU + age * 0.12 * (at(own, 64) - 0.5),
      alpha: 0.2 * clamp(age * 5) * Math.exp(-age / 2.6) * clamp((6 - age) / 1.5), kind: i % 4,
    };
  });
}
