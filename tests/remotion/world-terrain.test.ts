import { expect, test } from "vitest";
import { groundAt, rockTop } from "../../remotion/lib/world/terrain.js";
import { RIVER } from "./world-fixture.js";

const pit = (amount: number, depth = 2) => ({ x: 0, z: 0, radius: 3, depth, amount });

test("the bank is at 0 and the bed at the river's depth", () => {
  expect(groundAt(RIVER, [], 9, 0)).toBeCloseTo(0);
  expect(groundAt(RIVER, [], -9, 0)).toBeCloseTo(0);
  expect(groundAt(RIVER, [], 0, 0)).toBeCloseTo(-3);
});
test("a half-dug hole is half as deep", () => {
  expect(groundAt(RIVER, [pit(0.5)], 0, 0)).toBeCloseTo(-4);
  expect(groundAt(RIVER, [pit(1)], 0, 0)).toBeCloseTo(-5);
  expect(groundAt(RIVER, [pit(1)], 3.1, 0)).toBeCloseTo(-3);
});
test("no hole goes into the rock", () => {
  expect(groundAt(RIVER, [pit(1, 50)], 0, 0)).toBe(rockTop(RIVER));
});
