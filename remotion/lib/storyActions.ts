import type { ActorAction } from "../../src/script/scriptJson.js";
import { solveTwoBoneIK } from "./ik2d.ts";

/**
 * Story actions: full-body acting written as key poses (docs/SCRIPT_SYNTAX.md → Story actions).
 * Every move eases in and out of its key poses, and a loop ends on the pose it starts from, so nothing snaps.
 *
 * Key poses face right; `storyPose` mirrors them for a character acting toward the left.
 * Hands are placed by position in upper-body units: the hips are [0, 0], shoulders [±0.38, 0.82], belly y 0.35,
 * chest 0.6, chin 1.15, mouth 1.25, eyes 1.5. `R` is the hand on the side the character acts toward.
 */
export type StoryPose = {
  bodyOffsetY: number;
  torsoTiltZ: number;
  armL: number;
  elbowL: number;
  armR: number;
  elbowR: number;
  headTilt: number;
  /** Legs [hip L, knee L, hip R, knee R]; undefined = the normal standing or walking legs. */
  legs?: [number, number, number, number];
  /** Whole body turned around the feet (a fall), and lifted or lowered. */
  rootRotZ: number;
  rootY: number;
  hipShiftX: number;
  headDx: number;
  headDy: number;
  /** 0 = eyes as the expression has them, 1 = shut. */
  eyesShut: number;
  mouth?: { w: number; h: number; mood: "smile" | "frown" | "open" | "grit" };
};

type Point = [number, number];
type Key = {
  /** Body height, torso tilt, head tilt. */
  by?: number;
  tt?: number;
  h?: number;
  R?: Point;
  L?: Point;
  /** Arm as [upper, elbow] angles instead of a hand position. */
  aR?: Point;
  aL?: Point;
  lg?: [number, number, number, number];
  rr?: number;
  ry?: number;
  hip?: number;
  hx?: number;
  hy?: number;
  eye?: number;
};
type Add = Partial<Record<"by" | "tt" | "h" | "armR" | "elbowR" | "armL" | "elbowL" | "hip" | "hx" | "hy" | "eye" | "rr" | "ry", number>> & { lg?: [number, number, number, number] };
type Mouth = NonNullable<StoryPose["mouth"]>;

export type StoryAction = {
  /** Seconds per cycle; unset = plays once and holds the last pose. */
  loop?: number;
  base: Key;
  /** Later key poses: [seconds, what changes from `base`]. `base` is the pose at 0. */
  keys?: [number, Key][];
  /** Smooth extra motion on top (breathing, shaking, walking). */
  add?: (t: number) => Add;
  mouth?: (t: number) => Mouth | undefined;
  /** false = the same hands whichever way the character faces. */
  mirror?: boolean;
  /** Fist instead of an open hand: both, or only the hand on the acting side ("R") or the other ("L"). */
  fist?: "both" | "R" | "L";
  /** The acting hand points. */
  point?: boolean;
  seated?: boolean;
  /** Touches another character on purpose, so arms aren't held back from them. */
  contact?: boolean;
};

const UPPER = 0.34;
const FORE = 0.38;
const SHOULDER: Point = [0.38, 0.82];
/** Hands raised further in than this are in front of the body. */
const INWARD_X = 0.36;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const ease = (t: number) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
const { sin, cos, PI } = Math;
/** 0 → 1 → 0 wave, starting at 0. */
const wave = (t: number, hz: number) => 0.5 - 0.5 * cos(t * hz * 2 * PI);
const bump = (t: number, at: number, width: number) => Math.exp(-(((t - at) / width) ** 2));
const loopT = (t: number, loop: number) => ((t % loop) + loop) % loop;

/** Shoulder and elbow angles that put the right hand at (x, y), keeping the elbow out from the body. */
export function reachRight([x, y]: Point): Point {
  const dx = x - SHOULDER[0];
  const dy = y - SHOULDER[1];
  // A hand almost on the shoulder keeps a short minimum reach (the shared solver clamps the rest).
  const raw = Math.hypot(dx, dy);
  const scale = raw > 1e-9 && raw < 0.1 ? 0.1 / raw : 1;
  const target: Point = [SHOULDER[0] + dx * scale, SHOULDER[1] + dy * scale];
  const solve = (pole: 1 | -1): Point => {
    const s = solveTwoBoneIK(SHOULDER, target, UPPER, FORE, pole);
    return [s.upperRot, s.lowerRot];
  };
  const bent = solve(1);
  const folded = solve(-1);
  if (sin(bent[0]) < sin(folded[0])) return folded;
  // A hand raised in front of the body folds up across the chest rather than swinging out to the side.
  return x < INWARD_X ? [bent[0], bent[1] - 2 * PI] : bent;
}

/**
 * Arms of a standing hug aimed at the other person's upper back, `y` upper-body units above the hugger's own hips.
 * The arm on the partner's side passes behind them (the profile layout draws it there); the other wraps in front.
 */
export function hugArms(y: number, dir: -1 | 1): Pick<StoryPose, "armL" | "elbowL" | "armR" | "elbowR"> {
  const front = reachRight([0.82, y]);
  const behind = reachRight([1.02, y + 0.14]);
  return dir === 1
    ? { armR: behind[0], elbowR: behind[1], armL: front[0], elbowL: front[1] }
    : { armL: -behind[0], elbowL: -behind[1], armR: -front[0], elbowR: -front[1] };
}

type Frame = Required<Omit<Key, "R" | "L" | "lg">> & { lg?: [number, number, number, number] };

function frameOf(k: Key): Frame {
  const left = (p: Point): Point => { const [a, e] = reachRight([-p[0], p[1]]); return [-a, -e]; };
  return {
    by: k.by ?? 0, tt: k.tt ?? 0, h: k.h ?? 0, rr: k.rr ?? 0, ry: k.ry ?? 0, hip: k.hip ?? 0, hx: k.hx ?? 0, hy: k.hy ?? 0, eye: k.eye ?? 0,
    aR: k.aR ?? reachRight(k.R ?? REST_R),
    aL: k.aL ?? left(k.L ?? REST_L),
    ...(k.lg ? { lg: k.lg } : {}),
  };
}

function mix(a: Frame, b: Frame, t: number): Frame {
  const m = (x: number, y: number) => x + (y - x) * t;
  const lg = a.lg && b.lg ? (a.lg.map((v, i) => m(v, b.lg![i]!)) as Frame["lg"]) : a.lg ?? b.lg;
  return {
    by: m(a.by, b.by), tt: m(a.tt, b.tt), h: m(a.h, b.h), rr: m(a.rr, b.rr), ry: m(a.ry, b.ry),
    hip: m(a.hip, b.hip), hx: m(a.hx, b.hx), hy: m(a.hy, b.hy), eye: m(a.eye, b.eye),
    aR: [m(a.aR[0], b.aR[0]), m(a.aR[1], b.aR[1])],
    aL: [m(a.aL[0], b.aL[0]), m(a.aL[1], b.aL[1])],
    ...(lg ? { lg } : {}),
  };
}

