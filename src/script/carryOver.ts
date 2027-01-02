import { shouldSmoothSwoop } from "../../remotion/lib/camera3d.js";
import { evaluateActor3d, SLOT_X, STAGE_EDGE, TRAVEL_MODES, type Actor3dState } from "../../remotion/lib/actor3d.js";
import { sceneCamera, type CameraStyle } from "../../remotion/lib/sceneCamera.js";
import { slowmoFrame } from "../../remotion/lib/slowmo.js";
import { DRESSING_FOOTPRINT, WALL_DRESSING } from "../../remotion/lib/dressing.js";
import { collectSceneObstacles, seatHold } from "../../remotion/lib/obstacles3d.js";
import { seatPlaceOf, stageCast, withResolvedDressing } from "../../remotion/lib/stageCast.js";
import type { CharacterSpec, Scene3dSpec, ScriptJson } from "./scriptJson.js";
import { parseTaggedNarration } from "./tags.js";

/** How a character ended the previous scene, for one marked `continues`. */
export type CarriedState = {
  action: CharacterSpec["action"];
  gesture?: CharacterSpec["gesture"];
  expression: CharacterSpec["expression"];
  fx?: CharacterSpec["fx"];
  /** Seconds the action had already been playing when this scene starts. */
  elapsedSec: number;
  /** Seconds the gesture overlay had already been playing when this scene starts. */
  gestureElapsedSec?: number;
  /** Seconds already played in the scenes before, so steps and swaying cloth don't restart. */
  clockSec?: number;
  /** Where the last scene left them, when this one is in the same place. */
  from?: { x: number; z: number };
  /** Still travelling as this scene starts: world units per second. */
  move?: { vx: number; vz: number; mode: Actor3dState["moveMode"] };
  /** They were at their seat as the last scene ended, in the same place: standing there, they still belong to it. */
  seat?: true;
  /** Walking into a new place: how far ahead of them [x, z] the camera first looks. */
  lead?: [number, number];
};

/** A character as the render plan hands it to the renderer. */
export type PlannedCharacter = CharacterSpec & {
  carry?: CarriedState;
  /** Still travelling in the next scene, so they don't slow down as this one ends. */
  flowsOut?: boolean;
};

/** Schema defaults: indistinguishable from "not set", so they never replace a carried state. */
const DEFAULT_ACTION = "standing";
const DEFAULT_EXPRESSION = "neutral";

/** Transitions that jump in time: nobody carries on walking, or stays where they were, across one. */
export const TIME_JUMP_TRANSITIONS = new Set<string>(["memory_fade", "time_sweep"]);

type Timed = { characters: readonly CharacterSpec[]; durationSec: number; scene3d?: Scene3dSpec | undefined; transition?: string | undefined };
/** The frame the entry points are worked out for; default a 9:16 Short. */
type View = { width: number; height: number; fps: number; cameraStyle?: CameraStyle };
const DEFAULT_VIEW: View = { width: 1080, height: 1920, fps: 30 };

/** True when two scenes are set in the same place: same ground, water, enclosure and backdrop. */
export function samePlace(a: Scene3dSpec, b: Scene3dSpec): boolean {
  const place = (s: Scene3dSpec) => JSON.stringify([s.ground, s.water, s.enclosure, s.backdrop].map(v => v ?? null));
  return place(a) === place(b);
}

/** True when the scene says where a character starts ("center" is the schema default, so it doesn't count). */
function setsPosition(c: CharacterSpec): boolean {
  return c.x !== undefined || c.z !== undefined || c.position !== "center" || Boolean(c.choreography?.some(w => w.atPct === 0));
}

const LOOK_KEYS = ["build", "costume", "hair", "facialHair", "age", "eyewear", "palette", "prop", "appearance"] as const;
type Appearance = NonNullable<CharacterSpec["appearance"]>;

