/** Where the camera stands for each stop of a living world. Pure. */
import type { StyleBible } from "../../../src/config/styleBibleTypes.js";
import { aimAt, type Clear, type Lens, type Pose } from "../model/aim.ts";
import { groundAt, rockTop, usualWater } from "./terrain.ts";
import type { P3, PlannedStop, WorldPlan, WorldState } from "./types.ts";

/** What a stop shows: its middle and half its width and height. */
export function subject(plan: WorldPlan, stop: PlannedStop, now: WorldState): { at: P3; half: [number, number] } {
  const { place } = plan;
  const water = usualWater(place);
  const thing = plan.things.find(t => t.id === stop.look);
  const live = now.things.find(t => t.id === stop.look);
  // Follow what travels, and stay where it was last seen; anything else is framed where it comes to rest.
  const rest = thing && (live?.travelled ? live.at : now.left[thing.id] ?? thing.at);
  if (stop.view === "slice") {
    const [low, high] = [rockTop(place) - 1.5, 3.5];
    return { at: [stop.at?.[0] ?? rest?.[0] ?? 0, (low + high) / 2, 0], half: [place.width * 0.55, (high - low) / 2] };
  }
  if (stop.at) return { at: stop.at, half: [2, 1.5] };
  if (thing && rest) {
    return { at: [rest[0], rest[1] + thing.size[1] / 2, rest[2]], half: [Math.max(thing.size[0], thing.size[2]) / 2, Math.max(1, thing.size[1] / 2)] };
  }
  if (stop.look === "bed") return { at: [0, groundAt(place, now.pits, 0, 0) + 0.5, 0], half: [place.width * 0.3, 1.5] };
  if (stop.look === "river") return { at: [0, water, 0], half: [place.width * 0.5, 1.5] };
  return { at: [0, 1, 0], half: [place.width * 0.8, 4] };
}

export function stopPose(plan: WorldPlan, stop: PlannedStop, lens: Lens, now: WorldState): Pose {
  const v = plan.style.views[stop.view];
  const { at, half } = subject(plan, stop, now);
  // A close view of something long shows the part where things happen, not all of it.
  const room = (n: number) => Math.min(n, v.most_m) * v.room;
  return aimAt({ at, half: [Math.max(v.least_m, room(half[0])), Math.max(v.least_m * 0.6, room(half[1]))] },
    { azimuth: v.azimuth * stop.side, elevation: v.elevation }, lens, () => -Infinity);
}

/** The part of a 9:16 frame that captions and app buttons leave free. */
export function worldClear(bible: StyleBible): Clear {
  const { width } = bible.canvas;
  return {
    left: Math.max(40 / width, bible.safe_zones.left ?? 0), right: 1 - bible.safe_zones.right,
    top: bible.safe_zones.top, bottom: bible.captions.position_y_pct - 0.045,
  };
}

/** The frame a thumbnail is drawn from: the last wide view once the camera is there, or the end. */
export const heroFrame = (plan: WorldPlan): number =>
  Math.min(plan.durationFrames - 1, plan.stops.findLast(s => s.view === "reveal")?.frame ?? plan.durationFrames - 1);
