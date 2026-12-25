import { describe, expect, test } from "vitest";
import { ARM_POSE_NAMES, CharacterSpecSchema, MOTION_EASES } from "../../src/script/scriptJson.js";
import { resolveReactionTimes } from "../../src/render/plan.js";
import { ARM_POSES, EASE_NAMES } from "../../remotion/lib/motionClip.js";

const base = { role: "citizen", expression: "neutral", action: "standing", prop: "none", position: "center" } as const;

describe("motionSegments / handTargets / inkPath schema", () => {
  test("accepts a valid performance", () => {
    const r = CharacterSpecSchema.safeParse({
      ...base,
      motionSegments: [
        { arm: "right", pose: "reach", start: 0.1, end: 0.4, ease: "outBack" },
        { arm: "both", pose: "retract", start: 0.6, end: 0.9, phaseStart: 0, phaseEnd: 0.8 },
      ],
      handTargets: [
        { arm: "right", atPct: 0.3, point: [0.5, 0.2], space: "partner", durationPct: 0.25 },
        { arm: "left", atWord: 4, point: [-0.3, -0.4], space: "rig" },
      ],
      inkPath: { mode: "continuous", sag: 0.12 },
    });
    expect(r.success).toBe(true);
  });

  test("rejects end <= start", () => {
    for (const seg of [{ start: 0.5, end: 0.5 }, { start: 0.6, end: 0.2 }]) {
      const r = CharacterSpecSchema.safeParse({ ...base, motionSegments: [{ arm: "right", pose: "reach", ...seg }] });
      expect(r.success).toBe(false);
      expect(JSON.stringify(r.error?.issues)).toContain("end must be greater than start");
    }
  });

  test("rejects phases or fractions outside [0, 1]", () => {
    for (const bad of [{ phaseStart: -0.1 }, { phaseEnd: 1.2 }, { start: -0.2 }, { end: 1.5 }]) {
      const r = CharacterSpecSchema.safeParse({ ...base, motionSegments: [{ arm: "right", pose: "reach", start: 0.1, end: 0.4, ...bad }] });
      expect(r.success).toBe(false);
    }
  });

  test("rejects unknown poses, eases, too many segments and bad hand targets", () => {
    expect(CharacterSpecSchema.safeParse({ ...base, motionSegments: [{ arm: "right", pose: "wave", start: 0, end: 1 }] }).success).toBe(false);
    expect(CharacterSpecSchema.safeParse({ ...base, motionSegments: [{ arm: "right", pose: "reach", start: 0, end: 1, ease: "bounce" }] }).success).toBe(false);
    const nine = Array.from({ length: 9 }, (_, i) => ({ arm: "right", pose: "rest", start: i / 10, end: i / 10 + 0.05 }));
    expect(CharacterSpecSchema.safeParse({ ...base, motionSegments: nine }).success).toBe(false);
    expect(CharacterSpecSchema.safeParse({ ...base, handTargets: [{ arm: "right", point: [0.2, 0.2] }] }).success).toBe(false);
    expect(CharacterSpecSchema.safeParse({ ...base, handTargets: [{ arm: "right", atPct: 0.2, atWord: 1, point: [0.2, 0.2] }] }).success).toBe(false);
    expect(CharacterSpecSchema.safeParse({ ...base, handTargets: [{ arm: "right", atPct: 0.2, point: [2, 0] }] }).success).toBe(false);
    expect(CharacterSpecSchema.safeParse({ ...base, inkPath: { mode: "continuous", sag: 0.4 } }).success).toBe(false);
  });

  test("schema lists match the renderer's motion library", () => {
    expect([...MOTION_EASES]).toEqual([...EASE_NAMES]);
    expect([...ARM_POSE_NAMES]).toEqual([...ARM_POSES]);
  });
});

describe("handTargets atWord timing", () => {
  test("resolves atWord to atPct (4 frames before the word) and leaves atPct alone", () => {
    const c = CharacterSpecSchema.parse({
      ...base,
      handTargets: [
        { arm: "right", atWord: 1, point: [0.4, 0.1] },
        { arm: "left", atPct: 0.7, point: [0.2, 0.1] },
      ],
    });
    const [out] = resolveReactionTimes([c], [{ startMs: 0 }, { startMs: 1000 }], 91, 30);
    const [a, b] = out!.handTargets!;
    expect(a!.atWord).toBeUndefined();
    expect(a!.atPct).toBeCloseTo((30 - 4) / 90, 9);
    expect(b!.atPct).toBe(0.7);
  });
});
