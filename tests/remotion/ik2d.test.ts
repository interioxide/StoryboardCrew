import { describe, expect, test } from "vitest";
import { forwardTwoBone, IK_EPS, solveTwoBoneIK, type Vec2 } from "../../remotion/lib/ik2d.js";
import { reachRight } from "../../remotion/lib/storyActions.js";
import { evaluateActor3d, evaluateActorPose, FOOT_GROUND_Y, groundLocomotionLegs, LEG_HIP_Y, SHIN_LEN, THIGH_LEN } from "../../remotion/lib/actor3d.js";

const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Which side of the root→end line the mid joint sits on (z of the 2D cross product). */
const side = (s: { root: Vec2; mid: Vec2; end: Vec2 }) =>
  Math.sign((s.end[0] - s.root[0]) * (s.mid[1] - s.root[1]) - (s.end[1] - s.root[1]) * (s.mid[0] - s.root[0]));

describe("solveTwoBoneIK", () => {
  const L1 = 0.34;
  const L2 = 0.38;
  const root: Vec2 = [0.38, 0.82];

  test("a reachable target is hit exactly with both bone lengths preserved", () => {
    const target: Vec2 = [root[0] + 0.55 * Math.sin(0.7), root[1] - 0.55 * Math.cos(0.7)];
    const s = solveTwoBoneIK(root, target, L1, L2, 1);
    expect(s.reached).toBe(true);
    expect(dist(s.root, s.mid)).toBeCloseTo(L1, 9);
    expect(dist(s.mid, s.end)).toBeCloseTo(L2, 9);
    expect(s.end[0]).toBeCloseTo(target[0], 9);
    expect(s.end[1]).toBeCloseTo(target[1], 9);
    expect(s.lowerRot).toBeGreaterThan(0);
    // Angles reproduce the same joints through forward kinematics (hoseLimb convention).
    const fk = forwardTwoBone(root, s.upperRot, s.lowerRot, L1, L2);
    expect(dist(fk.end, s.end)).toBeLessThan(1e-9);
  });

  test("the pole flips the elbow to the opposite side of the reach line", () => {
    const target: Vec2 = [root[0] + 0.3, root[1] - 0.35];
    const pos = solveTwoBoneIK(root, target, L1, L2, 1);
    const neg = solveTwoBoneIK(root, target, L1, L2, -1);
    expect(pos.lowerRot).toBeCloseTo(-neg.lowerRot, 9);
    expect(side(pos)).toBe(-side(neg));
    expect(dist(pos.end, neg.end)).toBeLessThan(1e-9);
  });

  test("out-of-reach targets are pulled onto the envelope along the same ray", () => {
    const far: Vec2 = [root[0] + 3, root[1]];
    const s = solveTwoBoneIK(root, far, L1, L2, 1);
    expect(s.reached).toBe(false);
    expect(dist(s.root, s.end)).toBeCloseTo(L1 + L2 - IK_EPS, 9);
    expect(s.end[1]).toBeCloseTo(root[1], 9);
    expect(dist(s.root, s.mid)).toBeCloseTo(L1, 9);
    expect(dist(s.mid, s.end)).toBeCloseTo(L2, 9);

    const near: Vec2 = [root[0] + 0.01, root[1]];
    const n = solveTwoBoneIK(root, near, L1, L2, -1);
    expect(n.reached).toBe(false);
    expect(dist(n.root, n.end)).toBeCloseTo(Math.abs(L1 - L2) + IK_EPS, 9);
  });

  test("a zero-distance target stays finite and uses the hanging direction", () => {
    const s = solveTwoBoneIK(root, root, L1, L2, 1);
    for (const v of [s.upperRot, s.lowerRot, s.foreAngle, ...s.mid, ...s.end]) expect(Number.isFinite(v)).toBe(true);
    expect(s.end[0]).toBeCloseTo(root[0], 9);
    expect(s.end[1]).toBeLessThan(root[1]);
    const eq = solveTwoBoneIK(root, root, 0.4, 0.4, 1);
    for (const v of [eq.upperRot, eq.lowerRot, ...eq.end]) expect(Number.isFinite(v)).toBe(true);
  });
});

