/** What a worker does with their hands. Everything is in the body's frame (limbs.ts), for someone HEIGHT tall. Pure. */
import type { Job } from "./actions.ts";
import { bendTo, STANDING, type Pair, type Pose } from "./limbs.ts";
import { smooth } from "./terrain.ts";
import type { P3 } from "./types.ts";

/** `at` is the right hand's grip and `dir` runs from there to the working end. */
export type Tool = { kind: "shovel" | "hammer"; at: P3; dir: P3 };
export type JobPose = Omit<Pose, "feet" | "pitch" | "yaw" | "swivel"> & { tool?: Tool; pointing?: boolean; reaches: boolean };

/** Seconds to get into a job, and out of it. */
export const INTO = 0.45, OUT_OF = 0.35;
const CYCLE: Partial<Record<Job, number>> = { dig: 1.35, hammer: 0.7 };
/** The part of a cycle at which the tool meets its spot. */
const HIT: Partial<Record<Job, number>> = { dig: 0.16, hammer: 0.55 };
/** Metres from the middle of the feet to a job's spot, and its height above them, for someone HEIGHT tall. */
export const REACH = { dig: { near: 0.85, far: 1.1, low: -0.1, high: 0.4 }, hammer: { near: 0.5, far: 0.9, low: 0.45, high: 1.35 } } as const;
/** Seconds a job needs to be seen at all. */
export const LEAST_S = 1.2;

export const cycles = (job: Job, seconds: number): number => Math.max(1, Math.round((seconds - INTO - OUT_OF) / (CYCLE[job] ?? 99)));
/** Seconds from the start of the job at which the tool strikes. */
export function contacts(job: Job, seconds: number): number[] {
  const hit = HIT[job];
  if (hit === undefined) return [];
  const n = cycles(job, seconds);
  return Array.from({ length: n }, (_, i) => INTO + ((i + hit) / n) * Math.max(0.1, seconds - INTO - OUT_OF));
}
/** How far into the job the body is, 0 to 1. */
export const into = (t: number, seconds: number): number => smooth(0, INTO, t) * (1 - smooth(seconds - OUT_OF, seconds, t));

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const along = (at: P3, dir: P3, k: number): P3 => [at[0] + dir[0] * k, at[1] + dir[1] * k, at[2] + dir[2] * k];
const unit = (v: P3): P3 => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };
/** The palm is a little past the wrist, so a grip is met from the shoulder's side. */
const PALM = 0.055;
export const wristFor = (grip: P3, from: P3): P3 => along(grip, unit([from[0] - grip[0], from[1] - grip[1], from[2] - grip[2]]), PALM);
const SHOULDERS: Pair<P3> = [[0.15, 1.3, 0.17], [0.15, 1.3, -0.17]];
const reaching = (grips: Pair<P3>): Pair<P3> => [wristFor(grips[0], SHOULDERS[0]), wristFor(grips[1], SHOULDERS[1])];

export const SHOVEL = { long: 1.2, low: 0.42 } as const;
export const HAMMER = { long: 0.3, face: 0.055 } as const;

/** The shovel's tip and the lean of its handle at moments of one cycle, from the spot it digs. */
const DIG: { at: number; tip: P3; up: P3; twist: number }[] = [
  { at: 0, tip: [0, 0.06, 0], up: [-0.79, 0.6, 0.14], twist: 0 },
  { at: 0.16, tip: [0.03, -0.09, 0], up: [-0.77, 0.63, 0.14], twist: 0 },
  { at: 0.32, tip: [0.02, 0.02, 0], up: [-0.83, 0.54, 0.16], twist: 0 },
  { at: 0.5, tip: [0, 0.35, 0], up: [-0.89, 0.42, 0.18], twist: 0.05 },
  { at: 0.66, tip: [-0.08, 0.47, -0.5], up: [-0.8, 0.45, 0.42], twist: 0.5 },
  { at: 0.76, tip: [-0.08, 0.4, -0.52], up: [-0.8, 0.45, 0.42], twist: 0.5 },
  { at: 1, tip: [0, 0.06, 0], up: [-0.79, 0.6, 0.14], twist: 0 },
];