/** A character's clothes, hair, colours and held items: the last scene's, with whatever this scene sets replacing that part. */
function carriedLook(before: CharacterSpec, c: CharacterSpec): Partial<CharacterSpec> {
  const worn: Appearance = { ...before.appearance };
  const face = { ...worn.facialFeatures };
  // A part this scene sets the older way replaces the same part of the carried `appearance`, which would otherwise hide it.
  if (c.costume) for (const k of ["upperClothing", "lowerClothing", "outerwear", "headwear", "footwear"] as const) delete worn[k];
  if (c.hair) { delete worn.hairStyle; delete worn.headwear; }
  if (c.facialHair) delete face.facialHair;
  if (c.eyewear) delete face.eyewear;
  if (c.age) delete face.ageLines;
  if (c.prop !== "none") delete worn.weaponOrProp;
  if (c.palette?.skin) delete face.skinTone;
  if (c.palette?.hair && worn.hairStyle) worn.hairStyle = { ...worn.hairStyle, color: c.palette.hair };
  if (c.palette?.outfit && worn.upperClothing) worn.upperClothing = { ...worn.upperClothing, color: c.palette.outfit };
  Object.assign(face, c.appearance?.facialFeatures);
  const appearance: Appearance = { ...worn, ...c.appearance };
  if (Object.keys(face).length) appearance.facialFeatures = face;
  else delete appearance.facialFeatures;

  const palette = { ...before.palette, ...c.palette };
  const prop = c.prop !== "none" || c.appearance?.weaponOrProp ? c.prop : before.prop;
  const look: Partial<CharacterSpec> = { prop };
  for (const k of ["build", "costume", "hair", "facialHair", "age", "eyewear", "facingMode"] as const) {
    const v = c[k] ?? before[k];
    if (v !== undefined) Object.assign(look, { [k]: v });
  }
  if (Object.keys(palette).length) look.palette = palette;
  if (Object.keys(appearance).length) look.appearance = appearance;
  return look;
}

/** The state a character is in when its scene ends. Reactions must already be timed with `atPct`. */
function endState(c: PlannedCharacter, durationSec: number): CarriedState {
  let { action, gesture, expression, fx } = c;
  let startedAt = 0;
  let gestureStartedAt = 0;
  if (c.carry) {
    if (expression === DEFAULT_EXPRESSION) expression = c.carry.expression;
    fx ??= c.carry.fx;
    if (action === DEFAULT_ACTION || action === c.carry.action) {
      action = c.carry.action;
      startedAt = -c.carry.elapsedSec;
    }
    if ((gesture === undefined || gesture === c.carry.gesture) && c.carry.gesture) {
      gesture = c.carry.gesture;
      gestureStartedAt = -(c.carry.gestureElapsedSec ?? 0);
    }
  }
  for (const r of [...(c.reactions ?? [])].sort((a, b) => (a.atPct ?? 0) - (b.atPct ?? 0))) {
    if (r.expression) expression = r.expression;
    if (r.fx) fx = r.fx;
    if (r.action && r.action !== action) {
      action = r.action;
      startedAt = (r.atPct ?? 0) * durationSec;
    }
    if (r.gesture !== undefined && r.gesture !== gesture) {
      gesture = r.gesture;
      gestureStartedAt = (r.atPct ?? 0) * durationSec;
    }
  }
  return {
    action,
    ...(gesture && gesture !== "none" ? { gesture, gestureElapsedSec: Math.max(0, durationSec - gestureStartedAt) } : {}),
    expression,
    ...(fx ? { fx } : {}),
    elapsedSec: Math.max(0, durationSec - startedAt),
  };
}

/** Fastest a character is carried through a cut, in world units per second. */
const MAX_TRAVEL = 4.5;
/** Slower than this counts as standing still. */
const MIN_TRAVEL = 0.2;

type Left = { seat?: true; x: number; z: number; facing: Actor3dState["facing"]; move?: NonNullable<CarriedState["move"]> };

