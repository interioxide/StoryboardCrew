import { expect, test } from "vitest";
import { feetAt, standAt, stepCount, walkEase, type Line } from "../../remotion/lib/world/gait.js";

const H = 1.75;
const LINES: [string, Line][] = [["right", { from: [0, 0], to: [7, 0] }], ["left", { from: [3, 1], to: [-4, 1] }], ["slanting", { from: [0, 0], to: [3, -4] }], ["one step", { from: [0, 0], to: [0.5, 0] }]];

test.each(LINES)("walking %s, the foot that carries stays put and one is always down", (_, line) => {
  const far = Math.hypot(line.to[0] - line.from[0], line.to[1] - line.from[1]);
  const start = standAt(line.from[0], line.from[1], Math.atan2(line.from[1] - line.to[1], line.to[0] - line.from[0]), H);
  let before = feetAt(start, line, 0, H);
  const landings = [0, 0];
  for (let d = 0.005; d <= far; d += 0.005) {
    const now = feetAt(start, line, d, H);
    expect(now.some(f => f.lift < 0.001), `at ${d}`).toBe(true);
    now.forEach((f, i) => {
      const b = before[i]!;
      if (f.lift < 0.0002 && b.lift < 0.0002) expect(Math.hypot(f.x - b.x, f.z - b.z)).toBeLessThan(0.001);
      if (f.lift < 0.0005 && b.lift >= 0.0005) landings[i]!++;
      expect(Math.hypot(f.x - b.x, f.z - b.z)).toBeLessThan(0.05);
    });
    before = now;
  }
  const end = feetAt(start, line, far, H);
  end.forEach(f => expect(f.lift).toBeCloseTo(0, 3));
  expect((end[0].x + end[1].x) / 2).toBeCloseTo(line.to[0], 3);
  expect((end[0].z + end[1].z) / 2).toBeCloseTo(line.to[1], 3);
  expect(landings[0]! + landings[1]!).toBeGreaterThanOrEqual(stepCount(far, H));
});
test("a walk starts and ends at rest and covers the whole way", () => {
  for (const s of [0.3, 1, 4]) {
    expect(walkEase(0, s)).toBe(0);
    expect(walkEase(1, s)).toBe(1);
    let last = 0;
    for (let p = 0; p <= 1; p += 0.01) { const now = walkEase(p, s); expect(now).toBeGreaterThanOrEqual(last); expect(now - last).toBeLessThan(0.021); last = now; }
  }
});
