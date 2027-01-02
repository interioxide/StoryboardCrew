import { describe, expect, test } from "vitest";
import { evaluateActorPose, resolveCharacterProfileLayout } from "../../remotion/lib/actor3d.js";
import { stageCast } from "../../remotion/lib/stageCast.js";
import { CharacterSpecSchema } from "../../src/script/scriptJson.js";
import { parseScene3d } from "../scriptHelpers.js";

const scene = parseScene3d({ camera: "static" });
const cast = [
  CharacterSpecSchema.parse({ id: "lola", role: "citizen", build: "average", action: "hug", x: 0.5, z: 0 }),
  CharacterSpecSchema.parse({ id: "apo", role: "citizen", build: "child", action: "hug", x: -0.5, z: 0 }),
];

describe("standing hug", () => {
  const states = stageCast(scene, cast, 90, 90 / 149, 150, 30);

  test("an adult reaches lower for a child than the child reaches up", () => {
    expect(states[0]!.hugY!).toBeLessThan(0.35);
    expect(states[1]!.hugY!).toBeGreaterThan(states[0]!.hugY!);
    const low = evaluateActorPose(states[0]!, 3, false);
    const level = evaluateActorPose({ ...states[0]!, hugY: 0.68 }, 3, false);
    expect(low.armRRot).not.toBeCloseTo(level.armRRot, 2);
  });

  test("the arm on the partner's side passes behind them", () => {
    expect(resolveCharacterProfileLayout("left", "stand", "hug").leftArmZ).toBeLessThan(-0.15);
    expect(resolveCharacterProfileLayout("right", "stand", "hug").rightArmZ).toBeLessThan(-0.15);
  });
});