/** Where each of `ids` is as the scene hands over to `next`, and how they're moving. Worked out just past the last frame, where the next scene takes up. */
function sceneEnd(scene: Timed & { scene3d: Scene3dSpec }, cast: PlannedCharacter[], ids: ReadonlySet<string>, next: Scene3dSpec, fps: number): Map<string, Left> {
  const frames = Math.round(scene.durationSec * fps);
  const set = withResolvedDressing(scene.scene3d, cast);
  const at = slowmoFrame(frames, frames, scene.scene3d.slowmo);
  const people = set.characters.map(c => (c.id && ids.has(c.id) ? { ...c, flowsOut: true } : c));
  const drawn = stageCast(set.scene3d, people, at, 1, frames, fps);
  const obstacles = collectSceneObstacles(set.scene3d, 1, DRESSING_FOOTPRINT, WALL_DRESSING);
  const sameFurniture = JSON.stringify(scene.scene3d.dressing ?? []) === JSON.stringify(next.dressing ?? []);
  const out = new Map<string, Left>();
  for (const [i, c] of people.entries()) {
    if (!c.id || !ids.has(c.id)) continue;
    const here = evaluateActor3d(c, at, frames, fps);
    const was = evaluateActor3d(c, at - 1, frames, fps);
    const vx = (here.x - was.x) * fps, vz = (here.z - was.z) * fps;
    const speed = Math.hypot(vx, vz);
    const k = Math.min(1, MAX_TRAVEL / Math.max(speed, 1e-6));
    const travelling = speed > MIN_TRAVEL && TRAVEL_MODES.has(here.moveMode);
    // The same furniture will be nudged the same way again, taking whoever is on it along.
    const nudge = sameFurniture ? { x: (c.x ?? 0) - (cast[i]!.x ?? 0), z: (c.z ?? 0) - (cast[i]!.z ?? 0) } : { x: 0, z: 0 };
    // Someone standing at their seat hands over the seat itself: the next scene steps them in front of it again.
    const place = seatPlaceOf(c, obstacles, frames, fps);
    const seat = place && seatHold(place, here.x, here.z) >= 1 ? place.at : undefined;
    const [x, z] = seat ?? [drawn[i]!.x, drawn[i]!.z];
    out.set(c.id, {
      ...(seat ? { seat: true as const } : {}),
      x: x - nudge.x, z: z - nudge.z, facing: drawn[i]!.facing,
      ...(travelling ? { move: { vx: vx * k, vz: vz * k, mode: here.moveMode } } : {}),
    });
  }
  return out;
}

const onStage = (v: number) => Math.max(-STAGE_EDGE.x, Math.min(STAGE_EDGE.x, v));

/** Places people walking into a new place: just inside the side they come from, keeping their order and distance. */
function enterFromSide(scene3d: Scene3dSpec, cast: PlannedCharacter[], group: { index: number; left: Left }[], durationSec: number, view: View): void {
  // The one in front leads; the rest follow as they were.
  const { vx, vz } = group[0]!.left.move!;
  const speed = Math.hypot(vx, vz);
  const dir: [number, number] = [vx / speed, vz / speed];
  const along = (l: Left) => l.x * dir[0] + l.z * dir[1];
  const leader = group.reduce((a, b) => (along(b.left) > along(a.left) ? b : a));
  const home: [number, number] = [SLOT_X.center, 2.2];
  const spot = (g: (typeof group)[number], lead: number): [number, number] => [
    onStage(home[0] + g.left.x - leader.left.x - dir[0] * lead),
    Math.max(STAGE_EDGE.back, Math.min(STAGE_EDGE.front, home[1] + g.left.z - leader.left.z - dir[1] * lead)),
  ];
  // The opening camera as if they had already arrived.
  const arrived = cast.slice();
  for (const g of group) {
    const [x, z] = spot(g, 0);
    const { carry: _carry, flowsOut: _flows, ...c } = cast[g.index]!;
    arrived[g.index] = { ...c, x, z };
  }
  const durationFrames = Math.round(durationSec * view.fps);
  const { pose } = sceneCamera({ ...withResolvedDressing(scene3d, arrived), durationFrames, fps: view.fps, width: view.width, height: view.height, ...(view.cameraStyle ? { cameraStyle: view.cameraStyle } : {}) }, 0);
  const [px, py, pz] = pose.pos;
  const f = [pose.lookAt[0] - px, pose.lookAt[1] - py, pose.lookAt[2] - pz] as const;
  const len = Math.hypot(...f) || 1;
  const flat = Math.hypot(f[0], f[2]) || 1;
  const inFrame = ([x, z]: [number, number]): boolean => {
    const d = [x - px, 1.4 - py, z - pz] as const;
    const depth = (d[0] * f[0] + d[1] * f[1] + d[2] * f[2]) / len;
    const side = (d[0] * -f[2] + d[2] * f[0]) / flat;
    return depth > 1.5 && Math.abs(side) / (depth * Math.tan((pose.fov * Math.PI) / 360) * (view.width / view.height)) <= 0.62;
  };
  let lead = Math.abs(dir[1]) > Math.abs(dir[0]) ? 2.5 : 4;
  while (lead > 0.1 && !inFrame(spot(leader, lead))) lead -= 0.1;
  for (const g of group) {
    const [x, z] = spot(g, lead);
    const c = cast[g.index]!;
    cast[g.index] = { ...c, x, z, carry: { ...c.carry!, lead: [dir[0] * lead, dir[1] * lead] } };
  }
}

