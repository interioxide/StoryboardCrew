import { describe, expect, test } from "vitest";
import {
  bodyProportions,
  clapAmount,
  clapArmKinematics,
  clapPulse,
  evaluateActor3d,
  resolveCharacterProfileLayout,
} from "../../remotion/lib/actor3d.js";
import { hoseLimbPoints } from "../../remotion/lib/hoseLimb.js";
import { CharacterSpecSchema } from "../../src/script/scriptJson.js";

const L1 = 0.34;
const L2 = 0.38;

function handEnd(sx: number, sy: number, a1: number, a2: number): [number, number] {
  const pts = hoseLimbPoints([sx, sy], a1, a2, L1, L2);
  const last = pts[pts.length - 1]!;
  return [last[0], last[1]];
}

describe("front and back clapping kinematics across body builds", () => {
  const builds = ["slim", "average", "stocky", "tall", "short"] as const;

  for (const build of builds) {
    test(`${build} build meets cleanly at chest center at strike and opens wide without hairpin elbows`, () => {
      const b = bodyProportions(build, "test");
      const sx = b.torsoW * 0.52;
      const sy = 0.82;

      const atStrike = clapArmKinematics({
        strike: 1,
        leftShoulderX: -sx,
        rightShoulderX: sx,
        shoulderY: sy,
        facingDir: 1,
        isProfile: false,
      });
      const [lxS, lyS] = handEnd(-sx, sy, atStrike.armLRot, atStrike.elbowLRot);
      const [rxS, ryS] = handEnd(sx, sy, atStrike.armRRot, atStrike.elbowRRot);

      // Palms meet at center without crossing or leaving a wide gap
      expect(lxS).toBeLessThanOrEqual(0.005);
      expect(rxS).toBeGreaterThanOrEqual(-0.005);
      expect(rxS - lxS).toBeLessThan(0.08);
      expect(Math.abs(atStrike.impactX)).toBeLessThan(0.01);
      expect(Math.abs(atStrike.impactY - (lyS + ryS) / 2)).toBeLessThan(0.01);

      const atOpen = clapArmKinematics({
        strike: 0,
        leftShoulderX: -sx,
        rightShoulderX: sx,
        shoulderY: sy,
        facingDir: 1,
        isProfile: false,
      });
      const [lxO] = handEnd(-sx, sy, atOpen.armLRot, atOpen.elbowLRot);
      const [rxO] = handEnd(sx, sy, atOpen.armRRot, atOpen.elbowRRot);
      expect(rxO - lxO).toBeGreaterThan(0.45);

      // Smooth elbow bends across the whole cycle (no pinched hairpin loops)
      for (let i = 0; i <= 20; i++) {
        const { strike } = clapPulse((i / 20) / 2.6);
        const k = clapArmKinematics({
          strike,
          leftShoulderX: -sx,
          rightShoulderX: sx,
          shoulderY: sy,
          facingDir: 1,
          isProfile: false,
        });
        expect(Math.abs(k.elbowLRot)).toBeLessThanOrEqual(2.2);
        expect(Math.abs(k.elbowRRot)).toBeLessThanOrEqual(2.2);
      }
    });
  }
});

