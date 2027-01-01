/** Where 3D people are in an ordinary scene: facing each other, on a seat, along a bed, on a mount, in the water. Pure. */
import type { PlannedCharacter } from "../../../src/script/carryOver.ts";
import type { ActorAction, DressingItemSpec, Scene3dSpec } from "../../../src/script/scriptJson.ts";
import { actorKey, CHAIR_SEAT_TOP, computeSocialContext, facingHorizontalDir, facingToYaw, gazeTarget, type Actor3dState } from "../actor3d.ts";
import { DRESSING_FOOTPRINT, surfaceHeightAt } from "../dressing.ts";
import { EQUINE_SADDLE_Y } from "../animal3d.ts";
import type { CatalogEntryInfo } from "../modelMatch.ts";
import { MOTORCYCLE } from "../realisticVehicles.ts";
import { motorcycleFit, rideFitFor } from "../rideFit.ts";
import { nearestPartner } from "../storyActions.ts";
import { ARCHERY_ACTIONS, VOLLEY_REACH } from "../archery.ts";
import { stageCast } from "../stageCast.ts";
import { worldZonesFor } from "../worldPlacement.ts";
import { ACTIONS } from "./actions/index.ts";
import { STATURE } from "./figure.ts";
import { faceFor } from "./looks.ts";
import { SCENE_PEOPLE_SCALE } from "./settings.ts";
import type { Way } from "./steps.ts";

type Scene = Pick<Scene3dSpec, "dressing" | "setPieces" | "props" | "water" | "ground"> & Scene3dSpec;
export type Spot3 = readonly [number, number, number];
export type Placed = {
  /** Between the feet, or under the hips of someone lying; which way they face. */
  x: number; y: number; z: number; yaw: number;
  /** Units of the scene in a metre of this body. */
  size: number;
  /** Top of the seat above the feet, in units of the scene. */
  seat: number;
  /** The other person of an action for two: their number in the cast. */
  mate?: number | undefined;
  /** Hip joints, grips and pegs of a vehicle, in units from the feet: forward, up, outwards. */
  bike?: { saddle: readonly [number, number]; grip: Spot3; pegs: readonly [Spot3, Spot3] } | undefined;
  /** A gift that changes hands: how far along, and who gives. */
  pass?: { gives: boolean; to: number; progress: number } | undefined;
};
const { max, min, sin, cos, PI, abs, hypot, atan2 } = Math;
const ease = (t: number) => { const c = max(0, min(1, t)); return c * c * (3 - 2 * c); };
export const wrap = (a: number) => atan2(sin(a), cos(a));
/** From one direction to another, the short way round. */
const veer = (a: number, b: number, k: number) => a + wrap(b - a) * k;

export const sizeOf = (c: PlannedCharacter, i: number): number => (SCENE_PEOPLE_SCALE * faceFor(c, actorKey(c, i), "varied").figure.height) / STATURE;
const sizes = new WeakMap<object, number>();
const size = (c: PlannedCharacter, i: number) => { const known = sizes.get(c) ?? sizeOf(c, i); sizes.set(c, known); return known; };

/** Where the seat of a piece of furniture is: its top, how far to each side one can sit, and how far forward. */
export const SEATS: Partial<Record<DressingItemSpec["kind"], { top: number; aside: number; forward: number }>> = {
  chair: { top: CHAIR_SEAT_TOP, aside: 0, forward: 0.02 }, armchair: { top: 0.7, aside: 0, forward: 0.12 }, sofa: { top: 0.91, aside: 0.95, forward: 0.12 }, bed: { top: 0.88, aside: 0, forward: 0 }, crate: { top: DRESSING_FOOTPRINT.crate[1], aside: 0, forward: 0 },
};
/** Tops that people lie on, where the outline of the furniture is higher or lower than its cushion. */
const BEDS: Partial<Record<DressingItemSpec["kind"], number>> = { bed: 0.88, sofa: 0.91 };

const into = (d: Pick<DressingItemSpec, "pos" | "rotY">, x: number, z: number) => { const a = d.rotY ?? 0, dx = x - d.pos[0], dz = z - d.pos[2]; return [dx * cos(a) - dz * sin(a), dx * sin(a) + dz * cos(a)] as const; };
const outOf = (d: Pick<DressingItemSpec, "pos" | "rotY">, lx: number, lz: number) => { const a = d.rotY ?? 0; return [d.pos[0] + lx * cos(a) + lz * sin(a), d.pos[2] - lx * sin(a) + lz * cos(a)] as const; };
const under = (items: readonly DressingItemSpec[], kinds: Partial<Record<DressingItemSpec["kind"], unknown>>, x: number, z: number, near: number) => {
  let best: DressingItemSpec | undefined, dist = Infinity;
  for (const d of items) {
    if (!kinds[d.kind]) continue;
    const [w, , deep] = DRESSING_FOOTPRINT[d.kind], k = d.scale ?? 1, [lx, lz] = into(d, x, z);
    if (abs(lx) > (w * k) / 2 + near || abs(lz) > (deep * k) / 2 + near) continue;
    const l = hypot(lx, lz); if (l < dist) { best = d; dist = l; }
  }
  return best;
};

