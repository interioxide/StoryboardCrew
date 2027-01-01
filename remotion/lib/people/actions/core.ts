/** What every action of a 3D person is made of. Pure: a stance comes only from the moment it is asked for. */
import type { ActorExpression } from "../../../../src/script/scriptJson.ts";
import { settle, type Rig } from "../rig.ts";
import type { Steps } from "../steps.ts";
import { arm, aroundIt, blend, HANDS, holding, leg, mirrored, on, PHONE, phoneHand, phoneSlant, stance, type Arm, type HandShape, type Leg, type Mark, type P3, type Stance } from "../stance.ts";

/** Another person who is part of an action, seen from this one: metres in this body's own size and frame. */
export type Mate = { x: number; z: number; /** Their height against this person's. */ tall: number };
export type Ctx = {
  r: Rig;
  /** Seconds since the action began, and seconds on the clock. */
  e: number; t: number;
  /** Turns of the walk so far, metres in one turn, and how much of a walk it is: 0 standing, 1 walking. */
  stride: number; strideLength: number; gait: number;
  /** Hips above the ground when seated. */
  seat: number;
  /** Direction to point: forward, up and outwards. */
  aim: P3;
  mate?: Mate | undefined;
  /** Steps laid out on the ground, while on the move. */
  steps?: Steps | undefined;
  /** The mount or vehicle under a rider, in metres from between the feet: hip joints, and for each side a grip and a peg (forward, up, outwards). */
  mount?: { hip: readonly [number, number]; grip?: P3; pegs?: readonly [P3, P3] } | undefined;
  /** Holds something of their own, so the hands are closed round it. */
  armed?: boolean | undefined;
};
/** Things an action brings with it. */
export type PropKind =
  | "phone" | "binoculars" | "spyglass" | "camera" | "flask" | "beaker" | "cup" | "glass" | "tool" | "shovel" | "mic" | "gavel" | "megaphone" | "cash" | "map" | "book" | "pen" | "paper" | "sign" | "fan" | "bill" | "baby"
  | "plate" | "mango" | "seedlings" | "sack" | "hammer" | "bell-rope" | "cuffs" | "ballot" | "oar" | "rope" | "pole" | "laptop" | "box" | "sword" | "gun" | "shield" | "bow" | "pistol" | "watch" | "steering";
export type PropUse = {
  kind: PropKind;
  /** In one hand (the acting one first), across both, or standing in the scene at a place. */
  by: "hand" | "other" | "both" | { at: P3 };
  /** False while it is not there yet, or no longer. */
  when?: (e: number) => boolean;
};
export type Act = {
  family: "standing" | "gesture" | "moving" | "seated" | "resting" | "story" | "fighting" | "pair";
  /** For a right-handed person; done with the other hand when that is where the partner or the aim is. */
  make: (c: Ctx) => Stance;
  props?: readonly PropUse[];
  /** The body is held by the act itself: a walk does not take over its legs. */
  own?: boolean;
  /** Never swapped to the other hand. */
  fixed?: boolean;
  /** Face while the script's own expression is neutral. */
  face?: ActorExpression;
  /** Eyes closed, whatever the face. */
  shut?: boolean;
  /** Looks where the act looks, not at others. */
  ownGaze?: boolean;
  /** For two people: how many metres apart they stand. */
  gap?: number;
  /** Seconds before it starts again. */
  loop?: number;
};

export const TAU = Math.PI * 2;
export const { sin, cos, PI, max, min, abs } = Math;
export const clamp = (v: number, a = 0, b = 1) => max(a, min(b, v));
export const ease = (t: number) => { const c = clamp(t); return c * c * (3 - 2 * c); };
/** Quick, a little too far, then back. */
export const snap = (t: number) => (t <= 0 ? 0 : (1 - Math.exp(-7.5 * t) * cos(9 * t)) * ease(t / 0.13));
/** 0 to 1 and back, `hz` times a second. */
export const wave = (t: number, hz: number) => 0.5 - 0.5 * cos(t * hz * TAU);
/** A hump of 1 round a moment. */
export const bump = (t: number, at: number, width: number) => Math.exp(-(((t - at) / width) ** 2));
export const again = (t: number, loop: number) => ((t % loop) + loop) % loop;

