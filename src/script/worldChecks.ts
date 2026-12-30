/** `validate` rules for a script's `world`: what cannot happen, and what would be dull to watch. */
import type { StyleBible } from "../config/styleBibleTypes.js";
import type { ScriptJson } from "./scriptJson.js";
import { ON_A_THING, WORLD_LOOKS, isArrival } from "../../remotion/lib/world/actions.js";
import type { Lens } from "../../remotion/lib/model/aim.js";
import { pathHits } from "../../remotion/lib/world/path.js";
import { worldClear } from "../../remotion/lib/world/views.js";
import type { WorldPlan } from "../../remotion/lib/world/types.js";
import { fillStops } from "../../remotion/lib/world/autoStops.js";
import { frameFinder, planWorld, type WorldScene } from "../render/planWorld.js";

type Script = Pick<ScriptJson, "world" | "scenes" | "format" | "ending" | "overlays">;

/** Kinds drawn sagging or cracked. */
const BENDS: ReadonlySet<string> = new Set(["log", "beam", "deck", "girder"]);

const wordsOf = (narration: string): string[] => narration.replace(/\[[^\]]+\]/g, " ").trim().split(/\s+/).filter(Boolean);

/** The world timed by reading speed, for checks made before there is a voice. */
function estimateScenes(d: Script, bible: StyleBible, fps: number): WorldScene[] {
  const [lo, hi] = bible.pacing.words_per_second;
  const step = 1000 / ((lo + hi) / 2);
  let startFrame = 0;
  return d.scenes.map((s): WorldScene => {
    const words = wordsOf(s.narration).map((_, i) => ({ startMs: i * step }));
    const scene = { id: s.id, startFrame, durationFrames: Math.max(1, Math.ceil(((words.length * step) / 1000 + 0.25) * fps)), words };
    startFrame += scene.durationFrames;
    return scene;
  });
}
export const estimateWorld = (d: Script, bible: StyleBible, fps = 30): WorldPlan => planWorld(d.world!, estimateScenes(d, bible, fps), bible.world, fps);

/** The lens, with the part of the frame that captions and app buttons leave free. */
export function worldLens(bible: StyleBible): Lens {
  return { fovDeg: bible.world.lens_fov_deg, aspect: bible.canvas.width / bible.canvas.height, clear: worldClear(bible) };
}

