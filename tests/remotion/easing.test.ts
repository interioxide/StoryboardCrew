import { test, expect } from "vitest";
import {
  anticipateThenMove,
  arcPoint,
  counterUp,
  drawOnArrow,
  drawOnCircle,
  evaluateEasing,
  highlightSweep,
  popIn,
  slideInBlur,
  squashStretch,
  stampSlam,
  typewriter,
} from "../../remotion/lib/easing.js";

test("evaluateEasing bans linear unless flagged mechanical and curves reach 0..1", () => {
  expect(() => evaluateEasing("linear", 0.5)).toThrow(/banned/i);
  expect(evaluateEasing("linear", 0.5, { mechanical: true })).toBe(0.5);
  for (const name of ["ease_in", "ease_out", "ease_in_out", "back", "elastic", "bounce"] as const) {
    expect(evaluateEasing(name, 0)).toBeCloseTo(0, 2);
    expect(evaluateEasing(name, 1)).toBeCloseTo(1, 2);
  }
});

test("squashStretch strictly preserves volume (scaleX * scaleY === 1)", () => {
  for (const t of [0, 0.1, 0.25, 0.5, 0.75, 1]) {
    const { scaleX, scaleY } = squashStretch(t);
    expect(scaleX * scaleY).toBeCloseTo(1, 5);
  }
});

test("motion presets and arc trajectories produce expected animation shapes", () => {
  expect(anticipateThenMove(0.1, 100)).toBeLessThan(0); // anticipates backward first
  expect(anticipateThenMove(1, 100)).toBeCloseTo(100, 1);

  const mid = arcPoint([0, 0], [100, 0], 0.5, -50);
  expect(mid.x).toBeCloseTo(50, 1);
  expect(mid.y).toBeCloseTo(-50, 1);

  expect(popIn(0.7).scale).toBeCloseTo(1.1, 2);
  expect(popIn(1).scale).toBeCloseTo(1.0, 2);
  expect(slideInBlur(0, 200).blurPx).toBeGreaterThan(5);
  expect(slideInBlur(1, 200).translateX).toBeCloseTo(0, 2);
  expect(stampSlam(0).scale).toBeCloseTo(2.0, 2);
  expect(typewriter("Rome", 0.5)).toBe("Ro");
  expect(highlightSweep(1)).toBeCloseTo(1, 2);
  expect(counterUp(0, 50000, 1)).toBe(50000);
  expect(drawOnArrow(300, 1)).toBeCloseTo(0, 2);
  expect(drawOnCircle(200, 0)).toBeCloseTo(200, 2);
});
