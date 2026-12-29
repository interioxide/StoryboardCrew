import { expect, test } from "vitest";
import { sceneCamera } from "../../remotion/lib/sceneCamera.js";
import { withResolvedDressing } from "../../remotion/lib/stageCast.js";
import { CharacterSpecSchema } from "../../src/script/scriptJson.js";
import { parseScene3d } from "../scriptHelpers.js";

const view = { width: 1080, height: 1920, fps: 30, durationFrames: 90 };
const dist = (action: string, shot: "MS" | "WIDE") => {
  const scene3d = parseScene3d({ ground: { kind: "sand" }, camera: "dolly-in", shot, followTarget: "king" });
  const cast = [CharacterSpecSchema.parse({ id: "king", role: "leader", action, facing: "right", x: 0, z: 0 })];
  const { pose } = sceneCamera({ ...withResolvedDressing(scene3d, cast), ...view }, 45);
  return Math.hypot(pose.pos[0] - pose.lookAt[0], pose.pos[2] - pose.lookAt[2]);
};

test("a medium shot pulls back far enough to show a lying body end to end", () => {
  expect(dist("lying", "MS")).toBeGreaterThan(dist("standing", "MS") + 0.5);
});

test("a wide shot never comes closer for a lying body", () => {
  expect(dist("lying", "WIDE")).toBeGreaterThanOrEqual(dist("standing", "WIDE"));
});