export function worldErrors(d: Script, bible: StyleBible): string[] {
  const w = d.world;
  if (!w) return [];
  const errs: string[] = [];
  if (d.format === "landscape-16x9") errs.push("world: living worlds are for 9:16 videos only");
  if (d.overlays === "full") errs.push('world: a living world shows only captions; remove overlays "full"');
  if (d.ending !== "payoff") errs.push('world: a living world ends on its last picture; set "ending": "payoff"');
  for (const s of d.scenes) {
    if (s.role === "outro" || s.role === "shoutout") errs.push(`scene ${s.id}: a living world has no ${s.role} scene`);
    for (const k of ["scene3d", "geoMap", "transition", "continuesShot"] as const)
      if (s[k]) errs.push(`scene ${s.id}: remove \`${k}\`; the world is the picture for every scene`);
  }
  const ids = w.things.map(t => t.id);
  const known = `known things: ${ids.join(", ") || "none"}`;
  ids.forEach((x, i) => {
    if (ids.indexOf(x) !== i) errs.push(`world: two things are called "${x}"`);
    if ((WORLD_LOOKS as readonly string[]).includes(x)) errs.push(`world: "${x}" is the name of a place; call the thing something else`);
  });
  const wordCount = new Map(d.scenes.map(s => [s.id, wordsOf(s.narration).length]));
  const when = (label: string, at: { scene: string; atWord: number }) => {
    const n = wordCount.get(at.scene);
    if (n === undefined) errs.push(`${label}: there is no scene "${at.scene}"; scenes: ${[...wordCount.keys()].join(", ")}`);
    else if (at.atWord >= n) errs.push(`${label}: scene ${at.scene} has ${n} words, so there is no word ${at.atWord} (the first is 0)`);
  };
  const label = (i: number) => { const e = w.events[i]!; return `world event ${i + 1} (${e.do}${e.thing ? ` ${e.thing}` : ""}, scene ${e.scene})`; };
  w.events.forEach((e, i) => {
    when(label(i), e);
    for (const x of [e.thing, e.over].flat()) if (x !== undefined && !ids.includes(x)) errs.push(`${label(i)}: there is no "${x}"; ${known}`);
    if (e.do === "pump-out" && w.things.find(t => t.id === e.thing)?.kind !== "wall-box" && ids.includes(e.thing!)) errs.push(`${label(i)}: only a wall-box can be pumped out`);
    const made = w.things.find(t => t.id === e.thing);
    if ((e.do === "bend" || e.do === "crack") && made && (!BENDS.has(made.kind) || made.size[1] > made.size[0])) errs.push(`${label(i)}: a ${made.kind} cannot ${e.do}; only a long flat ${[...BENDS].join(", ")} can`);
  });
  w.stops.forEach((s, i) => {
    when(`world stop ${i + 1}`, s);
    if (!ids.includes(s.look) && !(WORLD_LOOKS as readonly string[]).includes(s.look)) errs.push(`world stop ${i + 1}: cannot look at "${s.look}"; use ${WORLD_LOOKS.join(", ")}, or a thing (${known})`);
  });
  const cuts = w.stops.filter(s => s.cut).length;
  if (cuts > bible.world.max_cuts) errs.push(`world: ${cuts} stops are cuts; at most ${bible.world.max_cuts}`);
  if (errs.length) return errs;

  const plan = estimateWorld(d, bible);
  const state = new Map(w.things.map(t => [t.id, t.standing ? "here" : "not arrived"] as const));
  const status = new Map<string, "here" | "not arrived" | "gone" | "broken">(state);
  /** When each arrival is over, and who is on what: everyone while crossing, then whoever stopped on it. */
  const ready = new Map<string, number>();
  const riders = new Map<string, { over: string[]; until: number; x: number }>();
  const holes: { x: number; z: number; radius: number }[] = [];
  const goes = (id: string, frame: number) => plan.events.some(o => o.thing === id && o.from === frame && ["collapse", "wash-away", "remove"].includes(o.do));
  const early = (id: string, frame: number) => status.get(id) === "here" && frame < (ready.get(id) ?? 0);
  plan.events.map((e, i) => ({ e, i })).sort((a, b) => a.e.from - b.e.from || a.i - b.i).forEach(({ e, i }) => {
    if (e.do === "dig" || e.do === "scour") holes.push({ x: e.at![0], z: e.at![2], radius: e.radius ?? 3 });
    if (e.do === "fill" && !holes.some(h => Math.hypot(h.x - e.at![0], h.z - e.at![2]) < h.radius)) errs.push(`${label(i)}: there is no hole there to fill`);
    const now = e.thing ? status.get(e.thing)! : undefined;
    if (isArrival(e.do)) {
      if (now === "here" || now === "broken") errs.push(`${label(i)}: "${e.thing}" is already there; remove it first`);
      status.set(e.thing!, "here");
      ready.set(e.thing!, e.to);
      riders.delete(e.thing!);
      return;
    }
    if (ON_A_THING.has(e.do) && (now === "not arrived" || now === "gone")) errs.push(`${label(i)}: "${e.thing}" ${now === "gone" ? "is gone by then" : "has not arrived yet"}`);
    for (const x of [e.thing, ...(e.over ?? [])])
      if (x !== undefined && early(x, e.from)) errs.push(`${label(i)}: "${x}" is still arriving; start later or shorten its arrival`);
    if (["collapse", "wash-away", "remove"].includes(e.do))
      for (const [id, r] of riders) {
        const deck = plan.things.find(t => t.id === e.thing)!;
        const on = r.over.includes(deck.id) && (e.from < r.until || Math.abs(r.x - deck.at[0]) < deck.size[0] / 2);
        if (on && status.get(id) === "here" && !goes(id, e.from)) errs.push(`${label(i)}: "${id}" is still on it; move "${id}" off first, or make it fall on the same word`);
      }
    if (e.do === "cross") riders.set(e.thing!, { over: e.over ?? [], until: e.to, x: e.end![0] });
    if (now === "broken" && !["wash-away", "remove", "collapse"].includes(e.do)) errs.push(`${label(i)}: "${e.thing}" is broken by then`);
    for (const x of e.over ?? [])
      if (status.get(x) !== "here") errs.push(`${label(i)}: "${e.thing}" crosses "${x}", which ${{ "not arrived": "has not arrived yet", gone: "is gone by then", broken: "is broken by then", here: "" }[status.get(x)!]}`);
    if (e.do === "collapse") status.set(e.thing!, "broken");
    if (e.do === "remove" || e.do === "wash-away") status.set(e.thing!, "gone");
  });
  const [quick] = bible.world.travel_s;
  const at = frameFinder(estimateScenes(d, bible, plan.fps), plan.fps);
  const placed = w.stops.map((s, i) => ({ i, cut: s.cut, frame: at(s.scene, s.atWord) })).sort((a, b) => a.frame - b.frame);
  placed.forEach((s, k) => {
    const before = placed[k - 1];
    if (before && !s.cut && (s.frame - before.frame) / plan.fps < quick) errs.push(`world stops ${before.i + 1} and ${s.i + 1} are ${((s.frame - before.frame) / plan.fps).toFixed(1)} s apart; the camera needs at least ${quick} s`);
  });
  if (!errs.length)
    for (const h of pathHits(plan, worldLens(bible))) errs.push(`world: after the stop on "${h.stop.look}" (${h.stop.view}, scene ${h.stop.scene}) the camera passes through "${h.thing}"; move the stop or change its view or side`);
  return errs;
}

