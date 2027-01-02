/** From a character in a script, at a moment, to a 3D person's stance, face and gaze. Pure: every frame stands on its own. */
import type { ActorAction, CharacterGesture, CharacterSpec } from "../../../src/script/scriptJson.ts";
import { actorBlinkAmount, eyeGlanceOffset, type Actor3dState } from "../actor3d.ts";
import { GESTURE_REGISTRY } from "../gestures.ts";
import { pageArms, pageWeight } from "./page.ts";
import { handTargetWeight, type ArmPoseName, type HandTargetSpec } from "../motionClip.ts";
import { done, going, idle, longSkirt, type Act, type Ctx, type Gait, type PropUse } from "./actions/core.ts";
import { ACTIONS } from "./actions/index.ts";
import { blendFaces, EXPRESSIONS, type Face } from "./face.ts";
import { settle, type Rig } from "./rig.ts";
import { armsFor, BOTH, closedOn, closedRound, closing, heldBy, heldIn, type Carrying, type Held } from "./held.ts";
import { SCENE_PEOPLE_SCALE } from "./settings.ts";
import { blendOf, wrap, type Look, type Placed, type Track } from "./stage.ts";
import { arm, blend, HANDS, HANGING, on, type Arm, type Leg, type P3, type Stance } from "./stance.ts";
import { stepsAt, walksOf, wayAt, type Walk } from "./steps.ts";
export { SCENE_PEOPLE_SCALE };

const { max, min, sin, cos, PI, abs, hypot, atan2 } = Math, TAU = PI * 2;
const ease = (t: number) => { const c = max(0, min(1, t)); return c * c * (3 - 2 * c); };
const hold = (v: number, most: number) => max(-most, min(most, v));
const RUNS = new Set<ActorAction>(["running", "run_panic", "charge"]);

/** What someone does: a standing person who moves runs, swims or climbs as their movement says. */
export function doing(action: ActorAction, mode: Actor3dState["moveMode"]): ActorAction {
  if (action !== "standing") return action;
  return mode === "sprint" ? "running" : mode === "swim" ? "swim_stroke" : mode === "climb" ? "climb_ladder" : mode === "fall" ? "falling" : mode === "sit" ? "sit_idle" : action;
}
/** Metres of a whole stride for each way of going, at a speed in metres a second. */
export function strideFor(action: ActorAction, speed: number, skirted = false): number {
  if (skirted) return max(0.5, min(1.3, 0.45 + 0.4 * speed));
  if (RUNS.has(action)) return max(1.1, min(2.7, 0.5 + 0.62 * speed));
  const most = ({ crawl: 0.7, sneak: 0.9, limp: 0.85, push_cart: 1.1, pulling: 0.9, dragged_away: 0.7 } as Partial<Record<ActorAction, number>>)[action] ?? 1.65;
  return max(0.55, min(most, 0.5 + 0.62 * speed));
}
export { longSkirt };
export const walksFor = (t: Track, fps: number, long = false): Walk[] => walksOf(t, fps, t.size, (speed, f) => strideFor(doing(t.action[f]!, t.mode[f]!), speed, long));

