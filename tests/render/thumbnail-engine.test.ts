import { expect, test } from "vitest";
import { thumbnailEngine } from "../../src/render/plan.js";
import { Scene3dSchema } from "../../src/script/scriptJson.js";

test("a thumbnail stops the engine where its scene really has it, without labels", () => {
  const scene = Scene3dSchema.parse({
    machine: { type: "four-stroke-engine", motion: { startDeg: 700, shownRpm: 3 }, labels: [{ part: "piston", text: "Piston" }] },
  });
  const m = thumbnailEngine(scene, 10).machine!;
  // 6.6 s at 18° a second, less the spin-up, from 20° before the top.
  expect(m.motion.shownRpm).toBe(0);
  expect(m.motion.startDeg).toBeCloseTo(93.4, 1);
  expect(m.labels).toEqual([]);
  const plain = Scene3dSchema.parse({});
  expect(thumbnailEngine(plain, 10)).toBe(plain);
});
