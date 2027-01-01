/**
 * A person of a one-take world as a 3D body: the world says where the feet, the tool and the load are, and this works out the rest.
 * Feet stay where the world planted them, and hands go to the tool or load, never the other way round. Pure.
 */
import { HAMMER, jobPose, SHOVEL } from "../world/jobs.ts";
import { ANKLE, bendTo, BONES as LIMBS, STANDING } from "../world/limbs.ts";
import type { Feeling } from "../world/actions.ts";
import type { P3 as Place } from "../world/types.ts";
import type { Doing } from "../world/people.ts";
import type { ActorAction } from "../../../src/script/scriptJson.ts";
import { ACTIONS } from "./actions/index.ts";
import { arm, blend, but, done, HANDS, holding, idle, leg, on, type Act, type Ctx, type Leg, type P3, type Rig, type Stance } from "./actions/core.ts";
import { blendFaces, EXPRESSIONS, type Face } from "./face.ts";
import { gripOf } from "./hold.ts";
import { bone, poseRig, settle, type Pose } from "./rig.ts";

/** What each feeling does to the body. */
const MOVES: Record<Feeling, { act: ActorAction; much: number }> = {
  shocked: { act: "shocked", much: 1 }, scared: { act: "shocked", much: 1 }, surprised: { act: "shocked", much: 0.55 }, worried: { act: "gasp", much: 1 }, sad: { act: "sigh", much: 1 },
  angry: { act: "hands_on_hips", much: 1 }, curious: { act: "hands_on_hips", much: 1 }, thinking: { act: "thinking", much: 1 }, happy: { act: "clap", much: 1 }, excited: { act: "celebrating", much: 1 },
};
export type Wielded = { kind: "shovel" | "hammer"; at: P3; dir: P3; size: number };
export type Working = { stance: Stance; face: Face; gaze: readonly [number, number]; tool?: Wielded };

/** Radii of a shovel's crossbar and shaft and of a hammer's handle, as `ActionProps` draws them. */
const BAR = 0.0125, SHAFT = 0.016, HANDLE = 0.0145;
/** Arms may not be straighter than this, in arm lengths. */
const REACH = 0.985;
const { min, max, abs, hypot, atan2, sin, cos } = Math;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mix3 = (a: P3, b: P3, k: number): P3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const unit = (v: P3): P3 => { const l = hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const along = (a: P3, d: P3, k: number): P3 => [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k];

type Legs = { length: number; /** From the ankle to the joint of the big toe, forward and down. */ toe: readonly [number, number] };
function legsOf(r: Rig): Legs {
  const at = (n: string) => r.head[bone(`${n}.R`)]!, [hip, knee, foot, toe] = [at("upperleg01"), at("lowerleg01"), at("foot"), at("toe1-1")];
  return { length: hip.distanceTo(knee) + knee.distanceTo(foot) - 0.003, toe: [hypot(toe.x - foot.x, toe.z - foot.z), toe.y - foot.y] };
}
/** Both feet as the world has them. A foot that rolls up on its toes turns about the same spot on the ground, whatever the size of the foot. */
function feet(base: Doing["base"], { toe }: Legs): [Leg, Leg] {
  return [0, 1].map(i => {
    const [x, y, z] = base.feet[i]!, pitch = base.pitch[i]!, yaw = base.yaw[i]!, out = i ? -1 : 1, up = max(0, -pitch), [c, s] = [cos(up), sin(up)];
    // Where the ankle was before it rolled, then rolled again about this body's own toes.
    const flat = [x - 0.1 * (1 - c) - ANKLE * s, y - ANKLE - ANKLE * (c - 1) - 0.1 * s], lift = [toe[0] * (1 - c) - toe[1] * s, toe[1] * (1 - c) + toe[0] * s];
    return leg([flat[0]! + lift[0]! * cos(yaw), flat[1]! + lift[1]!, (z - sin(yaw) * lift[0]!) * out], { yaw: -yaw * out + 0.06, pitch, knee: 0.1 });
  }) as [Leg, Leg];
}

/** Turned towards a place: the head most of the way, the eyes the rest. */
function lookAt(r: Rig, s: Stance, p: P3): { head: P3; gaze: readonly [number, number] } {
  const eye = r.marks.brow.at, high = s.hips[1] + eye.y - (1 - cos(s.chest[1])) * 0.6, ahead = s.hips[0] + 0.62 * sin(s.chest[1]);
  const [dx, dy, dz] = [p[0] - ahead, p[1] - high, p[2] - s.hips[2]], flat = hypot(dx, dz), yaw = atan2(-dz, dx), down = -atan2(dy, max(0.12, flat));
  const turn = max(-1.15, min(1.15, yaw - s.chest[0])) * 0.88 + s.chest[0], nod = max(-0.6, min(1.25, down * 0.85));
  return { head: [turn, nod, 0], gaze: [max(-0.45, min(0.45, yaw - turn)), max(-0.35, min(0.3, nod - down))] };
}

/** Bends further, by as little as it takes, until both hands get there. Hips go down and the chest over. */
function reaching(r: Rig, s: Stance, hands: readonly (0 | 1)[]): Stance {
  const at = (b: number) => settle(r, { ...s, hips: [s.hips[0] - 0.05 * b, s.hips[1] - 0.3 * b, s.hips[2]], pelvis: [s.pelvis[0], s.pelvis[1] + 0.3 * b, s.pelvis[2]], chest: [s.chest[0], s.chest[1] + 0.75 * b, s.chest[2]] });
  const over = (x: Stance) => max(...hands.map(i => hypot(...x.arms[i].to))) - REACH, first = at(0);
  if (over(first) <= 0) return first;
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (over(at(m)) > 0) lo = m; else hi = m; }
  return at(hi);
}

