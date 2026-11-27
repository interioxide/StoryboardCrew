import { test, expect } from "vitest";
import { evaluateCamera, maxFlashesInAnySecond, parallaxShift, rateLimitCameraEvents } from "../../remotion/lib/camera.js";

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