/** Top of the seat that stands at a place, if there is one. */
export const seatAt = (items: readonly DressingItemSpec[], x: number, z: number): number | undefined => { const d = under(items, SEATS, x, z, 0.15), s = d && SEATS[d.kind]; return d && s ? d.pos[1] + s.top * (d.scale ?? 1) : undefined; };

/** How much an action is in effect, and the one before it. */
export const blendOf = (st: Pick<Actor3dState, "action" | "prevAction" | "actionBlend" | "actionElapsedSec">) =>
  st.prevAction === st.action ? 1 : st.action === "loose_arrow" || st.prevAction === "loose_arrow" ? max(0, min(1, st.actionBlend)) : ease(st.actionElapsedSec / (STARTS.has(st.action) ? 0.26 : 0.44));
/** Bodies need longer to change than drawings do, but not when startled. */
const STARTS = new Set<ActorAction>(["shocked", "gasp", "take_hit", "dive_cover"]);
const familyOf = (a: ActorAction) => ACTIONS[a].family;
const RIDES = new Set<ActorAction>(["ride_mount", "cavalry_charge", "mounted_archery"]);
/** Meets another person: an action for two, or an answer to one. */
const meets = (st: Actor3dState, a: ActorAction) => familyOf(a) === "pair" || (st.partnerDir !== undefined && familyOf(a) !== "resting");
/** Seconds to come together. */
const MEET_SEC = 0.6;

/** How far a gift is on its way: below 0 not yet, above 1 long over. */
function passOf(cast: readonly PlannedCharacter[], i: number, pct: number): Placed["pass"] {
  const c = cast[i]!, gives = Boolean(c.holding?.passTo), giver = gives ? i : cast.findIndex(o => c.id !== undefined && o.holding?.passTo === c.id), h = cast[giver]?.holding;
  if (!h?.passTo) return undefined;
  const to = gives ? cast.findIndex(o => o.id === h.passTo) : giver;
  return to < 0 || to === i ? undefined : { gives, to, progress: (pct - h.passAtPct) / h.passDurationPct };
}

