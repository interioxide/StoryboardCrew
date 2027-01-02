import { describe, expect, test } from "vitest";
import {
  ARM_POSE_LIBRARY,
  clampArmEnvelope,
  DEFAULT_ARM_ENVELOPE,
  EASE,
  EASE_NAMES,
  kf,
  mirrorArm,
  sampleActionSegments,
  softClamp,
  type ActionSegment,
} from "../../remotion/lib/motionClip.js";

describe("EASE", () => {
  test("every curve starts at 0 and ends at 1", () => {
    for (const name of EASE_NAMES) {
      expect(EASE[name](0)).toBeCloseTo(0, 9);
      expect(EASE[name](1)).toBeCloseTo(1, 9);
    }
  });
  test("outBack and outElastic overshoot; the others stay inside [0, 1]", () => {
    const peak = (f: (t: number) => number) => Math.max(...Array.from({ length: 101 }, (_, i) => f(i / 100)));
    expect(peak(EASE.outBack)).toBeGreaterThan(1);
    expect(peak(EASE.outElastic)).toBeGreaterThan(1);
    for (const name of ["linear", "inCubic", "outCubic", "inOutCubic", "smooth"] as const) expect(peak(EASE[name])).toBeLessThanOrEqual(1 + 1e-12);
  });
});

describe("kf", () => {
  const keys = [[0, 0], [0.5, 1, "outBack"], [1, 0.2, "inOutCubic"]] as const;
  test("hits each key and clamps outside the track", () => {
    expect(kf(0, keys)).toBe(0);
    expect(kf(-3, keys)).toBe(0);
    expect(kf(0.5, keys)).toBeCloseTo(1, 12);
    expect(kf(1, keys)).toBeCloseTo(0.2, 12);
    expect(kf(1.5, keys)).toBe(0.2);
  });
  test("follows each segment's easing", () => {
    expect(kf(0.25, keys)).toBeCloseTo(EASE.outBack(0.5), 12);
    expect(kf(0.75, keys)).toBeCloseTo(1 + (0.2 - 1) * EASE.inOutCubic(0.5), 12);
  });
  test("is independent of key order and of evaluation order", () => {
    const shuffled = [keys[2], keys[0], keys[1]] as const;
    const ts = [0.9, 0.1, 0.6, 0.3, 0.0, 1.2];
    const a = ts.map(t => kf(t, keys));
    const b = [...ts].reverse().map(t => kf(t, shuffled)).reverse();
    expect(a).toEqual(b);
  });
});

