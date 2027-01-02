/** `validate` rules for a described place: its names, what its water and ground can do, and that nothing hangs in the air or drowns. */
import type { WorldSpec } from "./worldSchema.js";
import { isArrival, LAND_LOOKS, WORLD_LOOKS } from "../../remotion/lib/world/actions.js";
import { worldAt } from "../../remotion/lib/world/state.js";
import { groundAt } from "../../remotion/lib/world/terrain.js";
import { bodyOf, runOf, surfaceAt } from "../../remotion/lib/world/waves.js";
import type { P3, PlannedEvent, ThingPlan, WorldPlan, WorldState } from "../../remotion/lib/world/types.js";

const m = (n: number) => `${n.toFixed(1)} m`;
/** Names a stop can look at besides things. */
export const looksOf = (w: WorldSpec): string[] =>
  w.place.kind === "river" ? [...WORLD_LOOKS] : [...LAND_LOOKS.filter(l => l !== "wave" || w.events.some(e => e.do === "wave")), ...w.place.forms.map(f => f.id), ...w.place.water.map(b => b.id)];

/** Names and fields, before anything is timed. */
export function placeErrors(w: WorldSpec, label: (i: number) => string): string[] {
  const errs: string[] = [];
  const { place } = w;
  if (place.kind === "river") {
    w.events.forEach((e, i) => {
      if (e.do === "lift" || e.do === "wave") errs.push(`${label(i)}: a river cannot ${e.do === "lift" ? "lift its ground" : "have a wave"}; describe the place instead ("kind": "land")`);
      if (e.water !== undefined) errs.push(`${label(i)}: a river has one water; leave out \`water\``);
    });
    return errs;
  }
  const own = [...place.forms, ...place.water].map(x => x.id), things = w.things.map(t => t.id);
  own.forEach((x, i) => {
    if (own.indexOf(x) !== i) errs.push(`world place: two parts are called "${x}"`);
    if (things.includes(x)) errs.push(`world place: "${x}" is also the name of a thing; call one of them something else`);
    if ((LAND_LOOKS as readonly string[]).includes(x)) errs.push(`world place: "${x}" already means something to the camera; call it something else`);
  });
  for (const f of place.forms) {
    if ((f.kind === "channel" || f.kind === "basin") && f.height >= 0) errs.push(`world place: "${f.id}" is a ${f.kind}, which goes down; give it a negative height`);
    if ((f.kind === "hill" || f.kind === "ridge") && f.height <= 0) errs.push(`world place: "${f.id}" is a ${f.kind}, which goes up; give it a positive height`);
  }
  const waters = place.water.map(b => b.id);
  w.events.forEach((e, i) => {
    if (e.do !== "water" && e.do !== "wave") return;
    if (!waters.length) errs.push(`${label(i)}: this place has no water`);
    else if (e.water === undefined && waters.length > 1) errs.push(`${label(i)}: say which \`water\`: ${waters.join(", ")}`);
    else if (e.water !== undefined && !waters.includes(e.water)) errs.push(`${label(i)}: there is no water "${e.water}"; there is ${waters.join(", ")}`);
    else if (e.do === "wave") {
      const body = place.water.find(b => b.id === (e.water ?? waters[0]))!;
      const ground = groundAt(place, [], e.at![0], e.at![2]);
      if (ground > body.level - 0.5) errs.push(`${label(i)}: a wave starts in water, but the ground there is at ${m(ground)} and the ${body.id} at ${m(body.level)}`);
    }
  });
  return errs;
}

const corners = (t: Pick<ThingPlan, "size">, at: P3): [number, number][] =>
  [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [at[0] + (a! * t.size[0]) / 2, at[2] + (b! * t.size[2]) / 2]);
/** The most that may be left open under something that stands. */
const GAP = 0.35;