/** Everyone at one moment. `pct` is how much of the scene has gone by. */
export function placePeople(scene: Scene3dSpec, cast: readonly PlannedCharacter[], states: readonly Actor3dState[], pct: number): Placed[] {
  const items = (scene as Scene).dressing ?? [], water = worldZonesFor(scene);
  const out = states.map((st, i): Placed => {
    const c = cast[i]!, k = size(c, i);
    return { x: st.x, y: st.y - (st.bob ?? 0) + (c.y ?? 0), z: st.z, yaw: st.facingYaw ?? facingToYaw(st.facing), size: k, seat: CHAIR_SEAT_TOP, pass: passOf(cast, i, pct) };
  });
  // People who do something together turn to each other and stand as far apart as it needs.
  states.forEach((st, i) => {
    const me = out[i]!, now = blendOf(st), giving = me.pass && me.pass.progress > -0.35 && me.pass.progress < 1.5 ? me.pass : undefined;
    const act = giving ? undefined : meets(st, st.action) ? st.action : meets(st, st.prevAction) && now < 1 ? st.prevAction : undefined;
    if (!giving && !act) return;
    const j = giving ? giving.to : nearestPartner(i, states); if (j < 0) return;
    const other = out[j]!, dx = states[j]!.x - st.x, dz = states[j]!.z - st.z, dist = hypot(dx, dz); if (dist < 1e-3) return;
    const leaving = !giving && act !== st.action, want = giving ? 0.92 : ACTIONS[act!].gap, sits = (s: Actor3dState) => /seated|resting/.test(familyOf(s.action)) || s.mounted;
    const both = giving || (meets(states[j]!, states[j]!.action) && states[j]!.partnerDir === undefined && st.partnerDir === undefined && ACTIONS[states[j]!.action].gap !== undefined);
    const shift = want === undefined || sits(st) || (st.partnerDir !== undefined && !giving) ? 0 : (dist - (want * (me.size + other.size)) / 2) * (both && !sits(states[j]!) ? 0.5 : 1);
    const sec = max(MEET_SEC, abs(shift) / 2.6), since = st.prevAction === st.action ? Infinity : st.actionElapsedSec;
    const w = giving ? ease((giving.progress + 0.35) / 0.35) * (1 - ease((giving.progress - 1.1) / 0.4)) : leaving ? 1 - ease(since / sec) : ease(since / sec);
    me.x += (dx / dist) * shift * w; me.z += (dz / dist) * shift * w;
    me.yaw = veer(me.yaw, atan2(dx, dz), sits(st) ? 0.3 * w : w); me.mate = j;
  });
  states.forEach((st, i) => {
    const me = out[i]!, c = cast[i]!, now = blendOf(st), part = (is: (a: ActorAction) => boolean) => (is(st.action) ? now : 0) + (is(st.prevAction) ? 1 - now : 0);
    const sits = part(a => familyOf(a) === "seated");
    if (sits > 0 && !c.y) {
      const d = under(items, SEATS, st.x, st.z, 0.3), s = d && SEATS[d.kind];
      if (d && s) {
        const k = d.scale ?? 1, [lx] = into(d, st.x, st.z), [x, z] = outOf(d, max(-s.aside * k, min(s.aside * k, lx)), s.forward * k), w = ease(sits), front = d.rotY ?? 0;
        me.seat = d.pos[1] + s.top * k;
        if (d.kind !== "bed" && d.kind !== "crate") { me.x += (x - me.x) * w; me.z += (z - me.z) * w; if (abs(wrap(front - me.yaw)) < 1) me.yaw = veer(me.yaw, front, w); }
      }
    }
    const lies = part(a => familyOf(a) === "resting");
    if (lies > 0) {
      const d = under(items, BEDS, st.x, st.z, 0.05), w = ease(lies);
      if (d && !c.y) {
        const [wide, , deep] = DRESSING_FOOTPRINT[d.kind], k = d.scale ?? 1, [lx] = into(d, st.x, st.z), long = deep >= wide;
        // Along the bed with the head on a pillow; along a sofa between its arms.
        const pillow = abs(lx) < 0.12 ? 0 : lx < 0 ? -0.55 : 0.55, [x, z] = outOf(d, (long ? pillow : 0) * k, long ? 0.06 : 0.12 * k), way = (d.rotY ?? 0) + (long ? 0 : facingHorizontalDir(st.facing) === -1 ? -PI / 2 : PI / 2);
        me.x += (x - me.x) * w; me.z += (z - me.z) * w; me.y += (d.pos[1] + BEDS[d.kind]! * k) * w; me.yaw = veer(me.yaw, way, w);
      } else {
        me.yaw = veer(me.yaw, facingHorizontalDir(st.facing) === -1 ? -PI / 2 : PI / 2, w);
        if (!c.y) me.y += surfaceHeightAt(items, st.x, st.z) * w;
      }
    }
    if ((st.moveMode === "swim" || st.action === "swim_stroke") && water.waterLayout !== "none") me.y = water.waterY - 0.76 * me.size;
    if (st.action === "carried") {
      // In the arms of the nearest person who carries.
      let j = -1, near = 3.2; states.forEach((o, n) => { const d = hypot(o.x - st.x, o.z - st.z); if (n !== i && o.action === "carry" && d < near) { near = d; j = n; } });
      if (j >= 0) { const by = out[j]!; me.x = by.x + sin(by.yaw) * 0.36 * by.size; me.z = by.z + cos(by.yaw) * 0.36 * by.size; me.y = by.y + 1.02 * by.size - 0.95 * me.size; me.yaw = by.yaw - PI / 2; me.mate = j; }
    }
    if (st.action === "ride_moto" || st.prevAction === "ride_moto") me.bike = bikeUnder(scene, c, facingHorizontalDir(st.facing) === -1 ? -1 : 1, me.size);
    if (c.mount || RIDES.has(st.action)) { const dir = facingHorizontalDir(st.facing) === -1 ? -1 : 1; me.yaw = (dir * PI) / 2; }
  });
  return out;
}
/** Feet of someone whose hips are on a saddle this high. */
export const saddleTop = (horse: number, bounce: number) => EQUINE_SADDLE_Y * horse + bounce * horse;

