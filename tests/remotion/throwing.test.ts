import { describe, expect, test } from "vitest";
import { THROW_CYCLE_SEC, THROW_RELEASE, throwArc, throwObjects, throwPose } from "../../remotion/lib/throwing.js";
import { santaHatLayers } from "../../remotion/lib/santaHatShapes.js";

describe("throwing", () => {
  test("the object is held, then flies, then lands, and a new one is taken up", () => {
    const release = THROW_RELEASE * THROW_CYCLE_SEC;
    expect(throwObjects(release - 0.05).map(o => o.kind)).toEqual(["held"]);
    expect(throwObjects(release + 0.3).map(o => o.kind)).toEqual(["flying"]);
    expect(throwObjects(release + 0.81).map(o => o.kind)).toEqual(["landed"]);
    expect(throwObjects(THROW_CYCLE_SEC + 0.1).map(o => o.kind)).toEqual(["held", "landed"]);
  });

  test("the hand cocks beside the head, then the arm straightens forward without a jump", () => {
    const cocked = throwPose(0.34 * THROW_CYCLE_SEC);
    expect(cocked.armR + cocked.elbowR).toBeGreaterThan(Math.PI);
    expect(Math.abs(throwPose(0.52 * THROW_CYCLE_SEC).elbowR)).toBeLessThan(0.1);
    for (let t = 0; t < THROW_CYCLE_SEC * 2; t += 1 / 30) {
      expect(Math.abs(throwPose(t + 1 / 30).armR - throwPose(t).armR)).toBeLessThan(1.1);
    }
  });

  test("the flight rises above the straight line and ends on the spot", () => {
    expect(throwArc([0, 1], [2, 0], 0.5, 0.5)[1]).toBeGreaterThan(0.5);
    expect(throwArc([0, 1], [2, 0], 1, 0.5)).toEqual([2, 0]);
  });
});

test("the santa hat's tip flops to the back of the head in the side view", () => {
  const tipX = (view: "front" | "side") => santaHatLayers(view).at(-2)!.pts[0]![0];
  expect(tipX("front")).toBeGreaterThan(0.4);
  expect(tipX("side")).toBeLessThan(-0.4);
});
