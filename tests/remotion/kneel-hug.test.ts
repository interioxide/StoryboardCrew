import { describe, expect, test } from "vitest";
import { KNEEL_HIP_Y, evaluateActor3d, evaluateActorPose, kneelAmount, resolveCharacterProfileLayout } from "../../remotion/lib/actor3d.js";
import { ActorActionSchema, CharacterSpecSchema } from "../../src/script/scriptJson.js";

const spec = (facing: "left" | "right") => CharacterSpecSchema.parse({ role: "citizen", action: "kneel_hug", facing, x: 0, z: 0 });

describe("kneel_hug", () => {
  for (const facing of ["left", "right"] as const) {
    test(`kneels facing ${facing} with both arms reaching that way`, () => {
      const state = evaluateActor3d(spec(facing), 60, 150, 30);
      const pose = evaluateActorPose(state, 2, false);
      expect(kneelAmount(state)).toBe(1);
      expect(pose.bodyOffsetY).toBeCloseTo(-(0.92 - KNEEL_HIP_Y), 1);
      const dir = facing === "right" ? 1 : -1;
      expect(Math.sign(pose.armLRot)).toBe(dir);
      expect(Math.sign(pose.armRRot)).toBe(dir);
    });

    test(`facing ${facing}, only the arm toward the hugged person passes behind them`, () => {
      const layout = resolveCharacterProfileLayout(facing, "stand", "kneel_hug");
      const [leading, trailing] = facing === "right" ? [layout.rightArmZ, layout.leftArmZ] : [layout.leftArmZ, layout.rightArmZ];
      expect(leading).toBeLessThan(-0.15);
      expect(trailing).toBeGreaterThan(0);
    });
  }
});

test("no action hides the near arm behind its own body in a side or three-quarter view", () => {
  for (const action of ActorActionSchema.options) {
    for (const moveMode of ["stand", "walk"] as const) {
      expect(resolveCharacterProfileLayout("right", moveMode, action).leftArmZ, `${action} facing right`).toBeGreaterThan(0);
      expect(resolveCharacterProfileLayout("left", moveMode, action).rightArmZ, `${action} facing left`).toBeGreaterThan(0);
    }
  }
});
