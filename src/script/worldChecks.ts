/** `validate` rules for a script's `world`: what cannot happen, and what would be dull to watch. */
import type { StyleBible } from "../config/styleBibleTypes.js";
import type { ScriptJson, VideoFormat } from "./scriptJson.js";
import { frameFor } from "../render/format.js";
import { layoutFor } from "../render/layout.js";
import { contacts, jobPose, LEAST_S, REACH } from "../../remotion/lib/world/jobs.js";
import { bendTo, HEIGHT } from "../../remotion/lib/world/limbs.js";
import { REACT_S, RESUME_S } from "../../remotion/lib/world/react.js";
import { PICK_S, seenBy, walkSeconds } from "../../remotion/lib/world/people.js";
import { worldAt } from "../../remotion/lib/world/state.js";
import { periodErrors } from "./wardrobeRules.js";
import { storyYear } from "../people/crew.js";
import { yearToEra } from "./era.js";
import { landErrors, looksOf, placeErrors } from "./landChecks.js";
import { FAILURES, ON_A_THING, WORLD_LOOKS, isArrival } from "../../remotion/lib/world/actions.js";
import type { Lens } from "../../remotion/lib/model/aim.js";
import { pathHits } from "../../remotion/lib/world/path.js";
import { worldClear } from "../../remotion/lib/world/views.js";
import type { P3, PlannedEvent, ThingState, WorldPlan } from "../../remotion/lib/world/types.js";
import { fillStops } from "../../remotion/lib/world/autoStops.js";
import { frameFinder, planWorld, type WorldScene } from "../render/planWorld.js";

type Script = Pick<ScriptJson, "world" | "scenes" | "format" | "ending" | "overlays"> & Partial<Pick<ScriptJson, "characterStyle" | "topic">>;