/** Gives every character marked `continues` the state, look, place and travel it had at the end of the previous scene. */
export function carryOverCharacters(scenes: readonly Timed[], view: View = DEFAULT_VIEW): PlannedCharacter[][] {
  const out: PlannedCharacter[][] = [];
  for (const [i, scene] of scenes.entries()) {
    const last = scenes[i - 1];
    const lastCast = out[i - 1];
    const cast: PlannedCharacter[] = [];
    const continuing: { index: number; before: PlannedCharacter }[] = [];
    for (const c of scene.characters) {
      const before = c.continues && c.id ? lastCast?.find(p => p.id === c.id) : undefined;
      if (before) continuing.push({ index: cast.length, before });
      cast.push(before ? { ...c, ...carriedLook(before, c), carry: endState(before, last!.durationSec) } : c);
    }
    out.push(cast);
    if (!continuing.length || !last?.scene3d || !scene.scene3d || (scene.transition && TIME_JUMP_TRANSITIONS.has(scene.transition))) continue;

    const here = samePlace(last.scene3d, scene.scene3d);
    const ends = sceneEnd({ ...last, scene3d: last.scene3d }, lastCast!, new Set(continuing.map(c => c.before.id!)), scene.scene3d, view.fps);
    const entering: { index: number; left: Left }[] = [];
    for (const { index, before } of continuing) {
      const c = cast[index]!;
      const left = ends.get(before.id!)!;
      const placed = setsPosition(c);
      const goesOn = left.move && (!placed || Boolean(c.choreography?.length));
      const carry: CarriedState = {
        ...c.carry!,
        clockSec: (before.carry?.clockSec ?? 0) + last.durationSec,
        ...(here ? { from: { x: left.x, z: left.z }, ...(left.seat ? { seat: true as const } : {}) } : {}),
        ...(goesOn ? { move: left.move! } : {}),
      };
      cast[index] = { ...c, carry };
      if (goesOn) lastCast![lastCast!.indexOf(before)] = { ...before, flowsOut: true };
      if (placed) continue;
      if (here) {
        const { facing } = c.facing || c.flipX !== undefined || goesOn ? c : left;
        const y = c.y ?? before.y;
        cast[index] = { ...cast[index]!, x: clampSpec(left.x), z: clampSpec(left.z), ...(facing ? { facing } : {}), ...(y !== undefined ? { y } : {}) };
      } else if (goesOn) entering.push({ index, left });
    }
    if (entering.length) enterFromSide(scene.scene3d, cast, entering, scene.durationSec, view);
  }
  return out;
}

/** Positions stay inside what a script can say. */
const clampSpec = (v: number) => Math.max(-12, Math.min(12, v));

