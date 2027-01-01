/**
 * How a 3D person stands, in numbers that can be blended. The body's own frame: x forward, y up, z to its right; metres for
 * someone STATURE tall. Side 0 is the right, 1 the left; sideways numbers of an arm or leg count outwards. Pure.
 */
import { bendsOf } from "./grasp.ts";
export type P3 = readonly [number, number, number];
export type Pair<T> = readonly [T, T];
/** Turned to the left, bent forward and tipped to the right, in radians. */
export type Turn = P3;

/** Curl of thumb, index, middle, ring and little finger (0 straight, 1 closed), and how far they spread. */
export type HandShape = readonly [number, number, number, number, number, number];
export const HANDS = {
  rest: [0.18, 0.24, 0.3, 0.36, 0.4, 0.1], open: [0, 0.03, 0.02, 0.04, 0.08, 0.7], flat: [0.12, 0.06, 0.06, 0.06, 0.08, 0],
  fist: [0.85, 1, 1, 1, 1, 0], point: [0.75, 0.02, 0.95, 1, 1, 0], grip: [0.6, 0.72, 0.76, 0.8, 0.82, 0], splay: [-0.1, 0.12, 0.08, 0.12, 0.2, 1],
} as const satisfies Record<string, HandShape>;

export type Arm = {
  /** The wrist from the shoulder, in arm lengths: forward, up and outwards. Turned with the chest, but upright. */
  to: P3;
  /** Which way the elbow points. */
  elbow: P3;
  /** Which way the fingers point and the palm faces; how much they matter (0 = the hand follows the forearm). */
  fingers: P3; palm: P3; aim: number;
  shape: HandShape;
  /** Closed round a handle of this radius, in metres, until the fingers touch it; `settle` turns it into `bends` for one body. */
  round?: number;
  /** How much each finger from the first to the little one is lifted off that handle, as on keys and strings. */
  lift?: readonly [number, number, number, number];
  /** The joints of the fingers themselves, instead of `shape`: see grasp.ts. */
  bends?: readonly number[];
  /** A place to put the hand on, instead of `to`; `settle` in rig.ts turns it into `to` for one body. */
  spot?: Spot;
};
/** Places on a body, or `root`: metres from between the feet, for someone STATURE tall. */
export type Mark = "root" | "chin" | "mouth" | "nose" | "brow" | "temple" | "ear" | "eye" | "crown" | "nape" | "shoulder" | "heart" | "chest" | "belly" | "waist" | "back" | "thigh" | "knee" | "shin";
export type Spot = {
  on: Mark;
  /** The other side of the body: the left ear for a right hand. */
  across?: boolean;
  /** From the mark: forward, up and outwards (to this hand's side), in metres. */
  off: P3;
  /** What touches it: 0 the wrist, 0.5 the palm, 1 the fingertips. */
  with: number;
  /** Instead of `with`: the place is the middle of a handle of this radius that the hand is round. */
  grip?: number;
  /** Instead of `with`: that far along the fingers and out of the palm from the wrist, in metres. */
  hold?: readonly [number, number];
  /** Instead of `with`: the pad of this finger touches it (0 is the thumb). */
  tip?: number;
};
export type Leg = {
  /** The ankle from the middle of the hips on the ground, above its height when standing. */
  at: P3;
  /** Foot turned outwards, and toes up. */
  yaw: number; pitch: number;
  /** Knee turned outwards. */
  knee: number;
  /** 0: the foot is set on the ground. 1: it follows the shin, as when kneeling or lying. */
  loose: number;
  /** Which way the knee bends when that is not forward (0, 0, 0 = forward). */
  bend: P3;
};
export type Stance = {
  /** Hips from where they are when standing: forward, up, to the right. */
  hips: P3;
  pelvis: Turn; chest: Turn;
  /** From straight ahead of the body, not of the chest. */
  head: Turn;
  /** Shoulders raised, in metres. */
  shrug: number;
  arms: Pair<Arm>; legs: Pair<Leg>;
  /** The whole curled-up body head over heels, in radians. */
  roll?: number;
  /** Already turned to where the person looks. */
  looked?: boolean;
};

