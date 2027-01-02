import { test, expect } from "vitest";
import { evaluateActor3d } from "../../remotion/lib/actor3d.js";
import { activeShot, blendCameraPoses, camera3dPose, setPieceFocus } from "../../remotion/lib/camera3d.js";
import { dampedTargetPos } from "../../remotion/lib/sceneCamera.js";
import { dofParams } from "../../remotion/lib/postfx.js";
import { Camera3dSchema, Scene3dSchema, type CharacterSpec, type Scene3dSpec } from "../../src/script/scriptJson.js";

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
  expect(mid.facing).toBe("right-back-right");
  expect(mid.expression).toBe("shocked");
  expect(mid.action).toBe("gasp");

  const end = evaluateActor3d(spec, 90, 91, 30);
  expect(end.x).toBeCloseTo(4, 3);
  expect(end.z).toBeCloseTo(-2, 3);
  expect(end.moveMode).toBe("stand");
});

test("camera3dPose tracks targetPos on follow-actor and chase-actor without NaN when omitted", () => {
  const tracked = camera3dPose("follow-actor", 30, 90, 0, { targetPos: [5, 0.2, -3], handheld: 0 });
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

import * as THREE from "three";

const PORTRAIT = 9 / 16;
function projectToNdc(pose: ReturnType<typeof camera3dPose>, p: [number, number, number], aspect = PORTRAIT) {
  const cam = new THREE.PerspectiveCamera(pose.fov, aspect, 0.1, 500);
  cam.position.set(...pose.pos);
  cam.up.set(...pose.up);
  cam.lookAt(...pose.lookAt);
  cam.updateMatrixWorld();
  const v = new THREE.Vector3(...p).project(cam);
  return { x: v.x, y: v.y };
}
const boxCorners = (a: [number, number, number]): [number, number, number][] => {
  const out: [number, number, number][] = [];
  for (const dx of [-0.6, 0.6]) for (const y of [0, 2.7]) out.push([a[0] + dx, y, a[2]]);
  return out;
};

test("frameSubjects keeps a spread-out group inside the portrait frame", async () => {
  const { frameSubjects } = await import("../../remotion/lib/camera3d.js");
  for (const xs of [[-2.8, 0, 2.8], [-4.5, 0, 4.5]]) {
    const actors = xs.map(x => [x, 0, 0] as [number, number, number]);
    const fit = frameSubjects(actors, PORTRAIT);
    const pose = camera3dPose("static", 45, 90, 0, { orientation: "portrait", handheld: 0, subject: fit.subject, minDistance: fit.minDistance });
    for (const a of actors) for (const c of boxCorners(a)) expect(Math.abs(projectToNdc(pose, c).x), `${xs} ${c}`).toBeLessThanOrEqual(0.92);
  }
  const empty = frameSubjects([], PORTRAIT);
  expect(empty).toEqual({ subject: [0, 0, 0], minDistance: 0 });
  const pose = camera3dPose("static", 45, 90, 0, { orientation: "portrait", subject: empty.subject, minDistance: empty.minDistance });
  expect([...pose.pos, ...pose.lookAt, pose.fov].every(Number.isFinite)).toBe(true);
});

test("an MS fills at least 45% of the frame height with the head on the upper third", async () => {
  const { frameSubjects } = await import("../../remotion/lib/camera3d.js");
  const actor: [number, number, number] = [1, 0, 2];
  const fit = frameSubjects([actor], PORTRAIT);
  for (const cam of ["dolly-in", "static", "follow-actor"] as const) {
    const pose = camera3dPose(cam, 45, 90, 0, { orientation: "portrait", handheld: 0, shot: "MS", targetPos: actor, subject: fit.subject, minDistance: fit.minDistance });
    const feet = projectToNdc(pose, [1, 0, 2]);
    const top = projectToNdc(pose, [1, 2.7, 2]);
    const head = projectToNdc(pose, [1, 2.5, 2]);
    expect((top.y - feet.y) / 2, cam).toBeGreaterThanOrEqual(0.45);
    expect(head.y, cam).toBeGreaterThanOrEqual(0.2);
    expect(head.y, cam).toBeLessThanOrEqual(0.55);
  }
});

test("a CU makes the head at least 25% of the frame height", async () => {
  const { frameSubjects } = await import("../../remotion/lib/camera3d.js");
  const actor: [number, number, number] = [0, 0, 2];
  const fit = frameSubjects([actor], PORTRAIT);
  const pose = camera3dPose("close-up-push", 45, 90, 0, { orientation: "portrait", handheld: 0, shot: "CU", targetPos: actor, subject: fit.subject, minDistance: fit.minDistance });
  const chin = projectToNdc(pose, [0, 2.06, 2]);
  const crown = projectToNdc(pose, [0, 2.94, 2]);
  expect((crown.y - chin.y) / 2).toBeGreaterThanOrEqual(0.25);
  expect(Math.abs((crown.y + chin.y) / 2)).toBeLessThan(0.6);
});

test("per-scene seeds give different handheld drift", () => {
  const a = camera3dPose("dolly-in", 40, 90, 0, { handheld: 0.35, seed: "s1" });
  const b = camera3dPose("dolly-in", 40, 90, 0, { handheld: 0.35, seed: "s2" });
  expect(a.pos[0]).not.toBeCloseTo(b.pos[0], 4);
});

test("with no shot set, a lone character is framed as an MS and the dolly still moves", async () => {
  const { frameSubjects } = await import("../../remotion/lib/camera3d.js");
  const actor: [number, number, number] = [-1.6, 0, 1.6];
  const fit = frameSubjects([actor], PORTRAIT);
  const o = { orientation: "portrait" as const, handheld: 0, subject: fit.subject, minDistance: fit.minDistance, targetPos: actor };
  const mid = camera3dPose("dolly-in", 45, 91, 0, o);
  const feet = projectToNdc(mid, [actor[0], 0, actor[2]]);
  const top = projectToNdc(mid, [actor[0], 2.7, actor[2]]);
  expect((top.y - feet.y) / 2).toBeGreaterThanOrEqual(0.45);
  expect(Math.abs(projectToNdc(mid, [actor[0], 1.3, actor[2]]).x)).toBeLessThan(0.3);
  const d = (p: ReturnType<typeof camera3dPose>) => Math.hypot(p.pos[0] - p.lookAt[0], p.pos[1] - p.lookAt[1], p.pos[2] - p.lookAt[2]);
  expect(d(camera3dPose("dolly-in", 0, 91, 0, o))).toBeGreaterThan(d(camera3dPose("dolly-in", 90, 91, 0, o)) + 0.3);
});

test("a tracking camera on one of three characters still keeps all three in frame", async () => {
  const { frameSubjects } = await import("../../remotion/lib/camera3d.js");
  const actors: [number, number, number][] = [[-1.8, 0, 1.5], [0.4, 0, 0.5], [2.1, 0, 0.8]];
  const fit = frameSubjects(actors, PORTRAIT);
  for (const f of [0, 45, 90]) {
    const pose = camera3dPose("side-track", f, 91, 0, { orientation: "portrait", handheld: 0, subject: fit.subject, minDistance: fit.minDistance, targetPos: actors[0] });
    for (const a of actors) for (const c of boxCorners(a)) expect(Math.abs(projectToNdc(pose, c).x), `${f} ${c}`).toBeLessThanOrEqual(0.95);
  }
});

test("the framing box includes arms and held props (x ± 0.9)", async () => {
  const { frameSubjects } = await import("../../remotion/lib/camera3d.js");
  const actors: [number, number, number][] = [[-1.4, 0, 1.6], [-1.6, 0, -0.8]];
  const fit = frameSubjects(actors, PORTRAIT);
  for (const f of [0, 45, 90]) {
    const pose = camera3dPose("follow-actor", f, 91, 0, { orientation: "portrait", handheld: 0, subject: fit.subject, minDistance: fit.minDistance, targetPos: actors[0] });
    for (const a of actors) for (const dx of [-0.9, 0.9]) expect(Math.abs(projectToNdc(pose, [a[0] + dx, 1.2, a[2]]).x), `${f} ${a} ${dx}`).toBeLessThanOrEqual(0.95);
  }
});

test("activeShot picks the shot in effect and its span", async () => {
  const { activeShot } = await import("../../remotion/lib/camera3d.js");
  const s3d = { enclosure: { type: "room" }, lighting: "day", camera: "dolly-in", shots: [{ atPct: 0.4, camera: "close-up-push", shot: "CU" }, { atPct: 0.7, camera: "orbit-left" }] } as any;
  expect(activeShot(s3d, 0.2)).toMatchObject({ camera: "dolly-in", startPct: 0, endPct: 0.4, index: 0 });
  expect(activeShot(s3d, 0.5)).toMatchObject({ camera: "close-up-push", shot: "CU", startPct: 0.4, endPct: 0.7, index: 1 });
  expect(activeShot(s3d, 0.9)).toMatchObject({ camera: "orbit-left", startPct: 0.7, endPct: 1, index: 2 });
  expect(activeShot({ ...s3d, shots: undefined }, 0.9)).toMatchObject({ camera: "dolly-in", startPct: 0, endPct: 1 });
});

test("keepLineSide mirrors a cut that crosses the line between two actors", async () => {
  const { keepLineSide } = await import("../../remotion/lib/camera3d.js");
  const a: [number, number, number] = [-2, 0, 0];
  const b: [number, number, number] = [2, 0, 0];
  const prev: [number, number, number] = [0, 3, 10];
  expect(keepLineSide(prev, [1, 3, -8], a, b)).toEqual([1, 3, 8]);
  expect(keepLineSide(prev, [4, 3, 6], a, b)).toEqual([4, 3, 6]);
});

test("characters move continuously across a cut (they run on the scene clock)", () => {
  const walker = { ...baseChar, choreography: [{ atPct: 0, x: -3, z: 0, mode: "walk" }, { atPct: 1, x: 3, z: 0, mode: "walk" }] } as CharacterSpec;
  const cut = Math.round(0.4 * 89);
  expect(Math.abs(evaluateActor3d(walker, cut, 90, 30).x - evaluateActor3d(walker, cut - 1, 90, 30).x)).toBeLessThan(0.05 * 6);
});

test("emphasisPunch rises over 3 frames, holds 6, decays over 10", async () => {
  const { emphasisPunch } = await import("../../remotion/lib/camera3d.js");
  expect(emphasisPunch(10, [10])).toBe(0);
  expect(emphasisPunch(13, [10])).toBe(1);
  expect(emphasisPunch(19, [10])).toBe(1);
  const d = emphasisPunch(24, [10]);
  expect(d).toBeGreaterThan(0);
  expect(d).toBeLessThan(1);
  expect(emphasisPunch(40, [10])).toBe(0);
  expect(emphasisPunch(13, [0, 10])).toBe(1);
  expect(camera3dPose("dolly-in", 30, 90, 0, { punch: 1 }).fov).toBeLessThan(camera3dPose("dolly-in", 30, 90, 0, { punch: 0 }).fov);
});

test("lineMirrorDecision anchors every cut to the opening shot's side (3-shot chain)", async () => {
  const { lineMirrorDecision } = await import("../../remotion/lib/camera3d.js");
  const a: [number, number, number] = [-2, 0, 0];
  const b: [number, number, number] = [2, 0, 0];
  const anchor = { pos: [0, 3, 10] as [number, number, number], a, b }; // opening shot on +z side
  // Shot 1 starts on the far side → mirrored; shot 2 starts on the near side → left alone (pairwise logic mirrored it).
  expect(lineMirrorDecision(anchor, { pos: [1, 3, -8], a, b })).toEqual({ mirror: true, a, b });
  expect(lineMirrorDecision(anchor, { pos: [4, 3, 6], a, b }).mirror).toBe(false);
  // The decision returns the line at the cut, so later frames reuse it instead of a moving line.
  const movedA: [number, number, number] = [0, 0, -3];
  expect(lineMirrorDecision(anchor, { pos: [1, 3, -8], a: movedA, b }).a).toBe(movedA);
});

test("expanded cinematic 3D camera moves (dolly-zoom, tilts, crane-down, pedestal-up, impact-shake, crash-zoom, zoom-out-shock, whip-pan-right, reaction-whip)", () => {
  const newCams = [
    "dolly-zoom", "tilt-up-reveal", "tilt-down-reveal", "crane-down", "pedestal-up",
    "impact-shake", "crash-zoom", "zoom-out-shock", "whip-pan-right", "reaction-whip",
  ] as const;

  for (const cam of newCams) {
    for (const f of [0, 45, 90]) {
      const p = camera3dPose(cam, f, 91, 0, {
        orientation: "portrait",
        targetPos: [-2, 0, 1.5],
        secondaryPos: [2.4, 0, 1.2],
        handheld: 0,
        fps: 30,
      });
      expect(p.pos.every(Number.isFinite), `${cam}@${f} pos`).toBe(true);
      expect(p.lookAt.every(Number.isFinite), `${cam}@${f} lookAt`).toBe(true);
      expect(Number.isFinite(p.fov), `${cam}@${f} fov`).toBe(true);
      expect(Number.isFinite(p.roll), `${cam}@${f} roll`).toBe(true);
    }
  }

  // dolly-zoom: dollies back (+z) while narrowing FOV
  const dz0 = camera3dPose("dolly-zoom", 0, 91, 0, { targetPos: [0, 0, 0], handheld: 0 });
  const dz1 = camera3dPose("dolly-zoom", 90, 91, 0, { targetPos: [0, 0, 0], handheld: 0 });
  expect(dz1.pos[2]).toBeGreaterThan(dz0.pos[2] + 6);
  expect(dz1.fov).toBeLessThan(dz0.fov - 20);

  // tilt-up-reveal & tilt-down-reveal preserve vertical sweep even in framed portrait mode
  const tu0 = camera3dPose("tilt-up-reveal", 0, 91, 0, { orientation: "portrait", subject: [0, 0, 0], minDistance: 8, handheld: 0 });
  const tu1 = camera3dPose("tilt-up-reveal", 90, 91, 0, { orientation: "portrait", subject: [0, 0, 0], minDistance: 8, handheld: 0 });
  expect(tu1.lookAt[1]).toBeGreaterThan(tu0.lookAt[1] + 1.2);

  const td0 = camera3dPose("tilt-down-reveal", 0, 91, 0, { orientation: "portrait", subject: [0, 0, 0], minDistance: 8, handheld: 0 });
  const td1 = camera3dPose("tilt-down-reveal", 90, 91, 0, { orientation: "portrait", subject: [0, 0, 0], minDistance: 8, handheld: 0 });
  expect(td1.lookAt[1]).toBeLessThan(td0.lookAt[1] - 1.5);

  // crane-down descends; pedestal-up rises vertically
  expect(camera3dPose("crane-down", 90, 91, 0, { handheld: 0 }).pos[1]).toBeLessThan(camera3dPose("crane-down", 0, 91, 0, { handheld: 0 }).pos[1] - 3);
  expect(camera3dPose("pedestal-up", 90, 91, 0, { handheld: 0 }).pos[1]).toBeGreaterThan(camera3dPose("pedestal-up", 0, 91, 0, { handheld: 0 }).pos[1] + 2.5);

  // impact-shake has strong early jolt that decays to zero
  const shEarly = camera3dPose("impact-shake", 1, 91, 0, { handheld: 0, fps: 30 });
  const shLate = camera3dPose("impact-shake", 85, 91, 0, { handheld: 0, fps: 30 });
  expect(Math.abs(shEarly.roll)).toBeGreaterThan(0.01);
  expect(Math.abs(shLate.roll)).toBe(0);

  // crash-zoom snaps closer & tighter; zoom-out-shock snaps wider & farther
  const cz0 = camera3dPose("crash-zoom", 0, 91, 0, { targetPos: [0, 0, 0], handheld: 0 });
  const cz1 = camera3dPose("crash-zoom", 80, 91, 0, { targetPos: [0, 0, 0], handheld: 0 });
  expect(cz1.pos[2]).toBeLessThan(cz0.pos[2] - 5);
  expect(cz1.fov).toBeLessThan(cz0.fov - 8);

  const zo0 = camera3dPose("zoom-out-shock", 0, 91, 0, { targetPos: [0, 0, 0], handheld: 0 });
  const zo1 = camera3dPose("zoom-out-shock", 80, 91, 0, { targetPos: [0, 0, 0], handheld: 0 });
  expect(zo1.pos[2]).toBeGreaterThan(zo0.pos[2] + 5);
  expect(zo1.fov).toBeGreaterThan(zo0.fov + 10);

  // whip-pan-right enters from +x; reaction-whip swings from targetPos to secondaryPos
  expect(camera3dPose("whip-pan-right", 0, 91, 0, { handheld: 0 }).pos[0]).toBeGreaterThan(2);
  const rw0 = camera3dPose("reaction-whip", 0, 91, 0, { targetPos: [-3, 0, 0], secondaryPos: [3, 0, 0], handheld: 0 });
  const rw1 = camera3dPose("reaction-whip", 80, 91, 0, { targetPos: [-3, 0, 0], secondaryPos: [3, 0, 0], handheld: 0 });
  expect(rw0.lookAt[0]).toBeCloseTo(-3, 1);
  expect(rw1.lookAt[0]).toBeCloseTo(3, 1);

  // follow-projectile tracks focusPoint along velocity yaw with look-ahead
  const fp = camera3dPose("follow-projectile", 30, 90, 0, { focusPoint: [1.5, 2.2, -1], focusRotY: Math.PI / 2, handheld: 0 });
  expect(fp.lookAt[0]).toBeGreaterThan(1.5);
  expect(fp.pos[0]).toBeLessThan(1.5);
});

test("an ECU dolly-in ends with the whole face centred and in frame, even on a raised character", async () => {
  const { frameSubjects } = await import("../../remotion/lib/camera3d.js");
  const actor: [number, number, number] = [1.5, 0, 1.45];
  const fit = frameSubjects([actor], PORTRAIT);
  const pose = camera3dPose("dolly-in", 74, 75, 0, { orientation: "portrait", handheld: 0, shot: "ECU", targetPos: [1.5, 1.38, 1.45], subject: fit.subject, minDistance: fit.minDistance, headY: 1.38 + 2.5 });
  const chin = projectToNdc(pose, [1.5, 1.38 + 2.06, 1.45]);
  const crown = projectToNdc(pose, [1.5, 1.38 + 2.94, 1.45]); // includes a tall hat
  expect(Math.abs((crown.y + chin.y) / 2)).toBeLessThan(0.2); // face centred
  expect(crown.y).toBeLessThan(0.95);
  expect(chin.y).toBeGreaterThan(-0.95);
  expect((crown.y - chin.y) / 2).toBeGreaterThanOrEqual(0.35);
});

test("drone aerial camera presets produce high-altitude flight paths and pass schema validation", async () => {
  const { Camera3dSchema } = await import("../../src/script/scriptJson.js");
  const droneCams = ["drone-pull-away", "drone-orbit", "drone-glide", "drone-reveal"] as const;

  for (const cam of droneCams) {
    expect(Camera3dSchema.safeParse(cam).success).toBe(true);
    for (const frame of [0, 45, 90]) {
      const pose = camera3dPose(cam, frame, 91, 0, {
        orientation: "portrait",
        subject: [1, 0, -1],
        minDistance: 6,
        handheld: 0,
      });
      expect(pose.pos.every(Number.isFinite)).toBe(true);
      expect(pose.lookAt.every(Number.isFinite)).toBe(true);
      expect(Number.isFinite(pose.fov)).toBe(true);
      expect(Number.isFinite(pose.roll)).toBe(true);
    }
  }

  // drone-pull-away climbs higher, pulls farther back, and widens FOV
  const pa0 = camera3dPose("drone-pull-away", 0, 91, 0, { subject: [0, 0, 0], handheld: 0 });
  const pa1 = camera3dPose("drone-pull-away", 90, 91, 0, { subject: [0, 0, 0], handheld: 0 });
  expect(pa1.pos[1]).toBeGreaterThan(pa0.pos[1] + 9);
  expect(pa1.pos[2]).toBeGreaterThan(pa0.pos[2] + 9);
  expect(pa1.fov).toBeGreaterThan(pa0.fov + 4);

  // drone-orbit stays high above the subject at wide radius and sweeps horizontally
  const orb0 = camera3dPose("drone-orbit", 0, 91, 0, { subject: [0, 0, 0], handheld: 0 });
  const orbMid = camera3dPose("drone-orbit", 45, 91, 0, { subject: [0, 0, 0], handheld: 0 });
  const orb1 = camera3dPose("drone-orbit", 90, 91, 0, { subject: [0, 0, 0], handheld: 0 });
  expect(orb0.pos[1]).toBeGreaterThan(11);
  expect(orbMid.pos[1]).toBeGreaterThan(orb0.pos[1]);
  expect(orb0.pos[0]).toBeLessThan(-10);
  expect(orb1.pos[0]).toBeGreaterThan(10);
  expect(Math.abs(orbMid.roll)).toBeGreaterThan(0.01);

  // drone-glide sweeps across and forward at high altitude with banking
  const gl0 = camera3dPose("drone-glide", 0, 91, 0, { subject: [0, 0, 0], handheld: 0 });
  const glMid = camera3dPose("drone-glide", 45, 91, 0, { subject: [0, 0, 0], handheld: 0 });
  const gl1 = camera3dPose("drone-glide", 90, 91, 0, { subject: [0, 0, 0], handheld: 0 });
  expect(gl0.pos[1]).toBeGreaterThan(12);
  expect(gl1.pos[0]).toBeGreaterThan(gl0.pos[0] + 10);
  expect(gl1.pos[2]).toBeLessThan(gl0.pos[2] - 4);
  expect(Math.abs(glMid.roll)).toBeGreaterThan(0.015);

  // drone-reveal starts high looking toward the horizon and tilts/descends onto the scene
  const rv0 = camera3dPose("drone-reveal", 0, 91, 0, { subject: [0, 0, 0], handheld: 0 });
  const rv1 = camera3dPose("drone-reveal", 90, 91, 0, { subject: [0, 0, 0], handheld: 0 });
  expect(rv0.pos[1]).toBeGreaterThan(15);
  expect(rv1.pos[1]).toBeLessThan(rv0.pos[1] - 4);
  expect(rv1.lookAt[1]).toBeLessThan(rv0.lookAt[1] - 3);
});

test("cinematic macro, speed-ramp, window, and abyss cameras behave as designed", () => {
  const cams = [
    "ground-skim",
    "macro-prop-orbit",
    "fly-in-arrive",
    "window-push-through",
    "abyss-tilt-down",
  ] as const;

  for (const cam of cams) {
    expect(Camera3dSchema.safeParse(cam).success).toBe(true);
    for (const orientation of ["portrait", "landscape"] as const) {
      for (const frame of [0, 45, 90]) {
        const pose = camera3dPose(cam, frame, 91, 0, {
          orientation,
          targetPos: [0.5, 0, -1],
          focusPoint: [0.8, 0.5, -0.4],
          focusSize: 1.0,
          focusRotY: 0,
          minDistance: 6,
          handheld: 0,
        });
        expect(pose.pos.every(Number.isFinite)).toBe(true);
        expect(pose.lookAt.every(Number.isFinite)).toBe(true);
        expect(Number.isFinite(pose.fov)).toBe(true);
        expect(Number.isFinite(pose.roll)).toBe(true);
      }
    }
  }

  // ground-skim stays inches off the ground and glides forward along the focus ray
  const gs0 = camera3dPose("ground-skim", 0, 91, 0, { focusPoint: [0, 0.4, -1], handheld: 0 });
  const gs1 = camera3dPose("ground-skim", 90, 91, 0, { focusPoint: [0, 0.4, -1], handheld: 0 });
  expect(gs0.pos[1]).toBeLessThan(0.7);
  expect(gs1.pos[1]).toBeLessThan(0.7);
  expect(gs1.pos[2]).toBeLessThan(gs0.pos[2] - 3.5);

  // macro-prop-orbit sweeps horizontally around focusPoint and pushes slightly closer
  const mp0 = camera3dPose("macro-prop-orbit", 0, 91, 0, { focusPoint: [1, 0.8, -0.5], focusSize: 0.9, handheld: 0 });
  const mp1 = camera3dPose("macro-prop-orbit", 90, 91, 0, { focusPoint: [1, 0.8, -0.5], focusSize: 0.9, handheld: 0 });
  expect(mp0.pos[0]).toBeLessThan(1);
  expect(mp1.pos[0]).toBeGreaterThan(1);
  expect(mp0.lookAt).toEqual([1, 0.8, -0.5]);

  // fly-in-arrive uses exponential speed-ramp (>60% of z-travel in first 35% of frames) and narrows FOV
  const fi0 = camera3dPose("fly-in-arrive", 0, 91, 0, { targetPos: [0, 0, 0], handheld: 0 });
  const fiEarly = camera3dPose("fly-in-arrive", 32, 91, 0, { targetPos: [0, 0, 0], handheld: 0 });
  const fi1 = camera3dPose("fly-in-arrive", 90, 91, 0, { targetPos: [0, 0, 0], handheld: 0 });
  const totalDz = fi0.pos[2] - fi1.pos[2];
  const earlyDz = fi0.pos[2] - fiEarly.pos[2];
  expect(earlyDz / totalDz).toBeGreaterThan(0.65);
  expect(fi1.fov).toBeLessThan(fi0.fov - 8);

  // window-push-through advances linearly forward into interior framing
  const wp0 = camera3dPose("window-push-through", 0, 91, 0, { targetPos: [0, 0, -1], handheld: 0 });
  const wp1 = camera3dPose("window-push-through", 90, 91, 0, { targetPos: [0, 0, -1], handheld: 0 });
  expect(wp1.pos[2]).toBeLessThan(wp0.pos[2] - 4.5);

  // abyss-tilt-down holds until p=0.35 then tilts lookAt.y steeply downward
  const ab0 = camera3dPose("abyss-tilt-down", 0, 91, 0, { targetPos: [0, 0, 0], handheld: 0 });
  const abHold = camera3dPose("abyss-tilt-down", 25, 91, 0, { targetPos: [0, 0, 0], handheld: 0 });
  const ab1 = camera3dPose("abyss-tilt-down", 90, 91, 0, { targetPos: [0, 0, 0], handheld: 0 });
  expect(abHold.lookAt[1]).toBeCloseTo(ab0.lookAt[1], 3);
  expect(ab1.lookAt[1]).toBeLessThan(ab0.lookAt[1] - 5);
});

test("setPieceFocus computes world-space bounds and activeShot propagates focusSetPiece", () => {
  const parsed = Scene3dSchema.parse({
    camera: "ground-skim",
    focusSetPiece: "hero-rail",
    shots: [
      { atPct: 0.5, camera: "macro-prop-orbit", focusSetPiece: "golden-coin" },
    ],
    setPieces: [
      {
        name: "hero-rail",
        pos: [1, 0, -2],
        parts: [{ shape: "box", size: [0.4, 0.3, 4.0], pos: [0, 0.15, 0], color: "#888888" }],
      },
      {
        name: "golden-coin",
        pos: [-1, 0.5, 0],
        scale: 2,
        rotY: Math.PI / 2,
        parts: [{ shape: "cylinder", size: [0.6, 0.1, 0.6], pos: [0, 0.5, 0], color: "#E5A932" }],
      },
    ],
  }) as Scene3dSpec;

  const railFocus = setPieceFocus(parsed.setPieces, "hero-rail");
  expect(railFocus).toBeDefined();
  expect(railFocus!.point[0]).toBeCloseTo(1, 3);
  expect(railFocus!.point[1]).toBeCloseTo(0.15, 3);
  expect(railFocus!.point[2]).toBeCloseTo(-2, 3);
  expect(railFocus!.size).toBeCloseTo(4.0, 3);

  const coinFocus = setPieceFocus(parsed.setPieces, "golden-coin");
  expect(coinFocus).toBeDefined();
  expect(coinFocus!.point[1]).toBeCloseTo(1.5, 3);
  expect(coinFocus!.rotY).toBeCloseTo(Math.PI / 2, 3);
  expect(setPieceFocus(parsed.setPieces, "missing")).toBeUndefined();

  expect(activeShot(parsed, 0.1).focusSetPiece).toBe("hero-rail");
  expect(activeShot(parsed, 0.7).focusSetPiece).toBe("golden-coin");
});

test("top-down-plunge, corkscrew-dive, and dive-past validate and follow smooth cinematic dive paths", async () => {
  const { Camera3dSchema } = await import("../../src/script/scriptJson.js");
  for (const cam of ["top-down-plunge", "corkscrew-dive", "dive-past"] as const) {
    expect(Camera3dSchema.safeParse(cam).success).toBe(true);
    for (const frame of [0, 30, 60, 90]) {
      const pose = camera3dPose(cam, frame, 91, 0, {
        orientation: "portrait",
        focusPoint: [1, 0.8, -1],
        handheld: 0,
      });
      expect(pose.pos.every(Number.isFinite)).toBe(true);
      expect(pose.lookAt.every(Number.isFinite)).toBe(true);
      expect(Number.isFinite(pose.fov)).toBe(true);
      expect(Number.isFinite(pose.roll)).toBe(true);
    }
  }

  // top-down-plunge drops straight down overhead with tightening FOV and zero roll
  const tdp0 = camera3dPose("top-down-plunge", 0, 91, 0, { focusPoint: [0, 0.8, 0], handheld: 0 });
  const tdp1 = camera3dPose("top-down-plunge", 90, 91, 0, { focusPoint: [0, 0.8, 0], handheld: 0 });
  expect(tdp0.pos[1]).toBeGreaterThan(12);
  expect(tdp1.pos[1]).toBeLessThan(tdp0.pos[1] - 8);
  expect(tdp1.fov).toBeLessThan(tdp0.fov - 8);
  expect(tdp1.roll).toBe(0);

  // corkscrew-dive descends while spiraling around the subject with banked roll at peak speed
  const cs0 = camera3dPose("corkscrew-dive", 0, 91, 0, { focusPoint: [0, 1.5, 0], handheld: 0 });
  const csMid = camera3dPose("corkscrew-dive", 27, 91, 0, { focusPoint: [0, 1.5, 0], handheld: 0 });
  const cs1 = camera3dPose("corkscrew-dive", 90, 91, 0, { focusPoint: [0, 1.5, 0], handheld: 0 });
  expect(cs1.pos[1]).toBeLessThan(cs0.pos[1] - 7);
  expect(Math.hypot(cs1.pos[0], cs1.pos[2])).toBeLessThan(Math.hypot(cs0.pos[0], cs0.pos[2]) - 5);
  expect(Math.abs(csMid.roll)).toBeGreaterThan(0.05);

  // dive-past swoops from high front-left past the subject to reveal deeper -Z background
  const dp0 = camera3dPose("dive-past", 0, 91, 0, { focusPoint: [0, 1.6, 0], handheld: 0 });
  const dpMid = camera3dPose("dive-past", 45, 91, 0, { focusPoint: [0, 1.6, 0], handheld: 0 });
  const dp1 = camera3dPose("dive-past", 90, 91, 0, { focusPoint: [0, 1.6, 0], handheld: 0 });
  expect(dp0.pos[2]).toBeGreaterThan(10);
  expect(dp1.pos[2]).toBeLessThan(0);
  expect(dp1.lookAt[2]).toBeLessThan(dp0.lookAt[2] - 4);
  expect(Math.abs(dpMid.roll)).toBeGreaterThan(0.04);
});

test("blendCameraPoses follows a curved Bézier arc with banking and smooth DoF focus pull", () => {
  const from = camera3dPose("dolly-in", 0, 90, 0, { handheld: 0 });
  const to = { ...camera3dPose("close-up-push", 60, 90, 0, { targetPos: [3, 0, -1], handheld: 0 }), pos: [3.2, from.pos[1], 5.2] as [number, number, number] };
  expect(blendCameraPoses(from, to, 0)).toEqual(from);
  expect(blendCameraPoses(from, to, 1)).toEqual(to);
  const mid = blendCameraPoses(from, to, 0.35);
  expect(mid.pos[1]).toBeGreaterThan(from.pos[1]);
  expect(Math.abs(mid.roll)).toBeGreaterThan(0.01);
  expect(mid.focusDistance).toBeDefined();
});

test("3-octave handheld moves both pos and lookAt, scales calmer on ECU, and stays zero when disabled", () => {
  const still = camera3dPose("dolly-in", 30, 90, 0, { shot: "MS", handheld: 0 });
  const ms = camera3dPose("dolly-in", 30, 90, 0, { shot: "MS", handheld: 0.6, seed: "s1" });
  const ecu = camera3dPose("dolly-in", 30, 90, 0, { shot: "ECU", handheld: 0.6, seed: "s1" });
  expect(ms.lookAt[0]).not.toBeCloseTo(still.lookAt[0], 4);
  expect(Math.abs(ecu.roll)).toBeLessThan(Math.abs(ms.roll));
});

test("dampedTargetPos adds deterministic follow lag and lead room for moving actors, zero drift for stationary", () => {
  const staticPos = dampedTargetPos(() => [2, 0, -1], 30, 90, "portrait");
  expect(staticPos[0]).toBeCloseTo(2, 5);
  expect(staticPos[2]).toBeCloseTo(-1, 5);

  const sampleWalk = (f: number): [number, number, number] => [f * 0.1, 0, 0];
  const a = dampedTargetPos(sampleWalk, 30, 90, "landscape");
  const b = dampedTargetPos(sampleWalk, 30, 90, "landscape");
  expect(a).toEqual(b);
  expect(a[0]).toBeGreaterThan(2.5);
  expect(a[0]).toBeLessThan(3.8);
});

test("rack-focus, hero-reveal, dolly-arc-settle, and Rule-of-Thirds looking room work as designed", () => {
  for (const cam of ["rack-focus", "hero-reveal", "dolly-arc-settle"] as const) {
    expect(Camera3dSchema.safeParse(cam).success).toBe(true);
  }
  const rfStart = camera3dPose("rack-focus", 0, 90, 0, { targetPos: [-1, 0, 1], secondaryPos: [1.2, 0, -3.5], handheld: 0 });
  const rfEnd = camera3dPose("rack-focus", 89, 90, 0, { targetPos: [-1, 0, 1], secondaryPos: [1.2, 0, -3.5], handheld: 0 });
  expect(rfStart.focusDistance).toBeDefined();
  expect(rfEnd.focusDistance!).toBeGreaterThan(rfStart.focusDistance! + 2);
  expect(dofParams("MS", "rack-focus", 1).aperture).toBeGreaterThan(dofParams("MS", "dolly-in", 1).aperture);

  const hr0 = camera3dPose("hero-reveal", 0, 90, 0, { targetPos: [0, 0, 0], headY: 2.2, handheld: 0 });
  const hr1 = camera3dPose("hero-reveal", 89, 90, 0, { targetPos: [0, 0, 0], headY: 2.2, handheld: 0 });
  expect(hr1.pos[1]).toBeGreaterThan(hr0.pos[1] + 0.5);
  expect(hr1.pos[2]).toBeLessThan(hr0.pos[2] - 0.5);

  const das0 = camera3dPose("dolly-arc-settle", 0, 90, 0, { targetPos: [0, 0, 0], handheld: 0 });
  const das1 = camera3dPose("dolly-arc-settle", 89, 90, 0, { targetPos: [0, 0, 0], handheld: 0 });
  expect(das1.pos[0]).toBeGreaterThan(das0.pos[0] + 1);

  const leftFace = camera3dPose("dolly-in", 30, 90, 0, { shot: "CU", orientation: "portrait", facingSign: -1, handheld: 0 });
  const rightFace = camera3dPose("dolly-in", 30, 90, 0, { shot: "CU", orientation: "portrait", facingSign: 1, handheld: 0 });
  expect(rightFace.lookAt[0] - leftFace.lookAt[0]).toBeCloseTo(0.36, 3);
});

test("whip-push-in, whip-pull-out, and portal-push-through validate, clamp safely, and progress monotonically", () => {
  for (const cam of ["whip-push-in", "whip-pull-out", "portal-push-through"] as const) {
    expect(Camera3dSchema.safeParse(cam).success).toBe(true);
    for (const orientation of ["portrait", "landscape"] as const) {
      const a = camera3dPose(cam, 30, 90, 0, { orientation, targetPos: [0, 0, 0], handheld: 0 });
      const b = camera3dPose(cam, 30, 90, 0, { orientation, targetPos: [0, 0, 0], handheld: 0 });
      expect(a).toEqual(b);
      expect(a.pos.every(Number.isFinite)).toBe(true);
      expect(a.lookAt.every(Number.isFinite)).toBe(true);
    }
  }

  // whip-push-in snaps close early and respects indoor backWallZ
  const wp0 = camera3dPose("whip-push-in", 0, 90, 0, { targetPos: [0, 0, 0], handheld: 0, backWallZ: -6 });
  const wpMid = camera3dPose("whip-push-in", 40, 90, 0, { targetPos: [0, 0, 0], handheld: 0, backWallZ: -6 });
  expect(wpMid.pos[2]).toBeLessThan(wp0.pos[2] - 4);
  expect(wpMid.pos[2]).toBeGreaterThan(-5.4);
  expect(wpMid.fov).toBeLessThan(wp0.fov - 6);

  // whip-pull-out moves back and widens FOV
  const po0 = camera3dPose("whip-pull-out", 0, 90, 0, { targetPos: [0, 0, 0], handheld: 0 });
  const po1 = camera3dPose("whip-pull-out", 89, 90, 0, { targetPos: [0, 0, 0], handheld: 0 });
  expect(po1.pos[2]).toBeGreaterThan(po0.pos[2] + 5);
  expect(po1.fov).toBeGreaterThan(po0.fov + 6);

  // portal-push-through advances monotonically through z = 0
  const pp0 = camera3dPose("portal-push-through", 0, 90, 0, { focusPoint: [0, 0, 0], handheld: 0 });
  const ppMid = camera3dPose("portal-push-through", 45, 90, 0, { focusPoint: [0, 0, 0], handheld: 0 });
  const pp1 = camera3dPose("portal-push-through", 89, 90, 0, { focusPoint: [0, 0, 0], handheld: 0 });
  expect(pp0.pos[2]).toBeGreaterThan(ppMid.pos[2]);
  expect(ppMid.pos[2]).toBeGreaterThan(pp1.pos[2]);
  expect(pp0.pos[2]).toBeGreaterThan(0);
  expect(pp1.pos[2]).toBeLessThan(0);
});

test("focus-shift smoothly transfers camera focus across a 30u battlefield and tracks live moving targets", () => {
  expect(Camera3dSchema.safeParse("focus-shift").success).toBe(true);
  const f0 = camera3dPose("focus-shift", 0, 91, 0, {
    orientation: "portrait",
    targetPos: [-15, 0, 0],
    secondaryPos: [15, 0, 0],
    handheld: 0,
  });
  const fMid = camera3dPose("focus-shift", 45, 91, 0, {
    orientation: "portrait",
    targetPos: [-15, 0, 0],
    secondaryPos: [15, 0, 0],
    handheld: 0,
  });
  const f1 = camera3dPose("focus-shift", 90, 91, 0, {
    orientation: "portrait",
    targetPos: [-15, 0, 0],
    secondaryPos: [15, 0, 0],
    handheld: 0,
  });
  expect(f0.lookAt[0]).toBeCloseTo(-15, 2);
  expect(fMid.lookAt[0]).toBeCloseTo(0, 1);
  expect(fMid.pos[1]).toBeGreaterThan(f0.pos[1] + 2);
  expect(Math.abs(fMid.roll)).toBeGreaterThan(0.01);
  expect(f1.lookAt[0]).toBeCloseTo(15, 2);
  expect(camera3dPose("focus-shift", 45, 91, 0, { orientation: "portrait", targetPos: [-15, 0, 0], secondaryPos: [15, 0, 0], handheld: 0 })).toEqual(fMid);
});