/**
 * Adds each scene-wide group reaction to every targeted character's own reactions (sorted by word, max 6 each):
 * "extras" skips characters with `speaking: true`; "all" includes them.
 */
export function expandGroupReactions(
  characters: CharacterSpec[],
  groups: { atWord: number; who?: "extras" | "all"; action?: CharacterSpec["action"]; gesture?: CharacterSpec["gesture"]; expression?: CharacterSpec["expression"]; fx?: CharacterSpec["fx"]; lookAt?: CharacterSpec["lookAt"] }[] | undefined,
): CharacterSpec[] {
  if (!groups?.length) return characters;
  return characters.map(c => {
    const mine = groups.filter(g => (g.who ?? "extras") === "all" || !c.speaking);
    if (!mine.length) return c;
    const added = mine.map(g => ({
      atWord: g.atWord,
      ...(g.action ? { action: g.action } : {}),
      ...(g.gesture !== undefined ? { gesture: g.gesture } : {}),
      ...(g.expression ? { expression: g.expression } : {}),
      ...(g.fx ? { fx: g.fx } : {}),
      ...(g.lookAt ? { lookAt: g.lookAt } : {}),
    }));
    const own = c.reactions ?? [];
    // Keep the character's own beats first when over the cap (the renderer orders beats by time).
    return { ...c, reactions: [...own, ...added].slice(0, 6) as CharacterSpec["reactions"] };
  });
}

type Estimated = Pick<ScriptJson, "scenes"> & Partial<Pick<ScriptJson, "format">>;
const WORDS_PER_SEC = 2.75;

/** Every scene's cast as the render plan would have it, with times estimated from word positions. */
function estimatedCast(script: Estimated): PlannedCharacter[][] {
  return carryOverCharacters(script.scenes.map(s => {
    const words = Math.max(1, parseTaggedNarration(s.narration).words.length);
    const characters = expandGroupReactions(s.characters ?? [], s.groupReactions).map(c => ({
      ...c,
      ...(c.reactions ? { reactions: c.reactions.map(r => ({ ...r, atPct: r.atPct ?? Math.min(1, (r.atWord ?? 0) / words) })) } : {}),
    }));
    const slowmo = s.scene3d?.slowmo;
    const scene3d = s.scene3d && slowmo ? { ...s.scene3d, slowmo: { ...slowmo, atPct: slowmo.atPct ?? Math.min(1, (slowmo.atWord ?? 0) / words) } } : s.scene3d;
    return { characters, durationSec: words / WORDS_PER_SEC, scene3d, transition: s.transition };
  }), { ...DEFAULT_VIEW, ...(script.format === "landscape-16x9" ? { width: 1920, height: 1080 } : {}) });
}

/**
 * The script with every carried state written in as if the scene had set it, for the script checks.
 * Reaction times come from word positions, since nothing is voiced yet.
 */
export function withCarriedState<T extends Estimated>(script: T): T {
  if (!script.scenes.some(s => s.characters?.some(c => c.continues))) return script;
  const carried = estimatedCast(script);
  return {
    ...script,
    scenes: script.scenes.map((s, i) => !s.characters ? s : {
      ...s,
      characters: s.characters.map((c, k) => {
        const planned = carried[i]![k]!;
        const from = planned.carry;
        if (!from) return c;
        const kept: Partial<CharacterSpec> = {};
        for (const key of [...LOOK_KEYS, "x", "y", "z", "facing", "facingMode"] as const)
          if (planned[key] !== undefined) Object.assign(kept, { [key]: planned[key] });
        const fx = c.fx ?? from.fx;
        const gesture = c.gesture ?? from.gesture;
        return {
          ...c,
          ...kept,
          action: c.action === DEFAULT_ACTION ? from.action : c.action,
          ...(gesture ? { gesture } : {}),
          expression: c.expression === DEFAULT_EXPRESSION ? from.expression : c.expression,
          ...(fx ? { fx } : {}),
        };
      }),
    }),
  };
}