describe("sampleActionSegments", () => {
  const rest = ARM_POSE_LIBRARY.rest;
  const segs: ActionSegment[] = [
    { arm: "right", pose: "reach", start: 0.1, end: 0.4 },
    { arm: "right", pose: "retract", start: 0.6, end: 0.9 },
  ];
  test("eases rest → reach, holds, eases to retract and holds at the end", () => {
    expect(sampleActionSegments(segs, 0.05, "right", rest)).toEqual(rest);
    expect(sampleActionSegments(segs, 0.4, "right", rest)![0]).toBeCloseTo(ARM_POSE_LIBRARY.reach[0], 12);
    expect(sampleActionSegments(segs, 0.5, "right", rest)![0]).toBeCloseTo(ARM_POSE_LIBRARY.reach[0], 12);
    expect(sampleActionSegments(segs, 0.6, "right", rest)![0]).toBeCloseTo(ARM_POSE_LIBRARY.reach[0], 12);
    expect(sampleActionSegments(segs, 0.9, "right", rest)![1]).toBeCloseTo(ARM_POSE_LIBRARY.retract[1], 12);
    expect(sampleActionSegments(segs, 1, "right", rest)![1]).toBeCloseTo(ARM_POSE_LIBRARY.retract[1], 12);
    const mid = sampleActionSegments(segs, 0.25, "right", rest)!;
    expect(mid[0]).toBeGreaterThan(rest[0]);
    expect(mid[0]).toBeLessThan(ARM_POSE_LIBRARY.reach[0]);
  });
  test("moves continuously (no snap at segment boundaries)", () => {
    let prev = sampleActionSegments(segs, 0, "right", rest)!;
    for (let i = 1; i <= 300; i++) {
      const cur = sampleActionSegments(segs, i / 300, "right", rest)!;
      expect(Math.abs(cur[0] - prev[0])).toBeLessThan(0.05);
      expect(Math.abs(cur[1] - prev[1])).toBeLessThan(0.05);
      prev = cur;
    }
  });
  test("phaseStart/phaseEnd cover only part of the move", () => {
    const half: ActionSegment[] = [{ arm: "right", pose: "reach", start: 0, end: 1, phaseStart: 0, phaseEnd: 0.5 }];
    const end = sampleActionSegments(half, 1, "right", rest)!;
    expect(end[0]).toBeCloseTo((rest[0] + ARM_POSE_LIBRARY.reach[0]) / 2, 12);
  });
  test("mirrors for the left arm, ignores arms without segments and is order independent", () => {
    const both: ActionSegment[] = [{ arm: "both", pose: "offer", start: 0, end: 0.5 }];
    expect(sampleActionSegments(both, 0.8, "left", mirrorArm(rest))).toEqual(mirrorArm(ARM_POSE_LIBRARY.offer));
    expect(sampleActionSegments(segs, 0.5, "left", rest)).toBeUndefined();
    const ts = [0.7, 0.2, 0.95, 0.45];
    expect(ts.map(t => sampleActionSegments(segs, t, "right", rest))).toEqual([...ts].reverse().map(t => sampleActionSegments([...segs].reverse(), t, "right", rest)).reverse());
  });
});

describe("clampArmEnvelope", () => {
  test("keeps angles inside the envelope, softly, and leaves in-range poses alone", () => {
    const [lo, hi] = DEFAULT_ARM_ENVELOPE.upperAngleRange;
    const [u] = clampArmEnvelope(9, 0.2);
    expect(u).toBeLessThanOrEqual(hi);
    expect(u).toBeGreaterThan(hi - 0.1);
    const [, e] = clampArmEnvelope(0.2, -2);
    expect(e).toBeGreaterThanOrEqual(DEFAULT_ARM_ENVELOPE.elbowBendRange[0]);
    const inRange = clampArmEnvelope(0.9, 0.6);
    expect(inRange[0]).toBeCloseTo(0.9, 12);
    expect(inRange[1]).toBeCloseTo(0.6, 12);
    expect(softClamp(lo - 5, lo, hi)).toBeGreaterThanOrEqual(lo);
    expect(softClamp(hi - 0.05, lo, hi)).toBeLessThan(hi);
  });
  test("mirrors for the left arm", () => {
    const r = clampArmEnvelope(9, 9, DEFAULT_ARM_ENVELOPE, "right");
    const l = clampArmEnvelope(-9, -9, DEFAULT_ARM_ENVELOPE, "left");
    expect(l[0]).toBeCloseTo(-r[0], 12);
    expect(l[1]).toBeCloseTo(-r[1], 12);
  });
  test("an elbow above the shoulder with the wrist hanging below it is lowered to shoulder height", () => {
    // Upper arm raised past horizontal (elbow above shoulder), forearm folded down past the shoulder line.
    const [u, e] = clampArmEnvelope(2.0, 2.5);
    const elbowY = -0.34 * Math.cos(u);
    const wristY = elbowY - 0.38 * Math.cos(u + e);
    expect(elbowY > 1e-9 && wristY < 0).toBe(false);
  });
});

