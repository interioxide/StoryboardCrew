import { describe, expect, test } from "vitest";
import { evaluateActor3d, evaluateActorPose, GRIN_MAX_PART, GRIN_MOUTH_H, GRIN_MOUTH_W } from "../../remotion/lib/actor3d.js";
import { CharacterSpecSchema, ActorExpressionSchema } from "../../src/script/scriptJson.js";
import { EXPRESSION_TAGS } from "../../src/script/tags.js";
import { expressionToMouthSet } from "../../src/render/rhubarb.js";

const pose = (expression: string, talking: boolean, t = 1, mouthShape?: string) => {
  const spec = CharacterSpecSchema.parse({ id: "a", role: "citizen", expression });
  const st = evaluateActor3d(spec, 30, 90, 30);
  return evaluateActorPose(st, t, talking, mouthShape as never, 1, undefined, { actorId: "a" });
};

describe("grin expression", () => {
  test("is a valid expression, inline tag and happy mouth set", () => {
    expect(ActorExpressionSchema.safeParse("grin").success).toBe(true);
    expect(EXPRESSION_TAGS.has("grin")).toBe(true);
    expect(expressionToMouthSet("grin")).toBe("talk_happy");
  });
  test("at rest: a closed-jaw toothy grin", () => {
    const p = pose("grin", false);
    expect(p.mouthMood).toBe("grin");
    expect(p.mouthWidth).toBeCloseTo(GRIN_MOUTH_W);
    expect(p.mouthHeight).toBeCloseTo(GRIN_MOUTH_H);
    expect(p.mouthOpen).toBe(false);
  });
  test("keeps the teeth on every talking frame; open syllables only part the jaw", () => {
    let parted = 0;
    for (let f = 0; f < 60; f++) {
      const p = pose("grin", true, f / 30);
      expect(p.mouthMood).toBe("grin");
      expect(p.mouthHeight).toBeGreaterThanOrEqual(GRIN_MOUTH_H - 1e-9);
      expect(p.mouthHeight).toBeLessThanOrEqual(GRIN_MOUTH_H + GRIN_MAX_PART + 1e-9);
      if (p.mouthHeight > GRIN_MOUTH_H + 0.005) parted++;
    }
    expect(parted).toBeGreaterThan(5);
  });
  test("other smiles are unchanged", () => {
    expect(pose("smug", false).mouthMood).toBe("smile");
    expect(pose("laughing", false).mouthMood).toBe("smile");
  });
});