/** Problems with how characters are marked `continues`. */
export function continuityErrors(scenes: ScriptJson["scenes"]): string[] {
  const errs: string[] = [];
  for (const [i, s] of scenes.entries()) {
    for (const c of s.characters ?? []) {
      if (!c.continues) continue;
      const who = c.id ?? c.role;
      if (!c.id) errs.push(`scene ${s.id}: "${who}" has continues but no id; give the character the same id in both scenes`);
      else if (i === 0) errs.push(`scene ${s.id}: "${who}" has continues, but this is the first scene`);
      else if (!scenes[i - 1]!.characters?.some(p => p.id === c.id)) errs.push(`scene ${s.id}: "${who}" has continues but is not in the previous scene (${scenes[i - 1]!.id})`);
    }
  }
  return errs;
}

/** How far off an estimated position may be before a jump is worth a warning (world units). */
const JUMP_TOLERANCE = 1.5;

/** Continuing characters that would visibly jump, turn back at the cut, or run out of stage. */
export function movementWarnings(script: Estimated): string[] {
  if (!script.scenes.some(s => s.characters?.some(c => c.continues))) return [];
  const out: string[] = [];
  for (const [i, cast] of estimatedCast(script).entries()) {
    const s = script.scenes[i]!;
    for (const [k, c] of cast.entries()) {
      const { from, move } = c.carry ?? {};
      const who = c.id ?? c.role;
      const points = [...(c.choreography ?? [])].sort((a, b) => a.atPct - b.atPct);
      const start = points[0]?.atPct === 0 ? points[0] : { x: c.x ?? SLOT_X[c.position], z: c.z ?? 2.2 };
      if (from && setsPosition(s.characters![k]!) && Math.hypot(start.x - from.x, start.z - from.z) > JUMP_TOLERANCE + (move ? Math.hypot(move.vx, move.vz) / 2 : 0))
        out.push(`scene ${s.id}: "${who}" jumps to another spot at the cut; the previous scene left them near x ${from.x.toFixed(1)}, z ${from.z.toFixed(1)}. Start there, or drop the position to carry on from it`);
      if (!move) continue;
      const goal = points.find(w => Math.hypot(w.x - start.x, w.z - start.z) > 0.1);
      if (goal && (goal.x - start.x) * move.vx + (goal.z - start.z) * move.vz < 0)
        out.push(`scene ${s.id}: "${who}" turns back the other way at the cut; send the first waypoint the way they were going, or turn them around before the scene ends`);
      if (!points.length) {
        const secs = Math.max(1, parseTaggedNarration(s.narration).words.length) / WORDS_PER_SEC;
        const frames = Math.max(2, Math.round(secs * DEFAULT_VIEW.fps));
        const end = evaluateActor3d({ ...c, flowsOut: false }, frames - 1, frames, DEFAULT_VIEW.fps);
        const past = { x: start.x + move.vx * secs, z: start.z + move.vz * secs };
        const stopsAtEdge = Math.abs(past.x) > STAGE_EDGE.x && Math.abs(end.x) > STAGE_EDGE.x - 1.5
          || past.z > STAGE_EDGE.front && end.z > STAGE_EDGE.front - 0.8
          || past.z < STAGE_EDGE.back && end.z < STAGE_EDGE.back + 1.5;
        if (stopsAtEdge) out.push(`scene ${s.id}: "${who}" reaches the edge of the stage and stops; give them a waypoint, a new action, or a shorter scene`);
      }
    }
  }
  return out;
}

