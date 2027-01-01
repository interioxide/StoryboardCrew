/** Chooses the camera of machine and model scenes in the realistic look, from what each scene shows. Pure. */
import type { FireworkEvent, FireworkMove, FireworkPlace } from "../../remotion/lib/model/fireworksSite.js";
import { CUT_PLACES, type VolcanoEvent, type VolcanoPlace } from "../../remotion/lib/model/volcanoSection.js";
import type { VolcanoMove } from "../../remotion/lib/model/volcanoCamera.js";
import type { CutawayMove } from "../../remotion/lib/model/cutawayCamera.js";
import type { Camera3d, Scene } from "./scriptJson.js";

type Scene3d = NonNullable<Scene["scene3d"]>;
type Model = NonNullable<Scene3d["model"]>;
type Timed = { atWord?: number | undefined; atPct?: number | undefined };
type Placed<P> = Timed & { look: P };
export type Rule = { candidates: Camera3d[]; reason: string };

/** Shots nearer together than this share of the scene would flicker past. */
const MIN_SHOT = 0.2;
const MAX_SHOTS = 6;

/** Moves round a model on its stage: all keep it framed, with its labels readable. */
export function stageRule(role: Scene["role"], s3: Scene3d): Rule {
  if (s3.toilet) return { reason: "the cutaway toilet brings its own camera", candidates: ["static"] };
  const view = (s3.model ?? s3.machine)!;
  if (s3.model?.place) return { reason: "moves in from the map", candidates: ["dolly-in"] };
  if (role === "outro") return { reason: "the video is ending", candidates: ["dolly-out", "orbit-left"] };
  if (view.explode) return { reason: "its parts come apart", candidates: ["dolly-out", "orbit-left", "orbit-right"] };
  if (view.zoom) return { reason: "closes in on a part", candidates: ["orbit-right", "orbit-left"] };
  if (view.cut || view.seeThrough) return { reason: "shows what is inside", candidates: ["dolly-in", "orbit-left", "orbit-right"] };
  if (role === "hook") return { reason: "the hook makes it tower", candidates: ["low-angle-push", "orbit-right"] };
  return { reason: "shows it from all sides", candidates: ["orbit-right", "orbit-left", "low-angle-push", "dolly-in"] };
}

const at = (t: Timed, words: number) => (t.atWord !== undefined ? t.atWord / words : t.atPct ?? 0);
const timed = (t: Timed) => t.atWord !== undefined || t.atPct !== undefined;
/** The first of these not used in the scene before. */
const vary = <M>(moves: readonly M[], last: unknown): M => moves.find(m => m !== last) ?? moves[0]!;

/** An opening shot, then one for each place an event happens in, far enough apart to be read. */
function shotsAt<P>(opening: P, events: Placed<P>[], words: number): Placed<P>[] {
  const out: Placed<P>[] = [{ look: opening, atPct: 0 }];
  for (const e of [...events].sort((a, b) => at(a, words) - at(b, words))) {
    const last = out.at(-1)!;
    if (e.look === last.look) continue;
    if (at(e, words) - at(last, words) < MIN_SHOT) {
      // Too soon after the last: the scene opens where the first event happens.
      if (out.length === 1) last.look = e.look;
      continue;
    }
    if (at(e, words) <= 1 - MIN_SHOT / 2 && out.length < MAX_SHOTS) out.push(e);
  }
  return out;
}

const VOLCANO_AT: Record<VolcanoEvent, [inside: VolcanoPlace, outside: VolcanoPlace]> = {
  open: ["whole", "whole"], magma: ["zone", "mountain"], gas: ["gas", "summit"], trap: ["pocket", "summit"],
  steam: ["crater", "crater"], lava: ["lava", "lava"], erupt: ["column", "column"], grow: ["layers", "mountain"],
};
const FIREWORK_AT: Record<FireworkEvent, [inside: FireworkPlace, outside: FireworkPlace]> = {
  open: ["shell", "shell"], lift: ["tube", "mortar"], fuse: ["fuse", "climb"], burst: ["sky", "sky"], glow: ["stars", "stars"], bleach: ["stars", "stars"],
};
const VOLCANO_MOVE: Partial<Record<VolcanoPlace, readonly VolcanoMove[]>> = {
  mountain: ["skim", "orbit", "rise"], summit: ["rise", "orbit"], crater: ["descend", "orbit"], column: ["hero", "rise"], lava: ["skim", "push"], whole: ["orbit", "push"],
};
const FIREWORK_MOVE: Partial<Record<FireworkPlace, readonly FireworkMove[]>> = {
  site: ["rise", "drift"], sky: ["hero", "rise"], display: ["pull-back", "hero"], climb: ["follow"], shell: ["orbit", "push"], mortar: ["push", "orbit"],
};

