/** How someone in a living world reacts to a thing: turning to it, and the job that waits meanwhile. Pure. */
import { shuffle, standAt, type Feet } from "./gait.ts";
import { smooth } from "./terrain.ts";
import type { P3, PlannedEvent, ThingState } from "./types.ts";

/** Seconds to turn the feet, to slow a job down, and to settle again. */
export const TURN_S = 0.5, SLOW_S = 0.25, SETTLE_S = 0.45;
/** Least seconds of a reaction, and of a job that goes on after one. */
export const REACT_S = 1.2, RESUME_S = 0.8;
/** What the head and shoulders turn without the feet, in radians. */
const LOOK_ROUND = 0.6;
const STAGGER = 0.1;

type Span = readonly [number, number];
/** Seconds of a job done `t` seconds after it began, when it stands still in `pauses`. It slows down and picks up again. */
export function jobClock(t: number, pauses: readonly Span[]): number {
  let lost = 0;
  for (const [a, b] of pauses) {
    const s = Math.max(0, Math.min(b - a, t - a)), last = Math.max(0, s - (b - a - SLOW_S));
    lost += s < SLOW_S ? (s * s) / (2 * SLOW_S) : s - SLOW_S / 2 - (last * last) / (2 * SLOW_S);
  }
  return t - lost;
}
/** The reactions of one person that fall within a job of theirs, in seconds from its start. */
export const pausesOf = (events: readonly PlannedEvent[], job: PlannedEvent, fps: number): Span[] =>
  events.filter(o => o.do === "react" && o.thing === job.thing && o.from >= job.from && o.from < job.to).map((o): Span => [(o.from - job.from) / fps, (Math.min(o.to, job.to) - job.from) / fps]);
/** Seconds after a job began at which it has been going for `run` seconds. */
export function jobTime(run: number, pauses: readonly Span[], seconds: number): number {
  if (!pauses.length) return run;
  let [lo, hi] = [0, seconds];
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (jobClock(m, pauses) < run) lo = m; else hi = m; }
  return hi;
}

/** How much of a reaction is in effect. */
export const reacting = (t: number, seconds: number): number => smooth(0, 0.3, t) * (1 - smooth(seconds - SETTLE_S, seconds, t));

/** Turns someone to `was`, where the thing was as they noticed it, and back again when there is work to go on with. */
export function startReaction(t: ThingState, e: PlannedEvent, seconds: number, fps: number, was: P3, working: boolean): void {
  const whole = (e.to - e.from) / fps, h = t.size[1];
  const to = Math.atan2(t.at[2] - was[2], was[0] - t.at[0]), off = Math.atan2(Math.sin(to - t.facing), Math.cos(to - t.facing));
  const turn = Math.sign(off) * Math.max(0, Math.abs(off) - LOOK_ROUND);
  const [p, q] = [Math.min(1, seconds / TURN_S), working ? Math.max(0, Math.min(1, (seconds - whole + TURN_S) / TURN_S)) : 0];
  if (Math.abs(turn) > 0.01) {
    const start: Feet = t.feet ?? standAt(t.at[0], t.at[2], t.facing, h), there = standAt(t.at[0], t.at[2], t.facing + turn, h, STAGGER * h);
    t.feet = q > 0 ? shuffle(there, start, q, h) : shuffle(start, there, p, h);
    t.facing += turn * (smooth(0, 1, p) - smooth(0, 1, q));
  }
  t.reacts = [...(t.reacts ?? []), { expression: e.expression!, t: seconds, seconds: whole, at: was }];
}
