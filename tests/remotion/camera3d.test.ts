import { test, expect } from "vitest";
import { camera3dPose } from "../../remotion/lib/camera3d.js";

test("camera3dPose computes deterministic ease-out 3D camera moves for all presets", () => {
  const start = camera3dPose("dolly-in", 0, 90, 3);
  const end = camera3dPose("dolly-in", 89, 90, 3);
  expect(end.pos[2]).toBeLessThan(start.pos[2]); // moves closer on Z

  const orbitL0 = camera3dPose("orbit-left", 0, 90, 3);
  const orbitL1 = camera3dPose("orbit-left", 89, 90, 3);
  expect(orbitL1.pos[0]).toBeLessThan(orbitL0.pos[0]);

  const orbitR0 = camera3dPose("orbit-right", 0, 90, 3);
  const orbitR1 = camera3dPose("orbit-right", 89, 90, 3);
  expect(orbitR1.pos[0]).toBeGreaterThan(orbitR0.pos[0]);

  const fly = camera3dPose("fly-over", 0, 90, 3);
  expect(fly.pos[1]).toBeGreaterThan(5);

  const low = camera3dPose("low-angle-push", 0, 90, 3);
  expect(low.pos[1]).toBeLessThan(2.5);

  const st0 = camera3dPose("static", 0, 90, 3);
  const st1 = camera3dPose("static", 89, 90, 3);
  expect(st0.pos).toEqual(st1.pos);
});
