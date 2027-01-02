/** Camera stops for events the script gives none: close on the action, then its result from higher up. Pure. */
import { isArrival } from "./actions.ts";
import type { LandPlace } from "./land.ts";
import { ARRIVES, bodyOf } from "./waves.ts";
import type { PlannedEvent, PlannedStop, WorldPlan } from "./types.ts";

type Wanted = Omit<PlannedStop, "side"> & { reason: string };

/** Where a described place differs: its waters have names, and its events can be much wider than a river's. */
function wantedOnLand(place: LandPlace, e: PlannedEvent): Wanted[] | undefined {
  const stop = (frame: number, view: PlannedStop["view"], look: string, reason: string, more: Partial<PlannedStop> = {}): Wanted => ({ scene: e.scene, frame, view, look, reason, ...more });
  const wide = { ...(e.at ? { at: e.at } : {}), ...(e.radius ? { across: Math.max(4, e.radius * 2) } : {}) };
  switch (e.do) {
    case "water": { const { id } = bodyOf(place, e); return [stop(e.from, "act", id, `the ${id} changes`), stop(e.to, "result", id, `what the ${id} has become`)]; }
    case "wave": return [stop(e.from, "result", "wave", "the wave sets off", { across: 24 }), stop(e.ashore ?? e.from + Math.round((e.to - e.from) * ARRIVES), "result", "wave", "the wave arrives", { across: 24 })];
    case "rain":
    case "shake": return [stop(e.from, "result", "site", `${e.do} over the whole place`)];
    case "dig":
    case "scour":
    case "fill":
    case "lift": return [stop(e.from, "act", "site", `${e.do} close up`, wide), stop(e.to, "result", "site", "its result", wide)];
    case "arrow":
    case "gauge": return [stop(e.from, "act", "site", `${e.do} close up`, wide)];
    default: return undefined;
  }
}

function wanted(e: PlannedEvent): Wanted[] {
  const stop = (frame: number, view: PlannedStop["view"], look: string, reason: string, at?: PlannedStop["at"]): Wanted =>
    ({ scene: e.scene, frame, view, look, reason, ...(at ? { at } : {}) });
  switch (e.do) {
    case "slice": return [stop(e.from, "slice", "site", "shows below the ground")];
    case "close-slice": return [stop(e.to, "result", "site", "back outside")];
    case "daylight": return [];
    case "react": return [stop(e.from, "detail", e.thing!, `${e.thing} reacts`)];
    case "rain":
    case "water": return [stop(e.from, "act", "river", "the river changes"), stop(e.to, "result", "river", "what the river has become")];
    case "arrow":
    case "gauge":
    case "work":
    case "pump-out": return [stop(e.from, "act", e.thing ?? "bed", `${e.do} close up`, e.thing ? undefined : e.at)];
    default: {
      const look = e.thing ?? "bed";
      const at = e.thing ? undefined : e.at;
      return [
        stop(e.from, "act", look, isArrival(e.do) ? "it arrives" : `${e.do} close up`, at),
        stop(e.to, "result", look, "its result", at),
      ];
    }
  }
}

/** Written stops as they are, with others added round them, and the events there was no time to show on their own. */
export function fillStops(plan: Omit<WorldPlan, "stops">, written: readonly PlannedStop[] = []): { stops: PlannedStop[]; missed: PlannedEvent[] } {
  const gap = plan.style.min_stop_gap_s * plan.fps;
  const inOrder = [...written].sort((a, b) => a.frame - b.frame);
  const { place } = plan;
  const placeOf = (look: string, at?: PlannedStop["at"]) => at ?? plan.things.find(t => t.id === look)?.at;
  const inSite = (e: PlannedEvent) => !e.at || Math.abs(e.at[0]) <= (place.kind === "river" ? place.width : place.size[0] / 2);
  // Written near its start, or already watching the same thing or the whole site.
  const covered = (e: PlannedEvent) => {
    const now = inOrder.findLast(s => s.frame <= e.from);
    return written.some(s => s.frame >= e.from - plan.fps && s.frame <= e.to) || (now?.look === "site" && inSite(e)) || (e.thing !== undefined && now?.look === e.thing);
  };
  const stops: PlannedStop[] = [...written];
  const clash = (s: Wanted) => stops.find(o => Math.abs(o.frame - s.frame) < gap);
  const add = (s: Wanted) => { if (s.frame < plan.durationFrames && !clash(s)) stops.push({ ...s, side: 1 }); };
  const wants = (e: PlannedEvent) => (place.kind === "land" ? wantedOnLand(place, e) : undefined) ?? wanted(e);
  const missed: PlannedEvent[] = [];
  const open = plan.events.filter(e => !covered(e)).sort((a, b) => a.from - b.from);
  // Every action first, then results where there is still time for them.
  for (const e of open) for (const s of wants(e).slice(0, 1)) {
    const other = clash(s);
    const [a, b] = [placeOf(s.look, s.at), other && placeOf(other.look, other.at)];
    // Two things that act together in one spot share a stop.
    const together = other && (other.look === s.look || other.look === "site" || (a && b && Math.hypot(a[0] - b[0], a[2] - b[2]) < 4));
    if (other && !together) missed.push(e);
    add(s);
  }
  for (const e of open) for (const s of wants(e).slice(1)) add(s);
  const last = Math.max(0, ...plan.events.map(e => e.to));
  if (!stops.some(s => s.view === "reveal")) add({ scene: plan.events.at(-1)?.scene ?? "", frame: Math.min(last, plan.durationFrames - 1), view: "reveal", look: "site", reason: "the finished world" });
  stops.sort((a, b) => a.frame - b.frame);
  // Lean to the other side every other stop, so no two in a row look alike.
  return { stops: stops.map((s, i) => (s.reason ? { ...s, side: i % 2 ? -1 : 1 } : s)), missed };
}

export const autoStops = (plan: Omit<WorldPlan, "stops">, written: readonly PlannedStop[] = []): PlannedStop[] => fillStops(plan, written).stops;