/** The mean of what `of` was over a stretch of time that ended `late` seconds ago, more in its middle: a smooth turn that starts later. */
function followed(of: (f: number) => number, frame: number, fps: number, late: number, long: number): number {
  const n = 9; let [sum, w] = [0, 0];
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, k = sin(PI * u) ** 2; sum += k * of(frame - (late + u * long) * fps); w += k; }
  return sum / w;
}
/** The way eyes, head and chest are turned, from the way the body faces: to the left and up. Eyes go first, then the head, then the chest. */
export function looking(o: { track: Track; frame: number; fps: number; at: { x: number; y: number; z: number; yaw: number; size: number }; camera: readonly [number, number, number] }) {
  const { track, frame, fps, at, camera } = o, n = track.look.length - 1;
  const seen = (f: number) => {
    const l: Look = track.look[Math.round(max(0, min(n, f)))] ?? "camera", [x, y, z] = l === "camera" ? camera : l, side = wrap(atan2(x - at.x, z - at.z) - at.yaw);
    // Eyes of others are told at the height that 2D people have, which is that of an adult here too.
    const up = atan2(y - at.y - 1.62 * at.size, max(0.6, hypot(x - at.x, z - at.z)));
    // Nobody twists round for something behind them.
    return [side * ease((2.5 - abs(side)) / 0.6), hold(up, 0.5)] as const;
  };
  const part = (late: number, long: number) => [0, 1].map(k => followed(f => seen(f)[k as 0 | 1], frame, fps, late, long)) as [number, number];
  const [eyes, head, chest] = [part(0, 0.12), part(0.07, 0.4), part(0.2, 0.6)];
  const body = hold(chest[0] * 0.22, 0.3), turn = hold(head[0] * 0.72, 0.95), nod = hold(head[1] * 0.55, 0.3);
  return { chest: body, head: [turn, nod] as const, eyes: [hold(eyes[0] - turn, 0.42), hold(eyes[1] - nod, 0.28)] as const, wants: eyes };
}

/** Feet change places with small steps, one and then the other, when both ways of standing are on the ground. */
function stepOver(a: Stance, b: Stance, k: number): Stance {
  const s = blend(a, b, k); if (k <= 0 || k >= 1) return s;
  const flat = (l: Leg) => l.loose < 0.1 && abs(l.at[1]) < 0.07;
  const legs = [0, 1].map(i => {
    const [p, q] = [a.legs[i]!, b.legs[i]!], far = hypot(p.at[0] - q.at[0], p.at[2] - q.at[2]);
    if (!flat(p) || !flat(q) || far < 0.02) return s.legs[i]!;
    const t = max(0, min(1, i ? k * 2 - 1 : k * 2)), m = blend(a, b, ease(t)).legs[i]!, up = min(0.07, far * 0.4) * sin(PI * t);
    return { ...m, at: [m.at[0], m.at[1] + up, m.at[2]] as P3, pitch: m.pitch - 0.35 * sin(PI * t) * min(1, far * 4) };
  }) as unknown as Stance["legs"];
  return { ...s, legs };
}

