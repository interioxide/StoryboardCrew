import { describe, expect, test } from "vitest";
import {
  KNEEL_HIP_Y,
  evaluateActor3d,
  evaluateActorPose,
  kneelAmount,
  kneelLegLayout,
  kneelLowerGarmentScaleY,
  kneelSideLegs,
} from "../../remotion/lib/actor3d.js";
import { CharacterSpecSchema } from "../../src/script/scriptJson.js";

const L1 = 0.42;
const L2 = 0.42;

function fkJoints(hipX: number, hipY: number, a1: number, a2: number) {
  const kneeX = hipX + L1 * Math.sin(a1);
  const kneeY = hipY - L1 * Math.cos(a1);
  const ankleX = kneeX + L2 * Math.sin(a1 + a2);
  const ankleY = kneeY - L2 * Math.cos(a1 + a2);
  return { kneeX, kneeY, ankleX, ankleY };
}

const spec = (action: string, extra: Record<string, unknown> = {}) =>
  CharacterSpecSchema.parse({ role: "citizen", action, x: 0, z: 1, ...extra });

describe("kneel side and three-quarter kinematics", () => {
  for (const dir of [1, -1] as const) {
    test(`facing ${dir === 1 ? "right" : "left"} grounds both kneeling knee and planted foot on y = 0`, () => {
      const k = kneelSideLegs(dir, 1);
      expect(k.hipY).toBeCloseTo(KNEEL_HIP_Y, 4);

      const front = dir === 1
        ? fkJoints(0, k.hipY, k.legRRot, k.kneeRRot)
        : fkJoints(0, k.hipY, k.legLRot, k.kneeLRot);
      const back = dir === 1
        ? fkJoints(0, k.hipY, k.legLRot, k.kneeLRot)
        : fkJoints(0, k.hipY, k.legRRot, k.kneeRRot);

      // Front (planted) leg extends forward in `dir`, knee elevated, ankle on ground (y ≈ 0.06..0.09)
      expect(Math.sign(front.kneeX)).toBe(dir);
      expect(front.kneeY).toBeGreaterThan(0.42);
      expect(front.ankleY).toBeGreaterThan(0.03);
      expect(front.ankleY).toBeLessThan(0.11);

      // Back (kneeling) knee rests on the floor (half-width 0.075 + ink touches y = 0) and shin trails behind
      expect(back.kneeY).toBeGreaterThan(0.06);
      expect(back.kneeY).toBeLessThan(0.13);
      expect(Math.sign(back.ankleX - back.kneeX)).toBe(-dir);
      expect(back.ankleY).toBeGreaterThan(0.05);
      expect(back.ankleY).toBeLessThan(0.12);
      expect(Math.sign(k.backShoeRotZ)).toBe(-dir);
    });
  }

  test("left and right facings mirror each other cleanly", () => {
    const right = kneelSideLegs(1, 1);
    const left = kneelSideLegs(-1, 1);
    expect(left.legLRot).toBeCloseTo(-right.legRRot, 5);
    expect(left.kneeLRot).toBeCloseTo(-right.kneeRRot, 5);
    expect(left.legRRot).toBeCloseTo(-right.legLRot, 5);
    expect(left.kneeRRot).toBeCloseTo(-right.kneeLRot, 5);
    expect(left.backLeg).toBe("R");
    expect(right.backLeg).toBe("L");
    expect(left.backShoeRotZ).toBeCloseTo(-right.backShoeRotZ, 5);
  });

  test("evaluateActorPose mirrors kneel leg angles when facing left vs right", () => {
    const rightPose = evaluateActorPose(evaluateActor3d(spec("kneel", { facing: "right" }), 15, 90, 30), 0.5, false);
    const leftPose = evaluateActorPose(evaluateActor3d(spec("kneel", { facing: "left" }), 15, 90, 30), 0.5, false);
    expect(leftPose.legLRot).toBeCloseTo(-rightPose.legRRot, 4);
    expect(leftPose.kneeLRot).toBeCloseTo(-rightPose.kneeRRot, 4);
    expect(leftPose.legRRot).toBeCloseTo(-rightPose.legLRot, 4);
    expect(leftPose.kneeRRot).toBeCloseTo(-rightPose.kneeLRot, 4);
  });

  test("body height scaling keeps world y = 0 ground contact proportional", () => {
    const k = kneelSideLegs(1, 1);
    const back = fkJoints(0, k.hipY, k.legLRot, k.kneeLRot);
    const front = fkJoints(0, k.hipY, k.legRRot, k.kneeRRot);
    for (const bodyHeight of [0.76, 0.96, 1.0, 1.12]) {
      // Bottom of 0.15-wide kneeling knee (half-width 0.075) stays >= 0 and within 0.05 of the floor
      const kneeBottomWorld = (back.kneeY - 0.075) * bodyHeight;
      expect(kneeBottomWorld).toBeGreaterThanOrEqual(0);
      expect(kneeBottomWorld).toBeLessThan(0.05);
      // Planted shoe sole (shoe center at front.ankleY, half-height ~0.07) stays within 0.03 of y = 0
      const footSoleWorld = Math.max(0, (front.ankleY - 0.07) * bodyHeight);
      expect(footSoleWorld).toBeLessThan(0.03);
    }
  });
});