const REST_R: Point = [0.47, 0.14];
const REST_L: Point = [-0.47, 0.14];
const CROUCH: Key["lg"] = [0.34, -0.58, -0.22, -0.54];
const LUNGE: Key["lg"] = [-0.26, -0.18, 0.34, -0.44];

const laughMouth = (t: number): Mouth => ({ w: 0.29, h: 0.11 + wave(t, 4) * 0.07, mood: "smile" });
const soft = (w = 0.2): Mouth => ({ w, h: 0.034, mood: "smile" });
const gape: Mouth = { w: 0.17, h: 0.13, mood: "open" };
const chew = (t: number): Mouth => ({ w: 0.15, h: 0.028 + wave(t, 2.4) * 0.035, mood: "open" });

const eat: Pick<StoryAction, "loop" | "keys" | "mouth"> = {
  loop: 2.6,
  keys: [
    [0.4, { L: [-0.16, 0.5], R: [-0.02, 0.6], h: -0.06, hy: -0.04 }],
    [1.0, { L: [-0.16, 0.52], R: [0.12, 1.2], h: 0.03, hy: -0.03 }],
    [1.3, { L: [-0.16, 0.52], R: [0.12, 1.2], h: 0.03, hy: -0.03 }],
    [1.9, { L: [-0.16, 0.5], R: [0.14, 0.72], h: 0.04 }],
  ],
  mouth: t => { const u = loopT(t, 2.6); return u > 0.8 && u < 1.25 ? { w: 0.17, h: 0.09, mood: "open" } : chew(t); },
};
const sob = (t: number): Add => {
  const heave = sin(t * 8.5) * (0.35 + 0.65 * wave(t, 0.4));
  return { by: heave * 0.014, tt: sin(t * 1.5) * 0.025, h: heave * 0.025 };
};
const sobMouth = (t: number): Mouth => ({ w: 0.2, h: 0.06 + wave(t, 1.35) * 0.03, mood: "frown" });