/** A script's five key poses for an arm. */
export const ARMS: Record<ArmPoseName, Arm> = {
  rest: HANGING,
  reach: arm([0.93, -0.06, 0.06], { elbow: [-0.2, -0.9, 0.5], fingers: [1, 0, -0.05], palm: [0, -0.7, -0.6], aim: 0.9, shape: HANDS.flat }),
  offer: arm([0.76, -0.38, 0.06], { elbow: [-0.5, -0.8, 0.5], fingers: [1, 0.1, 0], palm: [0, 1, -0.2], aim: 1, shape: HANDS.open }),
  receive: arm([0.5, -0.42, 0.0], { elbow: [-0.6, -0.7, 0.6], fingers: [0.85, 0.2, -0.4], palm: [-0.2, 0.9, -0.4], aim: 1, shape: HANDS.open }),
  retract: arm([0.2, -0.36, 0.12], { elbow: [-1, -0.3, 0.6], fingers: [0.8, 0.5, -0.3], palm: [0, 0, -1], aim: 0.8, shape: HANDS.rest }),
};
const mixArm = (a: Arm, b: Arm, k: number): Arm => { const s = (x: Arm) => ({ ...IDLE_ARMS, arms: [x, x] as const }); return blend(s(a), s(b), k).arms[0]; };
const IDLE_ARMS = idle({ t: 0 });
const EASES: Record<string, (t: number) => number> = { linear: t => t, inCubic: t => t ** 3, outCubic: t => 1 - (1 - t) ** 3, inOutCubic: t => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2) };
function segmentsArm(list: NonNullable<CharacterSpec["motionSegments"]>, pct: number, i: 0 | 1, base: Arm): Arm {
  let from = base; const side = i ? "left" : "right";
  for (const s of list.filter(s => s.arm === side || s.arm === "both").sort((a, b) => a.start - b.start)) {
    const [p0, p1] = [s.phaseStart ?? 0, s.phaseEnd ?? 1]; if (pct < s.start) return from;
    // Arms of flesh do not spring past where they are going.
    if (pct <= s.end) return mixArm(from, ARMS[s.pose], p0 + (p1 - p0) * (EASES[s.ease ?? "smooth"] ?? ease)((pct - s.start) / (s.end - s.start)));
    from = mixArm(from, ARMS[s.pose], p1);
  }
  return from;
}
/** Arm lengths in a script are told on the arm of a 2D person. */
const ARM_2D = 0.72;
function targetArm(list: readonly HandTargetSpec[], pct: number, i: 0 | 1, base: Arm, toward: number, yaw: number, chest: number): Arm {
  let a = base;
  for (const t of list) {
    if (t.arm !== (i ? "left" : "right")) continue;
    const w = handTargetWeight(t, pct); if (w <= 0) continue;
    // Along the scene toward the partner, or to their own right.
    const across = t.point[0] / ARM_2D, [x, z] = t.space === "rig" ? [0.35, across] : [across * toward * sin(yaw), -across * toward * cos(yaw)], c = cos(chest), s = sin(chest);
    const fx = max(0.12, x) * c - z * s, fz = max(0.12, x) * s + z * c, to: P3 = [fx, t.point[1] / ARM_2D, i ? -fz : fz], l = hypot(...to) || 1;
    a = mixArm(a, arm(to, { elbow: [-0.3, -0.8, 0.6], fingers: [to[0] / l, to[1] / l, to[2] / l], palm: [0, -0.6, -0.7], aim: 0.8, shape: HANDS.flat }), w);
  }
  return a;
}

export type Gift = { kind: NonNullable<CharacterSpec["holding"]>["kind"]; color?: string | undefined; at: P3; turn: number };
export type Playing = {
  /** What they hold by the script. */
  held: Carrying[];
  stance: Stance; face: Face; blink: number; gaze: [number, number]; sway: [number, number];
  /** Between the feet in the scene, and which way they face. */
  root: P3; yaw: number;
  props: { uses: readonly PropUse[]; left: boolean; e: number; there: number; action: ActorAction; flies: boolean; kept: boolean };
  /** Something held in both hands; drawn by one of the two while it changes hands. */
  gift?: Gift | undefined;
  /** Height of a table top in front of a seat. */
  desk: number;
  fx?: { kind: string; since: number } | undefined;
};
export type Asking = {
  /** What they hold, when the script does not say it on the person: people in a crowd. */
  holds?: readonly Held[] | undefined;
  /** Steps on the spot: beats a second. */
  marks?: number | undefined;
  spec: CharacterSpec; state: Actor3dState; rig: Rig; placed: Placed; others: readonly Placed[]; track: Track; walks: readonly Walk[];
  /** World frame, which may lie between two. */
  frame: number; frames: number; fps: number; actorId: string; camera: readonly [number, number, number]; strength: number;
  /** What each of the cast holds, for whoever is given it. */
  giftOf?: ((i: number) => CharacterSpec["holding"]) | undefined;
  /** Arrows of the scene fly for this archer, so the bow sends none of its own. */
  volley?: boolean | undefined;
  /** Top of the saddle in the scene, for a rider. */
  saddle?: number | undefined;
  /** One picture, such as a thumbnail: nobody is caught with closed eyes. */
  photo?: boolean | undefined;
};