describe("authored arms in evaluateActorPose", async () => {
  const { evaluateActor3d, evaluateActorPose } = await import("../../remotion/lib/actor3d.js");
  const { forwardTwoBone } = await import("../../remotion/lib/ik2d.js");
  const { applyHandTargets, handTargetWeight, UPPER_ARM_LEN, FOREARM_LEN } = await import("../../remotion/lib/motionClip.js");
  const spec = { role: "citizen", expression: "neutral", action: "standing", prop: "none", position: "center" } as never;
  const st = evaluateActor3d(spec, 30, 90, 30);
  const facings = ["front", "front-left", "left", "back-left", "back", "back-right", "right", "front-right"] as const;

  test("a hand target lands the wrist on the point while held (partner side mirrors x)", () => {
    const targets = [
      { arm: "right" as const, atPct: 0.2, point: [0.45, 0.25] as const, durationPct: 0.3 },
      { arm: "left" as const, atPct: 0.2, point: [0.45, 0.25] as const, durationPct: 0.3 },
    ];
    // Partner on the right: the right hand reaches +x. Partner on the left: the left hand reaches −x.
    for (const [reachDir, arm] of [[1, "R"], [-1, "L"]] as const) {
      const pose = evaluateActorPose(st, 1, false, undefined, reachDir, undefined, { scenePct: 0.45, handTargets: targets });
      const wrist = forwardTwoBone([0, 0], pose[`arm${arm}Rot`], pose[`elbow${arm}Rot`], UPPER_ARM_LEN, FOREARM_LEN).end;
      expect(wrist[0]).toBeCloseTo(0.45 * reachDir, 6);
      expect(wrist[1]).toBeCloseTo(0.25, 6);
    }
    // Outside the window the arm is untouched.
    const plain = evaluateActorPose(st, 1, false, undefined, 1);
    const before = evaluateActorPose(st, 1, false, undefined, 1, undefined, { scenePct: 0.1, handTargets: targets });
    expect(before.armRRot).toBeCloseTo(plain.armRRot, 12);
    expect(handTargetWeight(targets[0]!, 0.2)).toBe(0);
    expect(handTargetWeight(targets[0]!, 0.45)).toBe(1);
  });

  test("hand targets ease in and out without snapping", () => {
    const targets = [{ arm: "left" as const, atPct: 0.3, point: [-0.5, 0.1] as const, space: "rig" as const, durationPct: 0.2 }];
    let prev = applyHandTargets(targets, 0, "left", [-0.12, -0.1], 1);
    for (let i = 1; i <= 300; i++) {
      const cur = applyHandTargets(targets, i / 300, "left", [-0.12, -0.1], 1);
      expect(Math.abs(cur[0] - prev[0])).toBeLessThan(0.15);
      expect(Math.abs(cur[1] - prev[1])).toBeLessThan(0.15);
      prev = cur;
    }
  });

  test("chained motionSegments drive the arm, open into a curved ink stroke, and work in all 8 facings", () => {
    const motionSegments = [
      { arm: "right" as const, pose: "reach" as const, start: 0.1, end: 0.4 },
      { arm: "right" as const, pose: "retract" as const, start: 0.6, end: 0.9 },
    ];
    for (const facing of facings) {
      const s = { ...st, facing };
      const held = evaluateActorPose(s, 1, false, undefined, 1, undefined, { scenePct: 0.5, motionSegments });
      expect(held.armRRot).toBeCloseTo(ARM_POSE_LIBRARY.reach[0], 1);
      expect(held.armInkMixR).toBeGreaterThan(0.5);
      expect(held.armInkMixL).toBe(0);
      const end = evaluateActorPose(s, 1, false, undefined, 1, undefined, { scenePct: 1, motionSegments });
      expect(end.elbowRRot).toBeCloseTo(ARM_POSE_LIBRARY.retract[1], 1);
      for (const v of [held.armRRot, held.elbowRRot, end.armRRot, end.elbowRRot]) expect(Number.isFinite(v)).toBe(true);
    }
    // No authored data → no change and no ink mix.
    const plain = evaluateActorPose(st, 1, false, undefined, 1);
    expect(plain.armInkMixR).toBe(0);
  });
});