/** What holds a thing up at this moment; nothing if it hangs in the air. */
function held(plan: WorldPlan, s: WorldState, t: ThingPlan, at: P3): boolean {
  const grounds = corners(t, at).map(([x, z]) => groundAt(plan.place, s.pits, x, z));
  if (at[1] - Math.max(...grounds) <= GAP) return true;
  return s.things.some(o => o.id !== t.id && !o.pieces && Math.abs(o.at[0] - at[0]) < (o.size[0] + t.size[0]) / 2 && Math.abs(o.at[2] - at[2]) < (o.size[2] + t.size[2]) / 2
    && at[1] - (o.at[1] + o.size[1]) <= GAP && at[1] >= o.at[1] - GAP);
}

/** Where a wave's water stops, going the way it goes from a spot: metres until the ground stays dry. */
function dryAfter(plan: WorldPlan, e: PlannedEvent, x: number, z: number): number | undefined {
  if (plan.place.kind !== "land") return undefined;
  const { way } = runOf(plan.place, e);
  for (let d = 1; d <= 120; d++) {
    const [px, pz] = [x + way[0] * d, z + way[1] * d];
    let wet = false;
    for (let f = e.from; f <= e.to && !wet; f += 6) { const s = worldAt(plan, f); wet = surfaceAt(plan, s, px, pz) > groundAt(plan.place, s.pits, px, pz) + 0.05; }
    if (!wet) return d;
  }
  return undefined;
}

/** What goes wrong once the events have their frames. */
export function landErrors(plan: WorldPlan, label: (i: number) => string): string[] {
  const { place } = plan;
  if (place.kind !== "land") return [];
  const errs: string[] = [];
  const carried = new Set(plan.events.map(e => e.carry));
  const check = (t: ThingPlan, at: P3, frame: number, name: string) => {
    const s = worldAt(plan, frame), ground = groundAt(place, s.pits, at[0], at[2]), level = surfaceAt(plan, s, at[0], at[2]);
    if (t.kind === "boat") { if (level < ground - 0.05 && Math.abs(at[1] - ground) > 3) errs.push(`${name}: the boat "${t.id}" has neither water nor ground near ${m(at[1])}; the ground there is at ${m(ground)}`); return; }
    if (!held(plan, s, t, at)) errs.push(`${name}: "${t.id}" hangs in the air at ${m(at[1])}; the ground there is at ${m(ground)}`);
    else if (at[1] + t.size[1] < ground) errs.push(`${name}: "${t.id}" is buried; its top is at ${m(at[1] + t.size[1])} and the ground there at ${m(ground)}`);
  };
  for (const t of plan.things) if (t.standing) check(t, t.from ?? t.at, 0, "world");
  plan.events.forEach((e, i) => {
    const t = plan.things.find(x => x.id === e.thing);
    if (t && isArrival(e.do) && !carried.has(t.id)) check(t, t.at, Math.min(e.to, plan.durationFrames - 1), label(i));
  });
  // People are never where the water comes.
  for (const t of plan.things.filter(x => x.kind === "person")) for (let f = 0; f < plan.durationFrames; f += 5) {
    const s = worldAt(plan, f), now = s.things.find(x => x.id === t.id);
    if (!now || surfaceAt(plan, s, now.at[0], now.at[2]) < now.at[1] + 0.25) continue;
    const e = plan.events.findLast(o => o.do === "wave" && o.from <= f && f < o.to) ?? plan.events.findLast(o => o.do === "water" && o.from <= f);
    if (!e) { errs.push(`world: "${t.id}" stands in ${bodyOf(place, {}).id} water at ${(f / plan.fps).toFixed(1)} s; people stay on dry ground`); break; }
    const far = e.do === "wave" ? dryAfter(plan, e, now.at[0], now.at[2]) : undefined;
    errs.push(`${label(plan.events.indexOf(e))}: it reaches "${t.id}" at x ${now.at[0].toFixed(1)}, z ${now.at[2].toFixed(1)}; people are never hurt, so move them first${far === undefined ? " to higher ground" : ` at least ${far} m further that way, where the water stops`}`);
    break;
  }
  return errs;
}