describe("kneel front and back foreshortened layout", () => {
  test("the first frame (kneel = 0) matches a standing leg", () => {
    expect(kneelLegLayout(0)).toMatchObject({
      hipY: 0.92,
      frontKneeY: 0.5,
      frontKneeZ: 0,
      frontShoeZ: 0,
      backKneeY: 0.5,
      backKneeZ: 0,
      backShoeZ: 0,
    });
  });

  test("fully knelt (kneel = 1) places planted leg forward in +Z and kneeling knee grounded with shoe tucked in -Z", () => {
    const L = kneelLegLayout(1);
    expect(L.hipY).toBeCloseTo(KNEEL_HIP_Y, 4);
    expect(L.frontKneeZ).toBeGreaterThan(0.2);
    expect(L.frontShoeZ).toBeGreaterThanOrEqual(L.frontKneeZ);
    expect(L.frontShoeY).toBeGreaterThan(0.05);
    expect(L.frontShoeY).toBeLessThan(0.1);
    expect(L.backKneeY).toBeGreaterThan(0.06);
    expect(L.backKneeY).toBeLessThan(0.13);
    expect(L.backShoeZ).toBeLessThan(-0.15);
  });
});

describe("kneeling down and rising transitions", () => {
  test("a scene that opens in kneel starts fully knelt at frame 0", () => {
    expect(kneelAmount(evaluateActor3d(spec("kneel"), 0, 150, 30))).toBe(1);
    expect(kneelAmount(evaluateActor3d(spec("standing"), 0, 150, 30))).toBe(0);
  });

  test.each([
    ["standing", "kneel"],
    ["kneel", "standing"],
  ])("%s to %s interpolates hip, knees, and feet smoothly with no single-frame jump", (fromAction, toAction) => {
    const s = spec(fromAction, { reactions: [{ atPct: 0.3, action: toAction }] });
    let prev: number[] | undefined;
    let transitioning = 0;
    for (let f = 0; f < 150; f++) {
      const st = evaluateActor3d(s, f, 150, 30);
      const pose = evaluateActorPose(st, f / 30, false);
      const k = kneelAmount(st);
      if (k > 0 && k < 1) transitioning++;
      const frontL = kneelLegLayout(k);
      const sideL = kneelSideLegs(1, k);
      const hipFloor = 0.64 + (KNEEL_HIP_Y - 0.64) * k;
      const hipY = Math.max(hipFloor, 0.92 + pose.bodyOffsetY);
      const now = [
        hipY,
        frontL.frontKneeY,
        frontL.frontKneeZ,
        frontL.backKneeY,
        frontL.backShoeZ,
        sideL.hipY,
        sideL.backShoeRotZ,
      ];
      if (prev) {
        for (const [idx, val] of now.entries()) {
          expect(Math.abs(val - prev[idx]!), `frame ${f} coord ${idx}`).toBeLessThan(0.12);
        }
      }
      prev = now;
    }
    expect(transitioning).toBeGreaterThan(2);
  });
});

describe("lower garment clearance while kneeling", () => {
  test("scaled lower garment hem stays above y = 0 when fully knelt", () => {
    const scaleY = kneelLowerGarmentScaleY(1);
    // Standing DynamicLowerClothingLayer spans y = 0.27..0.89 relative to hip at 0.92.
    const hemY = KNEEL_HIP_Y + (0.27 - 0.92) * scaleY;
    expect(hemY).toBeGreaterThanOrEqual(0.05);
    expect(hemY).toBeLessThan(0.25);
    expect(kneelLowerGarmentScaleY(0)).toBe(1);
  });
});
