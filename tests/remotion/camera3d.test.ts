import { test, expect } from "vitest";
import { evaluateActor3d } from "../../remotion/lib/actor3d.js";
import { camera3dPose } from "../../remotion/lib/camera3d.js";
import type { CharacterSpec } from "../../src/script/scriptJson.js";

const baseChar: CharacterSpec = {
  id: "hero",
  role: "citizen",
  expression: "neutral",
  action: "standing",
  prop: "none",
  position: "center",
};

test("evaluateActor3d interpolates 3D waypoints, hop bounce, and timed reactions", () => {
  const spec: CharacterSpec = {
    ...baseChar,
    x: -4,
    z: 2,
    choreography: [
      { atPct: 0, x: -4, z: 2, mode: "stand" },
      { atPct: 1, x: 4, z: -2, mode: "hop" },
    ],
    reactions: [
      { atPct: 0.5, expression: "shocked", action: "gasp" },
    ],
  };

  const start = evaluateActor3d(spec, 0, 91, 30);
  expect(start.x).toBeCloseTo(-4, 3);
  expect(start.z).toBeCloseTo(2, 3);
  expect(start.expression).toBe("neutral");

  const mid = evaluateActor3d(spec, 45, 91, 30);
  expect(mid.x).toBeCloseTo(0, 1);
  expect(mid.z).toBeCloseTo(0, 1);
  expect(mid.moveMode).toBe("hop");
  expect(mid.y).toBeGreaterThanOrEqual(0);
  expect(mid.facing).toBe("right");
  expect(mid.expression).toBe("shocked");
  expect(mid.action).toBe("gasp");

  const end = evaluateActor3d(spec, 90, 91, 30);
  expect(end.x).toBeCloseTo(4, 3);
  expect(end.z).toBeCloseTo(-2, 3);
  expect(end.moveMode).toBe("stand");
});

test("camera3dPose tracks targetPos on follow-actor and chase-actor without NaN when omitted", () => {
  const tracked = camera3dPose("follow-actor", 30, 90, 0, { targetPos: [5, 0.2, -3] });
  expect(tracked.lookAt[0]).toBeCloseTo(5, 3);
  expect(tracked.lookAt[2]).toBeCloseTo(-3, 3);
  expect(tracked.pos.every(Number.isFinite)).toBe(true);

  const fallback = camera3dPose("chase-actor", 30, 90, 0);
  expect(fallback.pos.every(Number.isFinite)).toBe(true);
  expect(fallback.lookAt.every(Number.isFinite)).toBe(true);
});

test("camera3dPose adjusts FOV for landscape orientation", () => {
  const portrait = camera3dPose("dolly-in", 30, 90, 0, { orientation: "portrait" });
  const landscape = camera3dPose("dolly-in", 30, 90, 0, { orientation: "landscape" });
  expect(landscape.fov).toBeLessThan(portrait.fov);
});

test("camera3dPose supports expanded cinematic angles, shot framing, and roll", () => {
  const newAngles = [
    "dolly-out", "pull-back-reveal", "over-the-shoulder", "side-track",
    "high-angle", "birds-eye", "dutch-push", "pan-left", "pan-right",
    "close-up-push", "two-shot",
  ] as const;

  for (const angle of newAngles) {
    const p = camera3dPose(angle, 45, 90, 0, {
      targetPos: [-2, 0.1, 2],
      secondaryPos: [2, 0, 1.5],
      fps: 30,
    });
    expect(p.pos.every(Number.isFinite)).toBe(true);
    expect(p.lookAt.every(Number.isFinite)).toBe(true);
    expect(Number.isFinite(p.fov)).toBe(true);
    expect(Number.isFinite(p.roll)).toBe(true);
  }

  const dutch = camera3dPose("dutch-push", 45, 90, 0, { handheld: 0 });
  expect(Math.abs(dutch.roll)).toBeGreaterThan(0.05);

  const cu = camera3dPose("dolly-in", 30, 90, 0, { shot: "CU", handheld: 0 });
  const wide = camera3dPose("dolly-in", 30, 90, 0, { shot: "WIDE", handheld: 0 });
  expect(cu.fov).toBeLessThan(wide.fov);
  expect(cu.pos[2]).toBeLessThan(wide.pos[2]);

  const birdsEye = camera3dPose("birds-eye", 30, 90, 0, { handheld: 0 });
  expect(birdsEye.pos[1]).toBeGreaterThan(10);
});
