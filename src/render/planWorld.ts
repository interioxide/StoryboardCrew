/** Turns a script's `world` into frames counted from the start of the video. */
import type { StyleBible } from "../config/styleBibleTypes.js";
import type { WorldSpec } from "../script/worldSchema.js";
import { HIT_AT, isArrival } from "../../remotion/lib/world/actions.js";
import { contacts } from "../../remotion/lib/world/jobs.js";
import { autoStops } from "../../remotion/lib/world/autoStops.js";
import type { PlannedEvent, PlannedStop, WorldPlan } from "../../remotion/lib/world/types.js";
import type { StudioSfxName } from "./types.js";

export type WorldScene = { id: string; startFrame: number; durationFrames: number; words: readonly { startMs: number }[] };

/** The frame, from the start of the video, on which a scene's word begins. */
export const frameFinder = (scenes: readonly WorldScene[], fps: number) => (id: string, atWord: number): number => {
  const s = scenes.find(x => x.id === id);
  if (!s) throw new Error(`world: there is no scene "${id}"`);
  const word = s.words[Math.min(atWord, s.words.length - 1)];
  return s.startFrame + Math.min(s.durationFrames - 1, word ? Math.round((word.startMs / 1000) * fps) : 0);
};

export function planWorld(world: WorldSpec, scenes: readonly WorldScene[], style: StyleBible["world"], fps: number): WorldPlan {
  const last = scenes.at(-1)!;
  const durationFrames = last.startFrame + last.durationFrames;
  const frameOf = frameFinder(scenes, fps);
  const events = world.events.map(({ atWord, seconds, over, ...e }): PlannedEvent => {
    const from = frameOf(e.scene, atWord);
    return { ...e, ...(over ? { over: [over].flat() } : {}), from, to: from + Math.max(1, Math.round((seconds ?? style.seconds[e.do]) * fps)) };
  });
  const written = world.stops.map(({ atWord, side, ...s }, i): PlannedStop =>
    ({ ...s, frame: frameOf(s.scene, atWord), side: side ? (side === "left" ? -1 : 1) : i % 2 ? -1 : 1 }));
  const plan: Omit<WorldPlan, "stops"> = { place: world.place, things: world.things, events, fps, durationFrames, style, draft: world.draft ?? false };
  return { ...plan, stops: autoStops(plan, written) };
}

/** Stand-in sounds until the style has its own: on the frame something lands, breaks or sets off. */
export function worldSounds(plan: WorldPlan, lead = 0): { name: StudioSfxName; frame: number; scene: string }[] {
  const name = (e: PlannedEvent): StudioSfxName | undefined => {
    if (e.do === "drop" || e.do === "collapse") return "impact";
    if (isArrival(e.do)) return "stamp_thud";
    if (e.do === "wash-away" || e.do === "slice") return "whoosh";
    return e.do === "water" && (e.speed ?? 1) > 1 ? "riser" : undefined;
  };
  return plan.events.flatMap(e => {
    if (e.job) return contacts(e.job, (e.to - e.from) / plan.fps).map(t => ({ name: "stamp_thud" as const, frame: Math.min(plan.durationFrames - 1, Math.max(0, Math.round(e.from + t * plan.fps) - lead)), scene: e.scene }));
    const sound = name(e);
    if (!sound) return [];
    const at = e.do === "drop" || e.do === "collapse" ? e.from + (e.to - e.from) * HIT_AT : isArrival(e.do) ? e.to : e.from;
    return [{ name: sound, frame: Math.min(plan.durationFrames - 1, Math.max(0, Math.round(at) - lead)), scene: e.scene }];
  });
}