/** Weight on one leg, breathing, and hands that are never quite still. */
export function idle(c: Pick<Ctx, "t">): Stance {
  const slow = sin(c.t * 0.55 * TAU * 0.32), breath = sin(c.t * TAU * 0.27);
  return stance({
    hips: [0.004, -0.012 + 0.002 * breath, 0.022 * slow], pelvis: [0.02, 0.02, 0.028 * slow], chest: [0.01, 0.015 - 0.012 * breath, -0.018 * slow], head: [0.02 * slow, 0.02, -0.01 * slow], shrug: 0.004 * breath,
    arms: [arm([0.13 + 0.01 * breath, -0.965, 0.15]), arm([0.1 - 0.01 * breath, -0.968, 0.14])], legs: [leg([0.05, 0, 0.105]), leg([-0.045, 0, 0.115], { yaw: 0.24 })],
  });
}
type Parts = Partial<Omit<Stance, "arms" | "legs">> & { R?: Arm; L?: Arm; FR?: Leg; FL?: Leg };
/** `base` with some of it changed: R and L are hands, FR and FL feet. */
export function but(base: Stance, p: Parts): Stance {
  const { R, L, FR, FL, ...rest } = p;
  return { ...base, ...rest, arms: [R ?? base.arms[0], L ?? base.arms[1]], legs: [FR ?? base.legs[0], FL ?? base.legs[1]] };
}
/** More bend, turn and rise on top. */
export function plus(s: Stance, p: { hips?: P3; pelvis?: P3; chest?: P3; head?: P3; shrug?: number }): Stance {
  const add = (a: P3, b?: P3): P3 => (b ? [a[0] + b[0], a[1] + b[1], a[2] + b[2]] : a);
  return { ...s, hips: add(s.hips, p.hips), pelvis: add(s.pelvis, p.pelvis), chest: add(s.chest, p.chest), head: add(s.head, p.head), shrug: s.shrug + (p.shrug ?? 0) };
}
/** From pose to pose at given seconds, each worked out for this body first. Holds the last, or goes round when `loop` is set. */
export function play(c: Ctx, keys: readonly (readonly [number, Stance])[], loop?: number): Stance {
  const t = loop ? again(c.e, loop) : c.e, list = loop ? [...keys, [loop, keys[0]![1]] as const] : keys;
  let i = 0; while (i < list.length - 1 && t >= list[i + 1]![0]) i++;
  const [a, b] = [list[i]!, list[i + 1]];
  if (!b) return a[1];
  return blend(settle(c.r, a[1]), settle(c.r, b[1]), ease((t - a[0]) / (b[0] - a[0])));
}
export const mix = (c: Ctx, a: Stance, b: Stance, k: number) => blend(settle(c.r, a), settle(c.r, b), clamp(k));
export const done = (c: Ctx, act: Act, left: boolean): Stance => { const s = settle(c.r, act.make(left && !act.fixed ? { ...c, ...(c.mate ? { mate: { ...c.mate, z: -c.mate.z } } : {}) } : c)); return left && !act.fixed ? mirrored(s) : s; };

/** Feet and hips that many actions share. */
export const LEGS = {
  wide: { FR: leg([0.02, 0, 0.19], { yaw: 0.3, knee: 0.2 }), FL: leg([-0.02, 0, 0.19], { yaw: 0.3, knee: 0.2 }), hips: [0, -0.03, 0] as P3 },
  stride: { FR: leg([-0.16, 0, 0.12], { yaw: 0.45 }), FL: leg([0.2, 0, 0.1]), hips: [0.02, -0.035, 0] as P3 },
  lunge: { FR: leg([-0.42, 0.05, 0.13], { yaw: 0.4, pitch: -0.45 }), FL: leg([0.36, 0, 0.1]), hips: [0.05, -0.17, 0] as P3 },
};
/** Down on both knees, or on the left one with the right foot planted; `sit` rests on the heels. */
export function kneeling(r: Rig, both = true, sit = 0): Pick<Stance, "hips"> & { FR: Leg; FL: Leg } {
  const thigh = r.leg * 0.505, up = 0.055 + thigh * (1 - 0.62 * sit), back = both ? -0.06 - 0.2 * sit : -0.02, shin = r.leg * 0.49, kneeX = back + Math.sqrt(max(0, thigh ** 2 - (up - 0.055) ** 2));
  const down = (z: number) => leg([kneeX - shin, 0.045 - r.ankle, z], { loose: 1, pitch: -1.2, knee: 0.1 });
  return { hips: [back, up - r.hip, 0], FL: down(0.12), FR: both ? down(0.12) : leg([back + thigh * 0.98, 0, 0.12], { knee: 0.12 }) };
}
/** On a chair. */
export function seated(c: Ctx): Stance {
  const breath = sin(c.t * TAU * 0.25), down = c.seat - c.r.hip, knees = Math.sqrt(max(0.01, 0.21 - max(0, c.seat - 0.47) ** 2));
  // Short legs hang from a high seat instead of reaching for the floor.
  const thigh = c.r.leg * 0.505, hang = max(0, c.seat - 0.16 - c.r.leg * 0.49 - c.r.ankle), foot = (x: number, z: number, knee: number) => leg([hang > 0 ? max(x, thigh - 0.02) + (x - knees) : x, hang, z], { knee, pitch: -0.35 * min(1, hang * 8) });
  const lap = (x: number, z: number) => arm([x, -0.62, z], { elbow: [-0.7, -0.5, 0.6], fingers: [1, -0.25, -0.35], palm: [0, -1, 0], aim: 0.9, shape: [0.2, 0.22, 0.25, 0.28, 0.3, 0.2] });
  return stance({ hips: [0, down, 0], pelvis: [0, -0.08, 0], chest: [0, 0.03 - 0.012 * breath, 0], head: [0, 0.03, 0], arms: [lap(0.6, 0.02), lap(0.56, -0.02)], legs: [foot(knees - 0.02, 0.115, 0.12), foot(knees - 0.08, 0.125, 0.16)] });
}