/** Where a tool rests while its owner looks at something else: the shovel stands in front of them, the hammer hangs from the hand. */
const REST = { shovel: { at: [0.27, 1.19, 0.05], dir: [0.06, -1, -0.02] }, hammer: { at: [0.1, 0.83, 0.27], dir: [1, -0.12, -0.05] } } as const satisfies Record<string, { at: P3; dir: P3 }>;

/** Seconds to straighten up from a job: the head is round first. */
const RISE_S = 0.55;
/** How far down the shaft the lower hand is: it slides up when the shovel stands. */
const STOOD = 0.21;
function shovelArms(t: { at: P3; dir: P3 }, gap: number) {
  const d = unit(t.dir), bar = unit(cross(d, cross([0, 0, 1], d))), push = unit(cross(d, bar)), fingers: P3 = push[0] < 0 ? [-push[0], -push[1], -push[2]] : push, low = along(t.at, d, gap);
  // The upper hand pushes on the crossbar, the lower one carries the shaft. Sideways counts outwards, so the left hand's is turned round.
  return [
    holding("root", t.at, BAR, [-bar[0], -bar[1], -bar[2]], fingers, { elbow: [-0.6, 0.1, 1.1] }),
    holding("root", [low[0], low[1], -low[2]], SHAFT, [d[0], d[1], -d[2]], [0.6, -0.1, -0.8], { elbow: [-0.3, -0.9, 0.5] }),
  ] as const;
}
function hammerArm(t: { at: P3; dir: P3 }) {
  // The handle lies a little aslant in the fist, so the wrist bends less than the hammer turns.
  const d = unit(t.dir), a = atan2(d[1], d[0]) + 0.35, flat = hypot(d[0], d[1]);
  return holding("root", t.at, HANDLE, [cos(a) * flat, sin(a) * flat, d[2]], [sin(a), -cos(a), 0], { elbow: [-0.55, -0.5, 0.75] });
}

export type Asked = { doing: Doing; rig: Rig; /** Metres that the soles lift this body off the ground. */ sole: number; /** Seconds on the clock, and the strength of expressions. */ t: number; strength?: number };

