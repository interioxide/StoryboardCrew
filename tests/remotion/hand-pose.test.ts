import { expect, test } from "vitest";
import { evaluateActor3d, evaluateActorPose } from "../../remotion/lib/actor3d.js";
import { changingFrom, HAND_STEPS, mixHands } from "../../remotion/lib/handPose.js";
import { CharacterSpecSchema } from "../../src/script/scriptJson.js";

const poseAt = (action: string, f: number) => {
  const spec = CharacterSpecSchema.parse({ role: "citizen", action: "surrender", reactions: [{ atPct: 0.2, action }] });
  return evaluateActorPose(evaluateActor3d(spec, f, 151, 30), f / 30, false);
};

test("a hand going from open to a fist passes through at least three in-between shapes", () => {
  const steps = new Set<number>();
  for (let f = 0; f < 60; f++) {
    const from = poseAt("protest", f).handsFrom;
    if (from) expect(from).toMatchObject({ left: "open", right: "open" });
    if (from && from.step > 0) steps.add(from.step);
  }
  expect(steps.size).toBeGreaterThanOrEqual(3);
  expect(poseAt("protest", 60).handsFrom).toBeUndefined();
});

test("in-between fingers get steadily shorter as a hand closes", () => {
  const length = (step: number) => mixHands("open", "fist", step).fingers.reduce((n, p) => n + p.h, 0);
  for (let s = 1; s <= HAND_STEPS; s++) expect(length(s)).toBeLessThan(length(s - 1));
  expect(mixHands("open", "fist", 0).curled).toBe(false);
  expect(mixHands("open", "fist", HAND_STEPS).curled).toBe(true);
});

test("a hand holding a prop keeps its grip", () => {
  const hands = { left: "open", right: "point", step: 2 } as const;
  expect(changingFrom(hands, "left", true)).toBeUndefined();
  expect(changingFrom(hands, "right", false)).toEqual({ shape: "point", step: 2 });
});
