/** Chooses the opening camera of every 3D scene whose script names none, from what the script says happens in it. */
import { camera3dPose, frameSubjects } from "../../remotion/lib/camera3d.js";
import { checkSideFacingCoherence } from "../../remotion/lib/sightline.js";
import { isMonumentalProp } from "../../remotion/lib/vehicleScale.js";
import {
  type CameraRules, DEFAULT_CAMERA_RULES, DRONE_CAMERAS, FLAT_BROADSIDE_CAMS, groundPoints, MIN_ORBIT_CHAR_GAP, MONUMENTAL_CRAFT, ORBIT_CAMERAS, WIDE_ORBITS,
} from "./cameraRules.js";
import { withCarriedState } from "./carryOver.js";
import { type Camera3d, Camera3dSchema, type CharacterSpec, type ParsedScriptJson, type Scene, type ScriptJson } from "./scriptJson.js";
import { isView, type Rule, stageRule, viewCamera, viewMove } from "./modelCamera.js";
import { parseTaggedNarration } from "./tags.js";

/** `camera` is a scene camera, or the move a full realistic view makes. */
export type CameraChoice = { sceneId: string; camera: string; reason: string };
type Scene3d = NonNullable<Scene["scene3d"]>;
/** A 3D scene ready to be judged: characters as they really start it, after `continues`. */
type Staged = { scene: Scene; s3: Scene3d; cast: CharacterSpec[]; main: CharacterSpec | undefined; portrait: boolean };

const FALLBACK: Camera3d = "dolly-in";
/** Frame one character, so they need someone to frame. */
const ONE_PERSON = new Set<Camera3d>(["close-up-push", "follow-actor", "front-follow", "side-track", "over-the-shoulder", "hero-reveal", "high-angle"]);
/** Climb or swing too wide for walls. */
const OUTDOOR_ONLY = new Set<Camera3d>(["crane-up", "raking-bow", "diagonal-sweep"]);
/** Moves that can run on over a join; a reveal or impact would start again. */
const CONTINUABLE = new Set<Camera3d>([
  "dolly-in", "dolly-out", "close-up-push", "low-angle-push", "dolly-arc-settle", "high-angle", "two-shot", "over-the-shoulder",
  "orbit-left", "orbit-right", "arc-push", "follow-actor", "chase-actor", "front-follow", "side-track",
]);
/** Suit most scenes: what to reuse once the video has as many different moves as it may. */
const GENERAL: Camera3d[] = ["dolly-arc-settle", "close-up-push", "arc-push", "orbit-left", "orbit-right", "low-angle-push", "high-angle", "dolly-in"];
const IMPACT_ORDER: Camera3d[] = ["impact-shake", "crash-zoom"];

const IMPACT_VFX = new Set(["explosion", "shockwave", "mushroom-cloud", "debris-burst", "ground-cracks"]);
const CROWD_SIZE = 20;
const TRAVEL_MIN = 1.5;
/** Spread of a cast (world units) under which an aerial opening leaves them tiny. */
const CLOSE_GROUP = 6.5;
const TRAVEL_ACTIONS = new Set(["running", "run_panic", "sneak", "march", "charge", "cavalry_charge", "ride_mount", "ride_moto", "swim_stroke", "crawl", "limp", "push_cart"]);
const CLOSE_TRANSITIONS = new Map([
  ["color_drain", "grief"], ["eyelid_close", "loss"], ["memory_fade", "longing"], ["fracture", "betrayal"], ["shadow_creep", "dread"], ["heartbeat", "suspense"],
]);
const SAD = new Set(["sad", "crying"]), AFRAID = new Set(["scared", "terrified", "worried", "shocked"]);
const SAD_ACTIONS = new Set(["weep", "sit_weep", "beg_plead", "kneel_hug"]), AFRAID_ACTIONS = new Set(["shake_panic", "hide_under", "dive_cover", "sit_shocked"]);
const PROUD = new Set(["excited"]), PROUD_ACTIONS = new Set(["celebrate", "celebrating", "sit_cheer"]);
const ANGRY = new Set(["angry", "shouting"]), ANGRY_ACTIONS = new Set(["argue", "shove", "punch", "slam_desk", "finger_wag"]);
const TENSE_LIGHT = new Set(["night", "dramatic", "noir", "storm", "candlelit"]);
const CLOSE_SHOTS = new Set(["ECU", "CU", "MS"]);
/** Not standing on their own, so an orbit needn't clear them. */
const NOT_STANDING = new Set(["carried", "lying", "sleeping", "carry"]);

