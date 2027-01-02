/** Which moments of a living world are worth a look: for the review sheet and for the thumbnail. Pure. */
import { FAILURES, HIT_AT, isArrival } from "./actions.ts";
import type { PlannedEvent, WorldPlan } from "./types.ts";

const failing = (e: PlannedEvent): boolean => (FAILURES as readonly string[]).includes(e.do);
/** The frame at which a failure is plain to see. */
const atWorst = (e: PlannedEvent): number => Math.round(e.from + (e.to - e.from) * HIT_AT);

export type ReviewShot = { frame: number; scene: string; /** What the camera frames, or what fails. */ shows: string };

/** How far through a failure it is broken, but not yet sunk, settled or gone. */
const BREAKING_AT = 0.35;

/** Every camera stop once the camera has arrived, every failure as it starts and at its worst, and people at work. Shots closer than a quarter second are drawn once. */
export function reviewShots(plan: WorldPlan): ReviewShot[] {
  const end = plan.durationFrames - 1;
  const shots: ReviewShot[] = [
    ...plan.stops.map(s => ({ frame: s.frame, scene: s.scene, shows: `${s.view} of ${s.look}${s.cut ? " (cut)" : ""}` })),
    ...plan.events.filter(failing).flatMap(e => [
      { frame: Math.round(e.from + (e.to - e.from) * BREAKING_AT), scene: e.scene, shows: `${e.do} ${e.thing} (starting)` },
      { frame: atWorst(e), scene: e.scene, shows: `${e.do} ${e.thing}` },
    ]),
    ...plan.events.filter(e => e.do === "work" || e.do === "react").map(e => ({ frame: Math.round((e.from + e.to) / 2), scene: e.scene, shows: e.do === "react" ? `${e.thing} reacts: ${e.expression}` : `${e.thing} at work` })),
  ].map(s => ({ ...s, frame: Math.min(end, Math.max(0, s.frame)) })).sort((a, b) => a.frame - b.frame);
  const out: ReviewShot[] = [];
  for (const s of shots) {
    const last = out.at(-1);
    if (last && s.frame - last.frame < plan.fps / 4) last.shows += `, ${s.shows}`;
    else out.push({ ...s });
  }
  return out;
}

/**
 * What a thumbnail draws: the big moment of the chosen scene with a camera of its own, close on what breaks or arrives.
 * Without a chosen scene, or one in which nothing does, the video's own view: that scene's last stop, the last wide view, or the end.
 */
export function heroShot(plan: WorldPlan, scene?: string): { plan: WorldPlan; frame: number } {
  const end = plan.durationFrames - 1;
  const events = plan.events.filter(e => e.scene === scene);
  const failure = events.find(e => e.do === "collapse" || e.do === "wash-away") ?? events.find(failing);
  const big = failure ?? events.find(e => isArrival(e.do));
  if (!big) return { plan, frame: Math.min(end, plan.stops.findLast(s => s.scene === scene)?.frame ?? plan.stops.findLast(s => s.view === "reveal")?.frame ?? end) };
  const frame = Math.min(end, failure ? Math.round(big.from + (big.to - big.from) * BREAKING_AT) : big.to);
  return { plan: { ...plan, stops: [{ scene: big.scene, frame, look: big.thing!, view: "act", side: 1 }] }, frame };
}
