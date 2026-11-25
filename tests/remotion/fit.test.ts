import { test, expect } from "vitest";
import { fitFontSize } from "../../remotion/lib/fit.js";

test("fitFontSize shrinks to min then wraps", () => {
  const m = (size: number) => size * 20;
  expect(fitFontSize(m, 2000, 140, 60)).toEqual({ size: 100, wrap: false });
  expect(fitFontSize(m, 5000, 140, 60)).toEqual({ size: 140, wrap: false });
  expect(fitFontSize(m, 1000, 140, 60)).toEqual({ size: 60, wrap: true });
});
