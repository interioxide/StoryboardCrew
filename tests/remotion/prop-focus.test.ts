import { expect, test } from "vitest";
import { sceneCamera } from "../../remotion/lib/sceneCamera.js";
import { withResolvedDressing } from "../../remotion/lib/stageCast.js";
import { CharacterSpecSchema } from "../../src/script/scriptJson.js";
import { parseScene3d } from "../scriptHelpers.js";

const phone = { type: "model", model: "cellphone", x: 0.5, y: 1.45, z: 0.55, rotX: 1.52, scale: 1.7 };
const cast = [CharacterSpecSchema.parse({ id: "gamer", role: "citizen", x: 0, z: 0.45, facing: "front" })];
const poseAt = (width: number, height: number) => {
  const scene3d = parseScene3d({
    enclosure: { type: "room" },
    camera: "dolly-in",
    shot: "CU",
    props: [{ type: "trophy", x: 2, z: -2 }, phone],
    shots: [{ atPct: 0.5, camera: "prop-ecu", shot: "ECU", focusProp: 1 }],
  });
  return sceneCamera({ ...withResolvedDressing(scene3d, cast), width, height, fps: 30, durationFrames: 90 }, 80).pose;
};

test("prop-ecu with focusProp looks at that prop", () => {
  const pose = poseAt(1080, 1920);
  expect(pose.lookAt[0]).toBeCloseTo(0.5, 1);
  expect(pose.lookAt[1]).toBeCloseTo(1.45, 1);
  expect(pose.lookAt[2]).toBeCloseTo(0.55, 1);
  expect(pose.pos[2]).toBeGreaterThan(0.55); // in front of it
});

test("prop-ecu with focusProp stands back further in portrait so the whole prop fits the narrow width", () => {
  const d = (w: number, h: number) => {
    const p = poseAt(w, h);
    return Math.hypot(p.pos[0] - p.lookAt[0], p.pos[1] - p.lookAt[1], p.pos[2] - p.lookAt[2]);
  };
  const portrait = d(1080, 1920);
  expect(portrait).toBeGreaterThan(d(1920, 1080) * 1.4);
  // ~0.51 units of phone fills most (not all) of the portrait frame width at 30° vertical FOV
  const visibleW = 2 * portrait * Math.tan((15 * Math.PI) / 180) * (1080 / 1920);
  expect(0.51 / visibleW).toBeGreaterThan(0.6);
  expect(0.51 / visibleW).toBeLessThan(0.95);
});
