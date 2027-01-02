/**
 * Holding something in both hands, and handing it to someone else. Pure, so the motion can be tested.
 * Points are in a character's own upper-body units: x from the body's middle, y above the hips.
 */
import { reachRight } from "./storyActions.ts";

export type Point = [number, number];

/** How big held things are drawn, and half the width of each where the hands take it (before that scale). */
export const GIFT_DRAW_SCALE = 1.1;
export const GIFT_GRIP = { gold: 0.18, frankincense: 0.125, myrrh: 0.11, "gift-box": 0.16 } as const;
/** Default half width between the hands, and how high above the hips a thing is held. */
export const HOLD_HAND_X = GIFT_GRIP["gift-box"] * GIFT_DRAW_SCALE;
export const HOLD_HAND_Y = 0.4;
/**
 * Depth between the stacked flat shapes of a held thing. Much closer than this and the depth buffer cannot tell
 * them apart at camera distance, so they flicker from frame to frame.
 */
export const GIFT_LAYER_STEP = 0.002;
/** How far in front of the thing the gripping hands are drawn: past its topmost layer. */
export const GRIP_HAND_LIFT = 0.03;
/** Hands take a thing a little below its middle. */
const GRIP_DROP = 0.03;
/** Hip height in rig units: what turns a height above the hips into a height above the floor. */
const HIP_Y = 0.92;

/** Where a hand should be, and how much it overrides the character's own action (0..1). */
export type Hand = { at: Point; weight: number };
/** `scale` keeps the gift its own size in the world whoever is drawing it. */
export type Carry = { gift: Point | null; scale: Point; right: Hand; left: Hand };

/** A character in the scene: where they stand, their width scale and height scale. */
export type Person = { x: number; size: number; height: number };
export type Pass = { role: "giver" | "receiver"; progress: number; self: Person; other: Person };

/** Progress through a hand-over: the gift changes hands here, where both have hold of it. */
export const SWITCH_AT = 0.5;
const REACHED = 0.42;
const LET_GO = 0.62;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => { const u = clamp01(v); return u * u * (3 - 2 * u); };
const mix = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Where the gift is in the world (x, height above the floor) during a hand-over. */
export function passPoint(progress: number, giver: Person, receiver: Person): Point {
  const chest = (p: Person): Point => [p.x, (HIP_Y + HOLD_HAND_Y) * p.height];
  const [from, to] = [chest(giver), chest(receiver)];
  const meet = mix(from, to, 0.5);
  return progress < SWITCH_AT ? mix(from, meet, ease(progress / REACHED)) : mix(meet, to, ease((progress - LET_GO) / (1 - LET_GO)));
}

const local = (world: Point, p: Person): Point => [(world[0] - p.x) / p.size, world[1] / p.height - HIP_Y];

/**
 * Both hands around a gift at `gift`. The hand on the far side stays with it only while it is close to the body,
 * so a gift held out sideways is carried by the near hand alone.
 */
function around(gift: Point, half: number, weight = 1, scale: Point = [1, 1]): Pick<Carry, "right" | "left"> {
  const hand = (side: 1 | -1): Hand => ({
    at: [gift[0] + side * half * scale[0], gift[1] - GRIP_DROP * scale[1]],
    weight: weight * clamp01(1 - (Math.max(0, -side * gift[0]) - 0.1) / 0.3),
  });
  return { right: hand(1), left: hand(-1) };
}

/** What one character's hands (and the gift, if it is theirs to draw) are doing. */
export function carry(pass: Pass | null, half: number = HOLD_HAND_X): Carry {
  if (!pass) return { gift: [0, HOLD_HAND_Y], scale: [1, 1], ...around([0, HOLD_HAND_Y], half) };
  const { role, progress, self, other } = pass;
  const [giver, receiver] = role === "giver" ? [self, other] : [other, self];
  const gift = local(passPoint(progress, giver, receiver), self);
  const scale: Point = [giver.size / self.size, giver.height / self.height];
  if (role === "giver") {
    // Let go after the switch: the hands fall back to the character's own pose.
    return { gift: progress < SWITCH_AT ? gift : null, scale, ...around(gift, half, progress < SWITCH_AT ? 1 : 1 - ease((progress - SWITCH_AT) / (LET_GO - SWITCH_AT + 0.15))) };
  }
  if (progress >= SWITCH_AT) return { gift, scale, ...around(gift, half, 1, scale) };
  // Reaching out to take it.
  return { gift: null, scale, ...around(gift, half, ease((progress - 0.1) / (REACHED - 0.1)), scale) };
}

/** Hands on the side edges of a sheet of half width `half`, gripping it at height `y`; `weight` lets go of it. */
export function carrySheet(half: number, y: number, weight: number): Carry {
  return { gift: null, scale: [1, 1], ...around([0, y + GRIP_DROP], half, weight) };
}

/** Where this character's shoulders really are: narrower on a child, and uneven when the body is turned. */
export type Shoulders = { rightX: number; leftX: number; y: number };
/** The shoulders `reachRight` solves for. */
const RIG: Shoulders = { rightX: 0.38, leftX: -0.38, y: 0.82 };

/** Arm and elbow angles that move `pose` toward the carry's hands by each hand's weight. */
export function carryArms(
  c: Carry,
  pose: { armRRot: number; elbowRRot: number; armLRot: number; elbowLRot: number },
  shoulders: Shoulders = RIG,
): { armRRot: number; elbowRRot: number; armLRot: number; elbowLRot: number } {
  // Turn the short way round.
  const toward = (from: number, to: number, w: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * w;
  // Ask for the same reach from the rig's shoulder as the hand needs from the real one.
  const lift = RIG.y - shoulders.y;
  const [ra, re] = reachRight([c.right.at[0] - shoulders.rightX + RIG.rightX, c.right.at[1] + lift]);
  const [la, le] = reachRight([-(c.left.at[0] - shoulders.leftX + RIG.leftX), c.left.at[1] + lift]);
  return {
    armRRot: c.right.weight >= 1 ? ra : toward(pose.armRRot, ra, c.right.weight),
    elbowRRot: c.right.weight >= 1 ? re : toward(pose.elbowRRot, re, c.right.weight),
    armLRot: c.left.weight >= 1 ? -la : toward(pose.armLRot, -la, c.left.weight),
    elbowLRot: c.left.weight >= 1 ? -le : toward(pose.elbowLRot, -le, c.left.weight),
  };
}
