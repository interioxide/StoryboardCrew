import { test, expect } from "vitest";
import { billboardYaw } from "../../remotion/lib/actor3d.js";

test("billboardYaw rotates only horizontally toward the camera and stays finite directly beneath crane shots", () => {
  expect(billboardYaw([0, 3, 10], [0, 0, 0])).toBeCloseTo(0, 5);
  expect(billboardYaw([10, 3, 0], [0, 0, 0])).toBeCloseTo(Math.PI / 2, 5);
  expect(billboardYaw([-10, 3, 0], [0, 0, 0])).toBeCloseTo(-Math.PI / 2, 5);
  // Camera directly overhead (crane shot): returns 0 with no NaN
  expect(billboardYaw([0, 15, 0], [0, 0, 0])).toBe(0);
});