/** Every story action. Adding one here also needs its name in ActorActionSchema. */
export const STORY_ACTIONS: Partial<Record<ActorAction, StoryAction>> = {
  // ── Everyday emotion and comedy ──
  fan_self: {
    loop: 4.8,
    base: { by: -0.03, tt: 0.05, h: 0.1, R: [0.5, 1.1], L: [-0.48, 0.16], eye: 0.45 },
    keys: [[1.6, { by: -0.05, tt: -0.03, h: -0.1, R: [0.46, 1.16], L: [-0.48, 0.16], eye: 0.6 }], [3.2, { by: -0.03, tt: 0.04, h: 0.02, R: [0.5, 1.12], L: [-0.3, 0.75], eye: 0.4 }]],
    add: t => ({ elbowR: sin(t * 10) * 0.3 }),
    mouth: t => ({ w: 0.15, h: 0.05 + wave(t, 0.8) * 0.03, mood: "open" }),
    fist: "R",
  },
  shock_bill: {
    loop: 4.8,
    base: { h: -0.07, hy: -0.03, R: [0.22, 0.72], L: [-0.22, 0.72] },
    keys: [
      [1.2, { h: -0.07, hy: -0.04, R: [0.22, 0.74], L: [-0.22, 0.74] }],
      [1.42, { by: 0.04, tt: 0.15, h: 0.12, R: [0.3, 0.98], L: [-0.3, 0.98], lg: [-0.18, 0.1, 0.18, -0.1] }],
      [2.3, { by: 0.02, tt: 0.13, h: 0.1, R: [0.3, 0.96], L: [-0.3, 0.96], lg: [-0.18, 0.1, 0.18, -0.1] }],
      [2.8, { by: -0.03, tt: -0.06, h: -0.05, hy: -0.06, R: [0.2, 1], L: [-0.2, 1] }],
      [3.9, { by: -0.03, tt: -0.06, h: -0.08, hy: -0.06, R: [0.2, 1], L: [-0.2, 1] }],
    ],
    mouth: t => { const u = loopT(t, 4.8); return u > 1.3 && u < 2.7 ? gape : undefined; },
    fist: "both",
  },
  empty_pockets: {
    loop: 4.6,
    base: { h: -0.06, R: [0.42, 0.12], L: [-0.42, 0.12] },
    keys: [
      [0.5, { h: -0.12, hy: -0.04, R: [0.4, 0.12], L: [-0.4, 0.12] }],
      [1, { h: -0.12, hy: -0.04, R: [0.68, 0.24], L: [-0.68, 0.24] }],
      [1.9, { h: -0.08, hy: -0.03, R: [0.66, 0.24], L: [-0.66, 0.24] }],
      [2.4, { by: 0.02, h: 0.13, R: [0.82, 0.62], L: [-0.82, 0.62] }],
      [3.5, { by: 0.02, h: 0.1, R: [0.82, 0.6], L: [-0.82, 0.6] }],
    ],
    mouth: () => ({ w: 0.19, h: 0.03, mood: "frown" }),
  },
  weep: {
    base: { by: -0.07, tt: -0.08, h: -0.08, hy: -0.1, R: [0.17, 1.43], L: [-0.17, 1.43], eye: 1 },
    add: sob,
    mouth: sobMouth,
  },
  hug: {
    base: { tt: -0.07, h: -0.1, R: [0.95, 0.82], L: [0.3, 0.72], eye: 1 },
    add: t => ({ tt: sin(t * 1.7) * 0.03, hip: sin(t * 1.7) * 0.02 }),
    mouth: () => soft(),
    contact: true,
  },
  kneel_hug: {
    base: { by: -0.4, tt: -0.12, h: -0.12, R: [1.2, 0.74], L: [0.8, 0.7], eye: 1 },
    add: t => ({ tt: sin(t * 1.7) * 0.025 }),
    mouth: () => soft(),
    contact: true,
  },
  cradle_baby: {
    base: { h: -0.1, hy: -0.03, R: [0.2, 0.42], L: [-0.22, 0.5] },
    add: t => ({ tt: sin(t * 1.9) * 0.055, hip: sin(t * 1.9) * 0.035, h: sin(t * 1.9 + 0.5) * 0.03 }),
    mouth: () => soft(0.18),
  },
  // One arm cradles the infant against the chest (head in the crook of the elbow); the other hand grips a weapon
  // out at the side, ready to defend. Pair with `appearance.weaponHand: "left"` and a spear or sword.
  cradle_baby_guard: {
    base: { h: -0.04, hy: -0.02, R: [0.1, 0.5], aL: [-0.45, -0.85] },
    add: t => ({ tt: sin(t * 1.6) * 0.03, h: sin(t * 1.6 + 0.6) * 0.025, armL: sin(t * 1.6 + 1.1) * 0.03 }),
    mouth: () => soft(0.12),
    fist: "L",
  },
  point_laugh: {
    loop: 3,
    base: { tt: 0.14, h: 0.12, R: [1.06, 0.95], L: [0, 0.36], eye: 0 },
    keys: [[1.5, { by: -0.06, tt: -0.1, h: -0.04, R: [1.06, 1], L: [0, 0.36] }]],
    add: t => ({ by: wave(t, 4) * 0.035, h: wave(t, 4) * 0.05, armR: sin(t * 6) * 0.06 }),
    mouth: laughMouth,
    point: true,
    contact: true,
  },
  trip_fall: {
    base: { R: [0.5, 0.3], L: [-0.5, 0.3], lg: [0, 0, 0, 0] },
    keys: [
      [0.28, { tt: -0.18, h: -0.06, R: [0.75, 0.95], L: [-0.7, 0.95], lg: [0.5, -0.7, -0.2, 0] }],
      [0.6, { tt: -0.22, h: 0.12, R: [0.72, 1.4], L: [-0.66, 1.4], rr: -0.4, ry: 0.02, hip: -0.4, lg: [-0.45, 0, 0.5, -0.8] }],
      [1.05, { tt: -0.06, h: 0.05, R: [0.6, 1.42], L: [-0.55, 1.42], rr: -1.5, ry: 0.52, hip: -1.35, lg: [0.12, -0.2, -0.1, -0.25] }],
      [1.2, { tt: 0.04, h: 0.1, R: [0.6, 1.4], L: [-0.55, 1.4], rr: -1.43, ry: 0.58, hip: -1.35, lg: [0.2, -0.4, -0.1, -0.3] }],
      [1.36, { tt: -0.04, R: [0.6, 1.4], L: [-0.55, 1.4], rr: -1.5, ry: 0.52, hip: -1.35, lg: [0.1, -0.15, -0.05, -0.15], eye: 1 }],
      [2.2, { tt: 0.02, R: [0.6, 1.36], L: [-0.55, 1.36], rr: -1.5, ry: 0.52, hip: -1.35, lg: [0.1, -0.15, -0.05, -0.15], eye: 1 }],
      [2.8, { tt: 0.08, h: 0.22, R: [0.6, 1.3], L: [-0.55, 1.3], rr: -1.5, ry: 0.52, hip: -1.35, lg: [0.1, -0.2, -0.05, -0.15] }],
    ],
    mouth: t => (t < 1.3 ? gape : { w: 0.18, h: 0.03, mood: "frown" }),
  },
  crawl: {
    base: { by: -0.28, tt: -1.0, h: 0.75, ry: -0.24, hip: -0.45, aR: [1.2, -0.4], aL: [1.2, -0.4], lg: [0.05, -1.45, 0.05, -1.45] },
    add: t => {
      const s = sin(t * 5.2);
      const c = cos(t * 5.2);
      return { armR: s * 0.36, elbowR: -0.2 * wave(t, 5.2 / (2 * PI)) - c * 0.12, armL: -s * 0.36, elbowL: -0.2 * wave(t + 0.6, 5.2 / (2 * PI)) + c * 0.12, tt: sin(t * 10.4) * 0.02, h: sin(t * 5.2) * 0.04, lg: [-s * 0.3, s * 0.12, s * 0.3, -s * 0.12] };
    },
    fist: "both",
  },
  interview_mic: {
    loop: 3.4,
    base: { tt: -0.08, h: -0.03, R: [0.96, 1], L: [-0.34, 0.36] },
    keys: [[1.1, { tt: -0.11, h: 0.04, hy: -0.02, R: [0.98, 1.04], L: [-0.3, 0.4] }], [2.2, { tt: -0.09, h: -0.06, hy: -0.04, R: [0.96, 1.02], L: [-0.32, 0.4] }]],
    fist: "R",
    contact: true,
  },

  // ── Filipino life ──
  mano_po: {
    base: { R: [0.5, 0.3], L: [-0.44, 0.16] },
    keys: [
      [0.55, { tt: -0.12, h: -0.05, R: [0.72, 0.92], L: [0.22, 0.88] }],
      [1.15, { tt: -0.26, h: -0.2, hy: -0.12, R: [0.5, 1.36], L: [0.26, 1.2], eye: 1 }],
      [2, { tt: -0.26, h: -0.2, hy: -0.12, R: [0.5, 1.36], L: [0.26, 1.2], eye: 1 }],
      [2.7, { tt: -0.05, h: 0.04, R: [0.6, 0.75], L: [-0.4, 0.2] }],
      [3.2, { h: 0.05, R: [0.46, 0.16], L: [-0.46, 0.16] }],
    ],
    mouth: () => soft(0.18),
    contact: true,
  },
  offer_hand: {
    // The elder's side of `mano_po`, in step with it.
    base: { R: [0.48, 0.2], L: [-0.46, 0.15] },
    keys: [
      [0.55, { tt: -0.03, h: -0.06, R: [0.78, 0.8], L: [-0.46, 0.15] }],
      [1.15, { tt: -0.03, h: -0.08, R: [0.68, 1.16], L: [-0.46, 0.15] }],
      [2, { tt: -0.03, h: -0.08, R: [0.68, 1.16], L: [-0.46, 0.15] }],
      [2.7, { h: 0.04, R: [0.66, 0.6], L: [-0.46, 0.15] }],
      [3.2, { R: [0.46, 0.16], L: [-0.46, 0.15] }],
    ],
    mouth: () => soft(0.18),
    contact: true,
  },
  karaoke_sing: {
    loop: 2.8,
    base: { tt: 0.08, h: 0.1, hip: -0.04, R: [0.24, 1.14], L: [-0.8, 0.72] },
    keys: [[0.9, { tt: 0.12, h: 0.16, hip: -0.05, R: [0.24, 1.18], L: [-0.86, 1.25], eye: 1 }], [1.6, { tt: -0.07, h: -0.06, hip: 0.05, R: [0.24, 1.14], L: [-0.5, 0.72], eye: 0.3 }]],
    mouth: t => ({ w: 0.16 + wave(t, 0.7) * 0.03, h: 0.06 + wave(t, 1.6) * 0.09, mood: "open" }),
    fist: "R",
  },
  eat_kamayan: { ...eat, base: { L: [-0.16, 0.5], R: [0.02, 0.64], h: -0.05, hy: -0.03 } },
  eat_fruit: { ...eat, base: { L: [-0.26, 0.42], R: [0.16, 0.72], h: -0.04, hy: -0.02 }, fist: "R" },
  sign_of_cross: {
    // The figure's own right hand (screen left): forehead, chest, left shoulder, right shoulder, then folded.
    loop: 5.2,
    mirror: false,
    base: { h: -0.04, hy: -0.06, R: [0.06, 0.62], L: [-0.05, 0.64], eye: 1 },
    keys: [
      [0.95, { hy: -0.08, R: [0.08, 0.55], L: [0.02, 1.46], eye: 1 }],
      [1.25, { hy: -0.08, R: [0.08, 0.55], L: [0.02, 1.46], eye: 1 }],
      [1.85, { hy: -0.06, R: [0.12, 0.45], L: [0.02, 0.6], eye: 1 }],
      [2.45, { hy: -0.06, R: [0.16, 0.42], L: [0.28, 0.84], eye: 1 }],
      [3.1, { hy: -0.06, R: [0.14, 0.45], aL: [-0.08, 2.65], eye: 1 }],
      [3.9, { h: -0.04, hy: -0.06, R: [0.06, 0.62], L: [-0.05, 0.64], eye: 1 }],
    ],
  },
  jeepney_hang: {
    base: { tt: 0.22, h: -0.12, R: [0.62, 1.42], L: [-0.82, 0.6], lg: [-0.5, -0.12, 0.1, -0.05] },
    add: t => ({ tt: sin(t * 2.3) * 0.05, armL: sin(t * 3.1) * 0.14, h: sin(t * 2.3 + 0.6) * 0.04, by: sin(t * 9) * 0.008, lg: [sin(t * 2.6) * 0.16, sin(t * 2.6 + 0.8) * 0.1, 0, 0] }),
    mouth: () => soft(),
    fist: "R",
  },

  // ── History and work ──
  plant_rice: {
    loop: 2.6,
    base: { hip: -0.4, by: -0.2, tt: -0.72, h: 0.36, aR: [0.95, -0.35], aL: [0.5, 0.5], lg: [0.12, -0.3, 0.26, -0.42] },
    keys: [
      [0.8, { hip: -0.4, by: -0.26, tt: -1.08, h: 0.36, aR: [1.2, -0.12], aL: [0.75, 0.45], lg: [0.18, -0.42, 0.3, -0.5] }],
      [1.1, { hip: -0.4, by: -0.27, tt: -1.1, h: 0.34, aR: [1.22, -0.06], aL: [0.75, 0.45], lg: [0.18, -0.42, 0.3, -0.5] }],
    ],
    fist: "both",
  },
  carry_on_head: {
    base: { R: [0.5, 1.5], L: [-0.48, 0.15] },
    add: t => ({ hip: sin(t * 2.6) * 0.03, tt: sin(t * 2.6) * 0.025, h: -sin(t * 2.6) * 0.02, armL: sin(t * 2.6) * 0.12 }),
  },
  hammer_forge: {
    loop: 1.5,
    base: { tt: 0.1, h: -0.06, R: [0.64, 1.42], L: [0.34, 0.5], lg: [-0.22, 0.14, 0.22, -0.14] },
    keys: [
      [0.3, { tt: 0.12, h: -0.07, R: [0.6, 1.45], L: [0.34, 0.5], lg: [-0.22, 0.14, 0.22, -0.14] }],
      [0.52, { by: -0.07, tt: -0.2, h: -0.05, R: [0.86, 0.5], L: [0.36, 0.45], lg: [-0.26, 0.1, 0.28, -0.3] }],
      [0.66, { by: -0.05, tt: -0.16, h: -0.05, R: [0.86, 0.66], L: [0.36, 0.45], lg: [-0.25, 0.1, 0.27, -0.28] }],
    ],
    fist: "both",
  },
  push_cart: {
    base: { by: -0.03, tt: -0.3, h: 0.16, R: [0.86, 0.5], L: [0.28, 0.5] },
    add: t => { const s = sin(t * 5); return { by: wave(t, 5 / PI) * 0.025, tt: sin(t * 10) * 0.012, lg: [s * 0.36, -0.16 - s * 0.16, -s * 0.36, -0.16 + s * 0.16] }; },
    fist: "both",
  },
  ring_bell: {
    loop: 2.4,
    base: { by: 0.03, tt: 0.03, h: 0.13, R: [0.24, 1.5], L: [0.1, 1.42] },
    keys: [[0.8, { by: -0.12, tt: -0.06, h: -0.05, R: [0.24, 0.8], L: [0.14, 0.62], lg: [-0.16, -0.16, 0.2, -0.28] }], [1.05, { by: -0.13, tt: -0.06, h: -0.05, R: [0.24, 0.76], L: [0.14, 0.58], lg: [-0.16, -0.16, 0.2, -0.28] }]],
    fist: "both",
  },

  // ── Crime and conflict ──
  handcuffed: {
    base: { by: -0.03, tt: -0.03, h: -0.1, hy: -0.07, R: [0.1, 0.3], L: [-0.1, 0.3], eye: 0.35 },
    add: t => ({ hip: sin(t * 1.1) * 0.012, tt: sin(t * 1.1) * 0.015, hy: sin(t * 1.6) * 0.008 }),
    fist: "both",
  },
  dragged_away: {
    base: { by: -0.09, tt: 0.12, h: 0.16, rr: 0.06, R: [1.06, 0.84], L: [0.8, 0.78], lg: [0.52, -0.32, 0.18, -0.38] },
    add: t => ({ tt: sin(t * 6.2) * 0.06, h: sin(t * 6.2 + 0.7) * 0.07, rr: sin(t * 2.4) * 0.02, armL: sin(t * 6.2) * 0.1, lg: [sin(t * 6.2) * 0.16, 0, -sin(t * 6.2) * 0.16, 0] }),
    mouth: t => ({ w: 0.19, h: 0.1 + wave(t, 1.6) * 0.05, mood: "open" }),
    fist: "both",
    contact: true,
  },
  punch: {
    loop: 1.9,
    base: { by: -0.04, tt: 0.02, R: [0.38, 1], L: [0.06, 0.94], lg: LUNGE },
    keys: [
      [0.5, { by: -0.07, tt: 0.18, h: 0.03, R: [0.38, 0.9], L: [0.1, 0.98], lg: [-0.2, -0.22, 0.2, -0.3] }],
      [0.72, { by: -0.05, tt: -0.24, h: 0.08, R: [1.08, 1.02], L: [-0.1, 0.88], lg: [-0.34, -0.06, 0.42, -0.5] }],
      [0.86, { by: -0.05, tt: -0.24, h: 0.08, R: [1.08, 1.02], L: [-0.1, 0.88], lg: [-0.34, -0.06, 0.42, -0.5] }],
      [1.35, { by: -0.04, tt: 0, R: [0.38, 1], L: [0.06, 0.94], lg: LUNGE }],
    ],
    mouth: () => ({ w: 0.2, h: 0.065, mood: "grit" }),
    fist: "both",
    contact: true,
  },
  take_hit: {
    // Acts toward the one who hits; the blow lands when `punch` and `shove` are at full stretch (0.72 s).
    loop: 1.9,
    base: { by: -0.01, R: [0.46, 0.2], L: [-0.46, 0.2], lg: [-0.06, 0.02, 0.08, -0.09] },
    keys: [
      [0.7, { by: -0.02, tt: 0.02, R: [0.46, 0.24], L: [-0.46, 0.2], lg: [-0.06, 0.02, 0.08, -0.09] }],
      [0.92, { by: -0.07, tt: 0.32, h: 0.24, hip: -0.1, R: [0.66, 0.66], L: [-0.72, 0.6], lg: [-0.36, -0.12, 0.26, -0.2], eye: 1 }],
      [1.08, { by: -0.07, tt: 0.28, h: 0.16, hip: -0.1, R: [0.62, 0.56], L: [-0.68, 0.52], lg: [-0.36, -0.12, 0.26, -0.2], eye: 1 }],
      [1.45, { by: -0.01, R: [0.46, 0.2], L: [-0.46, 0.2], lg: [-0.06, 0.02, 0.08, -0.09] }],
    ],
    mouth: t => { const u = loopT(t, 1.9); return u > 0.72 && u < 1.35 ? { w: 0.2, h: 0.065, mood: "grit" } : undefined; },
    contact: true,
  },
  dodge: {
    loop: 2,
    base: { by: -0.05, tt: -0.04, R: [0.5, 0.66], L: [-0.34, 0.66], lg: [-0.22, 0.06, 0.24, -0.2] },
    keys: [
      [0.36, { by: -0.16, tt: 0.42, h: -0.2, R: [0.5, 1.08], L: [-0.5, 0.95], lg: [-0.3, -0.2, 0.3, -0.34] }],
      [0.72, { by: -0.16, tt: 0.44, h: -0.2, R: [0.5, 1.1], L: [-0.52, 0.95], lg: [-0.3, -0.2, 0.3, -0.34] }],
      [1.2, { by: -0.05, tt: -0.02, R: [0.5, 0.66], L: [-0.34, 0.66], lg: [-0.22, 0.06, 0.24, -0.2] }],
    ],
  },
  hide_under: {
    base: { by: -0.27, tt: -0.22, h: -0.1, hy: -0.14, R: [0.24, 1.5], L: [-0.24, 1.5], lg: CROUCH, eye: 1 },
    add: t => ({ tt: sin(t * 17) * 0.01, hip: sin(t * 17) * 0.006, h: sin(t * 1.4) * 0.04 }),
    mouth: () => ({ w: 0.2, h: 0.065, mood: "grit" }),
  },

  // ── Body and health ──
  cough_sick: {
    loop: 3,
    base: { by: -0.03, tt: -0.02, h: -0.04, hy: -0.03, R: [0.22, 0.98], L: [-0.1, 0.5], eye: 0.4 },
    keys: [[0.4, { by: -0.05, tt: -0.05, h: -0.04, hy: -0.05, R: [0.16, 1.16], L: [-0.06, 0.5], eye: 0.6 }], [2, { by: -0.05, tt: -0.05, h: -0.04, hy: -0.05, R: [0.16, 1.16], L: [-0.06, 0.5], eye: 0.6 }]],
    add: t => { const u = loopT(t, 3); const c = bump(u, 0.65, 0.13) + bump(u, 1.05, 0.13) + bump(u, 1.6, 0.15) * 1.2; return { by: -c * 0.04, tt: -c * 0.1, h: -c * 0.06, hy: -c * 0.03, eye: Math.min(0.5, c * 0.5) }; },
    mouth: t => { const u = loopT(t, 3); const c = bump(u, 0.65, 0.13) + bump(u, 1.05, 0.13) + bump(u, 1.6, 0.15); return { w: 0.15, h: 0.03 + Math.min(1, c) * 0.08, mood: "open" }; },
    fist: "R",
  },
  shiver_cold: {
    base: { by: -0.05, tt: -0.03, h: -0.05, hy: -0.07, R: [-0.2, 0.66], L: [0.2, 0.58], lg: [0.06, -0.1, -0.02, -0.06] },
    add: t => ({ tt: sin(t * 23) * 0.011, hip: sin(t * 23) * 0.007, hx: sin(t * 23 + 1) * 0.006, elbowR: sin(t * 4.4) * 0.12, elbowL: sin(t * 4.4) * 0.12 }),
    mouth: () => ({ w: 0.18, h: 0.06, mood: "grit" }),
  },
  limp: {
    loop: 1.4,
    base: { by: -0.01, tt: -0.04, h: 0, R: [0.4, 0.14], L: [-0.52, 0.3], lg: [0.24, -0.1, -0.16, -0.1] },
    keys: [[0.45, { by: -0.09, tt: -0.2, h: 0.1, R: [0.38, 0.13], L: [-0.66, 0.45], lg: [-0.06, 0, 0.14, -0.16], eye: 0.6 }], [0.9, { by: -0.02, tt: -0.05, h: 0.02, R: [0.4, 0.14], L: [-0.5, 0.28], lg: [-0.22, -0.08, 0.16, -0.14] }]],
    mouth: t => { const u = loopT(t, 1.4); return u > 0.3 && u < 0.75 ? { w: 0.19, h: 0.06, mood: "grit" } : undefined; },
  },
  yawn_stretch: {
    loop: 5,
    base: { by: -0.02, R: [0.48, 0.16], L: [-0.48, 0.16], eye: 0.4 },
    keys: [
      [1, { by: 0.02, tt: 0.04, h: 0.1, R: [0.7, 1.4], L: [-0.7, 1.4], eye: 1 }],
      [1.8, { by: 0.04, tt: -0.06, h: 0.12, R: [0.46, 1.52], L: [-0.46, 1.52], eye: 1 }],
      [2.5, { by: 0.03, tt: 0.06, h: 0.08, R: [0.6, 1.46], L: [-0.6, 1.46], eye: 1 }],
      [3.5, { by: -0.03, R: [0.5, 0.18], L: [-0.5, 0.18], eye: 0.5 }],
    ],
    mouth: t => { const u = loopT(t, 5); const o = ease(u / 1) * (1 - ease((u - 2.2) / 0.8)); return o > 0.04 ? { w: 0.16, h: 0.03 + o * 0.12, mood: "open" } : undefined; },
    fist: "both",
  },
  wake_startled: {
    seated: true,
    base: { by: -0.22, tt: -0.06, h: -0.24, hy: -0.08, R: [0.26, 0.32], L: [-0.26, 0.32], eye: 1 },
    keys: [
      [0.9, { by: -0.23, tt: -0.08, h: -0.27, hy: -0.09, R: [0.26, 0.3], L: [-0.26, 0.3], eye: 1 }],
      [1.2, { by: -0.16, tt: 0.13, h: 0.1, R: [0.7, 0.9], L: [-0.7, 0.9] }],
      [1.9, { by: -0.18, tt: 0.09, h: 0.05, R: [0.64, 0.8], L: [-0.64, 0.8] }],
      [2.5, { by: -0.2, h: 0.06, hx: -0.05, R: [0.4, 0.5], L: [-0.4, 0.5] }],
      [3.2, { by: -0.2, h: -0.06, hx: 0.05, R: [0.4, 0.5], L: [-0.4, 0.5] }],
      [3.9, { by: -0.2, R: [0.3, 0.35], L: [-0.3, 0.35] }],
    ],
    mouth: t => (t > 1 && t < 2.4 ? gape : undefined),
  },

  // ── Modern life ──
  selfie: {
    loop: 4,
    base: { tt: 0.05, h: -0.08, R: [0.82, 1.32], L: [-0.6, 1.1] },
    keys: [[1.4, { tt: 0.02, h: 0.1, R: [0.84, 1.34], L: [-0.62, 1.14] }], [2.7, { tt: 0.06, h: -0.02, R: [0.82, 1.36], L: [-0.4, 0.3] }]],
    mouth: () => ({ w: 0.22, h: 0.05, mood: "smile" }),
    fist: "R",
  },
  livestream: {
    loop: 3.2,
    base: { h: 0.04, R: [0.84, 1.18], L: [-0.6, 0.66] },
    keys: [[0.9, { tt: -0.03, h: -0.05, hy: -0.02, R: [0.84, 1.2], L: [-0.82, 0.98] }], [1.7, { tt: 0.03, h: 0.07, R: [0.83, 1.18], L: [-0.36, 0.84] }], [2.4, { h: 0, R: [0.84, 1.2], L: [-0.74, 0.86] }]],
    mouth: () => soft(0.21),
    fist: "R",
  },
  check_watch: {
    loop: 4.4,
    base: { tt: 0.02, h: 0.06, R: [0.46, 0.16], L: [-0.5, 0.18] },
    keys: [
      [0.7, { h: -0.08, hy: -0.04, R: [0.1, 0.86], L: [-0.48, 0.18] }],
      [1.8, { h: -0.1, hy: -0.04, R: [0.1, 0.88], L: [-0.48, 0.18] }],
      [2.6, { by: -0.02, tt: 0.03, h: 0.1, R: [0.46, 0.18], L: [-0.48, 0.18] }],
      [3.5, { by: -0.03, tt: -0.02, h: -0.06, R: [0.46, 0.16], L: [-0.5, 0.18] }],
    ],
    add: t => ({ lg: [-0.05, 0.02, 0.1 + wave(t, 1.6) * 0.1, -0.12 + wave(t, 1.6) * 0.04] }),
    fist: "R",
  },
  cast_vote: {
    base: { h: -0.04, R: [0.36, 0.98], L: [-0.46, 0.16] },
    keys: [
      [0.9, { tt: -0.06, h: -0.06, R: [0.86, 1.06], L: [-0.46, 0.16] }],
      [1.5, { tt: -0.12, h: -0.08, hy: -0.03, R: [0.9, 0.76], L: [-0.46, 0.18] }],
      [1.8, { tt: -0.12, h: -0.08, hy: -0.03, R: [0.9, 0.76], L: [-0.46, 0.18] }],
      [2.5, { tt: 0.02, h: 0.05, R: [0.46, 0.2], L: [-0.46, 0.16] }],
    ],
    mouth: t => (t > 2 ? soft() : undefined),
  },

  // ── Seated ──
  sit_laugh: {
    seated: true,
    loop: 2.8,
    base: { by: -0.2, tt: 0.14, h: 0.16, R: [0.12, 0.34], L: [-0.1, 0.36] },
    keys: [[1.2, { by: -0.22, tt: -0.2, h: -0.1, R: [0.5, 0.2], L: [-0.1, 0.36] }], [1.5, { by: -0.22, tt: -0.2, h: -0.1, R: [0.4, 0.12], L: [-0.1, 0.36] }], [1.8, { by: -0.22, tt: -0.18, h: -0.08, R: [0.52, 0.24], L: [-0.1, 0.36] }]],
    add: t => ({ by: wave(t, 4) * 0.03, h: wave(t, 4) * 0.05 }),
    mouth: laughMouth,
  },
  sit_eat: { ...eat, seated: true, base: { by: -0.2, L: [-0.16, 0.5], R: [0.02, 0.64], h: -0.05, hy: -0.03 }, keys: eat.keys!.map(([t, k]) => [t, { ...k, by: -0.2 }]) },
  sit_weep: { seated: true, base: { by: -0.23, tt: -0.1, h: -0.08, hy: -0.12, R: [0.17, 1.42], L: [-0.17, 1.42], eye: 1 }, add: sob, mouth: sobMouth },
};

