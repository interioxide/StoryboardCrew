/** Camera flights round the four-stroke engine and its motorcycle. Each depends only on the share of the scene gone by. Pure. */
import type { Flight } from "../model/cutawayCamera.ts";

export const ENGINE_MOVES = ["opening", "steady", "hero", "orbit", "counter-orbit", "push", "reveal"] as const;
export type EngineMove = (typeof ENGINE_MOVES)[number];

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const smooth = (n: number) => { const x = clamp(n); return x * x * x * (x * (6 * x - 15) + 10); };
/** Fast away and long to settle. */
const settle = (n: number) => 1 - (1 - clamp(n)) ** 3;
const from = (a: number, b: number, k: number) => a + (b - a) * k;

/** Vertical lens angle: wide and close for size and depth, longer for a calm look. */
const LENS: Record<EngineMove, number> = { opening: 38, steady: 28, hero: 42, orbit: 34, "counter-orbit": 34, push: 34, reveal: 38 };

const MOVES: Record<EngineMove, (t: number) => Flight> = {
  /** Low past the front wheel, round to the side, and in to the engine. */
  opening: t => { const k = smooth(t / 0.8); return { azimuth: from(34, 0, k), elevation: from(1.5, 6, k), closer: from(1, 1.1, t), raise: 0, roll: from(3.5, 0, k) }; },
  steady: t => ({ azimuth: 22 * (t - 0.5), elevation: 5, closer: 1 + 0.12 * t, raise: 0, roll: 0 }),
  /** From below, looking up as it towers, then rising to eye level. */
  hero: t => { const k = settle(t); return { azimuth: from(24, -12, k), elevation: from(-13, 3, k), closer: from(0.9, 1.1, k), raise: 0, roll: from(4, 0, k) }; },
  orbit: t => { const k = from(t, smooth(t), 0.5); return { azimuth: from(-36, 30, k), elevation: from(17, 4, k), closer: 0.98 + 0.12 * t, raise: 0, roll: from(-3, 1.5, k) }; },
  "counter-orbit": t => { const k = from(t, smooth(t), 0.5); return { azimuth: from(36, -30, k), elevation: from(4, 15, k), closer: 0.98 + 0.12 * t, raise: 0, roll: from(3, -1.5, k) }; },
  /** Down from above and right in. */
  push: t => { const k = smooth(t); return { azimuth: from(-24, 10, settle(t)), elevation: from(20, 3, settle(t / 0.8)), closer: from(0.82, 1.05, k), raise: 0, roll: from(-2.5, 0, k) }; },
  /** Close on the work, then back and up until all of it shows. */
  reveal: t => { const k = smooth(t / 0.85); return { azimuth: from(-26, 24, k), elevation: from(-4, 16, k), closer: from(1.12, 0.92, k), raise: 0, roll: from(-3, 0, k) }; },
};

export const engineFlight = (move: EngineMove, t: number): Flight => MOVES[move](clamp(t));
export const engineLens = (move: EngineMove): number => LENS[move];

/** The move a script's camera name asks for; a scene showing the whole motorcycle always opens on it. */
export function engineMove(camera: string | undefined, wholeMotorcycle = false): EngineMove {
  if (wholeMotorcycle) return "opening";
  switch (camera) {
    case "low-angle-push": return "hero";
    case "orbit-right": return "orbit";
    case "orbit-left": return "counter-orbit";
    case "close-up-push":
    case "dolly-in": return "push";
    case "pull-back-reveal":
    case "dolly-out": return "reveal";
    default: return "steady";
  }
}