/** Saddle, bars and pegs of the bike someone rides, from between their feet. */
function bikeUnder(scene: Scene3dSpec, c: PlannedCharacter, dir: 1 | -1, k: number): Placed["bike"] {
  const ride = rideFitFor(scene.setPieces ?? [], c), piece = scene.setPieces?.find(p => p.footrest && (p.attachTo === c.id || p.attachTo === c.role)), y = c.y ?? 0;
  const fit = piece && motorcycleFit(piece, MOTORCYCLE.peg, 2.1, dir);
  if (piece && fit) {
    const s = (piece.scale ?? 1) * fit.scale, x0 = (piece.pos[0] + fit.x * (piece.scale ?? 1)) * dir, at = (x: number, up: number, z: number): Spot3 => [x0 + x * s, piece.pos[1] + up * s - y, z * s], peg = at(MOTORCYCLE.peg[0], MOTORCYCLE.peg[1], 0.2), saddle = at(-0.2, 0.985, 0);
    return { saddle: [saddle[0], saddle[1]], grip: at(0.345, 1.285, 0.345), pegs: [peg, peg] };
  }
  const f = ride?.foot ?? [0.08, 0.3], peg: Spot3 = [f[0] * dir, f[1], 0.17 * k];
  return { saddle: [f[0] * dir - 0.12 * k, f[1] + 0.56 * k], grip: [f[0] * dir + 0.42 * k, f[1] + 0.74 * k, 0.27 * k], pegs: [peg, peg] };
}

/** Where someone looks. */
export type Look = readonly [number, number, number] | "camera";
/** One person through the whole scene. */
export type Track = Way & { look: Look[]; fx: (string | undefined)[]; action: ActorAction[]; mode: Actor3dState["moveMode"][]; size: number };
export function tracksOf(scene: Scene3dSpec, cast: readonly PlannedCharacter[], frames: number, fps: number, catalog?: Readonly<Record<string, CatalogEntryInfo>>): Track[] {
  const n = frames + 1, out = cast.map((c, i): Track => ({ x: new Float32Array(n), z: new Float32Array(n), yaw: new Float32Array(n), look: [], fx: [], action: [], mode: [], size: size(c, i) }));
  for (let f = 0; f < n; f++) {
    const pct = f / max(1, frames), states = stageCast(scene, cast, f, frames <= 1 ? 0 : min(1, f / (frames - 1)), frames, fps, catalog), placed = placePeople(scene, cast, states, pct), looks = looksOf(cast, states, fps);
    out.forEach((t, i) => {
      const p = placed[i]!, st = states[i]!;
      t.x[f] = p.x; t.z[f] = p.z; t.yaw[f] = f ? t.yaw[f - 1]! + wrap(p.yaw - t.yaw[f - 1]!) : p.yaw; t.look.push(looks[i]!); t.fx.push(st.fx); t.action.push(st.action); t.mode.push(st.moveMode);
    });
  }
  return out;
}
export function looksOf(cast: readonly PlannedCharacter[], states: readonly Actor3dState[], fps: number): Look[] {
  const social = computeSocialContext(states, fps), at = states.map(s => [s.x, s.z] as [number, number]), say = states.map(s => s.lookAt);
  return states.map((s, i) => (!s.lookAt && social[i]?.reactiveGaze ? social[i]!.reactiveGaze! : gazeTarget(i, cast as PlannedCharacter[], at, say)));
}