/** Problems with scenes marked `continuesShot`. */
export function shotJoinErrors(scenes: ScriptJson["scenes"]): string[] {
  const errs: string[] = [];
  for (const [i, s] of scenes.entries()) {
    if (!s.continuesShot) continue;
    const before = scenes[i - 1];
    if (!before) {
      errs.push(`scene ${s.id}: continuesShot, but this is the first scene`);
    } else if (before.scene3d && s.scene3d) {
      if (!samePlace(before.scene3d, s.scene3d)) {
        errs.push(`scene ${s.id}: continuesShot, but ${before.id} is in a different place (ground, water, enclosure and backdrop must match)`);
      }
    } else if (before.geoMap && s.geoMap && !before.scene3d && !s.scene3d) {
      const rBefore = before.geoMap.renderer ?? "svg";
      const rNow = s.geoMap.renderer ?? "svg";
      // A globe3d map is always a globe, whatever projection says.
      const pBefore = rBefore === "globe3d" ? "globe" : (before.geoMap.projection ?? "mercator");
      const pNow = rNow === "globe3d" ? "globe" : (s.geoMap.projection ?? "mercator");
      const tBefore = before.geoMap.theme ?? "vice-twilight";
      const tNow = s.geoMap.theme ?? "vice-twilight";
      if (rBefore !== rNow) {
        errs.push(`scene ${s.id}: continuesShot geoMap must use ${before.id}'s renderer (${rBefore}), not ${rNow}`);
      } else if (pBefore !== pNow || tBefore !== tNow) {
        errs.push(`scene ${s.id}: continuesShot geoMap must match ${before.id}'s projection (${pBefore}) and theme (${tBefore})`);
      }
    } else {
      errs.push(`scene ${s.id}: continuesShot needs a 3D scene following another 3D scene, or a geoMap following another geoMap`);
    }
    if (s.transition) errs.push(`scene ${s.id}: continuesShot has no cut, so it can't have a transition (${s.transition}); remove one`);
  }
  return errs;
}

/** How far something reaches from its middle, seen from above. */
const reach = (sp: Scene3dSpec["setPieces"][number]) => Math.max(0, ...sp.parts.map(p => Math.hypot(p.pos?.[0] ?? 0, p.pos?.[2] ?? 0) + Math.max(p.size[0], p.size[2]) / 2));
const DOORWAY_GAP_M = 1;

/** Problems with scenes that have a `passage`. */
export function passageErrors(scenes: ScriptJson["scenes"]): string[] {
  const errs: string[] = [];
  const isWorld = (s: Scene3dSpec | undefined) => Boolean(s && !s.machine && !s.model && !s.toilet);
  for (const [i, s] of scenes.entries()) {
    const p = s.passage, before = scenes[i - 1], bad = (m: string) => errs.push(`scene ${s.id}: passage ${m}`);
    if (!p) continue;
    if (!before) { bad("on the first scene; there is no place to come from"); continue; }
    if (s.transition) bad(`has no cut, so it can't have a transition (${s.transition}); remove one`);
    if (s.continuesShot) bad("and continuesShot can't go together; continuesShot is for the same place, passage for a different one");
    const from = before.scene3d;
    if (!from || !s.scene3d || !isWorld(from) || !isWorld(s.scene3d)) { bad("needs a 3D place following another 3D place, not a map, card, machine or model"); continue; }
    // Two hills can have the same ground and sky, so what stands there counts too.
    if (!s.continuesShot && samePlace(from, s.scene3d) && JSON.stringify(from.setPieces ?? []) === JSON.stringify(s.scene3d.setPieces ?? [])) bad(`joins two scenes in the same place (${before.id}); use continuesShot`);
    if (p.through !== "doorway") {
      if (p.at || p.size || p.turn !== undefined) bad(`through ${p.through} takes no at, size or turn; those are for a doorway`);
    } else if (!p.at) bad(`through a doorway needs \`at\`: where the doorway stands in ${before.id}`);
    else if (!from.enclosure && !(from.setPieces ?? []).some(sp => Math.hypot(sp.pos[0] - p.at![0], sp.pos[2] - p.at![2]) <= reach(sp) + DOORWAY_GAP_M)) bad(`puts a doorway at [${p.at.join(", ")}], where nothing stands in ${before.id}; put it on a building or wall`);
    if (p.side && p.through !== "past") bad(`through ${p.through} takes no side; that is for going past something`);
  }
  return errs;
}

