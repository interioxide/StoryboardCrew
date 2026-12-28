/** Camera flights for the river and dam cutaways. Each is worked out from how far through the scene it is, so a frame never changes. Pure. */
import type { PierItem } from "./pierSection.ts";

export const CUTAWAY_MOVES = ["steady", "dive", "rise", "orbit", "push", "reveal", "plunge", "hero"] as const;
export type CutawayMove = (typeof CUTAWAY_MOVES)[number];

/** Degrees round and above the work, how close (1 fills the frame), frame heights the view is raised by, and lean. */
export type Flight = { azimuth: number; elevation: number; closer: number; raise: number; roll: number };

const smooth = (n: number) => { const x = Math.min(1, Math.max(0, n)); return x * x * x * (x * (6 * x - 15) + 10); };
/** Fast away and long to settle. */
const settle = (n: number) => 1 - (1 - Math.min(1, Math.max(0, n))) ** 3;
const from = (a: number, b: number, k: number) => a + (b - a) * k;

const FLIGHTS: Record<CutawayMove, (t: number) => Flight> = {
  steady: t => ({ azimuth: 18 * (t - 0.5), elevation: 3.4, closer: 1 + 0.12 * t, raise: 0, roll: 0 }),
  /** Down out of the air to the open side of the river. */
  dive: t => { const k = smooth(t / 0.62); return { azimuth: from(22, 0, k) - 6 * t, elevation: from(32, 4, k), closer: from(0.62, 1, k) + 0.08 * t, raise: from(0.05, 0, k), roll: 3 * Math.sin(Math.PI * k) }; },
  /** Up from under the work, looking up at it. */
  rise: t => { const k = smooth(t / 0.85); return { azimuth: from(-20, 8, k), elevation: from(-7, 11, k), closer: from(1.22, 1, k), raise: from(-0.22, 0, k), roll: from(-2, 0, k) }; },
  orbit: t => { const k = from(t, smooth(t), 0.55); return { azimuth: from(-27, 27, k), elevation: from(5, 11, k), closer: 1 + 0.12 * Math.sin(Math.PI * k), raise: 0, roll: from(-1.6, 1.6, k) }; },
  /** Slow at first, then right in. */
  push: t => { const k = t * t * (2 - t); return { azimuth: from(-13, 7, t), elevation: from(10, 2, smooth(t)), closer: from(0.84, 1.24, k), raise: 0, roll: from(1.5, 0, k) }; },
  /** Back and up until the whole site lies open. */
  reveal: t => { const k = smooth(t / 0.8); return { azimuth: from(-12, 16, k), elevation: from(1, 19, k), closer: from(1.22, 0.92, k), raise: from(-0.06, 0, k), roll: 0 }; },
  /** Falls down the work from above it. */
  plunge: t => { const k = settle(t / 0.55); return { azimuth: from(18, -4, k) - 5 * t, elevation: from(17, 2, k), closer: from(0.88, 1.06, k), raise: from(0.2, 0, k), roll: from(3, 0, k) }; },
  /** Low, looking up, so it towers. */
  hero: t => { const k = smooth(t); return { azimuth: from(20, -12, k), elevation: from(-9, -3, k), closer: from(0.94, 1.08, k), raise: 0, roll: from(2.4, -1, k) }; },
};

export const cutawayFlight = (move: CutawayMove, t: number): Flight => FLIGHTS[move](Math.min(1, Math.max(0, t)));

/** A tremble of `size` degrees: sideways, then up and down. */
export const jolt = (tSec: number, size: number): [number, number] =>
  [size * (Math.sin(tSec * 41) + 0.6 * Math.sin(tSec * 67 + 1)), size * (Math.sin(tSec * 47 + 2) + 0.6 * Math.sin(tSec * 73))];

/** What strikes hard enough to feel, with the size of the jolt in degrees. */
const JOLTS: Partial<Record<PierItem, number>> = { sheets: 0.16, casing: 0.07, drill: 0.05, scour: 0.1, deck: 0.05 };

/** A small jolt while heavy work goes on. `going` is how far along each item is, 0 to 1. */
export function pierShake(tSec: number, going: (item: PierItem) => number): [number, number] {
  const size = (Object.keys(JOLTS) as PierItem[]).reduce((sum, item) => { const u = going(item); return sum + (u > 0 && u < 1 ? JOLTS[item]! * Math.min(1, u * 6, (1 - u) * 6) : 0); }, 0);
  return jolt(tSec, size);
}