const isOutdoor = (s3: Scene3d) => !s3.enclosure || s3.enclosure.type === "open";
const isEngineering = (s3: Scene3d) => Boolean(s3.machine || s3.model || s3.toilet);
const start = (c: CharacterSpec) => groundPoints(c)[0]!;
const named = (cast: CharacterSpec[], who: string) => cast.find(c => c.id === who || c.role === who);

function opensOnImpact(s3: Scene3d): boolean {
  return (s3.vfx ?? []).some(v => IMPACT_VFX.has(v.kind) && (v.atWord !== undefined ? v.atWord <= 1 : (v.atPct ?? 0) <= 0.1));
}

function largeScale({ s3 }: Staged): string | null {
  if (!isOutdoor(s3) || (s3.shot && CLOSE_SHOTS.has(s3.shot))) return null;
  if (s3.battlefield) return "a battle";
  const crowd = (s3.crowd ?? []).reduce((n, c) => n + (c.rows ?? 3) * (c.cols ?? 8), 0);
  if (crowd >= CROWD_SIZE) return "a large crowd";
  if (s3.props.some(p => isMonumentalProp(p, s3.era))) return "a huge vehicle";
  return null;
}

function travels(c: CharacterSpec): boolean {
  if (TRAVEL_ACTIONS.has(c.action)) return true;
  const [x, z] = start(c);
  return [...groundPoints(c), ...(c.moveTo ? [c.moveTo] : [])].some(([px, pz]) => Math.hypot(px - x, pz - z) >= TRAVEL_MIN);
}

function facingOff(cast: CharacterSpec[], main: CharacterSpec): boolean {
  const toward = (a: CharacterSpec, b: CharacterSpec) => a.facing !== undefined && (start(b)[0] > start(a)[0] ? /right/ : /left/).test(a.facing);
  return cast.some(c => c !== main && toward(main, c) && toward(c, main));
}

/** What the story calls for, most important first; a rule whose cameras don't suit the set gives way to the next. */
function storyRules(st: Staged, impactMoves: string[], impactUsed: boolean): Rule[] {
  const { scene, s3, main, cast } = st;
  const rules: Rule[] = [];
  const add = (reason: string, ...candidates: Camera3d[]) => rules.push({ candidates, reason });

  if (!impactUsed && opensOnImpact(s3)) {
    const allowed = Camera3dSchema.options.filter(c => impactMoves.includes(c));
    const preferred = IMPACT_ORDER.filter(c => allowed.includes(c));
    add("opens on a visible impact", ...(preferred.length ? preferred : allowed));
  }
  if (scene.role === "hook") add("the hook opens close on the act", "close-up-push", "low-angle-push", "follow-actor");
  if (scene.role === "outro") add("the video is ending", "dolly-out", "crane-up");
  const scale = largeScale(st);
  // Drone shots fill the outskirts with buildings, which is where a battlefield's armies stand.
  if (s3.battlefield && scale) add(`shows ${scale}`, "diagonal-sweep", "raking-bow");
  else if (scale) add(`shows ${scale}`, "drone-reveal", "diagonal-sweep", "raking-bow");
  if (main && travels(main)) add("the main character is on the move", "side-track", "follow-actor", "front-follow");

  const face = main?.expression ?? "", act = main?.action ?? "";
  const feeling = CLOSE_TRANSITIONS.get(scene.transition ?? "")
    ?? (SAD.has(face) || SAD_ACTIONS.has(act) ? "sadness" : AFRAID.has(face) || AFRAID_ACTIONS.has(act) ? "fear" : undefined);
  if (feeling) add(`a moment of ${feeling}`, "close-up-push", "dolly-arc-settle", "high-angle");
  if (scene.transition === "dawn_rise" || PROUD.has(face) || PROUD_ACTIONS.has(act)) add("a moment of hope or triumph", "low-angle-push", "hero-reveal", "crane-up");
  if (ANGRY.has(face) || ANGRY_ACTIONS.has(act)) add("a confrontation", "over-the-shoulder", "dolly-arc-settle", "low-angle-push");
  else if (main && facingOff(cast, main)) add("two people face each other", "over-the-shoulder", "dolly-arc-settle", "low-angle-push");
  if (TENSE_LIGHT.has(s3.lighting)) add(`${s3.lighting} lighting`, "arc-push", "dolly-arc-settle", "close-up-push");
  add("an ordinary moment", "dolly-arc-settle", "orbit-left", FALLBACK);
  return rules;
}