export function playing(o: Asking): Playing {
  const { spec, state, fps, track, frame } = o, me = o.placed, size = me.size, dead = state.expression === "dead";
  const clock = (dead ? 0 : frame / fps) + (o.actorId.charCodeAt(0) % 7) * 0.37, pct = frame / max(1, o.frames);
  const now = doing(state.action, state.moveMode), was = doing(state.prevAction, state.moveMode), k = blendOf(state), look = looking({ track, frame, fps, at: me, camera: o.camera });
  const act = ACTIONS[now], mine = o.holds ?? heldBy(spec);
  let yaw = me.yaw; if (now === "spin_chair") yaw += (TAU * state.actionElapsedSec * ease(state.actionElapsedSec / 1.2)) / 1.9;

  // On the move: steps, and how much of a walk it is.
  const walk = o.walks.find(w => frame >= w.from && frame <= w.to), steps = walk && stepsAt(track, walk, frame, size), rate = (f: number) => { if (!walk) return 0; const c = max(walk.from, min(walk.to, f)) - walk.from, i = min(walk.gone.length - 2, Math.floor(c)); return walk.gone[i + 1]! - walk.gone[i]!; };
  const gait = walk ? ease(((rate(frame - 1) + rate(frame) + rate(frame + 1)) / 3) / (0.55 * walk.fastest)) : 0, strideLength = walk ? (2 * walk.half) / size : 1.2;

  // Which hand: the one on the side of what it is for, decided as the action begins, so that it never changes in the middle.
  const handFor = (a: Act, since: number): { left: boolean; aim: P3 } => {
    const f = max(0, frame - since * fps), start = wayAt(track, f + 6), l = track.look[Math.round(min(track.look.length - 1, f + 4))] ?? "camera", [x, y, z] = l === "camera" ? o.camera : l;
    let side = state.partnerDir ? wrap((state.partnerDir * PI) / 2 - start.yaw) : wrap(atan2(x - start.x, z - start.z) - start.yaw), up = atan2(y - me.y - 1.35 * size, max(0.6, hypot(x - start.x, z - start.z)));
    if (l === "camera" && !state.partnerDir) { side = sin(start.yaw) < -0.4 ? 0.5 : sin(start.yaw) > 0.4 ? -0.5 : side * 0.3; up = 0; }
    // Someone with one hand full uses the other.
    const full = mine.length === 1 && !BOTH.has(mine[0]!.way) && /gesture|standing/.test(a.family) ? mine[0]!.hand : undefined;
    const left = !a.fixed && a.family !== "pair" && (full !== undefined ? full === 0 : abs(side) > 0.2 ? side > 0 : sin(start.yaw) < -0.4), out = max(0.45, min(1.5, abs(side)));
    return { left, aim: [cos(out), 0.1 + sin(hold(up, 0.6)), sin(out)] };
  };
  const mate = me.mate === undefined ? undefined : o.others[me.mate];
  const from = mate && (() => { const dx = (mate.x - me.x) / size, dz = (mate.z - me.z) / size; return { x: dx * sin(yaw) + dz * cos(yaw), z: dz * sin(yaw) - dx * cos(yaw), tall: mate.size / size }; })();
  const local = (p: readonly [number, number, number]): P3 => [p[0] / size, p[1] / size, p[2] / size];
  const seat = me.seat / size + o.rig.seat, mount: Ctx["mount"] = me.bike ? { hip: [me.bike.saddle[0] / size, me.bike.saddle[1] / size + o.rig.seat], grip: local(me.bike.grip), pegs: [local(me.bike.pegs[0]), local(me.bike.pegs[1])] } : undefined;
  const ctxFor = (a: Act, e: number, left: boolean, aim: P3): Ctx => {
    const flip = left ? -1 : 1, lookNow = a.ownGaze || dead ? undefined : { head: [look.head[0] * flip, look.head[1]] as const, chest: a.family === "seated" || a.family === "resting" || a === ACTIONS.draw_bow || a === ACTIONS.loose_arrow ? 0 : look.chest * flip };
    const spot = !walk && o.marks;
    return { r: lookNow ? { ...o.rig, look: lookNow } : o.rig, e, t: clock, stride: (spot ? (frame / fps) * spot : steps?.phase ?? 0) + (left ? 0.5 : 0), strideLength: spot ? 0.04 : strideLength, gait: spot ? 1 : gait, seat, aim, mate: from, steps: steps && left ? { ...steps, feet: q => { const [r, l] = steps.feet(q); return [l, r]; } } : steps, mount };
  };
  const onFeet = (a: Act) => !/moving|seated|resting/.test(a.family);
  const does = (name: ActorAction, e: number): { stance: Stance; left: boolean } => {
    const a = ACTIONS[name], { left, aim } = handFor(a, e), c = ctxFor(a, e, left, aim); let s = done(c, a, left);
    if (o.saddle !== undefined && a.family !== "moving" && name !== "mounted_archery") {
      const r = done(ctxFor(ACTIONS.ride_mount, e, false, aim), ACTIONS.ride_mount, false), busy = name === "standing" ? r.arms : s.arms;
      return { stance: { ...r, arms: busy, head: s.head, chest: name === "standing" ? r.chest : s.chest }, left };
    }
    if (walk && steps && onFeet(a)) {
      const plain = name === "standing", gaitNow: Gait = {}, go = settle(c.r, going({ ...ctxFor(a, e, false, aim) }, gaitNow)), own = a.own ? 0.6 : 1;
      s = { ...blend(s, { ...go, arms: plain ? go.arms : s.arms, chest: plain ? go.chest : [s.chest[0], s.chest[1] + 0.03, s.chest[2]], head: plain ? go.head : s.head }, gait * own), legs: go.legs };
      if (plain) s = { ...s, arms: blend(done(c, a, left), go, gait).arms };
    }
    return { stance: s, left };
  };
  const cur = does(now, state.actionElapsedSec), prev = k < 1 ? does(was, state.prevActionElapsedSec ?? 9) : cur;
  let stance = k < 1 ? stepOver(prev.stance, cur.stance, k) : cur.stance;
  // Before setting off and after coming to rest the feet are where the steps begin and end.
  if (!walk && onFeet(act) && o.saddle === undefined) {
    const near = o.walks.reduce((best, w) => max(best, !w.openTo && frame > w.to ? 1 - (frame - w.to) / (0.32 * fps) : 0, !w.openFrom && frame < w.from ? 1 - (w.from - frame) / (0.32 * fps) : 0), 0);
    if (near > 0) stance = { ...stance, legs: stepOver(stance, { ...stance, legs: idle({ t: clock }).legs }, near).legs };
  }
  stance = jumped(stance, state);

  // A gesture on top of whatever the body does.
  const gesture = (g: CharacterGesture | undefined, e: number, w: number) => {
    if (!g || g === "none" || w <= 0) return;
    const a = ACTIONS[g], { left, aim } = handFor(a, e), c = ctxFor(a, e, left, aim), s = done(c, a, left), layer = GESTURE_REGISTRY[g].layer, calm = settle(ctxFor(a, e, false, aim).r, idle(c)), add = (n: "chest" | "head") => stance[n].map((v, i) => v + (s[n][i]! - calm[n][i]!) * w) as unknown as P3;
    const m = blend(stance, { ...stance, arms: s.arms }, w).arms, one = left ? 1 : 0;
    stance = { ...stance, head: add("head"), chest: layer === "head" ? stance.chest : add("chest"), arms: layer === "head" ? stance.arms : layer === "two-arm" ? m : [one === 0 ? m[0] : stance.arms[0], one === 1 ? m[1] : stance.arms[1]] };
  };
  const g = ease(state.gestureT ?? 1);
  if (state.prevGesture !== state.gesture) gesture(state.prevGesture, (state.gestureElapsedSec ?? 0) + 1, 1 - g);
  gesture(state.gesture, state.gestureElapsedSec ?? 0, state.prevGesture === state.gesture ? 1 : g);

  if (spec.motionSegments?.length) stance = { ...stance, arms: [0, 1].map(i => segmentsArm(spec.motionSegments!, pct, i as 0 | 1, stance.arms[i]!)) as unknown as Stance["arms"] };
  if (spec.handTargets?.length) { const toward = state.partnerDir ?? (sin(yaw) < -0.2 ? -1 : 1); stance = { ...stance, arms: [0, 1].map(i => targetArm(spec.handTargets as readonly HandTargetSpec[], pct, i as 0 | 1, stance.arms[i]!, toward, yaw, stance.chest[0])) as unknown as Stance["arms"] }; }

  const page = spec.turnsPage?.page, turning = page ? pageWeight(page, pct) : 0;
  if (page && turning > 0) {
    const i = spec.turnsPage!.arm === "left" ? 1 : 0, { pinch, lay, laid } = pageArms(o.rig, page, pct, me, yaw, i), put = (want: Arm) => settle({ ...o.rig, look: undefined } as Rig, { ...stance, arms: stance.arms.map((a, n) => (n === i ? want : a)) as unknown as Stance["arms"] }).arms[i], want = laid <= 0 ? put(pinch) : laid >= 1 ? put(lay) : mixArm(put(pinch), put(lay), laid);
    stance = { ...stance, arms: stance.arms.map((a, n) => (n === i ? mixArm(a, want, turning) : a)) as unknown as Stance["arms"] };
  }

  // What is in the hands by the script: the arm takes the way of holding it, as far as the action leaves that arm free.
  const carried: Carrying[] = mine.map(h => {
    const use = (a: ActorAction, left: boolean) => heldIn(h, a, left, ACTIONS[a].props ?? [], ACTIONS[a].family), x = use(now, cur.left), y = k < 1 ? use(was, prev.left) : x, there = y.there + (x.there - y.there) * k, own = y.own + (x.own - y.own) * k;
    const gestures = ([[state.gesture, state.prevGesture === state.gesture ? 1 : g], [state.prevGesture, state.prevGesture === state.gesture ? 0 : 1 - g]] as const).flatMap(([n, w]) => (n && n !== "none" && w > 0 && GESTURE_REGISTRY[n].layer !== "head" ? [[n, w] as const] : [])), both = BOTH.has(h.way);
    const taken = both ? 0 : max(0, ...gestures.map(([n, w]) => (GESTURE_REGISTRY[n].layer === "two-arm" || (handFor(ACTIONS[n], 0).left ? 1 : 0) === h.hand ? w : 0))), want = armsFor(h, clock), t = own * (1 - taken);
    const arms = [stance.arms[0], stance.arms[1]] as [Arm, Arm], put = (i: 0 | 1, a: Arm | undefined) => { if (a && t > 0) { const r = settle({ ...o.rig, look: undefined } as Rig, { ...stance, arms: i ? [stance.arms[0], a] : [a, stance.arms[1]] }); arms[i] = mixArm(arms[i], r.arms[i], t); } };
    put(h.hand, want.hand); put(h.hand ? 0 : 1, want.other); const fist = closedRound(h); if (fist !== undefined) arms[h.hand] = closing(o.rig, arms[h.hand], h.hand, fist, there);
    stance = { ...stance, arms }; return { item: h, there, calm: t > 0.5 };
  });

  const root: P3 = [me.x, o.saddle !== undefined ? o.saddle - (o.rig.hip - o.rig.seat + 0.01) * size : me.y, me.z];
  const held = holding(o, stance, yaw); if (held) stance = held.stance;

  const fx = track.fx[Math.round(max(0, min(track.fx.length - 1, frame)))] ?? state.fx; let since = 0; if (fx) while (since < frame && track.fx[Math.round(frame - since)] === fx) since++;
  // Someone who weeps or sweats from the first frame did so before it.
  if ((fx === "tears" || fx === "sweat_drop") && since >= frame) since += 4 * fps;
  // Nobody cries with a calm face: unless the script gives another look, tears bring sorrow and a trembling chin.
  const grief = fx === "tears" ? max(0, min(1, since / fps / 0.7)) : 0, sorrow = { ...EXPRESSIONS.sad, "mouth-elevation": 0.5 + 0.16 * sin(clock * 21) * (0.5 + 0.5 * sin(clock * 1.9)), "eyes-slit": 0.45 };
  const neutral = blendFaces(EXPRESSIONS[ACTIONS[was].face ?? "neutral"], EXPRESSIONS[act.face ?? "neutral"], k), faceOf = (e: typeof state.expression) => (e === "neutral" ? (grief && !act.face ? blendFaces(neutral, sorrow, 0.75 * grief) : neutral) : EXPRESSIONS[e]);
  const face = { ...blendFaces(faceOf(state.prevExpression), faceOf(state.expression), max(0, min(1, state.expressionBlend))) };
  for (const n of Object.keys(face)) face[n]! *= o.strength;
  const shut = (act.shut ? k : 0) + (k < 1 && ACTIONS[was].shut ? 1 - k : 0), open = dead || o.photo ? 0 : actorBlinkAmount(Math.round(frame), o.actorId);
  // Eyes make small jumps, as real ones do.
  const beat = Math.floor(clock / 1.7), dart = (n: number) => { const s = sin((beat + o.actorId.length * 3) * n) * 43758.5453; return dead ? 0 : (s - Math.floor(s) - 0.5) * 0.05; };
  const glance = eyeGlanceOffset(spec.eyeGlance, [me.x, me.y, me.z], yaw, frame, o.frames, fps), own = act.ownGaze ? 1 - k : 1;
  const speed = walk ? (rate(frame) * fps) / size : 0;
  // A thing that the next action needs too stays in the hand.
  const uses = (a: ActorAction) => (ACTIONS[a].props ?? []).map(u => u.kind), kept = uses(now).some(u => uses(was).includes(u));
  const props = k < 0.5 && !kept ? { action: was, left: prev.left, e: state.prevActionElapsedSec ?? 9, there: 1 - 2 * k } : { action: now, left: cur.left, e: state.actionElapsedSec, there: kept ? 1 : 2 * k - 1 };
  if (!held?.full && !(spec.throwObject?.kind === "none" && props.action === "throw")) stance = closedOn(o.rig, stance, ACTIONS[props.action].props ?? [], props.left, props.e, props.there, mine.map(h => h.name));
  return {
    stance, face, yaw, root, blink: max(0, min(1, max(shut, open))),
    gaze: [hold(look.eyes[0] * own + (glance.x / 0.035) * 0.46, 0.5) + dart(12.9), hold(look.eyes[1] * own + (glance.y / 0.02) * 0.3, 0.32) + dart(78.2) * 0.5],
    sway: dead ? [0, 0] : [-0.028 * speed * gait + 0.006 * sin(clock * 1.7), 0.006 * sin(clock * 1.3 + 1)],
    props: { uses: spec.throwObject?.kind === "none" && props.action === "throw" ? [] : held?.full && props.action !== "standing" ? [] : now === "carry" && o.others.some(p => p.mate !== undefined && o.others[p.mate] === me) ? [] : ACTIONS[props.action].props ?? [], ...props, flies: !o.volley, kept },
    held: held?.full ? [] : carried, gift: held?.gift, desk: me.seat / size * 1.55, fx: fx ? { kind: fx, since: since / fps } : undefined,
  };
}

