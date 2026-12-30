/** Camera stops for events the script gives none: close on the action, then its result from higher up. Pure. */
import { isArrival } from "./actions.ts";
import type { PlannedEvent, PlannedStop, WorldPlan } from "./types.ts";

type Wanted = Omit<PlannedStop, "side"> & { reason: string };

function wanted(e: PlannedEvent): Wanted[] {
  const stop = (frame: number, view: PlannedStop["view"], look: string, reason: string, at?: PlannedStop["at"]): Wanted =>
    ({ scene: e.scene, frame, view, look, reason, ...(at ? { at } : {}) });
  switch (e.do) {
    case "slice": return [stop(e.from, "slice", "site", "shows below the ground")];
    case "close-slice": return [stop(e.to, "result", "site", "back outside")];
    case "daylight": return [];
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
  const placeOf = (look: string, at?: PlannedStop["at"]) => at ?? plan.things.find(t => t.id === look)?.at;
  const inSite = (e: PlannedEvent) => !e.at || Math.abs(e.at[0]) <= plan.place.width;
  // Written near its start, or already watching the same thing or the whole site.
  const covered = (e: PlannedEvent) => {
    const now = inOrder.findLast(s => s.frame <= e.from);
    return written.some(s => s.frame >= e.from - plan.fps && s.frame <= e.to) || (now?.look === "site" && inSite(e)) || (e.thing !== undefined && now?.look === e.thing);
  };
  const stops: PlannedStop[] = [...written];
  const clash = (s: Wanted) => stops.find(o => Math.abs(o.frame - s.frame) < gap);
  const add = (s: Wanted) => { if (s.frame < plan.durationFrames && !clash(s)) stops.push({ ...s, side: 1 }); };
  const missed: PlannedEvent[] = [];
  const open = plan.events.filter(e => !covered(e)).sort((a, b) => a.from - b.from);
  // Every action first, then results where there is still time for them.
  for (const e of open) for (const s of wanted(e).slice(0, 1)) {
    const other = clash(s);
    const [a, b] = [placeOf(s.look, s.at), other && placeOf(other.look, other.at)];
    // Two things that act together in one spot share a stop.
    const together = other && (other.look === s.look || other.look === "site" || (a && b && Math.hypot(a[0] - b[0], a[2] - b[2]) < 4));
    if (other && !together) missed.push(e);
    add(s);
  }
  for (const e of open) for (const s of wanted(e).slice(1)) add(s);
  const last = Math.max(0, ...plan.events.map(e => e.to));
  if (!stops.some(s => s.view === "reveal")) add({ scene: plan.events.at(-1)?.scene ?? "", frame: Math.min(last, plan.durationFrames - 1), view: "reveal", look: "site", reason: "the finished world" });
  stops.sort((a, b) => a.frame - b.frame);
  // Lean to the other side every other stop, so no two in a row look alike.
  return { stops: stops.map((s, i) => (s.reason ? { ...s, side: i % 2 ? -1 : 1 } : s)), missed };
}

export const autoStops = (plan: Omit<WorldPlan, "stops">, written: readonly PlannedStop[] = []): PlannedStop[] => fillStops(plan, written).stops;