export const arm = (to: P3, more: Partial<Omit<Arm, "to">> = {}): Arm => ({ to, elbow: [-0.8, -0.35, 0.45], fingers: [0, -1, 0], palm: [0, 0, -1], aim: 0, shape: HANDS.rest, ...more });
/** A hand put on a place. Fingers and palm are told from there: forward, up and outwards. */
export const on = (mark: Mark, fingers: P3, palm: P3, more: Partial<Omit<Arm, "to" | "spot"> & Omit<Spot, "on">> = {}): Arm => {
  const { across = false, off = [0, 0, 0], with: part = 0.5, grip, hold, tip, ...rest } = more;
  return arm([0.3, -0.3, 0.1], { elbow: [-0.25, -0.9, 0.55], aim: 1, shape: HANDS.flat, fingers, palm, ...rest, spot: { on: mark, across, off, with: part, ...(grip === undefined ? {} : { grip }), ...(hold ? { hold } : {}), ...(tip === undefined ? {} : { tip }) } });
};
const over = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], long1 = (a: P3): P3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** A hand round a handle: the handle runs out of the thumb's side along `thumb`, and the fingers point about that way. All forward, up and outwards. */
export const aroundIt = (thumb: P3, fingers: P3): { fingers: P3; palm: P3; aim: number } => { const u = long1(thumb), d = u[0] * fingers[0] + u[1] * fingers[1] + u[2] * fingers[2], f = long1([fingers[0] - u[0] * d, fingers[1] - u[1] * d, fingers[2] - u[2] * d]); return { fingers: f, palm: over(u, f), aim: 1 }; };
/** The same at a place: `off` is the middle of the handle, not of the hand. */
export const holding = (mark: Mark, off: P3, radius: number, thumb: P3, fingers: P3, more: Partial<Omit<Arm, "to" | "spot"> & Omit<Spot, "on">> = {}): Arm => { const h = aroundIt(thumb, fingers); return on(mark, h.fingers, h.palm, { off, grip: radius, round: radius, ...more }); };
/** A phone lies across the fingers, its back to them: how far its middle is from the wrist, and the joints that hold it. */
export const PHONE = { hold: [0.1, 0.032], bends: [0.05, 0.2, 0.55, -0.12, 0.62, 1.35, -0.1, 0.65, 1.35, -0.08, 0.68, 1.35, -0.06, 0.71, 1.35, 0, 0.15, 0.05, -0.02, -0.15, -0.3] } as const;
/** How far a phone is turned from the fingers to the thumb: on a slant in front of the face, nearly along the hand at the ear. */
export const phoneSlant = (action: string): number => (action === "phone_call" ? 0.35 : Math.PI / 4);
/** A hand that holds a phone with its screen facing `screen` and its top end at `top`. */
export const phoneHand = (screen: P3, top: P3, slant = Math.PI / 4) => { const n = long1(screen), t = long1(top), w = over(t, n), c = Math.cos(slant), k = Math.sin(slant); return { fingers: long1([t[0] * c - w[0] * k, t[1] * c - w[1] * k, t[2] * c - w[2] * k]), palm: n, aim: 1, bends: PHONE.bends }; };
export const HANGING = arm([0.1, -0.975, 0.13]);
export const leg = (at: P3 = [0, 0, 0.1], more: Partial<Omit<Leg, "at">> = {}): Leg => ({ at, yaw: 0.14, pitch: 0, knee: 0.08, loose: 0, bend: [0, 0, 0], ...more });