/**
 * The same story action with its arms swapped round, for a character whose weapon is in the right hand
 * (`appearance.weaponOrProp` with the default `weaponHand`): the free left arm does the action's holding.
 */
export const STORY_ACTIONS_WEAPON_RIGHT: Partial<Record<ActorAction, StoryAction>> = {
  // The infant against the chest in the left arm; the right arm braces the spear or sword forward, toward the
  // threat, between the attacker and the baby (the weapon itself is angled forward by the renderer).
  cradle_baby_guard: {
    base: { h: -0.04, hy: -0.02, L: [-0.02, 0.48], aR: [1.15, 0.45] },
    add: t => ({ tt: sin(t * 1.6) * 0.03, h: sin(t * 1.6 + 0.6) * 0.025, armR: sin(t * 1.6 + 1.1) * 0.03 }),
    mouth: () => soft(0.12),
    fist: "R",
  },
};

const buildTracks = (defs: Partial<Record<ActorAction, StoryAction>>) => new Map<ActorAction, [number, Frame][]>(
  (Object.entries(defs) as [ActorAction, StoryAction][]).map(([name, a]) => {
    const keys: [number, Key][] = [[0, a.base], ...(a.keys ?? [])];
    if (a.loop !== undefined) keys.push([a.loop, a.base]);
    // Legs named in one key pose but not another rest at the standing stance there.
    const anyLegs = keys.some(([, k]) => k.lg);
    return [name, keys.map(([t, k]) => [t, frameOf(anyLegs && !k.lg ? { ...k, lg: [-0.05, 0.02, 0.08, -0.09] } : k)])];
  }),
);
const TRACKS = buildTracks(STORY_ACTIONS);
const TRACKS_WEAPON_RIGHT = buildTracks(STORY_ACTIONS_WEAPON_RIGHT);

