import { test, expect } from "vitest";
import { fitFontSize } from "../../remotion/lib/fit.js";

test("fitFontSize shrinks to min then wraps", () => {
  const m = (size: number) => size * 20;
  expect(fitFontSize(m, 2000, 140, 60)).toEqual({ size: 100, wrap: false });
  expect(fitFontSize(m, 5000, 140, 60)).toEqual({ size: 140, wrap: false });
  expect(fitFontSize(m, 1000, 140, 60)).toEqual({ size: 60, wrap: true });
});

// --- final review I2: a stack of wrapped items shares one size that fits the height
import { fitStack } from "../../remotion/lib/fit.js";
test("fitStack picks one size so all items fit the height", () => {
  // each item is 30 "chars" wide per px of size → wraps at large sizes
  const items = [1, 2, 3, 4].map(() => (size: number) => size * 30);
  const size = fitStack(items, { width: 700, maxHeight: 660, maxSize: 70, minSize: 30, lineHeight: 1.08, itemExtra: 60, gap: 36 });
  const lines = Math.ceil((size * 30) / 700);
  expect(4 * (lines * size * 1.08 + 60) + 3 * 36).toBeLessThanOrEqual(660);
  expect(size).toBeGreaterThan(30);
});
test("fitStack keeps the max size when everything fits", () => {
  expect(fitStack([(s: number) => s * 2], { width: 700, maxHeight: 660, maxSize: 70, minSize: 30, lineHeight: 1.08, itemExtra: 60, gap: 36 })).toBe(70);
});