/** Crouches before a jump, and draws the legs up in the air. */
function jumped(s: Stance, st: Actor3dState): Stance {
  const down = st.jumpCrouch ?? 0, air = st.jumpPhase ?? 0; if (down <= 0 && air <= 0) return s;
  const up = (l: Leg, x: number): Leg => ({ ...l, at: [l.at[0] + x * air, l.at[1] + 0.16 * air, l.at[2]], loose: max(l.loose, 0.75 * air), pitch: l.pitch - 0.3 * air });
  const raised = arm([0.35, 0.45, 0.45], { elbow: [-0.2, -0.3, 1], shape: HANDS.open }), back = arm([-0.45, -0.75, 0.25]);
  const b = blend({ ...s, arms: [mixArm(s.arms[0], back, down), mixArm(s.arms[1], back, down)] }, { ...s, arms: [raised, raised] }, air);
  return { ...b, hips: [s.hips[0] - 0.05 * down, s.hips[1] - 0.24 * down, s.hips[2]], chest: [s.chest[0], s.chest[1] + 0.4 * down, s.chest[2]], legs: [up(s.legs[0], 0.12), up(s.legs[1], -0.04)] };
}

/** Half as wide as each gift is, in metres: where the hands are. */
export const GIFTS: Record<Gift["kind"], number> = { gold: 0.1, frankincense: 0.095, myrrh: 0.09, "gift-box": 0.13 };
/** Both hands on a gift, and the way it goes from one person to another. */
function holding(o: Asking, s: Stance, yaw: number): { stance: Stance; gift?: Gift | undefined; full: boolean } | undefined {
  const me = o.placed, pass = me.pass, giver = pass && !pass.gives ? undefined : o.spec.holding, kind = giver?.kind ?? (pass ? o.giftOf?.(pass.to)?.kind : undefined); if (!kind) return undefined;
  const color = giver?.color ?? (pass ? o.giftOf?.(pass.to)?.color : undefined), size = me.size, hips: P3 = [s.hips[0], o.rig.hip + s.hips[1], s.hips[2]], mine: P3 = [hips[0] + 0.33, hips[1] + 0.17, 0];
  let at = mine, w = 1, draws = true;
  if (pass) {
    const p = max(0, min(1, pass.progress)), other = o.others[pass.to]!, k = other.size / size, dx = (other.x - me.x) / size, dz = (other.z - me.z) / size, far = hypot(dx, dz) || 1, c = cos(yaw), n = sin(yaw);
    // Both work out the same path from where the two stand.
    const [ux, uz] = [dx / far, dz / far], along = (d: number, y: number): P3 => [ux * d * n + uz * d * c, y, uz * d * n - ux * d * c], hold1 = 0.33, y0 = (o.rig.hip + 0.17), mid = 0.5 * (1 + k) * 1.09;
    const from = pass.gives ? hold1 : far - hold1 * k, to = pass.gives ? far - hold1 * k : hold1, yf = pass.gives ? y0 : y0 * k, yt = pass.gives ? y0 * k : y0, half = far / 2, t = p < 0.5 ? ease(p / 0.5) : ease((p - 0.5) / 0.5);
    at = p < 0.5 ? along(from + (half - from) * t, yf + (mid - yf) * t) : along(half + (to - half) * t, mid + (yt - mid) * t);
    w = pass.gives ? 1 - ease((p - 0.52) / 0.16) : ease((p - 0.24) / 0.2); draws = pass.gives ? p < 0.5 : p >= 0.5;
    if (pass.gives ? pass.progress <= 0 : pass.progress >= 1) at = mine;
    if (!draws && w <= 0) return undefined;
  }
  const wide = GIFTS[kind], turn = pass && pass.progress > 0 && pass.progress < 1 ? atan2(at[2], at[0]) : 0;
  const hand = (i: 0 | 1): Arm => { const out = i ? -1 : 1, z = at[2] + out * wide * cos(turn), x = at[0] - out * wide * sin(turn); return on("root", [0.85, 0.1, -0.12], [0.05, 0.12, -1], { off: [x, at[1] - 0.012, z * out], with: 0.5, elbow: [-0.5, -0.75, 0.6], shape: [0.3, 0.2, 0.2, 0.22, 0.25, 0.1] }); };
  const t = settle({ ...o.rig, look: undefined } as Rig, { ...s, arms: [hand(0), hand(1)] });
  return { stance: { ...s, arms: [mixArm(s.arms[0], t.arms[0], w), mixArm(s.arms[1], t.arms[1], w)] }, gift: draws ? { kind, color, at, turn } : undefined, full: w > 0.3 };
}