export const isStoryAction = (action: ActorAction): boolean => action in STORY_ACTIONS;

/** The pose of a story action `t` seconds after it began, acting toward `dir` (1 right, -1 left); undefined for any other action. */
export function storyPose(action: ActorAction, t: number, dir: -1 | 1, weaponRight = false): StoryPose | undefined {
  const swapped = weaponRight && STORY_ACTIONS_WEAPON_RIGHT[action] !== undefined;
  const def = swapped ? STORY_ACTIONS_WEAPON_RIGHT[action] : STORY_ACTIONS[action];
  const track = swapped ? TRACKS_WEAPON_RIGHT.get(action) : TRACKS.get(action);
  if (!def || !track) return undefined;
  const time = Math.max(0, t);
  const u = def.loop !== undefined ? loopT(time, def.loop) : time;
  let i = 0;
  while (i < track.length - 1 && track[i + 1]![0] <= u) i++;
  const [t0, f0] = track[i]!;
  const next = track[i + 1];
  const f = next ? mix(f0, next[1], ease((u - t0) / Math.max(1e-6, next[0] - t0))) : f0;
  const add = def.add?.(time) ?? {};
  const base: StoryPose = {
    bodyOffsetY: f.by + (add.by ?? 0),
    torsoTiltZ: f.tt + (add.tt ?? 0),
    armL: f.aL[0] + (add.armL ?? 0),
    elbowL: f.aL[1] + (add.elbowL ?? 0),
    armR: f.aR[0] + (add.armR ?? 0),
    elbowR: f.aR[1] + (add.elbowR ?? 0),
    headTilt: f.h + (add.h ?? 0),
    rootRotZ: f.rr + (add.rr ?? 0),
    rootY: f.ry + (add.ry ?? 0),
    hipShiftX: f.hip + (add.hip ?? 0),
    headDx: f.hx + (add.hx ?? 0),
    headDy: f.hy + (add.hy ?? 0),
    eyesShut: clamp(f.eye + (add.eye ?? 0), 0, 1),
  };
  const legs = f.lg && add.lg ? (f.lg.map((v, k) => v + add.lg![k]!) as StoryPose["legs"]) : f.lg ?? add.lg;
  if (legs) base.legs = legs;
  const mouth = def.mouth?.(time);
  if (mouth) base.mouth = mouth;
  if (dir === 1 || def.mirror === false) return base;
  if (swapped) {
    // The weapon stays in the right hand when acting toward the left: only the guarding right arm and the
    // body lean turn round; the left arm keeps holding at the chest.
    return {
      ...base,
      torsoTiltZ: -base.torsoTiltZ,
      headTilt: -base.headTilt,
      armR: -base.armR,
      elbowR: -base.elbowR,
      rootRotZ: -base.rootRotZ,
      hipShiftX: -base.hipShiftX,
      headDx: -base.headDx,
    };
  }
  return {
    ...base,
    torsoTiltZ: -base.torsoTiltZ,
    headTilt: -base.headTilt,
    armL: -base.armR,
    elbowL: -base.elbowR,
    armR: -base.armL,
    elbowR: -base.elbowL,
    rootRotZ: -base.rootRotZ,
    hipShiftX: -base.hipShiftX,
    headDx: -base.headDx,
    ...(base.legs ? { legs: [-base.legs[2], -base.legs[3], -base.legs[0], -base.legs[1]] as StoryPose["legs"] } : {}),
  };
}