export function worldWarnings(d: Script, bible: StyleBible): string[] {
  const w = d.world;
  if (!w || worldErrors(d, bible).length) return [];
  const out: string[] = [];
  for (const s of d.scenes) if (!w.events.some(e => e.scene === s.id)) out.push(`scene ${s.id}: nothing in the world changes while this is said`);
  for (const t of w.things) if (!t.standing && !w.events.some(e => e.thing === t.id && isArrival(e.do))) out.push(`world: "${t.id}" never arrives, so it is never seen`);
  const plan = estimateWorld(d, bible);
  for (const e of fillStops(plan, plan.stops.filter(s => !s.reason)).missed)
    out.push(`scene ${e.scene}: ${e.do}${e.thing ? ` ${e.thing}` : ""} at ${(e.from / plan.fps).toFixed(1)} s has no camera stop, as another is too close; write a stop that shows both`);
  const spans = plan.events.map(e => [e.from, Math.min(e.to, plan.durationFrames)] as const).sort((a, b) => a[0] - b[0]);
  let busy = 0;
  for (const [from, to] of [...spans, [plan.durationFrames, plan.durationFrames] as const]) {
    const still = (from - busy) / plan.fps;
    if (still > bible.world.max_still_s) out.push(`world: nothing changes for ${still.toFixed(1)} s from ${(busy / plan.fps).toFixed(1)} s (at most ${bible.world.max_still_s} s)`);
    busy = Math.max(busy, to);
  }
  return out;
}

/** One line for each camera stop the planner chose. */
export function chosenStops(d: Script, bible: StyleBible): string[] {
  if (!d.world || worldErrors(d, bible).length) return [];
  const plan = estimateWorld(d, bible);
  return plan.stops.filter(s => s.reason).map(s => `world camera: ${(s.frame / plan.fps).toFixed(1)} s, scene ${s.scene}, ${s.view} of ${s.at ? `[${s.at.join(", ")}]` : s.look} (${s.reason})`);
}