export const STAND: Stance = {
  hips: [0, 0, 0], pelvis: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0], shrug: 0, arms: [HANGING, HANGING], legs: [leg([0.02, 0, 0.1]), leg([-0.02, 0, 0.1])],
};
/** The same thing done with the other side of the body. */
export const mirrored = (s: Stance): Stance => {
  const flip = (t: Turn): Turn => [-t[0], t[1], -t[2]];
  return { ...s, hips: [s.hips[0], s.hips[1], -s.hips[2]], pelvis: flip(s.pelvis), chest: flip(s.chest), head: flip(s.head), arms: [s.arms[1], s.arms[0]], legs: [s.legs[1], s.legs[0]] };
};
export const stance = (more: Partial<Stance>): Stance => ({ ...STAND, ...more });

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const all = <T extends readonly number[]>(a: T, b: T, k: number): T => a.map((v, i) => mix(v, b[i]!, k)) as unknown as T;
/** From one direction to another by turning, so that a hand never flips over half way. */
const swing = (a: P3, b: P3, k: number): P3 => {
  const [la, lb] = [Math.hypot(...a) || 1, Math.hypot(...b) || 1], [p, q] = [a.map(v => v / la), b.map(v => v / lb)] as [number[], number[]];
  const dot = clamp(p[0]! * q[0]! + p[1]! * q[1]! + p[2]! * q[2]!, -1, 1), angle = Math.acos(dot);
  if (angle < 1e-3) return all(a, b, k);
  // The way there at a right angle to the start; forwards when they are exactly opposite.
  let way = q.map((v, i) => v - p[i]! * dot), l = Math.hypot(...way);
  if (l < 1e-3) { way = [1 - p[0]! * p[0]!, -p[0]! * p[1]!, -p[0]! * p[2]!]; l = Math.hypot(...way); if (l < 1e-3) { way = [0, 1, 0]; l = 1; } }
  const [c, s] = [Math.cos(angle * k), Math.sin(angle * k)];
  return p.map((v, i) => v * c + (way[i]! / l) * s) as unknown as P3;
};
/** A hand goes round its shoulder, not straight through the body. */
const round = (a: P3, b: P3, k: number): P3 => { const [la, lb] = [Math.hypot(...a), Math.hypot(...b)], d = swing(a, b, k), l = Math.hypot(...d) || 1, far = mix(la, lb, k); return la < 0.05 || lb < 0.05 ? all(a, b, k) : [(d[0] / l) * far, (d[1] / l) * far, (d[2] / l) * far]; };
export const mixArm = (a: Arm, b: Arm, k: number): Arm => ({ to: round(a.to, b.to, k), elbow: all(a.elbow, b.elbow, k), fingers: swing(a.fingers, b.fingers, k), palm: swing(a.palm, b.palm, k), aim: mix(a.aim, b.aim, k), shape: all(a.shape, b.shape, k), ...(a.bends || b.bends ? { bends: all(a.bends ?? bendsOf(a.shape), b.bends ?? bendsOf(b.shape), k) } : {}) });
const mixLeg = (a: Leg, b: Leg, k: number): Leg => ({ at: all(a.at, b.at, k), yaw: mix(a.yaw, b.yaw, k), pitch: mix(a.pitch, b.pitch, k), knee: mix(a.knee, b.knee, k), loose: mix(a.loose, b.loose, k), bend: all(a.bend, b.bend, k) });

export function blend(a: Stance, b: Stance, k: number): Stance {
  if (k <= 0) return a;
  if (k >= 1) return b;
  return {
    hips: all(a.hips, b.hips, k), pelvis: all(a.pelvis, b.pelvis, k), chest: all(a.chest, b.chest, k), head: all(a.head, b.head, k), shrug: mix(a.shrug, b.shrug, k),
    arms: [mixArm(a.arms[0], b.arms[0], k), mixArm(a.arms[1], b.arms[1], k)], legs: [mixLeg(a.legs[0], b.legs[0], k), mixLeg(a.legs[1], b.legs[1], k)],
    ...(a.looked && b.looked ? { looked: true } : {}),
    ...(a.roll || b.roll ? { roll: mix(a.roll ?? 0, b.roll ?? 0, k) } : {}),
  };
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const turn = (t: Turn, yaw: number, back: number, front: number, side: number): Turn => [clamp(t[0], -yaw, yaw), clamp(t[1], -back, front), clamp(t[2], -side, side)];
/** What a body can do. The spine is held against the hips, the head against the chest. */
export function withinLimits(s: Stance): Stance {
  const rel = (a: Turn, b: Turn): Turn => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], plus = (a: Turn, b: Turn): Turn => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const chest = plus(s.pelvis, turn(rel(s.chest, s.pelvis), 0.7, 0.45, 1.3, 0.5));
  return {
    ...s, chest, head: plus(chest, turn(rel(s.head, chest), 1.2, 0.8, 0.75, 0.6)), shrug: clamp(s.shrug, -0.03, 0.07),
    arms: s.arms.map(a => ({ ...a, shape: [clamp(a.shape[0], -0.2, 1), ...a.shape.slice(1, 5).map(v => clamp(v, -0.1, 1)), clamp(a.shape[5], 0, 1)] as unknown as HandShape })) as unknown as Stance["arms"],
    legs: s.legs.map(l => ({ ...l, yaw: clamp(l.yaw, -0.5, 0.9), pitch: clamp(l.pitch, -1.25, 0.6), knee: clamp(l.knee, -0.5, 1) })) as unknown as Stance["legs"],
  };
}