function dig(spot: P3, c: number): JobPose {
  const i = Math.max(0, DIG.findLastIndex(k => k.at <= c));
  const [a, b] = [DIG[i]!, DIG[Math.min(DIG.length - 1, i + 1)]!];
  const k = a === b ? 0 : smooth(a.at, b.at, c);
  const m = (p: P3, q: P3): P3 => [mix(p[0], q[0], k), mix(p[1], q[1], k), mix(p[2], q[2], k)];
  const tip = along(spot, m(a.tip, b.tip), 1);
  const up = unit(m(a.up, b.up));
  const twist = mix(a.twist, b.twist, k);
  const top = along(tip, up, SHOVEL.long - 0.05);
  const hands = reaching([top, along(top, up, -SHOVEL.low)]);
  const { reaches, ...body } = bendTo(hands, twist, 0.3, { drop: 0.26, lean: 1.3 });
  return { ...body, reaches, twist, nod: -0.25, turn: twist * 0.6, hands, tool: { kind: "shovel", at: top, dir: [-up[0], -up[1], -up[2]] } };
}

function hammer(spot: P3, c: number): JobPose {
  // Up slowly, down fast, a small bounce.
  const up = c < 0.42 ? smooth(0, 0.42, c) : c < 0.55 ? 1 - ((c - 0.42) / 0.13) ** 2 : 0.07 * Math.sin(Math.min(1, (c - 0.55) / 0.2) * Math.PI);
  const angle = up * 1.75;
  const dir: P3 = [Math.cos(angle), Math.sin(angle), 0];
  const low: P3 = [spot[0] - HAMMER.long, spot[1] + HAMMER.face, spot[2]];
  const grip = along(low, [-0.13, 0.25, 0.07], up);
  // The other hand steadies the work.
  const hands = reaching([grip, [spot[0] - 0.1, spot[1] + 0.02, spot[2] - 0.17]]);
  const rest = reaching([low, [spot[0] - 0.1, spot[1] + 0.02, spot[2] - 0.17]]);
  // Crouch for something low, but only lean in to something high.
  const { reaches, ...body } = bendTo(rest, 0, 0, { drop: Math.max(0.06, Math.min(0.55, (1.2 - spot[1]) * 0.8)), lean: 1.2 });
  return { ...body, lean: body.lean - up * 0.06, reaches, twist: -0.12 * up, nod: Math.max(-0.45, Math.min(0.2, (spot[1] - 1.35) * 0.6)), turn: 0.05, hands, tool: { kind: "hammer", at: grip, dir } };
}

/** The pose `t` seconds into a job lasting `seconds`. `spot` is where it happens. */
export function jobPose(job: Job, t: number, seconds: number, spot: P3): JobPose {
  const whole = Math.max(0.1, seconds - INTO - OUT_OF);
  const run = Math.max(0, Math.min(1, (t - INTO) / whole));
  const still = { hips: STANDING.hips, lean: STANDING.lean, twist: 0, nod: 0, turn: 0, hands: STANDING.hands, reaches: true };
  // The very end is the end of the last cycle, not the start of another.
  const c = run >= 1 ? 1 : (run * cycles(job, seconds)) % 1;
  switch (job) {
    case "dig": return dig(spot, c);
    case "hammer": return hammer(spot, c);
    case "point": {
      const from = SHOULDERS[0];
      const to = unit([spot[0] - from[0], spot[1] - from[1], spot[2] - from[2]]);
      const hand = along(from, to, 0.5 + 0.012 * Math.sin(t * 5));
      return { ...still, lean: 0.06, twist: 0.12, nod: Math.max(-0.5, Math.min(0.45, Math.atan2(spot[1] - 1.6, Math.max(0.3, spot[0])))), hands: [hand, STANDING.hands[1]], pointing: true };
    }
    case "look-up": return { ...still, lean: -0.1, nod: 0.5 + 0.03 * Math.sin(t * 2), turn: 0.18 * Math.sin(t * 1.3), hands: [[0.01, 0.985, 0.235], [0.01, 0.985, -0.235]] };
    case "wipe": {
      const across = smooth(0.1, 0.9, run);
      return { ...still, lean: 0.08, nod: -0.12, turn: 0.12 - 0.2 * across, hands: [[0.225, 1.585 - 0.03 * across, mix(-0.03, 0.13, across)], STANDING.hands[1]] };
    }
  }
}
