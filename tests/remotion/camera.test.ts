import { test, expect } from "vitest";
import { evaluateCamera, maxFlashesInAnySecond, parallaxShift, rateLimitCameraEvents } from "../../remotion/lib/camera.js";
import { applyVesselHullClearance, computeMonumentalCameraPose, findHeroMonumentalProp } from "../../remotion/lib/sceneCamera.js";
import { Scene3dSchema } from "../../src/script/scriptJson.js";

test("evaluateCamera handles shot presets, push_in, zoom_punch, whip_pan blur, shake, and dutch_tilt", () => {
  expect(evaluateCamera({ shot: "ECU", move: "static" }, 10, 60).scale).toBeGreaterThan(1.4);
  expect(evaluateCamera({ shot: "WIDE", move: "push_in" }, 59, 60).scale).toBeCloseTo(1.1, 2);
  expect(evaluateCamera({ shot: "WIDE", move: "zoom_punch" }, 5, 60, 3).scale).toBeCloseTo(1.08, 2);
  expect(evaluateCamera({ shot: "WIDE", move: "whip_pan" }, 6, 60, 3, true).motionBlurPx).toBeGreaterThan(0);
  expect(evaluateCamera({ shot: "WIDE", move: "shake" }, 4, 60, 3).translateX).not.toBe(0);
  expect(evaluateCamera({ shot: "WIDE", move: "dutch_tilt", tiltDeg: 10 }, 40, 60).rotateDeg).toBeCloseTo(10, 1);
});

test("rateLimitCameraEvents caps shake/whip_pan per 10 seconds and parallaxShift scales depth layers", () => {
  const { allowed, downgraded } = rateLimitCameraEvents(
    [
      { sceneId: "s1", frame: 10, move: "shake" },
      { sceneId: "s2", frame: 80, move: "whip_pan" },
      { sceneId: "s3", frame: 150, move: "shake" }, // 3rd within 10s (300 frames @ 30fps)
      { sceneId: "s4", frame: 360, move: "shake" }, // outside first window
    ],
    30,
    2,
  );
  expect(downgraded).toEqual(["s3"]);
  expect(allowed.find(e => e.sceneId === "s3")?.move).toBe("push_in");
  expect(allowed.find(e => e.sceneId === "s4")?.move).toBe("shake");

  expect(parallaxShift(100, 0)).toBe(20);
  expect(parallaxShift(100, 4)).toBe(125);
});

test("maxFlashesInAnySecond enforces accessibility flash limit", () => {
  expect(maxFlashesInAnySecond([10, 20, 25], 30)).toBe(3);
  expect(maxFlashesInAnySecond([10, 15, 20, 25], 30)).toBe(4);
});

test("Scene3dSchema accepts ESTAB shot and frameScale modes", () => {
  const parsed = Scene3dSchema.parse({
    lighting: "day",
    era: "renaissance",
    camera: "hero-reveal",
    shot: "ESTAB",
    frameScale: "vessel",
    shots: [{ atPct: 0.5, camera: "dolly-in", shot: "CU", frameScale: "characters" }],
  });
  expect(parsed.shot).toBe("ESTAB");
  expect(parsed.frameScale).toBe("vessel");
  expect(parsed.shots?.[0]?.frameScale).toBe("characters");
});

test("scale-aware monumental camera frames huge ships/aircraft cinematically and keeps on-board cameras clear of hull", () => {
  const shipScene = {
    era: "renaissance" as const,
    water: { layout: "full" as const },
    props: [{ type: "ship" as const, x: 0, z: 0, scale: 1 }],
  };
  const hero = findHeroMonumentalProp(shipScene, [{ x: 0, z: 0 }]);
  expect(hero).not.toBeNull();
  expect(hero!.radius).toBeGreaterThan(8);

  // Portrait (9:16) pulls back farther than landscape (16:9) to fit full ship width + masts
  const portraitPose = computeMonumentalCameraPose(hero!, "hero-reveal", 9 / 16, 0.2, false);
  const landscapePose = computeMonumentalCameraPose(hero!, "hero-reveal", 16 / 9, 0.2, false);
  const distP = Math.hypot(portraitPose.pos[0] - hero!.center[0], portraitPose.pos[2] - hero!.center[2]);
  const distL = Math.hypot(landscapePose.pos[0] - hero!.center[0], landscapePose.pos[2] - hero!.center[2]);
  expect(distP).toBeGreaterThan(distL);
  expect(distP).toBeGreaterThan(20);

  // Background horizon ship far behind characters is ignored in auto mode unless includeBackground is true
  const bgScene = {
    era: "renaissance" as const,
    water: { layout: "horizon" as const },
    props: [{ type: "ship" as const, x: 0, z: -16, scale: 1 }],
  };
  expect(findHeroMonumentalProp(bgScene, [{ x: 0, z: 0 }], false)).toBeNull();
  expect(findHeroMonumentalProp(bgScene, [{ x: 0, z: 0 }], true)).not.toBeNull();

  // Hull-clearance guard lifts an on-board camera trapped inside the ship hull above the gunwale
  const lowOnBoard = applyVesselHullClearance(
    { pos: [0, 1.0, 1.0], lookAt: [0, 3.0, 0], fov: 46, roll: 0, up: [0, 1, 0] },
    shipScene,
  );
  expect(lowOnBoard.pos[1]).toBeGreaterThan(3.0);
});