describe("side and three-quarter clapping kinematics", () => {
  for (const mode of ["stand", "walk"] as const) {
    test(`${mode === "stand" ? "three-quarter" : "side"} profile keeps both hands in front of chest and mirrors left vs right`, () => {
      const b = bodyProportions("average", "test");
      const baseX = b.torsoW * 0.52;
      const sy = 0.82;

      const pRight = resolveCharacterProfileLayout("right", mode, "clap");
      const pLeft = resolveCharacterProfileLayout("left", mode, "clap");
      const sxRight = baseX * pRight.torsoScaleX;
      const sxLeft = baseX * pLeft.torsoScaleX;
      const lXRight = sxRight * pRight.leftShoulderXScale;
      const rXRight = sxRight * pRight.rightShoulderXScale;
      const lXLeft = sxLeft * pLeft.leftShoulderXScale;
      const rXLeft = sxLeft * pLeft.rightShoulderXScale;

      for (const strike of [0, 0.5, 1]) {
        const right = clapArmKinematics({
          strike,
          leftShoulderX: lXRight,
          rightShoulderX: rXRight,
          shoulderY: sy,
          facingDir: 1,
          isProfile: true,
        });
        const left = clapArmKinematics({
          strike,
          leftShoulderX: lXLeft,
          rightShoulderX: rXLeft,
          shoulderY: sy,
          facingDir: -1,
          isProfile: true,
        });

        const [lxR, lyR] = handEnd(lXRight, sy, right.armLRot, right.elbowLRot);
        const [rxR, ryR] = handEnd(rXRight, sy, right.armRRot, right.elbowRRot);
        const [lxL] = handEnd(lXLeft, sy, left.armLRot, left.elbowLRot);
        const [rxL] = handEnd(rXLeft, sy, left.armRRot, left.elbowRRot);

        if (mode === "walk") {
          // Full side profile: both hands stay strictly forward of the torso centerline in facing direction
          expect(lxR).toBeGreaterThan(0.25);
          expect(rxR).toBeGreaterThan(0.25);
          expect(lxL).toBeLessThan(-0.25);
          expect(rxL).toBeLessThan(-0.25);
        } else {
          // Three-quarter profile: impact point shifts cleanly toward the leading chest edge
          expect(right.impactX).toBeGreaterThan(0.02);
          expect(left.impactX).toBeLessThan(-0.02);
        }

        // Impact point matches the actual hand midpoint and mirrors left vs right
        expect(right.impactX).toBeCloseTo((lxR + rxR) / 2, 3);
        expect(right.impactY).toBeCloseTo((lyR + ryR) / 2, 3);
        expect(left.impactX).toBeCloseTo(-right.impactX, 3);
        expect(left.impactY).toBeCloseTo(right.impactY, 3);

        // Smooth elbows in profile too
        expect(Math.abs(right.elbowLRot)).toBeLessThanOrEqual(2.2);
        expect(Math.abs(right.elbowRRot)).toBeLessThanOrEqual(2.2);
      }

      // Open vs strike shows clear separation and clean meeting
      const openR = clapArmKinematics({ strike: 0, leftShoulderX: lXRight, rightShoulderX: rXRight, shoulderY: sy, facingDir: 1, isProfile: true });
      const strikeR = clapArmKinematics({ strike: 1, leftShoulderX: lXRight, rightShoulderX: rXRight, shoulderY: sy, facingDir: 1, isProfile: true });
      const [lxOpen, lyOpen] = handEnd(lXRight, sy, openR.armLRot, openR.elbowLRot);
      const [rxOpen, ryOpen] = handEnd(rXRight, sy, openR.armRRot, openR.elbowRRot);
      const [lxStrike, lyStrike] = handEnd(lXRight, sy, strikeR.armLRot, strikeR.elbowLRot);
      const [rxStrike, ryStrike] = handEnd(rXRight, sy, strikeR.armRRot, strikeR.elbowRRot);
      expect(Math.hypot(rxOpen - lxOpen, ryOpen - lyOpen)).toBeGreaterThan(0.24);
      expect(Math.hypot(rxStrike - lxStrike, ryStrike - lyStrike)).toBeLessThan(0.08);
    });
  }

  test("clapAmount starts at 1 when opening in clap and 0 when standing", () => {
    const clapSpec = CharacterSpecSchema.parse({ role: "citizen", action: "clap", x: 0, z: 1 });
    const standSpec = CharacterSpecSchema.parse({ role: "citizen", action: "standing", x: 0, z: 1 });
    expect(clapAmount(evaluateActor3d(clapSpec, 0, 90, 30))).toBe(1);
    expect(clapAmount(evaluateActor3d(standSpec, 0, 90, 30))).toBe(0);
  });
});
