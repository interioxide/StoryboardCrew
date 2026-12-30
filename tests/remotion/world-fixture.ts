import { DEFAULT_STYLE_BIBLE } from "../../remotion/lib/styleBible.js";
import type { PlannedEvent, PlannedStop, ThingPlan, WorldPlan } from "../../remotion/lib/world/types.js";

export const RIVER = { kind: "river", width: 14, depth: 3, soil: 5 } as const;
export const THINGS: ThingPlan[] = [
  { id: "log", kind: "log", size: [18, 0.6, 0.6], at: [0, 0, 0] },
  { id: "cart", kind: "cart", size: [2.4, 1.6, 1.4], at: [-14, 0, 0], standing: true },
  { id: "pier", kind: "pier", size: [1.5, 4, 3], at: [0, -3, 0] },
  { id: "box", kind: "wall-box", size: [6, 5, 6], at: [0, -4, 0] },
];
export const ev = (e: Partial<PlannedEvent> & Pick<PlannedEvent, "do" | "from" | "to">): PlannedEvent => ({ scene: "s1", ...e });
export const stop = (s: Partial<PlannedStop> & Pick<PlannedStop, "frame" | "look" | "view">): PlannedStop => ({ scene: "s1", side: 1, ...s });
export const world = (events: PlannedEvent[], stops: PlannedStop[] = [], things = THINGS): WorldPlan => ({
  place: RIVER, things, events, stops, fps: 30, durationFrames: 900, style: DEFAULT_STYLE_BIBLE.world, blockout: true,
});
export const LENS = { fovDeg: 50, aspect: 9 / 16, clear: { left: 0.05, right: 0.86, top: 0.12, bottom: 0.58 } };