describe("reachRight uses the shared solver", () => {
  test("every sampled hand target matches the legacy closed-form solution", () => {
    const SHOULDER: Vec2 = [0.38, 0.82];
    const U = 0.34;
    const F = 0.38;
    const legacy = ([x, y]: Vec2): Vec2 => {
      const dx = x - SHOULDER[0];
      const dy = y - SHOULDER[1];
      const d = Math.max(0.1, Math.min(U + F - 0.004, Math.hypot(dx, dy)));
      const toHand = Math.atan2(dx, -dy);
      const bend = Math.acos(Math.max(-1, Math.min(1, (d * d - U * U - F * F) / (2 * U * F))));
      const solve = (e: number): Vec2 => {
        let a = toHand - Math.atan2(F * Math.sin(e), U + F * Math.cos(e));
        while (a > Math.PI) a -= 2 * Math.PI;
        while (a < -Math.PI) a += 2 * Math.PI;
        return [a, e];
      };
      const bent = solve(bend);
      const folded = solve(-bend);
      if (Math.sin(bent[0]) < Math.sin(folded[0])) return folded;
      return x < 0.36 ? [bent[0], bent[1] - 2 * Math.PI] : bent;
    };
    for (let x = -0.4; x <= 1.4; x += 0.13) {
      for (let y = -0.2; y <= 1.8; y += 0.17) {
        // On the shoulder itself the legacy direction was atan2 of rounding noise; covered above.
        if (Math.hypot(x - SHOULDER[0], y - SHOULDER[1]) < 1e-6) continue;
        const [a, e] = reachRight([x, y]);
        const [la, le] = legacy([x, y]);
        // Same joint placement (angles may differ by 2π only at the ±π seam).
        expect(Math.cos(a)).toBeCloseTo(Math.cos(la), 9);
        expect(Math.sin(a)).toBeCloseTo(Math.sin(la), 9);
        expect(e).toBeCloseTo(le, 9);
      }
    }
  });
});

describe("grounded locomotion legs", () => {
  const legEnds = (pose: { legLRot: number; kneeLRot: number; legRRot: number; kneeRRot: number }) => {
    const root: Vec2 = [0, LEG_HIP_Y];
    const l = forwardTwoBone(root, pose.legLRot, pose.kneeLRot, THIGH_LEN, SHIN_LEN);
    const r = forwardTwoBone(root, pose.legRRot, pose.kneeRRot, THIGH_LEN, SHIN_LEN);
    return { l, r, root };
  };
  const walker = (mode: "walk" | "sprint" | "hop", dir: 1 | -1) =>
    ({ role: "citizen", expression: "neutral", action: "standing", prop: "none", position: "center", choreography: [{ atPct: 0, x: -dir * 2, z: 1 }, { atPct: 1, x: dir * 2, z: 1, mode }] }) as never;

  test("walking keeps the lower foot on the floor, the other lifted, bone lengths fixed and knees bent backward", () => {
    for (const dir of [1, -1] as const) {
      let maxLift = 0;
      for (let f = 10; f < 80; f++) {
        const st = evaluateActor3d(walker("walk", dir), f, 90, 30);
        expect(st.moveMode).toBe("walk");
        const pose = evaluateActorPose(st, f / 30, false, undefined, 1);
        const { l, r, root } = legEnds(pose);
        // World foot height = body bob + character-local foot height.
        const lowest = st.y + Math.min(l.end[1], r.end[1]);
        expect(lowest).toBeCloseTo(FOOT_GROUND_Y, 6);
        maxLift = Math.max(maxLift, st.y + Math.max(l.end[1], r.end[1]) - FOOT_GROUND_Y);
        for (const j of [l, r]) {
          expect(dist(root, j.mid)).toBeCloseTo(THIGH_LEN, 9);
          expect(dist(j.mid, j.end)).toBeCloseTo(SHIN_LEN, 9);
        }
        for (const knee of [pose.kneeLRot, pose.kneeRRot]) expect(knee * dir).toBeLessThanOrEqual(1e-9);
      }
      expect(maxLift).toBeGreaterThan(0.02);
    }
  });

  test("sprinting and hopping never push a foot through the floor", () => {
    for (const mode of ["sprint", "hop"] as const) {
      for (const dir of [1, -1] as const) {
        for (let f = 10; f < 80; f++) {
          const st = evaluateActor3d(walker(mode, dir), f, 90, 30);
          const pose = evaluateActorPose(st, f / 30, false, undefined, 1);
          const { l, r } = legEnds(pose);
          expect(st.y + l.end[1]).toBeGreaterThanOrEqual(FOOT_GROUND_Y - 1e-6);
          expect(st.y + r.end[1]).toBeGreaterThanOrEqual(FOOT_GROUND_Y - 1e-6);
        }
      }
    }
  });

  test("grounding is a no-op outside locomotion and keeps the knee side for all 8 facings", () => {
    const legs = { legL: 0.2, kneeL: -0.3, legR: -0.1, kneeR: -0.2 };
    expect(groundLocomotionLegs(legs, "stand", 0, 1)).toBe(legs);
    const facings = ["front", "front-left", "left", "back-left", "back", "back-right", "right", "front-right"] as const;
    for (const facing of facings) {
      const st = { ...evaluateActor3d(walker("walk", 1), 40, 90, 30), facing };
      const pose = evaluateActorPose(st, 40 / 30, false, undefined, 1);
      const travel = facing.endsWith("left") ? -1 : 1;
      for (const knee of [pose.kneeLRot, pose.kneeRRot]) {
        expect(Number.isFinite(knee)).toBe(true);
        expect(knee * travel).toBeLessThanOrEqual(1e-9);
      }
    }
  });
});
