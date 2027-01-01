/** Turns a script's `world` into frames counted from the start of the video. */
import type { StyleBible } from "../config/styleBibleTypes.js";
import type { WorldSpec } from "../script/worldSchema.js";
import { autoStops } from "../../remotion/lib/world/autoStops.js";
import type { PlannedEvent, PlannedStop, WorldPlan } from "../../remotion/lib/world/types.js";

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
  const events = world.events.map(({ atWord, seconds, over, ashore, shallows, ...e }): PlannedEvent => {
    const from = frameOf(e.scene, atWord);
    return { ...e, ...(over ? { over: [over].flat() } : {}), ...(ashore ? { ashore: frameOf(ashore.scene, ashore.atWord) } : {}), ...(shallows ? { shallows: frameOf(shallows.scene, shallows.atWord) } : {}), from, to: from + Math.max(1, Math.round((seconds ?? style.seconds[e.do]) * fps)) };
  });
  const written = world.stops.map(({ atWord, side, ...s }, i): PlannedStop =>
    ({ ...s, frame: frameOf(s.scene, atWord), side: side ? (side === "left" ? -1 : 1) : i % 2 ? -1 : 1 }));
  const things = world.things.map(({ gender: _g, age: _a, build: _b, appearance: _p, ...t }) => t);
  const plan: Omit<WorldPlan, "stops"> = { place: world.place, things, events, fps, durationFrames, style, draft: world.draft ?? false };
  return { ...plan, stops: autoStops(plan, written) };
}
