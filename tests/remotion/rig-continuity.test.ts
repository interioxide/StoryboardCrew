import { describe, expect, test } from "vitest";
import { bodyProportions, evaluateActor3d, evaluateActorPose, resolveCharacterProfileLayout } from "../../remotion/lib/actor3d.js";
import { analyzeJointTracks, checkJointContinuity, checkRigSeams, poseJoints, type JointFrame } from "../../remotion/lib/rigContinuity.js";
import type { CharacterSpec } from "../../src/script/scriptJson.js";

const base = { role: "citizen", expression: "neutral", action: "standing", prop: "none", position: "center" } as CharacterSpec;
const facings = ["front", "front-left", "left", "back-left", "back", "back-right", "right", "front-right"] as const;

describe("checkJointContinuity", () => {
  test("a standing → pointing reaction blends with no snaps (its cartoon pop stays inside the pop allowance)", () => {
    const spec: CharacterSpec = { ...base, reactions: [{ atPct: 0.4, action: "pointing" }] } as CharacterSpec;
    expect(checkJointContinuity(spec, 90, 30)).toEqual([]);
  });

  test("chained motionSegments and a hand target play with no snaps", () => {
    const spec: CharacterSpec = {
      ...base,
      motionSegments: [
        { arm: "right", pose: "reach", start: 0.1, end: 0.4, ease: "outBack" },
        { arm: "right", pose: "retract", start: 0.6, end: 0.9 },
        { arm: "left", pose: "offer", start: 0.2, end: 0.5, ease: "inOutCubic" },
      ],
      handTargets: [{ arm: "left", atPct: 0.6, point: [0.4, 0.2], space: "partner", durationPct: 0.2 }],
    } as CharacterSpec;
    expect(checkJointContinuity(spec, 90, 30)).toEqual([]);
  });

  test("a whip-fast elastic move on a short segment is flagged", () => {
    const spec: CharacterSpec = { ...base, motionSegments: [{ arm: "left", pose: "offer", start: 0.2, end: 0.3, ease: "outElastic" }] } as CharacterSpec;
    const v = checkJointContinuity(spec, 90, 30);
    expect(v.length).toBeGreaterThan(0);
    expect(v[0]!.joint).toMatch(/L$/);
  });

  test("walking and sprinting legs never snap (stride eases in from standing and out to a stop)", () => {
    for (const mode of ["walk", "sprint"] as const) {
      const spec = { ...base, choreography: [{ atPct: 0, x: -3, z: 1 }, { atPct: 1, x: 3, z: 1, mode }] } as CharacterSpec;
      expect(checkJointContinuity(spec, 90, 30)).toEqual([]);
    }
  });

  test("a synthetic single-frame wrist teleport is flagged with its frame, joint and ratio", () => {
    const st = evaluateActor3d(base, 10, 60, 30);
    const p = evaluateActorPose(st, 0, false);
    const still = poseJoints(p);
    const frames: JointFrame[] = Array.from({ length: 6 }, () => ({ ...still }));
    // Jump the right wrist by more than 0.5 × the arm length (0.72) on frame 3.
    frames[3] = { ...still, wristR: [still.wristR[0] + 0.5, still.wristR[1]] };
    const v = analyzeJointTracks(frames);
    expect(v.map(x => [x.frame, x.joint])).toEqual([[3, "wristR"], [4, "wristR"]]);
    expect(v[0]!.ratio).toBeCloseTo(0.5 / 0.72, 9);
  });
});

describe("checkRigSeams", () => {
  const body = bodyProportions("average", "x");

  test("head nods, shakes and emotional reactions stay on the neck in all 8 facings", () => {
    for (const action of ["nod", "head_shake", "shrug", "laugh", "facepalm"] as const) {
      for (const facing of facings) {
        for (let f = 0; f < 60; f += 3) {
          const spec = { ...base, action, facing } as CharacterSpec;
          const st = evaluateActor3d(spec, f, 60, 30);
          const pose = evaluateActorPose(st, f / 30, false);
          const profile = resolveCharacterProfileLayout(facing, st.moveMode, st.action);
          const r = checkRigSeams(profile, body, pose);
          expect(r.neckGap).toBeLessThanOrEqual(0.01);
          expect(r.issues.filter(i => i.startsWith("head"))).toEqual([]);
        }
      }
    }
  });

  test("shoulder sockets sit on the upper torso in all 8 facings", () => {
    const pose = evaluateActorPose(evaluateActor3d(base, 0, 30, 30), 0, false);
    for (const facing of facings) {
      const r = checkRigSeams(resolveCharacterProfileLayout(facing), body, pose);
      expect(r.ok, `${facing}: ${r.issues.join("; ")}`).toBe(true);
    }
  });

  test("a detached head or a shoulder outside the torso is flagged", () => {
    const pose = evaluateActorPose(evaluateActor3d(base, 0, 30, 30), 0, false);
    const front = resolveCharacterProfileLayout("front");
    const floating = checkRigSeams(front, body, { ...pose, headDy: 0.25 });
    expect(floating.ok).toBe(false);
    expect(floating.issues[0]).toContain("head floats");
    const slid = checkRigSeams(front, body, { ...pose, headDx: 0.4 });
    expect(slid.issues.some(i => i.includes("off the neck"))).toBe(true);
    const wide = checkRigSeams({ ...front, rightShoulderXScale: 1.6 }, body, pose);
    expect(wide.issues.some(i => i.startsWith("right shoulder"))).toBe(true);
  });
});