/** Where one foot is at a phase of the walk, forward of the hips; it stays put on the ground for the first `stay` of it. */
export function footAt(phase: number, strideLength: number, stay = 0.6, lift = 0.075): { x: number; y: number; pitch: number } {
  const p = again(phase, 1), half = (strideLength * stay) / 2;
  if (p < stay) { const t = p / stay; return { x: half - 2 * half * t, y: 0.05 * ease((t - 0.72) / 0.28) * 0.9, pitch: t < 0.12 ? 0.32 * (1 - t / 0.12) : -0.62 * ease((t - 0.68) / 0.32) }; }
  const t = (p - stay) / (1 - stay), s = ease(t);
  return { x: -half + 2 * half * s, y: 0.045 * (1 - s) + lift * sin(PI * t) ** 1.2, pitch: -0.62 * (1 - ease(t * 1.6)) + 0.32 * ease((t - 0.45) / 0.55) };
}
export type Gait = { stay?: number; lift?: number; low?: number; lean?: number; swing?: number; elbows?: number; bob?: number; apart?: number; flat?: boolean };
/** Walking and everything like it. */
/** Whether a skirt or robe reaches below the knees. */
export const longSkirt = (r: Rig): boolean => (r.skirt ?? []).some(row => row.up < -0.45);
export function going(c: Ctx, g: Gait = {}): Stance {
  const { stay: most = 0.6, lift: high = 0.075, low = 0.035, lean = 0.05, swing = 1, elbows = 0, bob = 0.018, apart = 0.075, flat = false } = g;
  // Nobody kicks up their heels in a long skirt.
  const long = longSkirt(c.r), stay = long ? max(0.52, most) : most, lift = long ? min(0.085, high) : high;
  const p = c.stride, [a, b] = [footAt(p, c.strideLength, stay, lift), footAt(p + 0.5, c.strideLength, stay, lift)], k = min(1, c.strideLength / 1.3) * swing, way = cos(p * TAU), up = cos(p * 2 * TAU);
  const hand = (s: number) => {
    const free = arm([0.1 + 0.36 * s * k, -0.93 + 0.1 * max(0, s) * k, 0.14 - 0.05 * max(0, s)], { elbow: [-1, -0.25, 0.3] });
    const bent = arm([0.24 + 0.36 * s * k, -0.42 + 0.24 * s * k, 0.12 - 0.12 * max(0, s)], { elbow: [-1, -0.55, 0.35], shape: [0.5, 0.6, 0.65, 0.7, 0.75, 0], fingers: [0.8, 0.6, -0.2], palm: [0, 0, -1], aim: 0.5 });
    return elbows > 0 ? blend(stance({ arms: [free, free] }), stance({ arms: [bent, bent] }), elbows).arms[0] : free;
  };
  const foot = (f: typeof a) => leg([f.x, f.y, apart], { yaw: 0.1, pitch: flat ? f.pitch * 0.3 : f.pitch, knee: 0.05 });
  const laid = c.steps?.feet({ stay, lift, apart }).map(f => leg(f.at, { yaw: f.yaw, pitch: flat ? f.pitch * 0.3 : f.pitch, knee: 0.05 })) as [Leg, Leg] | undefined;
  return stance({
    hips: [0.01, -low * min(1, c.strideLength / 1.3) - bob * up * k, -0.02 * sin(p * TAU)], pelvis: [0.13 * way * k, 0.04 + lean * 0.4, 0.03 * sin(p * TAU)], chest: [-0.12 * way * k, lean, -0.02 * sin(p * TAU)], head: [-0.02 * way, 0.03 + 0.012 * up, 0],
    arms: [hand(-way), hand(way)], legs: laid ?? [foot(a), foot(b)],
  });
}
/** A walk that comes to rest in an ordinary stand. */
export const walkOr = (c: Ctx, g: Gait, still: Stance): Stance => { const go = settle(c.r, going(c, g)), s = blend(settle(c.r, still), go, c.gait); return c.steps ? { ...s, legs: go.legs } : s; };
export { arm, aroundIt, blend, HANDS, holding, leg, on, PHONE, phoneHand, phoneSlant, stance };
export type { Arm, HandShape, Leg, Mark, P3, Rig, Stance };
