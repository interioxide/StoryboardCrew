/** Stars thrown out by a burst, each worked out from the time alone, so any frame can be drawn first. Metres, seconds. Pure. */
import { hash2i } from "../noise.ts";
import type { P3 } from "./damSection.ts";
import { FLAT, outline, type BurstPattern, type StarColour } from "./fireworksSite.ts";

const at = (n: number, seed: number) => hash2i(n, seed, 907);
export const GRAVITY = 9.81;

/** How each kind of burst behaves: stars, drag per second, seconds they burn, seconds of trail left behind, and sag. */
export const HABITS: Record<BurstPattern, { stars: number; drag: number; burns: number; trail: number; sag: number }> = {
  peony: { stars: 300, drag: 1.9, burns: 2.7, trail: 0.42, sag: 1 },
  chrysanthemum: { stars: 280, drag: 1.7, burns: 3.4, trail: 1.5, sag: 1 },
  willow: { stars: 230, drag: 1.5, burns: 4.8, trail: 2.8, sag: 1.9 },
  ring: { stars: 220, drag: 1.8, burns: 2.6, trail: 0.3, sag: 0.9 },
  heart: { stars: 220, drag: 1.8, burns: 2.8, trail: 0.26, sag: 0.7 },
};

/** A star as it leaves: its way out times its reach (1 is the burst's half width), how long it burns, its colour's place in the list and a number of its own. */
export type Star = { way: P3; burns: number; colour: number; id: number };

const even = (i: number, n: number): P3 => {
  const y = 1 - (2 * (i + 0.5)) / n;
  const [turn, out] = [i * Math.PI * (3 - Math.sqrt(5)), Math.sqrt(1 - y * y)];
  return [Math.cos(turn) * out, y, Math.sin(turn) * out];
};

/** Turned `tilt` degrees about the upright axis, then leant a third as far. */
function turned([x, y, z]: P3, tilt: number): P3 {
  const [a, b] = [(tilt * Math.PI) / 180, (tilt * Math.PI) / 540];
  const [x1, z1] = [x * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - x * Math.sin(a)];
  return [x1 * Math.cos(b) - y * Math.sin(b), x1 * Math.sin(b) + y * Math.cos(b), z1];
}

export function starsOf(pattern: BurstPattern, colours: number, tilt = 0, seed = 0): Star[] {
  const h = HABITS[pattern];
  const id = (i: number) => i + seed * 1009;
  if (FLAT.includes(pattern)) {
    // Most in the outline, the rest a small ball in the middle.
    const edge = 160;
    const line = outline(pattern, edge);
    return Array.from({ length: h.stars }, (_, i) => {
      const own = id(i);
      if (i < edge) {
        const k = 1 + 0.035 * (at(own, 1) - 0.5);
        return { way: turned([line[i]![0] * k, line[i]![1] * k, 0.05 * (at(own, 2) - 0.5)], tilt), burns: h.burns * (0.86 + 0.28 * at(own, 3)), colour: 0, id: own };
      }
      const [x, y, z] = even(i - edge, h.stars - edge);
      const k = 0.27 * (0.8 + 0.3 * at(own, 4));
      return { way: [x * k, y * k, z * k], burns: h.burns * (0.55 + 0.25 * at(own, 3)), colour: colours > 1 ? 1 : 0, id: own };
    });
  }
  return Array.from({ length: h.stars }, (_, i) => {
    const own = id(i);
    const inner = colours > 1 && i % 4 === 0;
    const [x, y, z] = even(i, h.stars);
    const k = (inner ? 0.55 : 1) * (0.9 + 0.16 * at(own, 1));
    const loose = 0.09;
    return {
      way: [x * k + loose * (at(own, 5) - 0.5), y * k + loose * (at(own, 6) - 0.5), z * k + loose * (at(own, 7) - 0.5)],
      burns: h.burns * (0.68 + 0.42 * at(own, 3)), colour: inner ? 1 + (i % Math.max(1, colours - 1)) : 0, id: own,
    };
  });
}

/** Where a star is `age` seconds after the burst, from the burst's middle. The shader uses the same sum. */
export function starAt(star: Star, pattern: BurstPattern, half: number, age: number): P3 {
  const { drag, sag } = HABITS[pattern];
  const gone = (1 - Math.exp(-drag * age)) / drag;
  const fall = ((GRAVITY * sag) / drag) * (age - gone);
  // Air stops a star at its reach, so its first speed follows from the drag.
  return [star.way[0] * half * drag * gone, star.way[1] * half * drag * gone - fall, star.way[2] * half * drag * gone];
}

/** The light each colour burns with, linear and brighter than white paper. */
export const GLOW: Record<StarColour, P3> = {
  red: [1.0, 0.06, 0.035], green: [0.10, 0.95, 0.16], yellow: [1.0, 0.66, 0.07], blue: [0.07, 0.20, 1.0],
  gold: [1.0, 0.50, 0.12], silver: [0.86, 0.92, 1.0], orange: [1.0, 0.27, 0.03], purple: [0.55, 0.11, 0.95],
};

/** Opening flashes shown in any one second, at most: more can harm viewers with photosensitive epilepsy. */
export const MOST_FLASHES = 3;

/** Which of these moments (seconds) may flash. Ones within a frame of each other are seen as one. */
export function mayFlash(starts: readonly number[]): boolean[] {
  const shown: number[] = [];
  const out = starts.map(() => false);
  starts.map((t, n) => ({ t, n })).sort((a, b) => a.t - b.t || a.n - b.n).forEach(({ t, n }) => {
    const last = shown.at(-1);
    if (last !== undefined && t - last < 0.04) { out[n] = true; return; }
    if (shown.filter(s => t - s < 1).length >= MOST_FLASHES) return;
    shown.push(t);
    out[n] = true;
  });
  return out;
}

/** How brightly a burst lights what is near it, 0 to 1 at its height, `age` seconds in. Without a flash it comes up gently. */
export function burstLight(pattern: BurstPattern, age: number, flash = true): number {
  if (age < 0) return 0;
  const glow = 0.5 * Math.max(0, 1 - age / HABITS[pattern].burns) ** 1.3;
  return flash ? Math.min(1, age / 0.05) * (0.75 * Math.exp(-age * 5) + glow) : Math.min(1, age / 0.5) * glow;
}
