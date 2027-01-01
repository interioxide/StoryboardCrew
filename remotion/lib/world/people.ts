/** How the people of a living world move: their part of an event, and the pose it leaves them in. Pure. */
import { feetAt, shuffle, standAt, turnTo, walkEase, type Foot } from "./gait.ts";
import type { Feeling, Job } from "./actions.ts";
import { into, INTO, jobPose, wristFor, type JobPose, type Tool } from "./jobs.ts";
import { ANKLE, bendTo, HEIGHT, mixPose, onChest, overFeet, type Pose } from "./limbs.ts";
import { jobClock, reacting } from "./react.ts";
import { smooth } from "./terrain.ts";
import type { P3, PlannedEvent, ThingPlan, ThingState } from "./types.ts";

/** Seconds to reach for a thing and to lift it; setting it down takes the same. */
export const REACH_S = 0.35, LIFT_S = 0.5;
export const PICK_S = REACH_S + LIFT_S;
/** Where a carried thing's middle is: ahead of the body, and above the feet. */
const HELD = { ahead: 0.4, up: 1.02 };
/** Least room between the middle of a 3D person and what they carry. */
const BELLY = 0.19;
const TURN_M = 0.7;

type Floor = (x: number, z: number) => number;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mix3 = (a: P3, b: P3, k: number): P3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

export const isPerson = (t: Pick<ThingState, "kind">): boolean => t.kind === "person";
const feetOf = (t: ThingState) => t.feet ?? standAt(t.at[0], t.at[2], t.facing, t.size[1]);
/** A point in the world as the person sees it: ahead, up from their feet, and to their right, for someone HEIGHT tall. */
export function seenBy(t: Pick<ThingState, "at" | "facing" | "size">, p: P3): P3 {
  const [x, z, c, s, k] = [p[0] - t.at[0], p[2] - t.at[2], Math.cos(t.facing), Math.sin(t.facing), HEIGHT / t.size[1]];
  return [(x * c - z * s) * k, (p[1] - t.at[1]) * k, (x * s + z * c) * k];
}

/** Seconds of a crossing spent walking. */
export const walkSeconds = (e: PlannedEvent, fps: number): number => (e.to - e.from) / fps - (e.carry ? 2 * PICK_S : 0);

/** Walks towards the end of a crossing, with whatever is carried. */
export function walk(t: ThingState, e: PlannedEvent, seconds: number, fps: number, floor: Floor, load?: { thing: ThingState; plan: ThingPlan }): void {
  const whole = (e.to - e.from) / fps;
  const wait = load ? PICK_S : 0;
  const walking = Math.max(0.1, whole - 2 * wait);
  const start = feetOf(t);
  const [from, end] = [t.at, e.end!];
  const distance = Math.hypot(end[0] - from[0], end[2] - from[2]);
  const done = distance * walkEase(Math.max(0, Math.min(1, (seconds - wait) / walking)), walking);
  const k = distance ? done / distance : 0;
  const heading = distance > 0.01 ? Math.atan2(from[2] - end[2], end[0] - from[0]) : t.facing;
  t.feet = feetAt(start, { from: [from[0], from[2]], to: [end[0], end[2]] }, done, t.size[1]);
  t.facing = turnTo(t.facing, heading, load ? 1 : smooth(0, Math.min(distance, TURN_M), done));
  const [x, z] = [mix(from[0], end[0], k), mix(from[2], end[2], k)];
  t.at = [x, floor(x, z), z];
  t.travelled += done;
  if (!load) return;
  const { thing, plan } = load;
  const c = t.size[1] / HEIGHT;
  const deep = (Math.abs(Math.cos(heading)) * plan.size[0] + Math.abs(Math.sin(heading)) * plan.size[2]) / 2;
  const ahead = t.person ? Math.max(HELD.ahead * c, BELLY * c + deep) : HELD.ahead * c;
  const held: P3 = [x + Math.cos(heading) * ahead, t.at[1] + HELD.up * c - plan.size[1] / 2, z - Math.sin(heading) * ahead];
  const [up, down] = [smooth(REACH_S, PICK_S, seconds), smooth(whole - PICK_S, whole - REACH_S, seconds)];
  thing.at = down > 0 ? mix3(held, plan.at, down) : mix3(plan.from ?? plan.at, held, up);
  if (done > 0) thing.travelled += done;
  // Hands on both ends, or as far apart as is comfortable.
  const across = (Math.abs(Math.sin(heading)) * plan.size[0] + Math.abs(Math.cos(heading)) * plan.size[2]) / 2;
  const wide = Math.min(0.27 * c, across);
  const grip = (s: 1 | -1): P3 => [thing.at[0] + Math.sin(heading) * wide * s, thing.at[1] + plan.size[1] / 2, thing.at[2] + Math.cos(heading) * wide * s];
  const load3: NonNullable<ThingState["holds"]>["load"] = { at: [thing.at[0], thing.at[1] + plan.size[1] / 2, thing.at[2]], half: [deep, plan.size[1] / 2, across] };
  t.holds = { load: load3, grips: [grip(1), grip(-1)], k: smooth(0, REACH_S, seconds) * (1 - smooth(whole - REACH_S, whole, seconds)) };
}

