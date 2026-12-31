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

test("a hole has steep, uneven sides and never spreads past its radius", () => {
  const hole = { x: -20, z: 4, radius: 1, depth: 0.6, amount: 1 };
  const down = (r: number, turn: number) => groundAt(RIVER, [], -20 + r * Math.cos(turn), 4 + r * Math.sin(turn)) - groundAt(RIVER, [hole], -20 + r * Math.cos(turn), 4 + r * Math.sin(turn));
  const turns = Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2);
  for (const t of turns) { expect(down(0.55, t)).toBeCloseTo(0.6, 1); expect(down(1, t)).toBeCloseTo(0); }
  const half = turns.map(t => down(0.85, t));
  expect(Math.max(...half) - Math.min(...half)).toBeGreaterThan(0.1);
});

test("a pile of dug soil stands beside the hole", () => {
  const dug = { x: -20, z: 4, radius: 1, depth: 0.6, amount: 1, pile: { x: -20, z: 2.4 } };
  expect(groundAt(RIVER, [dug], -20, 2.4) - groundAt(RIVER, [], -20, 2.4)).toBeGreaterThan(0.3);
  expect(groundAt(RIVER, [{ ...dug, amount: 0 }], -20, 2.4)).toBeCloseTo(groundAt(RIVER, [], -20, 2.4));
});