function volcanoShots(v: NonNullable<Model["volcano"]>, role: Scene["role"], words: number, last: unknown) {
  const cut = v.show.some(e => e.item === "open") ? 0 : 1;
  const place = (item: VolcanoEvent) => VOLCANO_AT[item][cut];
  const going = v.show.filter(e => !timed(e) && e.item !== "open").at(-1);
  const opening = going ? place(going.item) : v.show.some(e => e.item === "open" && !timed(e)) ? "whole" : "mountain";
  // Before the mountain opens there is nothing to see inside it.
  const opens = Math.max(0, ...v.show.filter(e => e.item === "open").map(e => at(e, words)));
  const events = v.show.filter(timed).map(e => ({ look: place(e.item), atWord: e.atWord, atPct: e.atPct }));
  let move = last;
  return shotsAt<VolcanoPlace>(CUT_PLACES.includes(opening) && opens > 0 ? "mountain" : opening, events.filter(e => !CUT_PLACES.includes(e.look) || at(e, words) >= opens), words)
    .map((s, n) => ({ ...s, move: (move = vary(role === "hook" && n === 0 ? ["dive", "hero"] : VOLCANO_MOVE[s.look] ?? ["push", "orbit", "descend"], move)) as VolcanoMove, join: false }));
}

function fireworkShots(f: NonNullable<Model["fireworks"]>, words: number, last: unknown) {
  const cut = f.show.some(e => e.item === "open") ? 0 : 1;
  const place = (item: FireworkEvent) => (item === "burst" && f.bursts.length ? "display" : FIREWORK_AT[item][cut]);
  const going = f.show.filter(e => !timed(e)).at(-1);
  const events = f.show.filter(timed).map(e => ({
    look: place(e.item), atPct: e.atPct,
    // The sky is on screen a word before it lights up.
    atWord: e.item === "burst" && e.atWord !== undefined ? Math.max(0, e.atWord - 1) : e.atWord,
  }));
  let move = last;
  return shotsAt<FireworkPlace>(going ? place(going.item) : f.bursts.length ? "display" : "site", events, words)
    .map(s => ({ ...s, move: (move = vary(FIREWORK_MOVE[s.look] ?? ["push", "orbit"], move)) as FireworkMove, join: false }));
}

const DOWN = new Set(["drill", "casing", "cage", "tremie", "scour", "penstock"]), UP = new Set(["pier", "cap", "deck", "seal"]);

function cutawayMove(role: Scene["role"], items: readonly string[], last: unknown): CutawayMove {
  if (role === "hook") return "dive";
  if (role === "outro") return "reveal";
  const now = items.at(-1) ?? "";
  return vary(DOWN.has(now) ? ["plunge", "push", "orbit"] : UP.has(now) ? ["rise", "hero", "orbit"] : ["orbit", "push", "rise"], last);
}

export type ViewChoice = { model: Model; move: string; reason: string };

/** The camera of a full realistic view the script gave none, or null when it has one or is no such view. */
export function viewCamera(role: Scene["role"], model: Model, words: number, last?: string): ViewChoice | null {
  if (model.volcano && !model.volcano.shots.length) {
    const shots = volcanoShots(model.volcano, role, words, last);
    return { model: { ...model, volcano: { ...model.volcano, shots } }, move: shots.at(-1)!.move, reason: `shows the ${shots.map(s => s.look).join(", then the ")}` };
  }
  if (model.fireworks && !model.fireworks.shots.length) {
    const shots = fireworkShots(model.fireworks, words, last);
    return { model: { ...model, fireworks: { ...model.fireworks, shots } }, move: shots.at(-1)!.move, reason: `shows the ${shots.map(s => s.look).join(", then the ")}` };
  }
  for (const key of ["section", "works"] as const) {
    const view = model[key];
    if (!view || view.move) continue;
    const move = cutawayMove(role, view.show.filter(timed).map(s => s.item), last);
    return { model: { ...model, [key]: { ...view, move } }, move, reason: "a flight that suits what is built or shown" };
  }
  return null;
}

/** The last move a full realistic view makes, so the next scene can differ. */
export const viewMove = (m: Model | undefined): string | undefined =>
  m?.volcano?.shots.at(-1)?.move ?? m?.fireworks?.shots.at(-1)?.move ?? m?.section?.move ?? m?.works?.move;
export const isView = (m: Model | undefined): boolean => Boolean(m && (m.volcano || m.fireworks || m.section || m.works));