/** Turns to the spot, sets the feet and gets on with it. */
export function startJob(t: ThingState, e: PlannedEvent, seconds: number, fps: number, pauses: readonly (readonly [number, number])[] = []): void {
  const start = feetOf(t);
  const p = Math.min(1, seconds / INTO);
  if (e.at) {
    const facing = turnTo(t.facing, Math.atan2(t.at[2] - e.at[2], e.at[0] - t.at[0]), 1);
    t.feet = shuffle(start, standAt(t.at[0], t.at[2], facing, t.size[1], (e.job === "point" ? 0.06 : 0.16) * t.size[1]), p, t.size[1]);
    t.facing = turnTo(t.facing, facing, smooth(0, 1, p));
  }
  const whole = (e.to - e.from) / fps;
  t.jobs = [...(t.jobs ?? []), { job: e.job!, t: seconds, seconds: whole, run: jobClock(seconds, pauses), whole: jobClock(whole, pauses), ...(e.at ? { at: e.at } : {}) }];
}

/** What a 3D body needs to do the same by itself: everything in the person's own frame, at HEIGHT tall. */
export type Doing = {
  /** Over the feet, with nothing else going on. */
  base: Pose;
  /** How much of each job is in effect, and its spot. */
  jobs: { job: Job; t: number; seconds: number; spot: P3; w: number }[];
  reacts: { expression: Feeling; t: number; at: P3; w: number }[];
  holds?: { at: P3; half: P3; k: number };
};
export type Posed = { pose: Pose; tool?: Tool & { size: number }; pointing: number; doing?: Doing };

/** The person's whole body on this frame, over ground of the given height. */
export function poseOf(t: ThingState, floor: Floor): Posed {
  const feet = feetOf(t);
  const under = (f: Foot) => (f.between ? mix(floor(...f.between.a), floor(...f.between.b), f.between.k) : floor(f.x, f.z));
  const ankles = feet.map((f): P3 => { const [x, y, z] = seenBy(t, [f.x, under(f) + f.lift, f.z]); return [x, y + ANKLE, z]; });
  const slope = feet.map(f => { const [dx, dz] = [Math.cos(f.yaw) * 0.12, -Math.sin(f.yaw) * 0.12]; const rise = floor(f.x + dx, f.z + dz) - floor(f.x - dx, f.z - dz); return Math.abs(rise) > 0.12 ? 0 : Math.atan2(rise, 0.24); });
  let pose = overFeet([ankles[0]!, ankles[1]!], [feet[0].pitch + slope[0]!, feet[1].pitch + slope[1]!], [feet[0].yaw - t.facing, feet[1].yaw - t.facing]);
  const doing: Doing = { base: pose, jobs: [], reacts: (t.reacts ?? []).map(r => ({ expression: r.expression, t: r.t, at: seenBy(t, r.at), w: reacting(r.t, r.seconds) })).filter(r => r.w > 0) };
  let tool: Posed["tool"];
  let pointing = 0;
  for (const j of t.jobs ?? []) {
    const w = into(j.t, j.seconds);
    if (w <= 0) continue;
    const next: JobPose = jobPose(j.job, j.run, j.whole, j.at ? seenBy(t, j.at) : [1, 1, 0]);
    doing.jobs.push({ job: j.job, t: j.run, seconds: j.whole, spot: j.at ? seenBy(t, j.at) : [1, 1, 0], w });
    const low = Math.min(pose.hips[1], next.hips[1]);
    pose = mixPose(pose, { ...next, hips: [next.hips[0], low, next.hips[2]] }, w);
    pointing = mix(pointing, next.pointing ? 1 : 0, w);
    if (tool) tool = { ...tool, size: tool.size * (1 - w) };
    if (next.tool && w > (tool?.size ?? 0)) {
      // It moves with the hand while the hand is still on its way.
      const off = [0, 1, 2].map(i => pose.hands[0][i]! - next.hands[0][i]!) as unknown as P3;
      tool = { ...next.tool, at: [next.tool.at[0] + off[0], next.tool.at[1] + off[1], next.tool.at[2] + off[2]], size: w };
    }
  }
  if (t.holds && t.holds.k > 0) {
    doing.holds = { at: seenBy(t, t.holds.load.at), half: t.holds.load.half.map(v => (v * HEIGHT) / t.size[1]) as unknown as P3, k: t.holds.k };
    const grips = t.holds.grips.map(g => seenBy(t, g)) as [P3, P3];
    const hands = [0, 1].map(i => wristFor(grips[i]!, onChest(pose, [0.02, 0.44, i ? -0.17 : 0.17]))) as [P3, P3];
    const { reaches: _reaches, ...body } = bendTo(hands);
    pose = mixPose(pose, { ...body, hips: [body.hips[0], Math.min(pose.hips[1], body.hips[1]), 0], twist: 0, nod: body.lean > 0.4 ? -0.1 : 0, turn: 0, hands }, t.holds.k);
  }
  return { pose, pointing, ...(tool ? { tool } : {}), ...(t.person ? { doing } : {}) };
}
