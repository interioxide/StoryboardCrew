import { expect, test } from "vitest";
import { vanishScale } from "../../remotion/lib/actor3d.js";

test("a character shrinks out of sight just before hideAtPct and stays gone", () => {
  expect(vanishScale(undefined, 90, 100, 30)).toBe(1);
  expect(vanishScale(0.6, 40, 100, 30)).toBe(1);
  expect(vanishScale(0.6, 55, 100, 30)).toBeCloseTo(5 / 9);
  expect(vanishScale(0.6, 60, 100, 30)).toBe(0);
  expect(vanishScale(0.6, 90, 100, 30)).toBe(0);
});
