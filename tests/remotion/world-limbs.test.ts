import { expect, test } from "vitest";
import { reach3d, skeleton, STANDING } from "../../remotion/lib/world/limbs.js";
import type { P3 } from "../../remotion/lib/world/types.js";

const far = (a: P3, b: P3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const ROOT: P3 = [0.1, 1.4, 0.2];

test("a hand gets to anything within reach, with both bones at full length", () => {
  for (const target of [[0.4, 1.2, 0.3], [0.1, 1.0, 0.2], [-0.2, 1.6, 0.4], [0.3, 1.5, -0.1]] as P3[]) {
    const { mid, end } = reach3d(ROOT, target, 0.29, 0.27, [-1, 0, 0]);
    expect(far(end, target)).toBeLessThan(0.001);
    expect(far(ROOT, mid)).toBeCloseTo(0.29);
    expect(far(mid, end)).toBeCloseTo(0.27);
  }
});
test("a target too far away straightens the limb and never stretches it", () => {
  const { mid, end } = reach3d(ROOT, [3, 1.4, 0.2], 0.29, 0.27, [0, -1, 0]);
  expect(far(ROOT, mid) + far(mid, end)).toBeCloseTo(0.56);
  expect(end[0]).toBeGreaterThan(0.65);
  expect(end[1]).toBeCloseTo(1.4, 1);
});
test("the joint bends the way it is told to", () => {
  const down: P3 = [0.1, 0.95, 0.2];
  expect(reach3d(ROOT, down, 0.29, 0.27, [1, 0, 0]).mid[0]).toBeGreaterThan(ROOT[0] + 0.05);
  expect(reach3d(ROOT, down, 0.29, 0.27, [-1, 0, 0]).mid[0]).toBeLessThan(ROOT[0] - 0.05);
});
test("awkward targets still give real numbers", () => {
  for (const [target, pole] of [[ROOT, [1, 0, 0]], [[0.1, 1, 0.2], [0, -1, 0]], [[0.1, 1, 0.2], [0, 0, 0]]] as [P3, P3][]) {
    const { mid, end } = reach3d(ROOT, target, 0.29, 0.27, pole);
    expect([...mid, ...end].every(Number.isFinite)).toBe(true);
  }
});
test("standing, the feet are on the ground, knees face forward and the sides match", () => {
  const s = skeleton(STANDING);
  for (const leg of s.legs) {
    expect(leg.end[1]).toBeCloseTo(STANDING.feet[0][1], 2);
    expect(leg.mid[0]).toBeGreaterThan(leg.root[0]);
  }
  expect(s.arms[0].end[2]).toBeCloseTo(-s.arms[1].end[2]);
  expect(s.arms[0].mid[2]).toBeGreaterThan(0.15);
});
