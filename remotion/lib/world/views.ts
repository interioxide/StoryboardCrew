/** Where the camera stands for each stop of a living world. Pure. */
import type { StyleBible } from "../../../src/config/styleBibleTypes.js";
import type { RenderPlan } from "../../../src/render/types.js";
import { aimAt, type Clear, type Lens, type Pose } from "../model/aim.ts";
import { layerEnds, type LandPlace } from "./land.ts";
import { groundAt, rockTop, usualWater } from "./terrain.ts";
import { bodyHeight, surfaceAt, waveNow } from "./waves.ts";
import type { P3, PlannedStop, WorldPlan, WorldState } from "./types.ts";

type Subject = { at: P3; half: [number, number] };
/** A share of a described place's width that its own wide views show. */
const SITE = 0.3;

/** Where to look for a landform, a water, the wave or the whole of a described place. */
function landSubject(plan: WorldPlan, place: LandPlace, stop: PlannedStop, now: WorldState): Subject {
  const top = (x: number, z: number) => Math.max(groundAt(place, now.pits, x, z), surfaceAt(plan, now, x, z));
  if (stop.view === "slice") {
    const x = stop.at?.[0] ?? plan.things.find(t => t.id === stop.look)?.at[0] ?? place.forms.find(f => f.id === stop.look)?.at[0] ?? 0;
    const wide = (stop.across ?? place.size[0] * SITE) / 2;
    const xs = Array.from({ length: 21 }, (_, i) => x + wide * (i / 10 - 1));
    const under = layerEnds(place).reduce((d, l) => (Number.isFinite(l.to) ? l.to : d), 0) + 2;
    const [low, high] = [Math.min(...xs.map(n => groundAt(place, now.pits, n, 0))) - under, Math.max(...xs.map(n => top(n, 0))) + 2];
    return { at: [x, (low + high) / 2, 0], half: [wide, (high - low) / 2] };
  }
  if (stop.at) return { at: stop.at, half: [2, 1.5] };
  const form = place.forms.find(f => f.id === stop.look);
  if (form) {
    const [x, z] = form.at;
    return { at: [x, top(x, z), z], half: [Math.max(...form.size) / 2, Math.max(1.5, Math.abs(form.height) / 2)] };
  }
  if (stop.look === "wave") {
    // Follow the crest while it runs, and stay where it ended.
    const e = plan.events.filter(o => o.do === "wave").sort((a, b) => a.from - b.from).reduce((a, b) => (b.from <= stop.frame + plan.fps ? b : a));
    const live = now.waves.at(-1) ?? { ...waveNow(place, e, 1), show: 0 };
    const [x, z] = [live.from[0] + live.way[0] * live.crest, live.from[1] + live.way[1] * live.crest];
    return { at: [x, top(x, z) - live.height * 0.2, z], half: [6, Math.max(1.5, live.height / 2)] };
  }
  const body = place.water.find(w => w.id === stop.look);
  if (body) {
    // The middle of what is under water along the line of the slice.
    const wet = Array.from({ length: 81 }, (_, i) => place.size[0] * (i / 80 - 0.5)).filter(x => groundAt(place, now.pits, x, 0) < body.level);
    const [x, z] = body.area?.at ?? [wet.length ? (wet[0]! + wet.at(-1)!) / 2 : 0, 0];
    return { at: [x, bodyHeight(plan, now, body.id, x, z), z], half: [Math.min(place.size[0] * SITE, (body.area?.size[0] ?? place.size[0]) / 2), 2] };
  }
  return { at: [0, top(0, 0), 0], half: [place.size[0] * SITE, 4] };
}

/** What a stop shows: its middle and half its width and height. */
export function subject(plan: WorldPlan, stop: PlannedStop, now: WorldState): Subject {
  const { place } = plan;
  const thing = plan.things.find(t => t.id === stop.look);
  const live = now.things.find(t => t.id === stop.look);
  // Follow what travels, and stay where it was last seen; anything else is framed where it comes to rest.
  const rest = thing && (live?.travelled ? live.at : now.left[thing.id] ?? thing.at);
  if (place.kind === "land" && (!thing || stop.at || stop.view === "slice")) return landSubject(plan, place, stop, now);
  if (place.kind === "river" && stop.view === "slice") {
    const [low, high] = [rockTop(place) - 1.5, 3.5];
    return { at: [stop.at?.[0] ?? rest?.[0] ?? 0, (low + high) / 2, 0], half: [place.width * 0.55, (high - low) / 2] };
  }
  if (stop.at) return { at: stop.at, half: [2, 1.5] };
  if (thing && rest) {
    return { at: [rest[0], rest[1] + thing.size[1] / 2, rest[2]], half: [Math.max(thing.size[0], thing.size[2]) / 2, Math.max(1, thing.size[1] / 2)] };
  }
  if (place.kind === "land") return landSubject(plan, place, stop, now);
  if (stop.look === "bed") return { at: [0, groundAt(place, now.pits, 0, 0) + 0.5, 0], half: [place.width * 0.3, 1.5] };
  if (stop.look === "river") return { at: [0, usualWater(place), 0], half: [place.width * 0.5, 1.5] };
  return { at: [0, 1, 0], half: [place.width * 0.8, 4] };
}

export function stopPose(plan: WorldPlan, stop: PlannedStop, lens: Lens, now: WorldState): Pose {
  const v = plan.style.views[stop.view];
  const { at, half } = subject(plan, stop, now);
  // A subject that filled a wide frame from side to side would bring the camera so close that nothing around it shows.
  const wide = Math.max(1, lens.aspect);
  // A close view of something long shows the part where things happen, not all of it.
  if (stop.across !== undefined) return aimAt({ at, half: [(stop.across / 2) * wide, Math.min(half[1] * v.room, stop.across / 2)] }, { azimuth: v.azimuth * stop.side, elevation: v.elevation }, lens, () => -Infinity);
  const room = (n: number) => Math.min(n, v.most_m) * v.room;
  return aimAt({ at, half: [Math.max(v.least_m, room(half[0])) * wide, Math.max(v.least_m * 0.6, room(half[1]))] },
    { azimuth: v.azimuth * stop.side, elevation: v.elevation }, lens, () => -Infinity);
}

/** The part of the frame that captions and app buttons leave free. A wide frame has it in its layout; without one the frame is 9:16. */
export function worldClear(bible: StyleBible, frame?: Pick<RenderPlan, "layout" | "width" | "height">): Clear {
  if (frame?.layout?.orientation === "landscape") {
    const { left, top, width: wide, height: tall } = frame.layout.content;
    return { left: left / frame.width, right: (left + wide) / frame.width, top: top / frame.height, bottom: (top + tall) / frame.height };
  }
  const { width } = bible.canvas;
  return {
    left: Math.max(40 / width, bible.safe_zones.left ?? 0), right: 1 - bible.safe_zones.right,
    top: bible.safe_zones.top, bottom: bible.captions.position_y_pct - 0.045,
  };
}
