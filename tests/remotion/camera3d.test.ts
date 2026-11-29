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

const hdist = (a: [number, number, number], b: [number, number, number]) => Math.hypot(a[0] - b[0], a[2] - b[2]);

test("top-down looks straight down from high above the subject", () => {
  const p = camera3dPose("top-down", 30, 90, 0, { orientation: "portrait", targetPos: [1, 0, 2], handheld: 0 });
  expect(p.pos[1] - p.lookAt[1]).toBeGreaterThan(8);
  expect(hdist(p.pos, p.lookAt)).toBeLessThan(0.05);
});

test("prop-ecu frames a dressing item from about 1.1 units away", () => {
  const focus: [number, number, number] = [2, 1.4, -3];
  const p = camera3dPose("prop-ecu", 30, 90, 0, { orientation: "portrait", focusPoint: focus, focusSize: 0.25, handheld: 0 });
  const d = Math.hypot(p.pos[0] - focus[0], p.pos[1] - focus[1], p.pos[2] - focus[2]);
  expect(d).toBeGreaterThan(1.0);
  expect(d).toBeLessThan(1.2);
  expect(p.lookAt).toEqual(focus);
  expect(p.fov).toBeLessThanOrEqual(34);
});

test("pov sits at the follow character's eye height and looks at the other character", () => {
  const p = camera3dPose("pov", 30, 90, 0, { orientation: "portrait", targetPos: [0, 0, 3], secondaryPos: [0, 0, -1], handheld: 0 });
  expect(p.pos[1]).toBeCloseTo(2.45, 1);
  expect(p.lookAt[2]).toBeCloseTo(-1, 1);
});

test("foreground-ots puts the near character close to the lens and the subject far behind", () => {
  const subject: [number, number, number] = [0, 0, -1];
  const near: [number, number, number] = [0.8, 0, 2.5];
  const p = camera3dPose("foreground-ots", 30, 90, 0, { orientation: "portrait", targetPos: subject, secondaryPos: near, handheld: 0 });
  expect(hdist(p.pos, near)).toBeLessThan(2.4);
  expect(hdist(p.pos, subject)).toBeGreaterThan(4.5);
});

test("top-down fixes the camera's up vector so drift can't spin the frame", () => {
  const p = camera3dPose("top-down", 30, 90, 0, { orientation: "portrait", targetPos: [0, 0, 0] });
  expect(p.up).toEqual([0, 0, -1]);
  expect(camera3dPose("dolly-in", 30, 90, 0, {}).up).toEqual([0, 1, 0]);
});

const subj: [number, number, number] = [3, 0, 1];
const at = (cam: Parameters<typeof camera3dPose>[0], p: number) => camera3dPose(cam, Math.round(p * 90), 91, 0, { subject: subj, handheld: 0 });

test("orbit-around circles the subject at radius 11 and keeps looking at it", () => {
  for (const p of [0, 0.5, 1]) {
    const pose = at("orbit-around", p);
    expect(hdist(pose.pos, subj)).toBeGreaterThan(10.8);
    expect(hdist(pose.pos, subj)).toBeLessThan(11.2);
    expect(Math.abs(pose.lookAt[0] - 3)).toBeLessThan(0.3);
  }
});

test("orbit-reveal starts behind the subject and ends in front", () => {
  expect(at("orbit-reveal", 0).pos[2]).toBeLessThan(subj[2]);
  expect(at("orbit-reveal", 1).pos[2]).toBeGreaterThan(subj[2]);
});

test("arc-push closes from radius 13 to 8; spiral-crane rises; orbit-left now circles the subject", () => {
  expect(hdist(at("arc-push", 0).pos, subj)).toBeCloseTo(13, 0);
  expect(hdist(at("arc-push", 1).pos, subj)).toBeCloseTo(8, 0);
  expect(at("spiral-crane", 1).pos[1]).toBeGreaterThan(at("spiral-crane", 0).pos[1] + 5);
  expect(Math.abs(at("orbit-left", 0.5).lookAt[0] - 3)).toBeLessThan(0.3);
});

test("indoors, orbits stay in front of the back wall", () => {
  for (const cam of ["orbit-reveal", "orbit-around", "spiral-crane", "orbit-left"] as const) {
    for (const p of [0, 0.25, 0.5, 0.75, 1]) {
      const pose = camera3dPose(cam, Math.round(p * 90), 91, 0, { subject: [0, 0, 1], handheld: 0, backWallZ: -8.5, orientation: "portrait" });
      expect(pose.pos[2], `${cam}@${p}`).toBeGreaterThanOrEqual(-7.9);
    }
  }
});
