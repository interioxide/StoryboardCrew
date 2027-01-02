import { describe, expect, test } from "vitest";
import { carry, carryArms, GIFT_LAYER_STEP, GRIP_HAND_LIFT, HOLD_HAND_X, passPoint, SWITCH_AT, type Person } from "../../remotion/lib/holding.js";

const rest = { armRRot: 0.1, elbowRRot: 0, armLRot: -0.1, elbowLRot: 0 };
/** Hand position from the arm angles, with the rig's shoulder and limb lengths. */
const hand = (side: 1 | -1, arm: number, elbow: number) => {
  const [x, y] = [side * 0.38, 0.82];
  return [x + 0.34 * Math.sin(arm) + 0.38 * Math.sin(arm + elbow), y - 0.34 * Math.cos(arm) - 0.38 * Math.cos(arm + elbow)];
};
const woman: Person = { x: 0, size: 1, height: 1 };
const child: Person = { x: 1.1, size: 0.66, height: 0.62 };

describe("two-handed hold", () => {
  test("both hands come in front of the body, level and either side of the middle", () => {
    const p = carryArms(carry(null), rest);
    const [rx, ry] = hand(1, p.armRRot, p.elbowRRot);
    const [lx, ly] = hand(-1, p.armLRot, p.elbowLRot);
    expect(rx).toBeCloseTo(HOLD_HAND_X, 2);
    expect(lx).toBeCloseTo(-HOLD_HAND_X, 2);
    expect(ry).toBeCloseTo(ly!, 5);
  });

  test("a narrower thing brings the hands closer, onto its sides", () => {
    const c = carry(null, 0.12);
    expect(c.right.at[0]).toBeCloseTo(0.12, 5);
    expect(c.left.at[0]).toBeCloseTo(-0.12, 5);
  });
});

describe("layer depth", () => {
  test("the hands are drawn in front of every layer of the thing", () => {
    // The busiest drawing (the casket of coins) has fewer than 14 layers.
    expect(GRIP_HAND_LIFT).toBeGreaterThan(14 * GIFT_LAYER_STEP);
    expect(GIFT_LAYER_STEP).toBeGreaterThanOrEqual(0.001);
  });
});

describe("narrow or turned shoulders", () => {
  test("the hands still land on the thing", () => {
    const shoulders = { rightX: 0.24, leftX: -0.3, y: 0.76 };
    const c = carry(null, 0.2);
    const p = carryArms(c, rest, shoulders);
    const at = (x: number, a: number, e: number) => [x + 0.34 * Math.sin(a) + 0.38 * Math.sin(a + e), shoulders.y - 0.34 * Math.cos(a) - 0.38 * Math.cos(a + e)];
    const right = at(shoulders.rightX, p.armRRot, p.elbowRRot);
    const left = at(shoulders.leftX, p.armLRot, p.elbowLRot);
    expect(right[0]).toBeCloseTo(c.right.at[0], 2);
    expect(left[0]).toBeCloseTo(c.left.at[0], 2);
    expect(right[1]).toBeCloseTo(c.right.at[1], 2);
  });
});

describe("hand-over", () => {
  const at = (role: "giver" | "receiver", progress: number) =>
    carry(role === "giver" ? { role, progress, self: woman, other: child } : { role, progress, self: child, other: woman });
  const world = (c: ReturnType<typeof at>, p: Person) => [p.x + c.gift![0] * p.size, (c.gift![1] + 0.92) * p.height];

  test("the gift is drawn by exactly one of them and travels from the giver to the receiver", () => {
    for (const u of [0, 0.3, 0.49, 0.5, 0.8, 1]) expect([at("giver", u).gift, at("receiver", u).gift].filter(Boolean)).toHaveLength(1);
    expect(world(at("giver", 0), woman)[0]).toBeCloseTo(0, 5);
    expect(world(at("receiver", 1), child)[0]).toBeCloseTo(1.1, 5);
  });

  test("it stays the same size in the world after a child takes it", () => {
    expect(at("giver", 0).scale).toEqual([1, 1]);
    expect(at("receiver", 1).scale[0] * child.size).toBeCloseTo(woman.size, 5);
    expect(at("receiver", 1).scale[1] * child.height).toBeCloseTo(woman.height, 5);
  });

  test("it does not jump when it changes hands", () => {
    const before = world(at("giver", SWITCH_AT - 1e-6), woman);
    const after = world(at("receiver", SWITCH_AT), child);
    expect(before[0]).toBeCloseTo(after[0]!, 4);
    expect(before[1]).toBeCloseTo(after[1]!, 4);
    expect(before[0]).toBeCloseTo(passPoint(SWITCH_AT, woman, child)[0], 4);
  });

  test("before the pass the receiver keeps their own pose, and afterwards the giver has theirs back", () => {
    expect(carryArms(at("receiver", 0), rest)).toEqual(rest);
    expect(carryArms(at("giver", 1), rest)).toEqual(rest);
  });
});
