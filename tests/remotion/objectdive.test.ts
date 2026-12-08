import { describe, expect, test } from "vitest";
import { activeShot, camera3dPose, objectDivePose, objectDiveTiming, OBJECT_DIVE_PLUNGE } from "../../remotion/lib/camera3d.js";
import { screenDiveBlurPx, screenSpeedLinesIntensity } from "../../remotion/lib/screenMotion.js";
import { Scene3dSchema } from "../../src/script/scriptJson.js";

const chest = { point: [2, 0.6, -1] as [number, number, number], size: 1.2, rotY: 0 };
const opts = { portrait: true, landscape: false, indoor: false, subject: [0, 0, 0] as [number, number, number], fovAdjust: 4 };
const N = 120;
const path = (o = opts, f = chest) => Array.from({ length: N }, (_, i) => objectDivePose(i / (N - 1), f, o));
const dist = (a: number[], b: number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);

describe("object-dive camera", () => {
  test("timing: eased from rest, one smooth speed peak, at rest when the plunge ends", () => {
    expect(objectDiveTiming(0)).toEqual({ m: 0, speed: expect.closeTo(0, 2) });
    expect(objectDiveTiming(OBJECT_DIVE_PLUNGE).m).toBeCloseTo(1);
    expect(objectDiveTiming(OBJECT_DIVE_PLUNGE).speed).toBe(0);
    const speeds = Array.from({ length: 200 }, (_, i) => objectDiveTiming((i / 199) * OBJECT_DIVE_PLUNGE).speed);
    const peak = speeds.indexOf(Math.max(...speeds));
    for (let i = 1; i <= peak; i++) expect(speeds[i]!).toBeGreaterThanOrEqual(speeds[i - 1]! - 1e-3);
    for (let i = peak + 1; i < speeds.length; i++) expect(speeds[i]!).toBeLessThanOrEqual(speeds[i - 1]! + 1e-3);
  });

  test("starts high above the set and lands low in front of the object, sized to it", () => {
    const ps = path();
    expect(ps[0]!.pos[1]).toBeGreaterThan(chest.point[1] + 7);
    const end = ps[N - 1]!;
    expect(end.pos[2]).toBeGreaterThan(chest.point[2]);
    expect(end.pos[1] - chest.point[1]).toBeLessThan(dist(end.pos, chest.point) * 0.4);
    expect(dist(end.lookAt, chest.point)).toBeLessThan(1e-6);
    const big = path(opts, { ...chest, size: 6 });
    expect(dist(big[N - 1]!.pos, chest.point)).toBeGreaterThan(dist(end.pos, chest.point) * 3);
  });

  test("no jolts: frame-to-frame velocity, aim, lens and roll change smoothly", () => {
    const ps = path();
    const vel = ps.slice(1).map((q, i) => q.pos.map((c, k) => c - ps[i]!.pos[k]!));
    const maxSpeed = Math.max(...vel.map(v => Math.hypot(...v)));
    for (let i = 1; i < vel.length; i++) {
      expect(dist(vel[i]!, vel[i - 1]!) / maxSpeed).toBeLessThan(0.12);
    }
    for (let i = 2; i < N; i++) {
      // Second differences (acceleration) of the lens and roll stay tiny: they ease, never snap.
      expect(Math.abs(ps[i]!.fov - 2 * ps[i - 1]!.fov + ps[i - 2]!.fov)).toBeLessThan(0.08);
      expect(Math.abs(ps[i]!.roll - 2 * ps[i - 1]!.roll + ps[i - 2]!.roll)).toBeLessThan(0.002);
      expect(dist(ps[i]!.lookAt, ps[i - 1]!.lookAt) - dist(ps[i - 1]!.lookAt, ps[i - 2]!.lookAt)).toBeLessThan(0.05);
    }
    // The first and last frames move slowest (eased take-off and feathered landing).
    expect(Math.hypot(...vel[0]!)).toBeLessThan(maxSpeed * 0.1);
    expect(Math.hypot(...vel[vel.length - 1]!)).toBeLessThan(maxSpeed * 0.1);
  });

  test("a mid-scene dive takes off exactly from the previous lens", () => {
    const from = { pos: [0, 2.6, 9] as [number, number, number], lookAt: [0, 1.8, 0] as [number, number, number], fov: 50, roll: 0.01 };
    const a = objectDivePose(0, chest, { ...opts, from });
    expect(dist(a.pos, from.pos)).toBeLessThan(1e-6);
    expect(dist(a.lookAt, from.lookAt)).toBeLessThan(1e-6);
    expect(a.fov).toBeCloseTo(50 - opts.fovAdjust, 1);
    // It rises before it plunges.
    const mid = objectDivePose(0.25, chest, { ...opts, from });
    expect(mid.pos[1]).toBeGreaterThan(from.pos[1]);
  });

  test("camera3dPose: dives onto the object when given one, else onto the followTarget", () => {
    const onObject = camera3dPose("object-dive", 89, 90, 0, { orientation: "portrait", focusPoint: chest.point, focusSize: chest.size, handheld: 0 });
    expect(dist(onObject.lookAt, chest.point)).toBeLessThan(1e-6);
    const onActor = camera3dPose("object-dive", 89, 90, 0, { orientation: "portrait", targetPos: [-2, 0, 1], handheld: 0 });
    expect(onActor.lookAt[0]).toBeCloseTo(-2);
  });

  test("speed lines and blur follow the plunge and are gone at the landing", () => {
    const sp = (p: number) => objectDiveTiming(p).speed;
    expect(screenSpeedLinesIntensity("object-dive", 0.02, 0, sp(0.02))).toBe(0);
    expect(Math.max(...[0.3, 0.35, 0.4, 0.45].map(p => screenSpeedLinesIntensity("object-dive", p, 0, sp(p))))).toBeGreaterThan(0.1);
    expect(screenDiveBlurPx("object-dive", 0.9, sp(0.9))).toBe(0);
    expect(screenDiveBlurPx("object-dive", 0.02, sp(0.02))).toBe(0);
  });

  test("a cut can name its own dressing item; otherwise it inherits the scene's object", () => {
    const s3 = Scene3dSchema.parse({
      camera: "dolly-in", focusSetPiece: "chest",
      shots: [{ atPct: 0.4, camera: "object-dive", focusDressing: 2 }, { atPct: 0.8, camera: "object-dive" }],
    });
    expect(activeShot(s3, 0.5)).toMatchObject({ camera: "object-dive", focusDressing: 2, focusSetPiece: undefined });
    expect(activeShot(s3, 0.9)).toMatchObject({ focusSetPiece: "chest" });
  });
});