/** Hand shapes for a story action on the screen-left and screen-right hands. */
export function storyHands(action: ActorAction, dir: -1 | 1, weaponRight = false): { left: "fist" | "open" | "point"; right: "fist" | "open" | "point" } | undefined {
  const def = (weaponRight ? STORY_ACTIONS_WEAPON_RIGHT[action] : undefined) ?? STORY_ACTIONS[action];
  if (!def) return undefined;
  const acting = def.point ? "point" : def.fist === "both" || def.fist === "R" ? "fist" : "open";
  const other = def.fist === "both" || def.fist === "L" ? "fist" : "open";
  if (weaponRight && STORY_ACTIONS_WEAPON_RIGHT[action]) return { left: other, right: acting };
  return dir === 1 || def.mirror === false ? { left: other, right: acting } : { left: acting, right: other };
}

/** Seconds to ease into or out of a story action. */
export const STORY_BLEND_SEC = 0.55;
/** How far through its fall a `trip_fall` is: 0 upright, 1 on the ground. */
export const storyFallen = (elapsedSec: number): number => ease((elapsedSec - 0.4) / 0.65);

/** Seconds a story action's props take to grow in or shrink away. */
export const STORY_PROP_SEC = 0.25;
export const storyPropAmount = ease;

/** How far apart two characters stand for an action that meets another person. */
const PARTNER_GAP: Partial<Record<ActorAction, number>> = { hug: 0.72, kneel_hug: 0.58, mano_po: 1.15, punch: 1.35, interview_mic: 1.5, dragged_away: 0.72 };
export const PARTNER_REACH = 4;
const PARTNER_SEC = 0.6;