export function working({ doing, rig: r, sole, t, strength = 1 }: Asked): Working {
  const { base } = doing, legs = legsOf(r), calm = idle({ t }), ctx = (e: number): Ctx => ({ r, e, t, stride: 0, strideLength: 1.2, gait: 0, seat: 0.5, aim: [1, 0, 0] });
  const down = (p: P3): P3 => [p[0], p[1] - sole, p[2]];
  const gap = base.feet[0][0] - base.feet[1][0], pace = min(1, abs(gap) / 0.735), stride = max(-1, min(1, gap / 0.735)), long = LIMBS.thigh + LIMBS.shin - 0.005;
  /** Hips as high over the ankles as the world has them, measured in legs. */
  const hip = (y: number) => ((y - ANKLE) / long) * legs.length + r.ankle - r.hip;
  const swing = (s: number) => arm([0.1 + 0.34 * s, -0.935 + 0.1 * max(0, s), 0.15 - 0.05 * max(0, s)], { elbow: [-1, -0.25, 0.3] });
  const planted = feet(base, legs);

  // Over the feet: arms swing against the legs, and the chest turns against the hips.
  let s: Stance = settle(r, but(calm, {
    hips: [0.004, min(calm.hips[1], hip(base.hips[1])), calm.hips[2] * (1 - pace)], pelvis: [Math.asin(max(-0.9, min(0.9, base.swivel / (2 * r.gap)))) * 0.6, 0.02 + 0.03 * pace, 0], chest: [-0.13 * stride, base.lean + calm.chest[1] - 0.015, 0], head: [0, 0.02, 0],
    R: swing(-stride), L: swing(stride), FR: planted[0], FL: planted[1],
  }));
  let gaze: readonly [number, number] = [0, 0], face: Face = EXPRESSIONS.neutral, tool: Wielded | undefined;
  const look = (g: readonly [number, number], k: number) => { gaze = [mix(gaze[0], g[0], k), mix(gaze[1], g[1], k)]; };
  const towards = (next: Stance, k: number) => { s = { ...blend(s, next, k), legs: s.legs }; };

  const now = doing.reacts.at(-1), much = now ? now.w * MOVES[now.expression].much : 0, act: Act | undefined = now && ACTIONS[MOVES[now.expression].act];
  // Hands that go to the face go to where it is turned.
  const gone = now && lookAt(r, s, down(now.at)), turned = gone && { ...r, look: { head: [gone.head[0], -gone.head[1]] as const, chest: gone.head[0] * 0.3 } };
  const moved = now && act && turned && done({ ...ctx(now.t), r: turned }, act, false), still = settle(r, calm);
  /** The movement of a feeling on top of any stance: hips back, chest and shoulders. */
  const felt = (x: Stance): Stance => (moved ? { ...x, hips: along(x.hips, [moved.hips[0] - still.hips[0], moved.hips[1] - still.hips[1], 0], much), chest: along(x.chest, [0, moved.chest[1] - still.chest[1], 0], much), pelvis: along(x.pelvis, [0, moved.pelvis[1] - still.pelvis[1], 0], much), shrug: x.shrug + (moved.shrug - still.shrug) * much } : x);

  let armed = 0;
  for (const j of doing.jobs) {
    const p = jobPose(j.job, j.t, j.seconds, j.spot), wait = now ? min(now.w, ((u: number) => u * u * (3 - 2 * u))(min(1, now.t / RISE_S))) : 0;
    const body = (b: { hips: P3; lean: number; twist: number }): Partial<Stance> => ({ hips: [b.hips[0], hip(b.hips[1]), 0], pelvis: [b.twist * 0.25, b.lean * 0.4, 0], chest: [b.twist, b.lean + calm.chest[1] - 0.015, 0] });
    const upright = { hips: [0, base.hips[1], 0] as P3, lean: 0.03, twist: 0 }, held = { hips: mix3(p.hips, upright.hips, wait) as P3, lean: mix(p.lean, upright.lean, wait), twist: mix(p.twist, upright.twist, wait) };
    if (p.tool) {
      const rest = REST[p.tool.kind], clearOf = p.tool.kind === "shovel" ? [0.155, SHOVEL.long] as const : [0.1, HAMMER.long] as const, { at, dir } = clear(r, { at: mix3(p.tool.at, rest.at, wait), dir: unit(mix3(p.tool.dir, rest.dir, wait)) }, held.hips, held.lean, clearOf), on3 = { at: down(at), dir };
      let next = felt({ ...s, ...body(held) });
      const arms = p.tool.kind === "shovel" ? shovelArms(on3, mix(SHOVEL.low, STOOD, wait)) : ([hammerArm(on3), arm([0.36, -0.68, 0.08], { elbow: [-0.8, -0.6, 0.5] })] as const);
      next = reaching(r, { ...next, arms: [arms[0], arms[1]] }, p.tool.kind === "shovel" ? [0, 1] : [0]);
      const l = lookAt(r, next, down(j.spot));
      towards({ ...next, head: l.head }, j.w); look(l.gaze, j.w);
      face = blendFaces(face, EXPRESSIONS.determined, 0.6 * j.w);
      tool = tool && tool.size * (1 - j.w) > j.w ? { ...tool, size: tool.size * (1 - j.w) } : { kind: p.tool.kind, at, dir, size: j.w };
      armed = armed * (1 - j.w) + j.w;
      continue;
    }
    if (tool) tool = { ...tool, size: tool.size * (1 - j.w) };
    armed *= 1 - j.w;
    const w = j.w * (1 - wait);
    if (j.job === "point") {
      const from = r.head[bone("upperarm01.R")]!, to = unit([j.spot[0] - from.x, j.spot[1] - from.y, j.spot[2] - from.z]), sway = 0.012 * sin(j.t * 5), c = [cos(0.12), sin(0.12)] as const;
      // An arm is told as turned with the chest, which is turned a little to bring the shoulder forward.
      const aim: P3 = [to[0] * c[0] - to[2] * c[1], to[1] + sway, to[2] * c[0] + to[0] * c[1]];
      const next = settle(r, { ...s, chest: [0.12, 0.05, 0], arms: [arm([aim[0] * 0.96, aim[1] * 0.96, aim[2] * 0.96], { elbow: [-0.1, -1, 0.4], fingers: aim, palm: [0, -1, -0.25], aim: 1, shape: HANDS.point }), calm.arms[1]] }), l = lookAt(r, next, down(j.spot));
      towards({ ...next, head: l.head }, w); look(l.gaze, w);
    } else if (j.job === "wipe") {
      const next = done(ctx(j.t), ACTIONS.wipe_sweat, false);
      towards({ ...next, hips: s.hips, pelvis: s.pelvis }, w); look([0, -0.1], w);
    } else {
      const next = done(ctx(j.t), ACTIONS.hands_on_hips, false);
      towards({ ...next, hips: s.hips, pelvis: s.pelvis, chest: [0.05 * sin(j.t * 1.3), -0.14, 0], head: [0.2 * sin(j.t * 1.3), -0.5 - 0.03 * sin(j.t * 2), 0] }, w); look([0.1 * sin(j.t * 1.3), 0.2], w);
      face = blendFaces(face, EXPRESSIONS.curious, 0.5 * w);
    }
  }

  if (doing.holds) {
    const { at, half, k } = doing.holds, sides = half[2] <= 0.3, edge = at[0] - half[0], low = at[1] - half[1], floor = 0.035;
    // A narrow thing is held by its sides; under a wide one go both hands, from the edge nearest the body.
    const hand = (i: 0 | 1) => { const mid = i ? -at[2] : at[2]; return sides
      ? on("root", [0.9, -0.3, -0.05], [0, 0, -1], { off: [at[0], max(floor + 0.02, at[1]) - sole, mid + half[2]], with: 0.5, elbow: [-0.6, -0.5, 0.7], shape: [0.2, 0.1, 0.1, 0.12, 0.15, 0.25] })
      : on("root", [1, 0.05, -0.12], [0, 1, 0], { off: [edge + 0.045, max(floor, low) - sole, mid + min(0.27, half[2] * 0.8)], with: 0.5, elbow: [-0.75, -0.5, 0.55], shape: [0.35, 0.12, 0.12, 0.14, 0.16, 0.1] }); };
    const wrist = (i: 0 | 1): Place => [(sides ? at[0] : edge) - 0.05, max(floor, sides ? at[1] : low) + 0.03, (sides ? half[2] + 0.02 : min(0.27, half[2] * 0.8)) * (i ? -1 : 1)], b = bendTo([wrist(0), wrist(1)]);
    const next = reaching(r, { ...s, hips: [b.hips[0], min(s.hips[1], hip(b.hips[1])), 0], pelvis: [s.pelvis[0], b.lean * 0.4, 0], chest: [s.chest[0] * 0.3, b.lean < 0.06 ? -0.03 : b.lean, 0], arms: [hand(0), hand(1)] }, [0, 1]);
    // Eyes on the thing while it is low, then on the way ahead.
    const low2 = max(0, min(1, (0.95 - at[1]) / 0.5)), l = lookAt(r, next, down(at));
    towards({ ...next, head: [l.head[0] * low2, mix(0.06, l.head[1], low2), 0] }, k); look([0, l.gaze[1] * low2], k);
  }

  if (now && moved && turned && gone) {
    const free = now.w * (1 - armed), m = MOVES[now.expression].much;
    s = { ...blend(s, blend(settle(turned, calm), moved, m), free), legs: s.legs };
    // With a tool in the hands, the body already moves as it should; only the head turns.
    if (armed > 0) { const l = lookAt(r, s, down(now.at)); s = { ...s, head: mix3(s.head, [l.head[0], l.head[1] - 0.06 * m, 0], now.w * armed) }; look(l.gaze, now.w * armed); }
    look(gone.gaze, free);
    face = blendFaces(face, EXPRESSIONS[now.expression], now.w * strength);
  }

  // Never higher than both legs can reach, so that planted feet stay planted.
  const turn = s.pelvis[0], top = min(...([0, 1] as const).map(i => { const o = i ? -1 : 1, f = s.legs[i].at, dx = f[0] - s.hips[0] - r.gap * o * sin(turn), dz = f[2] * o - s.hips[2] - r.gap * o * cos(turn); return f[1] + r.ankle + Math.sqrt(max(0.04, legs.length ** 2 - dx * dx - dz * dz)) - r.hip; })) - 0.002;
  if (s.hips[1] > top) s = { ...s, hips: [s.hips[0], top, s.hips[2]] };
  return { stance: s, face, gaze, ...(tool && tool.size > 0.01 ? { tool } : {}) };
}