/** The camera would swing round to the back of someone standing side-on. */
function losesSideFace(camera: Camera3d, { cast, main, portrait }: Staged): boolean {
  if (!main || !cast.some(c => c.facing === "left" || c.facing === "right")) return false;
  const at = (c: CharacterSpec): [number, number, number] => [start(c)[0], c.y ?? 0, start(c)[1]];
  const other = cast.find(c => c !== main);
  const fit = frameSubjects(cast.map(at), portrait ? 9 / 16 : 16 / 9);
  return [15, 50, 85].some(f => {
    const { pos } = camera3dPose(camera, f, 101, 0.5, {
      orientation: portrait ? "portrait" : "landscape", targetPos: at(main), subject: fit.subject, minDistance: fit.minDistance, ...(other ? { secondaryPos: at(other) } : {}),
    });
    return cast.some(c => checkSideFacingCoherence(c.facing, c.facingMode, pos, at(c)).flippedToRear);
  });
}

/** `followTarget` this camera needs written down, "" when the frame already lands on them, null when it can't be aimed. */
function aim({ s3, cast, main }: Staged): string | null {
  if (s3.followTarget) return "";
  if (!main) return null;
  // Scripted cuts without their own target inherit the scene's, so filling it in would move them.
  const inherits = (s3.shots ?? []).some(sh => !sh.followTarget);
  const name = [main.id, main.role].find(n => n !== undefined && named(cast, n) === main);
  if (name && !inherits) return name;
  return main === cast[0] ? "" : null;
}

function suits(camera: Camera3d, st: Staged): boolean {
  const { scene, s3, cast } = st;
  const outdoor = isOutdoor(s3);
  if (!outdoor && (DRONE_CAMERAS.has(camera) || WIDE_ORBITS.has(camera) || OUTDOOR_ONLY.has(camera))) return false;
  if (scene.role === "hook" && DRONE_CAMERAS.has(camera)) return false;
  if (ONE_PERSON.has(camera) && aim(st) === null) return false;
  if (camera === "over-the-shoulder" && cast.length < 2) return false;
  if (ORBIT_CAMERAS.has(camera)) {
    const spots = cast.filter(c => !NOT_STANDING.has(c.action)).map(start);
    if (spots.some((a, i) => spots.slice(i + 1).some(b => Math.hypot(a[0] - b[0], a[1] - b[1]) < MIN_ORBIT_CHAR_GAP))) return false;
  }
  if (camera === "drone-reveal" && cast.length > 0 && !s3.crowd?.length && !s3.props.some(p => MONUMENTAL_CRAFT.has(p.type))) {
    const spots = cast.map(start), span = (k: 0 | 1) => Math.max(...spots.map(p => p[k])) - Math.min(...spots.map(p => p[k]));
    if (span(0) <= CLOSE_GROUP && span(1) <= CLOSE_GROUP) return false;
  }
  return !losesSideFace(camera, st);
}