type Placed = { x: number; y: number; z: number; action: ActorAction; prevAction: ActorAction; actionElapsedSec: number; facing: string; turn?: number; partnerDir?: -1 | 1 };

/** Index of the closest other character within reach, or -1. */
export function nearestPartner(i: number, states: ReadonlyArray<Pick<Placed, "x" | "y" | "z">>): number {
  const st = states[i]!;
  let best = -1;
  let bestDist = PARTNER_REACH;
  for (const [j, o] of states.entries()) {
    const dist = Math.hypot(o.x - st.x, o.z - st.z);
    if (j === i || Math.abs(o.y - st.y) > 1 || dist > bestDist) continue;
    best = j;
    bestDist = dist;
  }
  return best;
}

/** What a free character does when one of these is done to them. `cycle` is the action's own loop, when it isn't the reaction's. */
export const PARTNER_REACTION: Partial<Record<ActorAction, { reaction: ActorAction; cycle?: number }>> = {
  punch: { reaction: "take_hit" },
  shove: { reaction: "take_hit", cycle: 1.45 },
  hug: { reaction: "hug" },
  kneel_hug: { reaction: "hug" },
  handshake: { reaction: "handshake" },
  mano_po: { reaction: "offer_hand" },
  dragged_away: { reaction: "pulling" },
  arrest: { reaction: "surrender" },
  pat_shoulder: { reaction: "nod" },
  interview_mic: { reaction: "nod" },
};

