import { test, expect } from "vitest";
import { hoseLimbPoints, ribbonOutline, sampleRibbonHalfWidth } from "../../remotion/lib/hoseLimb.js";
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

test("tapered ribbonOutline and ribbonStripGeometry narrow from proximal root to distal end", async () => {
  expect(sampleRibbonHalfWidth(0.14, 0.25)).toBeCloseTo(0.07, 6);
  expect(sampleRibbonHalfWidth([0.18, 0.14, 0.1], 0)).toBeCloseTo(0.09, 6);
  expect(sampleRibbonHalfWidth([0.18, 0.14, 0.1], 0.5)).toBeCloseTo(0.07, 6);
  expect(sampleRibbonHalfWidth([0.18, 0.14, 0.1], 1)).toBeCloseTo(0.05, 6);

  const pts = hoseLimbPoints([0, 0.8], 0, 0, 0.34, 0.38, 8);
  const poly = ribbonOutline(pts, [0.18, 0.14, 0.1]);
  // Root span is ~0.18 while distal end span is ~0.10
  const maxSpan = Math.max(...poly.map(([x]) => x)) - Math.min(...poly.map(([x]) => x));
  expect(maxSpan).toBeCloseTo(0.18, 4);
  const distalXs = poly.filter(([, y]) => y < 0.15).map(([x]) => x);
  expect(Math.max(...distalXs) - Math.min(...distalXs)).toBeCloseTo(0.1, 2);

  const { ribbonStripGeometry } = await import("../../remotion/three/ribbonCache.js");
  const geo = ribbonStripGeometry("tapered-arm", () => pts, [0.18, 0.14, 0.1]);
  const pos = geo.getAttribute("position");
  expect(pos.count).toBeGreaterThan(40);
  // First quad root left-right span (vertices 0 and 1) is wider than distal quad span
  const rootWidth = Math.abs(pos.getX(0) - pos.getX(1));
  expect(rootWidth).toBeCloseTo(0.18, 4);
});

test("ribbonStripGeometry flat distalCap terminates cleanly at the wrist without a protruding round disk", async () => {
  const { ribbonStripGeometry } = await import("../../remotion/three/ribbonCache.js");
  const pts = hoseLimbPoints([0, 0.8], 0, 0, 0.34, 0.38, 8);
  const wristY = pts.at(-1)![1]; // 0.08
  const roundGeo = ribbonStripGeometry("cap-round-test", () => pts, [0.16, 0.13, 0.1], 8, "round");
  const flatGeo = ribbonStripGeometry("cap-flat-test", () => pts, [0.16, 0.13, 0.1], 8, "flat");
  const minY = (geo: typeof roundGeo) => {
    const p = geo.getAttribute("position");
    let m = Infinity;
    for (let i = 0; i < p.count; i++) m = Math.min(m, p.getY(i));
    return m;
  };
  // Round cap protrudes past wristY by endW/2 (0.05); flat cap stops cleanly at wristY.
  expect(minY(roundGeo)).toBeLessThan(wristY - 0.04);
  expect(minY(flatGeo)).toBeCloseTo(wristY, 5);
  expect(flatGeo.getAttribute("position").count).toBeLessThan(roundGeo.getAttribute("position").count);
});