/** Scenes of a one-take that start with a cut. */
export const sceneCuts = (scenes: ScriptJson["scenes"]): string[] => scenes.slice(1).filter(s => !s.continuesShot && !s.passage).map(s => s.id);

/** Problems with a script that is one shot through its places. */
export function oneTakeErrors(d: Pick<ScriptJson, "scenes" | "oneTake" | "world">, maxCuts: number): string[] {
  if (!d.oneTake) return [];
  if (d.world) return ['oneTake is for a shot through the places of the scenes; a script with a "world" is already one shot, so remove one of the two'];
  const errs: string[] = [], cuts = sceneCuts(d.scenes);
  if (d.oneTake === "one-take") errs.push(...cuts.map(id => `scene ${id}: a one-take has no cuts; add continuesShot (same place) or a passage (another place)`));
  else if (cuts.length < 1 || cuts.length > maxCuts) errs.push(`oneTake: ${cuts.length || "no"} cut${cuts.length === 1 ? "" : "s"}${cuts.length ? ` (${cuts.join(", ")})` : ""}; "one-take-cuts" needs 1 to ${maxCuts}`);
  for (const s of d.scenes) {
    if (s.role === "outro" || s.role === "shoutout") errs.push(`scene ${s.id}: a one-take ends on its last picture; remove the ${s.role} scene`);
    for (const sh of s.scene3d?.shots ?? []) if (!shouldSmoothSwoop(sh.camera as Scene3dSpec["camera"], sh.smooth)) errs.push(`scene ${s.id}: shot ${sh.camera} cuts inside a one-take; use a camera that glides and no "smooth": false`);
  }
  return errs;
}

/** The same way from place to place, over and over. */
export function passageWarnings(scenes: ScriptJson["scenes"]): string[] {
  const ways = scenes.flatMap(s => (s.passage ? [{ id: s.id, through: s.passage.through }] : []));
  return ways.flatMap((w, i) => (i >= 2 && ways[i - 1]!.through === w.through && ways[i - 2]!.through === w.through ? [`scene ${w.id}: third passage in a row through ${w.through === "past" ? "something close" : w.through}; use another kind`] : []));
}

/** Things that would pop in or out where two scenes join as one shot. */
export function shotJoinWarnings(scenes: ScriptJson["scenes"]): string[] {
  const out: string[] = [];
  for (const [i, s] of scenes.entries()) {
    const before = scenes[i - 1];
    const a = before?.scene3d, b = s.scene3d;
    if (!s.continuesShot || !a || !b) continue;
    const pops = (what: string) => out.push(`scene ${s.id}: ${what} would pop at the join with ${before!.id}, which plays as one shot`);
    const were = before!.characters ?? [], are = s.characters ?? [];
    const key = (c: CharacterSpec) => c.id ?? c.role;
    for (const c of were) if (!are.some(o => key(o) === key(c))) pops(`"${key(c)}" leaving`);
    for (const c of are) {
      const same = were.find(o => key(o) === key(c));
      if (!same) pops(`"${key(c)}" arriving`);
      else if (!c.continues) out.push(`scene ${s.id}: "${key(c)}" isn't marked continues, so they would pop at the join with ${before!.id}`);
      else {
        const look = carriedLook(same, c);
        if (LOOK_KEYS.some(k => JSON.stringify(look[k] ?? null) !== JSON.stringify(same[k] ?? null))) pops(`"${key(c)}" changing clothes or held items`);
      }
    }
    const changed = (k: keyof Scene3dSpec, was: unknown = a[k]) => {
      const empty = (v: unknown) => v === undefined || (Array.isArray(v) && v.length === 0);
      if (!(empty(was) && empty(b[k])) && JSON.stringify(was) !== JSON.stringify(b[k])) pops(`different ${k}`);
    };
    changed("lighting", a.lightingTo ?? a.lighting);
    for (const k of ["weather", "era", "envPalette", "letterbox", "props", "setPieces", "dressing", "practicals", "animals", "crowd"] as const) changed(k);
  }
  return out;
}
