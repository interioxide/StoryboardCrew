/** What the water, the air and the waste are doing: named stages and the eased way from one to the next. Metres and seconds. Pure. */
import { CREST, DIP_Y, S_FLOOR, S_OUTLET, S_SEEN, TANK } from "./shape.ts";

export const TOILET_STAGES = [
  "closed", "rest", "flush", "rise", "fill", "siphon", "lift", "swallow", "empty", "gulp", "broken", "refill", "sealed", "glass", "trickle", "pail", "pour", "pulled",
] as const;
export type ToiletStage = (typeof TOILET_STAGES)[number];

export type Flow = {
  /** 0 a whole toilet, 1 cut open. */
  open: number;
  /** Water level in the tank and how far its flapper is lifted. */
  tank: number; flap: number;
  /** Water running from the tank round the bowl. */
  rinse: number;
  /** Water level in the bowl, and in the rising side of the bend. */
  level: number;
  /** The unbroken column past the crest, from `tail` to `front`, as distances along the passage. */
  tail: number; front: number;
  /** A thin stream running over the crest with air beside it. */
  film: number;
  /** Air bubbles in the water. */
  air: number;
  /** How fast water runs through the bend, and turns in the bowl. */
  speed: number; swirl: number;
  /** How far along the waste is, and whether it is there. */
  waste: number; soiled: number;
  /** A glass and a pail over the bowl, how far each is tipped, and the stream from it. */
  glass: number; pail: number; tip: number; stream: number;
};

const lying = S_OUTLET + 0.03;
const past = S_SEEN + 0.1;
const REST: Flow = {
  open: 1, tank: TANK.full, flap: 0, rinse: 0, level: CREST.y, tail: CREST.s, front: CREST.s, film: 0, air: 0, speed: 0, swirl: 0, waste: lying, soiled: 1,
  glass: 0, pail: 0, tip: 0, stream: 0,
};
const full: Partial<Flow> = { tail: S_OUTLET, front: S_SEEN, film: 0 };
const SEALED: Flow = { ...REST, soiled: 0, waste: past };

export const STAGE: Record<ToiletStage, Flow> = {
  closed: { ...REST, open: 0 },
  rest: REST,
  flush: { ...REST, flap: 1, tank: 0.6, rinse: 1, level: 0.262, film: 0.42, air: 0.35, speed: 0.35, swirl: 0.8 },
  rise: { ...REST, flap: 1, tank: 0.56, rinse: 1, level: 0.3, film: 0.55, air: 0.35, speed: 0.45, swirl: 1 },
  fill: { ...REST, ...full, flap: 1, tank: 0.52, rinse: 1, level: 0.292, air: 0.12, speed: 0.6, swirl: 1, waste: lying + 0.02 },
  siphon: { ...REST, ...full, flap: 1, tank: 0.48, rinse: 0.7, level: 0.262, speed: 1, swirl: 1, waste: S_OUTLET + 0.1 },
  lift: { ...REST, ...full, flap: 0.4, tank: 0.46, rinse: 0.4, level: 0.226, speed: 1, swirl: 1, waste: CREST.s - 0.012 },
  swallow: { ...REST, ...full, tank: TANK.low, rinse: 0.15, level: 0.19, speed: 1, swirl: 0.8, waste: past },
  empty: { ...SEALED, ...full, tank: TANK.low, level: DIP_Y + 0.003, speed: 0.8, swirl: 0.3, air: 0.1 },
  gulp: { ...SEALED, tank: 0.47, tail: S_FLOOR, front: S_SEEN, air: 1, level: DIP_Y - 0.008, speed: 0.9 },
  broken: { ...SEALED, tank: 0.5, tail: S_SEEN, front: S_SEEN, air: 0.15, level: DIP_Y - 0.004 },
  refill: { ...SEALED, tank: 0.62, rinse: 0.22, level: CREST.y - 0.012, air: 0.04, tail: S_SEEN, front: S_SEEN },
  sealed: SEALED,
  glass: { ...REST, glass: 1 },
  trickle: { ...REST, glass: 1, tip: 1, stream: 0.3, level: CREST.y + 0.014, film: 0.17, speed: 0.2 },
  pail: { ...REST, pail: 1 },
  pour: { ...REST, ...full, pail: 1, tip: 1, stream: 1, level: 0.285, air: 0.15, speed: 0.8, swirl: 0.5, waste: S_OUTLET + 0.09 },
  pulled: { ...REST, ...full, pail: 1, tip: 1, level: 0.225, speed: 1, swirl: 0.8, waste: CREST.s - 0.012 },
};

/** Usual seconds to reach a stage. */
export const STAGE_TAKES: Record<ToiletStage, number> = {
  closed: 0.5, rest: 1.6, flush: 1.5, rise: 2, fill: 1.8, siphon: 1.2, lift: 1.8, swallow: 2, empty: 1.5, gulp: 1, broken: 0.9, refill: 2.2, sealed: 1.4, glass: 0.8, trickle: 1.2, pail: 0.8, pour: 1.5, pulled: 1.6,
};
export type ToiletStep = { to: ToiletStage; atPct?: number | undefined; overS?: number | undefined };

const soft = (n: number) => { const x = Math.min(1, Math.max(0, n)); return x * x * (3 - 2 * x); };
/** Things that lead or lag the rest of a change, as the part of it they move in. */
const WINDOW: Partial<Record<keyof Flow, readonly [number, number]>> = {
  flap: [0, 0.2], rinse: [0.05, 0.4], front: [0.1, 1], film: [0, 0.6], tail: [0.1, 0.95], tip: [0, 0.4], stream: [0.25, 0.5], glass: [0, 0.5], pail: [0, 0.5],
};

function toward(a: Flow, b: Flow, k: number): Flow {
  const out = {} as Flow;
  for (const key of Object.keys(a) as (keyof Flow)[]) {
    const [from, to] = WINDOW[key] ?? [0, 1];
    out[key] = a[key] + (b[key] - a[key]) * soft((k - from) / (to - from));
  }
  // Waste that comes back for another try is simply there again; it never travels up from the sewer.
  if (a.waste > b.waste + 0.3) { out.waste = b.waste; out.soiled = b.soiled * soft(k); }
  // It stays in sight until it has left the picture.
  else if (b.waste >= past) out.soiled = k < 0.995 ? a.soiled : b.soiled;
  return out;
}

/** Everything at one moment of a scene. */
export function flowAt(from: ToiletStage, steps: readonly ToiletStep[], tSec: number, durationSec: number): Flow {
  const begins = steps.map(s => (s.atPct ?? 0) * durationSec);
  let now = STAGE[from];
  steps.forEach((s, i) => {
    if (tSec < begins[i]!) return;
    const took = Math.min(tSec, begins[i + 1] ?? Infinity) - begins[i]!;
    now = toward(now, STAGE[s.to], took / (s.overS ?? STAGE_TAKES[s.to]));
  });
  return now;
}

/** How far water has run through the bend since the scene opened, so its streaks move at the speed shown. */
export function runAt(from: ToiletStage, steps: readonly ToiletStep[], tSec: number, durationSec: number): { bend: number; turn: number } {
  const dt = 1 / 30, n = Math.floor(tSec / dt);
  let [bend, turn] = [0, 0];
  for (let i = 0; i < n; i++) {
    const f = flowAt(from, steps, i * dt, durationSec);
    bend += f.speed * dt;
    turn += f.swirl * dt;
  }
  return { bend, turn };
}