/** The camera a scene ends on, and who it is on. */
function finalShot(s: Scene): { camera: Camera3d; followTarget: string | undefined } {
  const s3 = s.scene3d!;
  const words = Math.max(1, parseTaggedNarration(s.narration).words.length);
  const at = (sh: NonNullable<Scene3d["shots"]>[number]) => sh.atPct ?? (sh.atWord ?? 0) / words;
  const last = [...(s3.shots ?? [])].sort((a, b) => at(a) - at(b)).at(-1);
  return { camera: last?.camera ?? s3.camera, followTarget: last?.followTarget ?? s3.followTarget };
}

/**
 * Settles every "auto" camera. Uses only the script and the style bible's camera rules, never the voice timing, so
 * validation, previews and the final render choose the same.
 */
export function resolveAutoCameras(script: ParsedScriptJson, rules: CameraRules = DEFAULT_CAMERA_RULES): { script: ScriptJson; choices: CameraChoice[] } {
  const auto = new Set<number>();
  const realistic = script.look === "realistic";
  const views: CameraChoice[] = [];
  let lastMove: string | undefined;
  const scenes: Scene[] = script.scenes.map((given, i) => {
    let s: typeof given = given;
    if (!s.scene3d) return s as Scene;
    // A full view aims its own camera; the scene's is not used. Illustrated videos keep a dam's or pier's calm flight.
    const model = s.scene3d.model;
    if (model && (realistic || model.volcano || model.fireworks)) {
      const own = viewCamera(s.role, model, Math.max(1, parseTaggedNarration(s.narration).words.length), lastMove);
      if (own) {
        views.push({ sceneId: s.id, camera: own.move, reason: own.reason });
        s = { ...s, scene3d: { ...s.scene3d, model: own.model } };
      }
    }
    lastMove = viewMove(s.scene3d!.model);
    const { camera } = s.scene3d!;
    if (camera !== "auto") return { ...s, scene3d: { ...s.scene3d, camera } } as Scene;
    if (!isEngineering(s.scene3d as Scene3d) || (realistic && !isView(model))) auto.add(i);
    return { ...s, scene3d: { ...s.scene3d, camera: FALLBACK } } as Scene;
  });
  const out: ScriptJson = { ...script, scenes };
  if (auto.size === 0) return { script: out, choices: views };

  const casts = withCarriedState(out).scenes.map(s => s.characters ?? []);
  const counted = (s: Scene) => s.role !== "outro" && s.role !== "shoutout";
  const waiting = new Set(auto);
  const used = new Set<Camera3d>();
  scenes.forEach((s, i) => {
    if (!s.scene3d || !counted(s)) return;
    if (!auto.has(i)) used.add(s.scene3d.camera);
    for (const sh of s.scene3d.shots ?? []) used.add(sh.camera);
  });

  const body = scenes.flatMap((s, i) => (s.role === "body" && s.scene3d ? [i] : []));
  const isFlat = (i: number) => {
    const s3 = scenes[i]!.scene3d!;
    return !waiting.has(i) && isOutdoor(s3) && [s3.camera, ...(s3.shots ?? []).map(sh => sh.camera)].every(c => FLAT_BROADSIDE_CAMS.has(c));
  };
  /** This camera would leave three flat outdoor scenes in a row, counting scripted ones still to come. */
  const makesFlatRun = (i: number, camera: Camera3d) => {
    const s3 = scenes[i]!.scene3d!, k = body.indexOf(i);
    if (k < 0 || !isOutdoor(s3) || ![camera, ...(s3.shots ?? []).map(sh => sh.camera)].every(c => FLAT_BROADSIDE_CAMS.has(c))) return false;
    let run = 1;
    for (let j = k - 1; j >= 0 && isFlat(body[j]!); j--) run++;
    for (let j = k + 1; j < body.length && isFlat(body[j]!); j++) run++;
    return run >= 3;
  };

  const choices: CameraChoice[] = [...views];
  let impactUsed = false;
  for (const i of auto) {
    const scene = scenes[i]!, s3 = scene.scene3d!, cast = casts[i]!, before = scenes[i - 1];
    const main = s3.followTarget ? named(cast, s3.followTarget) : (cast.find(c => c.speaking) ?? cast[0]);
    const staged: Staged = { scene, s3, cast, main, portrait: script.format !== "landscape-16x9" };
    let pick: { camera: Camera3d; reason: string; followTarget?: string | undefined } | undefined;

    if (isEngineering(s3)) {
      const rule = stageRule(scene.role, s3);
      const fresh = rule.candidates.filter(c => before?.scene3d?.camera !== c);
      const camera = fresh.find(c => !counted(scene) || used.has(c) || used.size < rules.max_move_kinds_per_video) ?? fresh[0] ?? rule.candidates[0]!;
      pick = { camera, reason: rule.reason };
    } else if (scene.continuesShot && before?.scene3d) {
      const last = finalShot(before);
      const who = s3.followTarget ?? last.followTarget;
      const target = who ? named(cast, who) : cast[0];
      const joined: Staged = { ...staged, main: target };
      const canAim = !who || s3.followTarget !== undefined || (target !== undefined && ((s3.shots ?? []).every(sh => sh.followTarget) || target === cast[0]));
      if (CONTINUABLE.has(last.camera) && canAim && (!who || target) && suits(last.camera, joined) && !makesFlatRun(i, last.camera)) {
        const inherits = (s3.shots ?? []).some(sh => !sh.followTarget);
        pick = { camera: last.camera, reason: `plays on from ${before.id} as one shot`, followTarget: s3.followTarget || inherits ? undefined : who };
      } else {
        pick = { camera: makesFlatRun(i, FALLBACK) ? "dolly-arc-settle" : FALLBACK, reason: `plays on from ${before.id} with a steady push` };
      }
    } else {
      const rule = storyRules(staged, rules.impact_moves, impactUsed)
        .map(r => ({ ...r, candidates: r.candidates.filter(c => suits(c, staged)) }))
        .find(r => r.candidates.length > 0) ?? { candidates: [FALLBACK], reason: "an ordinary moment" };
      const repeats = (c: Camera3d) => before?.scene3d?.camera === c;
      const affordable = (c: Camera3d) => !counted(scene) || used.has(c) || used.size < rules.max_move_kinds_per_video;
      const safe = rule.candidates.filter(c => !makesFlatRun(i, c));
      const reusable = GENERAL.filter(c => used.has(c) && suits(c, staged) && !makesFlatRun(i, c));
      const camera = safe.find(c => affordable(c) && !repeats(c))
        ?? reusable.find(c => !repeats(c))
        ?? safe.find(affordable)
        ?? reusable[0]
        ?? (makesFlatRun(i, FALLBACK) ? "dolly-arc-settle" : FALLBACK);
      const fits = rule.candidates.includes(camera);
      pick = { camera, reason: fits ? rule.reason : `${rule.reason}; reuses a move already in the video` };
      if (ONE_PERSON.has(camera)) pick.followTarget = aim(staged) || undefined;
    }
    // Armies stand far apart: a camera on the whole cast would show the empty ground between them.
    if (s3.battlefield) pick.followTarget ??= aim(staged) || undefined;

    scenes[i] = { ...scene, scene3d: { ...s3, camera: pick.camera, ...(pick.followTarget ? { followTarget: pick.followTarget } : {}) } };
    waiting.delete(i);
    if (counted(scene)) used.add(pick.camera);
    if (rules.impact_moves.includes(pick.camera)) impactUsed = true;
    choices.push({ sceneId: scene.id, camera: pick.camera, reason: pick.reason });
  }
  const order = new Map(scenes.map((s, i) => [s.id, i]));
  return { script: out, choices: choices.sort((a, b) => order.get(a.sceneId)! - order.get(b.sceneId)!) };
}