/** How close to the start of an event a cut has to be, in seconds. */
const CUT_NEAR_S = 1;
const SENTENCE_END = /[.!?…]["'”’)*]*$/;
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
export function worldLens(bible: StyleBible, format: VideoFormat = "short-9x16"): Lens {
  const { width, height } = format === "short-9x16" ? bible.canvas : frameFor(format);
  return { fovDeg: bible.world.lens_fov_deg, aspect: width / height, clear: worldClear(bible, { layout: layoutFor(format, bible), width, height }) };
}

/** What a person cannot do at this point of the video. */
function peopleErrors(plan: WorldPlan, e: PlannedEvent, touched: ReadonlySet<string>): string[] {
  const who = plan.things.find(t => t.id === e.thing), fps = plan.fps;
  if (who?.kind === "person" && e.do === "react") {
    const during = (kind: string) => plan.events.find(o => o !== e && o.thing === e.thing && o.do === kind && o.from < e.to && e.from < o.to);
    if (during("cross")) return [`"${e.thing}" is walking then; people react only while they stand or work, so end the walk before it or start the walk after it`];
    if (during("react")) return [`"${e.thing}" is already reacting then; start later or shorten the first`];
    const job = during("work");
    if (job && job.from > e.from) return [`"${e.thing}" starts a job while reacting; start the job ${((e.to - job.from) / fps).toFixed(1)} s later`];
    if (job && (job.to - e.to) / fps < RESUME_S) return [`the job of "${e.thing}" must go on for at least ${RESUME_S} s after the reaction, so that no tool vanishes from their hands; make the job ${(RESUME_S - (job.to - e.to) / fps).toFixed(1)} s longer, or end it before`];
    return [];
  }
  if (who?.kind !== "person" || (e.do !== "work" && e.do !== "cross")) return [];
  const other = e.do === "work" ? "cross" : "work";
  if (plan.events.some(o => o.thing === e.thing && o.do === other && o.from <= e.from && e.from < o.to))
    return [e.do === "work" ? `"${e.thing}" is still walking then; start later` : `"${e.thing}" is still at work then; start later`];
  const t = worldAt(plan, e.from).things.find(x => x.id === e.thing);
  if (!t) return [];
  const scale = who.size[1] / HEIGHT;
  const m = (n: number) => `${n.toFixed(1)} m`;
  if (e.job === "dig" || e.job === "hammer") {
    const { near, far, low, high } = REACH[e.job];
    const away = Math.hypot(e.at![0] - t.at[0], e.at![2] - t.at[2]), up = e.at![1] - t.at[1];
    if (away < near * scale - 0.005 || away > far * scale + 0.005) return [`the spot is ${m(away)} from "${e.thing}"; to ${e.job} it must be ${m(near * scale)} to ${m(far * scale)} away`];
    if (up < low * scale - 0.005 || up > high * scale + 0.005) return [`the spot is ${m(up)} above the feet of "${e.thing}"; to ${e.job} it must be ${m(low * scale)} to ${m(high * scale)}`];
    const seconds = (e.to - e.from) / plan.fps;
    const seen = [away / scale, up / scale, 0] as const;
    if (contacts(e.job, seconds).some(s => !jobPose(e.job!, s, seconds, [...seen]).reaches)) return [`"${e.thing}" cannot reach that spot; move it a little closer`];
  }
  if (!e.carry) return [];
  const load = plan.things.find(x => x.id === e.carry)!;
  if (touched.has(load.id)) return [`"${load.id}" is already used before it is carried`];
  if ((e.to - e.from) / plan.fps < 2 * PICK_S + 0.5) return [`picking up, walking and setting down need at least ${(2 * PICK_S + 0.5).toFixed(1)} s`];
  const [dx, dz] = [e.end![0] - t.at[0], e.end![2] - t.at[2]];
  const heading = Math.atan2(-dz, dx);
  const span = (a: number, b: number) => Math.abs(a) * load.size[0] + Math.abs(b) * load.size[2];
  const [deep, wide] = [span(Math.cos(heading), Math.sin(heading)), span(Math.sin(heading), Math.cos(heading))];
  if (deep > 0.61 || load.size[1] > 0.61 || wide > 2.41) return [`"${load.id}" is too large to carry: at most 2.4 m across the way they walk, and 0.6 m deep and high`];
  const end: ThingState = { ...t, at: [e.end![0], e.over ? t.at[1] : e.end![1], e.end![2]] };
  for (const [spot, stands, words] of [[load.from!, t, "lies"], [load.at, end, "is set down"]] as const) {
    const [ahead, up, side] = seenBy({ ...stands, facing: heading }, spot);
    const middle = up + load.size[1] / 2 / scale;
    const grips: [P3, P3] = [[ahead, middle, 0.2], [ahead, middle, -0.2]];
    if (ahead < 0.35 || ahead > 0.75 || Math.abs(side) > 0.2 || !bendTo(grips).reaches || middle > 1.5)
      return [`"${load.id}" ${words} ${m(ahead * scale)} ahead of "${e.thing}" and ${m(Math.abs(side) * scale)} to the side; it must be ${m(0.4 * scale)} to ${m(0.7 * scale)} straight ahead and within reach`];
  }
  return [];
}

export function worldErrors(d: Script, bible: StyleBible): string[] {
  const w = d.world;
  if (!w) return [];
  const errs: string[] = [];
  if (d.overlays === "full") errs.push('world: a living world shows only captions; remove overlays "full"');
  if (d.ending !== "payoff") errs.push('world: a living world ends on its last picture; set "ending": "payoff"');
  for (const s of d.scenes) {
    if (s.role === "outro" || s.role === "shoutout") errs.push(`scene ${s.id}: a living world has no ${s.role} scene`);
    for (const k of ["scene3d", "geoMap", "transition", "continuesShot", "passage"] as const)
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
    if (e.ashore) when(`${label(i)}, ashore`, e.ashore);
    if (e.shallows) when(`${label(i)}, shallows`, e.shallows);
    if (e.shallows && !e.ashore) errs.push(`${label(i)}: shallows needs ashore too, the word on which the wave reaches the shore`);
    for (const x of [e.thing, e.over].flat()) if (x !== undefined && !ids.includes(x)) errs.push(`${label(i)}: there is no "${x}"; ${known}`);
    if (e.do === "pump-out" && w.things.find(t => t.id === e.thing)?.kind !== "wall-box" && ids.includes(e.thing!)) errs.push(`${label(i)}: only a wall-box can be pumped out`);
    const made = w.things.find(t => t.id === e.thing);
    if ((e.do === "bend" || e.do === "crack") && made && (!BENDS.has(made.kind) || made.size[1] > made.size[0])) errs.push(`${label(i)}: a ${made.kind} cannot ${e.do}; only a long flat ${[...BENDS].join(", ")} can`);
  });
  w.events.forEach((e, i) => {
    const kind = w.things.find(t => t.id === e.thing)?.kind;
    if (kind === "person" && (isArrival(e.do) || (FAILURES as readonly string[]).includes(e.do)))
      errs.push(isArrival(e.do) ? `${label(i)}: people are not ${e.do === "drop" ? "dropped" : "brought"} in; give "${e.thing}" \`standing\` and let them \`cross\`` : `${label(i)}: people are never hurt; walk "${e.thing}" away first`);
    if (e.do === "work" && kind && kind !== "person") errs.push(`${label(i)}: only a person can work, not a ${kind}`);
    if (e.do === "work" && (e.seconds ?? bible.world.seconds.work) < LEAST_S) errs.push(`${label(i)}: a job needs at least ${LEAST_S} s to be seen`);
    if (e.do === "react") {
      if (kind && kind !== "person") errs.push(`${label(i)}: only a person can react, not a ${kind}`);
      if (e.toward !== undefined && !ids.includes(e.toward)) errs.push(`${label(i)}: there is no "${e.toward}" to react to; ${known}`);
      if (e.toward !== undefined && e.toward === e.thing) errs.push(`${label(i)}: "${e.thing}" cannot react to themselves; name another thing or a spot`);
      if (d.characterStyle !== "3d") errs.push(`${label(i)}: only 3D characters can react; use "characterStyle": "3d" or remove it`);
      if ((e.seconds ?? bible.world.seconds.react) < REACT_S) errs.push(`${label(i)}: a reaction needs at least ${REACT_S} s to be seen`);
    }
    if (!e.carry) return;
    const load = w.things.find(t => t.id === e.carry);
    if (kind && kind !== "person") errs.push(`${label(i)}: only a person can carry something, not a ${kind}`);
    if (!load) errs.push(`${label(i)}: there is no "${e.carry}"; ${known}`);
    else if (!load.from || !load.standing) errs.push(`${label(i)}: "${e.carry}" needs \`standing\` and \`from\`, the place it lies before it is carried to its \`at\``);
    else if (load.kind === "person") errs.push(`${label(i)}: people cannot be carried`);
    else if (w.events.some((o, k) => k !== i && o.carry === e.carry)) errs.push(`${label(i)}: "${e.carry}" is carried twice; a thing can be carried once`);
  });
  for (const t of w.things) {
    const own = (["gender", "age", "build", "appearance"] as const).filter(k => t[k] !== undefined);
    if (own.length && d.characterStyle !== "3d") errs.push(`world: "${t.id}" has ${own.map(k => `\`${k}\``).join(", ")}, which only 3D characters use; set "characterStyle": "3d" or use \`wear\``);
    if (t.appearance?.photoHead) errs.push(`world: "${t.id}": a photo head cannot be used with 3D characters; remove photoHead`);
    if (t.appearance?.facialFeatures?.species === "monkey") errs.push(`world: "${t.id}": 3D characters are people, so species "monkey" cannot be drawn`);
  }
  if (d.characterStyle === "3d") errs.push(...periodErrors({ id: "world", era: yearToEra(storyYear(w, d.topic ?? "")), text: `${d.topic ?? ""} ${d.scenes.map(s => s.narration).join(" ")}`, characters: w.things.flatMap(t => (t.appearance ? [{ id: t.id, role: "worker" as const, appearance: t.appearance }] : [])) as never }));
  for (const t of w.things) if (t.from && !w.events.some(e => e.carry === t.id)) errs.push(`world: "${t.id}" has \`from\` but nobody carries it`);
  w.stops.forEach((s, i) => {
    when(`world stop ${i + 1}`, s);
    if (!ids.includes(s.look) && !looksOf(w).includes(s.look)) errs.push(`world stop ${i + 1}: cannot look at "${s.look}"; use ${looksOf(w).join(", ")}, or a thing (${known})`);
  });
  errs.push(...placeErrors(w, label));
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
  const touched = new Set<string>();
  plan.events.map((e, i) => ({ e, i })).sort((a, b) => a.e.from - b.e.from || a.i - b.i).forEach(({ e, i }) => {
    errs.push(...peopleErrors(plan, e, touched).map(m => `${label(i)}: ${m}`));
    for (const x of [e.thing, e.carry]) if (x !== undefined) touched.add(x);
    if (e.carry) ready.set(e.carry, e.to);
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
    if (e.toward !== undefined) { const about = status.get(e.toward); if (about === "not arrived" || (about === "gone" && !plan.events.some(o => o.thing === e.toward && o.to >= e.from && o.from <= e.from))) errs.push(`${label(i)}: "${e.toward}" ${about === "gone" ? "is gone by then" : "has not arrived yet"}, so there is nothing to react to`); }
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
  if (!errs.length) errs.push(...landErrors(plan, label));
  const [quick] = bible.world.travel_s;
  const at = frameFinder(estimateScenes(d, bible, plan.fps), plan.fps);
  const placed = w.stops.map((s, i) => ({ i, cut: s.cut, frame: at(s.scene, s.atWord) })).sort((a, b) => a.frame - b.frame);
  placed.forEach((s, k) => {
    const before = placed[k - 1];
    if (before && !s.cut && (s.frame - before.frame) / plan.fps < quick) errs.push(`world stops ${before.i + 1} and ${s.i + 1} are ${((s.frame - before.frame) / plan.fps).toFixed(1)} s apart; the camera needs at least ${quick} s`);
  });
  if (!errs.length)
    for (const h of pathHits(plan, worldLens(bible, d.format))) errs.push(`world: after the stop on "${h.stop.look}" (${h.stop.view}, scene ${h.stop.scene}) the camera passes through "${h.thing}"; move the stop or change its view or side`);
  return errs;
}

export function worldWarnings(d: Script, bible: StyleBible): string[] {
  const w = d.world;
  if (!w || worldErrors(d, bible).length) return [];
  const out: string[] = [];
  const plan = estimateWorld(d, bible), timed = estimateScenes(d, bible, plan.fps);
  /** A wave on its way changes the place in every scene it passes through. */
  const crossed = (id: string) => { const t = timed.find(x => x.id === id)!; return plan.events.some(e => e.do === "wave" && e.from < t.startFrame + t.durationFrames && e.to > t.startFrame); };
  for (const s of d.scenes) if (!w.events.some(e => e.scene === s.id) && !crossed(s.id)) out.push(`scene ${s.id}: nothing in the world changes while this is said`);
  for (const t of w.things) if (!t.standing && !w.events.some(e => e.thing === t.id && isArrival(e.do))) out.push(`world: "${t.id}" never arrives, so it is never seen`);
  for (const [i, s] of timed.entries()) {
    if (!w.events.some(e => e.scene === s.id)) continue;
    const said = wordsOf(d.scenes[i]!.narration);
    const frame = (word: number) => s.startFrame + (word < said.length ? (s.words[word]!.startMs / 1000) * plan.fps : s.durationFrames);
    for (let from = 0, k = 0; k < said.length; k++) {
      if (k < said.length - 1 && !SENTENCE_END.test(said[k]!)) continue;
      if (!plan.events.some(e => e.from < frame(k + 1) && e.to > frame(from))) out.push(`scene ${s.id}: nothing in the world changes during "${said.slice(from, k + 1).join(" ")}"`);
      from = k + 1;
    }
  }
  for (const e of fillStops(plan, plan.stops.filter(s => !s.reason)).missed)
    out.push(`scene ${e.scene}: ${e.do}${e.thing ? ` ${e.thing}` : ""} at ${(e.from / plan.fps).toFixed(1)} s has no camera stop, as another is too close; write a stop that shows both`);
  // A cut is for a big moment, so something has to start near it.
  for (const s of plan.stops) if (s.cut && !plan.events.some(e => Math.abs(e.from - s.frame) <= plan.fps * CUT_NEAR_S))
    out.push(`scene ${s.scene}: the cut to "${s.look}" at ${(s.frame / plan.fps).toFixed(1)} s is more than ${CUT_NEAR_S} s from anything that happens; move it to a big moment`);
  for (const e of plan.events) {
    const t = e.do === "cross" && plan.things.find(x => x.id === e.thing)?.kind === "person" ? worldAt(plan, e.from).things.find(x => x.id === e.thing) : undefined;
    if (!t) continue;
    const [far, s, most] = [Math.hypot(e.end![0] - t.at[0], e.end![2] - t.at[2]), walkSeconds(e, plan.fps), bible.world.worker.walk_m_per_s_max];
    if (far / s > most + 0.005) out.push(`scene ${e.scene}: "${e.thing}" would walk ${far.toFixed(1)} m in ${s.toFixed(1)} s, which is ${(far / s).toFixed(1)} m/s; people walk at most ${most} m/s here, so ${(most * s).toFixed(1)} m fits`);
  }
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