/** Keeps the right hand out of this body, by moving it ahead and a little outwards; the working end stays where the job has it. */
function clear(r: Rig, t: { at: P3; dir: P3 }, hips: P3, lean: number, [room, long]: readonly [number, number]): { at: P3; dir: P3 } {
  const u: P3 = [sin(lean), cos(lean), 0], n: P3 = [cos(lean), -sin(lean), 0], q: P3 = [t.at[0] - hips[0], t.at[1] - hips[1], t.at[2] - hips[2]], need = r.marks.belly.at.x + room;
  const up = q[0] * u[0] + q[1] * u[1], ahead = q[0] * n[0] + q[1] * n[1], most = Math.sqrt(max(0, need * need - q[2] * q[2])), k = max(0, min(1, (up + 0.1) / 0.1));
  const by = (Math.log(1 + Math.exp((most - ahead) * 40)) / 40) * k;
  if (by < 1e-4) return t;
  const on = along(t.at, n, by), at: P3 = [on[0], on[1], on[2] + 0.4 * by], tip = along(t.at, t.dir, long);
  return { at, dir: unit([tip[0] - at[0], tip[1] - at[1], tip[2] - at[2]]) };
}

/** Where a tool is once the body stands: in the hand, lying as the job has it. */
export function inHand(r: Rig, pose: Pose, tool: Wielded): { at: P3; dir: P3; /** Across the tool: what strikes, or the flat of the blade, faces this way. */ front: P3 } {
  const g = gripOf(r, pose, 0, tool.kind === "shovel" ? BAR : HANDLE), d = unit(tool.dir);
  return { at: [g.x, g.y, g.z], dir: d, front: tool.kind === "shovel" ? unit(cross(cross([0, 0, 1], d), d)) : [d[1], -d[0], 0] };
}
/** How long the tools of a job are, from the hand to the working end. */
export const TOOL_LONG = { shovel: SHOVEL.long - 0.05, hammer: HAMMER.long } as const;