type Reacting = Placed & {
  moveMode: string;
  expression: string;
  actionT: number;
  actionBlend: number;
  headBlend?: number;
  bodyBlend?: number;
  prevActionElapsedSec?: number;
  /** Which way the character acts, when they are reacting to someone. */
  partnerDir?: -1 | 1;
};

/**
 * Makes a character who is only standing react to what the nearest character does to them, in time with it.
 * Anything scripted wins: the reaction eases out before it. A reaction never sets off another.
 */
export function reactToPartners<T extends Reacting>(states: ReadonlyArray<T>, cast: ReadonlyArray<{ react?: boolean }>): T[] {
  return states.map((st, i) => {
    if (cast[i]?.react === false || st.moveMode !== "stand" || st.expression === "dead") return st;
    const own = st.action !== "standing";
    const changed = st.prevAction !== st.action;
    // Easing out of a scripted action comes first; easing into one takes over from the reaction.
    const settled = changed ? st.actionElapsedSec - STORY_BLEND_SEC : Infinity;
    if (own ? !(changed && st.prevAction === "standing" && settled < 0) : settled < 0) return st;

    for (const [j, actor] of states.entries()) {
      if (j === i) continue;
      const ending = PARTNER_REACTION[actor.action] === undefined && actor.prevAction !== actor.action && actor.actionElapsedSec < STORY_BLEND_SEC;
      const done = PARTNER_REACTION[ending ? actor.prevAction : actor.action];
      if (!done || nearestPartner(j, states) !== i) continue;
      const sinceStart = ending ? actor.prevActionElapsedSec ?? 0 : actor.actionElapsedSec;
      const elapsed = done.cycle ? sinceStart % done.cycle : sinceStart;
      const partnerDir = actor.x < st.x ? -1 : 1;
      if (own) {
        const t = clamp(st.actionElapsedSec / STORY_BLEND_SEC, 0, 1);
        const k = ease(t);
        return { ...st, actionT: t, actionBlend: k, headBlend: k, bodyBlend: k, prevAction: done.reaction, prevActionElapsedSec: elapsed, partnerDir };
      }
      if (ending) {
        const t = clamp(actor.actionElapsedSec / STORY_BLEND_SEC, 0, 1);
        const k = ease(t);
        return { ...st, prevAction: done.reaction, prevActionElapsedSec: elapsed, actionElapsedSec: actor.actionElapsedSec, actionT: t, actionBlend: k, headBlend: k, bodyBlend: k, partnerDir };
      }
      const actorChanged = actor.prevAction !== actor.action;
      const t = !actorChanged && !changed ? 1 : clamp(Math.min(actorChanged ? sinceStart : Infinity, settled) / STORY_BLEND_SEC, 0, 1);
      const k = ease(t);
      return {
        ...st, action: done.reaction, prevAction: t >= 1 && !actorChanged ? done.reaction : "standing", actionElapsedSec: elapsed, prevActionElapsedSec: st.actionElapsedSec,
        actionT: t, actionBlend: k, headBlend: k, bodyBlend: k, partnerDir,
      };
    }
    return st;
  });
}

/** True for actions that meet another character. */
export const needsPartner = (action: ActorAction): boolean => PARTNER_GAP[action] !== undefined;

/**
 * Brings a character using a two-person action (hug, mano_po, punch, interview_mic) to the right distance from the
 * nearest other character. Two huggers meet in the middle. Eases in and back out, so nobody jumps.
 */
export function meetPartners<T extends Placed>(states: ReadonlyArray<T>): T[] {
  const pullerDir = new Map<number, -1 | 1>();
  const moved = states.map((st, i) => {
    const changed = st.prevAction !== st.action;
    const into = changed ? ease(st.actionElapsedSec / PARTNER_SEC) : 1;
    const gapNow = PARTNER_GAP[st.action];
    const gapWas = changed ? PARTNER_GAP[st.prevAction] : undefined;
    if (gapNow === undefined && (gapWas === undefined || into >= 1)) return st;
    const mate = nearestPartner(i, states);
    if (mate < 0) return st;
    const partner = states[mate]!;
    const side: -1 | 1 = st.x <= partner.x ? -1 : 1;
    if (st.action === "dragged_away") pullerDir.set(mate, side);
    const placeFor = (gap: number, action: ActorAction): Point => {
      if (action === "hug" && (partner.action === "hug" || partner.prevAction === "hug")) return [(st.x + partner.x) / 2 + (side * gap) / 2, (st.z + partner.z) / 2 + (i < mate ? 0.05 : -0.05)];
      // A kneeling hugger sits just in front, so their arms can pass behind the other person; a dragged person sits slightly behind so the puller's hands grip in front.
      const tugOffset = action === "dragged_away" ? -side * Math.sin(st.actionElapsedSec * 5.2) * 0.025 : 0;
      return [partner.x + side * gap + tugOffset, partner.z + (action === "kneel_hug" ? 0.12 : action === "dragged_away" ? -0.04 : 0)];
    };
    const from = gapWas === undefined ? ([st.x, st.z] as Point) : placeFor(gapWas, st.prevAction);
    const to = gapNow === undefined ? ([st.x, st.z] as Point) : placeFor(gapNow, st.action);
    const facing = gapNow === undefined || st.facing === "back" ? st.facing : side === -1 ? "right" : "left";
    const turn = facing === st.facing || facing === "front" ? st.turn : (st.turn ?? 0) * (1 - into) + (facing === "right" ? 0.4 : -0.4) * into;
    const facingYaw = facing === st.facing ? (st as { facingYaw?: number }).facingYaw : (facing === "right" ? Math.PI / 2 : -Math.PI / 2) * into;
    return { ...st, facing: facing as T["facing"], ...(turn !== undefined ? { turn } : {}), ...(facingYaw !== undefined ? { facingYaw } : {}), x: from[0] + (to[0] - from[0]) * into, z: from[1] + (to[1] - from[1]) * into };
  });
  return pullerDir.size === 0 ? moved : moved.map((st, i) => (pullerDir.has(i) ? { ...st, partnerDir: pullerDir.get(i) } : st));
}