/** Where acts take the head, for the camera: seconds since it began, metres ahead and metres up, for someone of 1.75. */
const HEADS: Partial<Record<ActorAction, readonly (readonly [number, number, number])[]>> = {
  bow_respect: [[0, 0, 1.6], [0.7, 0.36, 1.38]], beg_plead: [[0, 0, 1.6], [0.8, 0.04, 1.21]], kneel: [[0, 0, 1.6], [0.8, 0.14, 1.19]], kneel_hug: [[0, 0, 1.6], [0.8, 0.08, 1.2]], crouch_inspect: [[0, 0, 1.6], [0.6, 0.28, 1.04]],
  crawl: [[0, 0.65, 0.64]], swim_stroke: [[0, 0.66, 0.94]], climb_ladder: [[0, 0.1, 1.81]], falling: [[0, -0.1, 1.98]], carried: [[0, -0.61, 1.37]], row: [[0, 0.1, 1.05]], plant_rice: [[0, 0.42, 1.08]], dig_shovel: [[0, 0.3, 1.45]], tumble: [[0, 0, 0.6]],
  hide_under: [[0, 0, 1.6], [0.5, 0.33, 0.57]], collapse: [[0, 0, 1.6], [0.5, 0.24, 1.14], [0.8, 0.24, 1.13], [1.2, 0.64, 0.37], [1.6, 0.65, 0.11]], faceplant: [[0, 0, 1.6], [0.2, 0.55, 1.43], [0.5, 0.76, 0.67], [0.8, 0.65, 0.12]],
  trip_fall: [[0, 0, 1.6], [0.5, 0.42, 1.51], [0.8, 0.76, 0.71], [1.1, 0.65, 0.12]], dive_cover: [[0, 0, 1.6], [0.2, 0.63, 1.18], [0.5, 0.69, 0.32], [0.8, 0.66, 0.12]], faint: [[0, 0, 1.6], [0.5, -0.12, 1.55], [0.8, -0.29, 1.32], [1.2, -0.55, 0.94], [2, -0.96, 0.25]],
};
/** Whether what someone does, or has just done, takes the head away from standing height. */
export const headMoves = (st: Actor3dState) => st.action in HEADS || (blendOf(st) < 1 && st.prevAction in HEADS);
export function headOf(action: ActorAction, e: number): [number, number] {
  const keys = HEADS[action]; if (!keys) return [0, 1.53];
  const i = keys.findIndex(k => k[0] > e); if (i < 0) return [keys.at(-1)![1], keys.at(-1)![2]]; if (i === 0) return [keys[0]![1], keys[0]![2]];
  const [a, b] = [keys[i - 1]!, keys[i]!], t = (e - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** The middle of the face as people are drawn, for the camera. */
export function faceOf3d(p: Placed, st: Actor3dState, spec: PlannedCharacter): [number, number, number] {
  const lies = familyOf(st.action) === "resting" ? blendOf(st) : 0, down = lyingFace(p); if (lies >= 1) return down;
  const sits = familyOf(st.action) === "seated" || p.bike ? blendOf(st) : 0, k = blendOf(st), was = headOf(st.prevAction, st.prevActionElapsedSec ?? 9), now = headOf(st.action, st.actionElapsedSec), ahead = (1 - sits) * (was[0] + (now[0] - was[0]) * k) * p.size;
  const up = (1 - sits) * (was[1] + (now[1] - was[1]) * k) * p.size + sits * ((p.bike?.saddle[1] ?? p.seat) + 0.63 * p.size), y = p.y + up + (spec.mount ? 0.8 : 0);
  const x = p.x + sin(p.yaw) * ahead, z = p.z + cos(p.yaw) * ahead; return [x + (down[0] - x) * lies, y + (down[1] - y) * lies, z + (down[2] - z) * lies];
}

/** The face of someone who lies along a bed, for the camera. */
export const lyingFace = (p: Placed): [number, number, number] => [p.x - sin(p.yaw) * 0.76 * p.size, p.y + 0.2 * p.size, p.z - cos(p.yaw) * 0.76 * p.size];

/** Where the bow hand is at full draw, for a body of size 1: ahead, up and to its right. */
const BOW_HAND = [0.736, 1.48, 0.109] as const;
/** The scene's arrows, each leaving level from the bow of the archer who shoots it. Volleys and arrows with a scripted arc stay as written. */
export function arrowsFromBows(scene: Scene3dSpec, cast: readonly PlannedCharacter[], frames: number, fps: number, catalog?: Readonly<Record<string, CatalogEntryInfo>>): Scene3dSpec {
  const mine = (p: NonNullable<Scene3dSpec["projectiles"]>[number]) => (p.kind === "arrow" || p.kind === "bolt") && (p.count ?? 1) === 1 && p.arcHeight === undefined;
  if (!scene.projectiles?.some(mine)) return scene;
  const tracks = tracksOf(scene, cast, frames, fps, catalog);
  return { ...scene, projectiles: scene.projectiles.map(p => {
    if (!mine(p)) return p;
    const f = max(0, min(frames, Math.round((p.atPct ?? 0.15) * frames))), away = (t: Track) => Math.hypot(t.x[f]! - p.from[0], t.z[f]! - p.from[2]);
    const archer = tracks.filter((t, i) => !cast[i]!.mount && ARCHERY_ACTIONS.has(t.action[f]!) && away(t) <= VOLLEY_REACH).sort((a, b) => away(a) - away(b))[0];
    if (!archer) return p;
    const [ahead, up, right] = BOW_HAND.map(v => v * archer.size) as [number, number, number], yaw = archer.yaw[f]!, y = up;
    return { ...p, from: [archer.x[f]! + sin(yaw) * ahead - cos(yaw) * right, y, archer.z[f]! + cos(yaw) * ahead + sin(yaw) * right], arcHeight: max(0, y - (p.landOn === "aim" ? p.to[1] : 0)) / 4 };
  }) };
}
