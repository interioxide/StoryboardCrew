import { test, expect } from "vitest";
import { hoseLimbPoints } from "../../remotion/lib/hoseLimb.js";
import { evaluateActor3d, evaluateActorPose } from "../../remotion/lib/actor3d.js";
import type { CharacterSpec } from "../../src/script/scriptJson.js";

test("a straight hose limb is collinear and ends exactly at the forward-kinematics hand point", () => {
  const pts = hoseLimbPoints([0.4, 0.8], 0, 0, 0.34, 0.38);
  expect(pts).toHaveLength(13);
  const last = pts.at(-1)!;
  expect(last[0]).toBeCloseTo(0.4, 6);
  expect(last[1]).toBeCloseTo(0.8 - 0.34 - 0.38, 6);
  for (const [x] of pts) expect(x).toBeCloseTo(0.4, 6);
});

test("a bent elbow curves the limb away from the straight chord", () => {
  const pts = hoseLimbPoints([0, 0], 0, 1.2, 0.34, 0.38);
  const a = pts[0]!;
  const b = pts.at(-1)!;
  const m = pts[6]!;
  // distance from midpoint to chord a-b
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const dist = Math.abs(dy * (m[0] - a[0]) - dx * (m[1] - a[1])) / Math.hypot(dx, dy);
  expect(dist).toBeGreaterThan(0.02);
  expect(pts[0]).toEqual([0, 0]);
});

test("sneaking bends the whole body along a line of action", () => {
  const spec: CharacterSpec = { role: "citizen", expression: "neutral", action: "sneak", prop: "none", position: "center" };
  const pose = evaluateActorPose(evaluateActor3d(spec, 10, 90, 30), 0.3, false);
  expect(pose.lineOfAction).toBeGreaterThan(0.2);
  const stand = evaluateActorPose(evaluateActor3d({ ...spec, action: "standing" }, 10, 90, 30), 0.3, false);
  expect(stand.lineOfAction).toBe(0);
});

test("ribbon geometries are cached per pose and evicted ones are disposed", async () => {
  const { ribbonGeometry, RIBBON_CACHE_MAX } = await import("../../remotion/three/ribbonCache.js");
  const square = (): [number, number][] => [[0, 0], [1, 0], [1, 1], [0, 1]];
  const g1 = ribbonGeometry("a", square);
  let built = 0;
  expect(ribbonGeometry("a", () => { built++; return square(); })).toBe(g1);
  expect(built).toBe(0);
  let disposed = false;
  g1.addEventListener("dispose", () => { disposed = true; });
  for (let i = 0; i < RIBBON_CACHE_MAX + 5; i++) ribbonGeometry(`k${i}`, square);
  expect(disposed).toBe(true);
});

test("ribbonStripGeometry builds valid non-Earcut triangles even on extreme sharp elbow bends", async () => {
  const { ribbonStripGeometry } = await import("../../remotion/three/ribbonCache.js");
  // Extreme 175-degree elbow fold (e.g. facepalm / arms_crossed) where polygon offset self-intersects
  const geo = ribbonStripGeometry("sharp-fold", () => hoseLimbPoints([0, 0], 0.4, 3.05, 0.34, 0.38), 0.224);
  const pos = geo.getAttribute("position");
  expect(pos.count).toBeGreaterThan(60);
  for (let i = 0; i < pos.count; i++) {
    expect(Number.isFinite(pos.getX(i))).toBe(true);
    expect(Number.isFinite(pos.getY(i))).toBe(true);
    expect(pos.getZ(i)).toBe(0);
  }
  expect(ribbonStripGeometry("sharp-fold", () => [], 0.224)).toBe(geo);
});
