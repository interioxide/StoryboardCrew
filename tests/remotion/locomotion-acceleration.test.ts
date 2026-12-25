import { expect, test } from "vitest";
import {
  evaluateActor3d,
  LOCOMOTION_PROFILE,
  pointToPointEase,
  trapezoidalDisplacement,
} from "../../remotion/lib/actor3d.js";
import { CharacterSpecSchema, type ActorAction } from "../../src/script/scriptJson.js";

test("trapezoidalDisplacement accelerates smoothly from rest, cruises, and decelerates cleanly", () => {
  const t0 = trapezoidalDisplacement(0, 3.0, 2.0, 0.5, 0.5);
  const tEarly = trapezoidalDisplacement(0.25, 3.0, 2.0, 0.5, 0.5);
  const tMid = trapezoidalDisplacement(1.5, 3.0, 2.0, 0.5, 0.5);
  const tEnd = trapezoidalDisplacement(3.0, 3.0, 2.0, 0.5, 0.5);

  expect(t0.distance).toBe(0);
  expect(t0.speed).toBe(0);
  expect(tEarly.speed).toBeCloseTo(1.0, 3);
  expect(tMid.speed).toBeCloseTo(2.0, 3);
  expect(tEnd.speed).toBeCloseTo(0, 3);
  expect(tEnd.distance).toBeGreaterThan(4.5);
  // Out-of-order determinism
  expect(trapezoidalDisplacement(1.5, 3.0, 2.0, 0.5, 0.5)).toEqual(tMid);
});

test("pointToPointEase starts at 0, reaches 1, and accelerates/decelerates smoothly", () => {
  expect(pointToPointEase(0).progress).toBe(0);
  expect(pointToPointEase(0).speedRatio).toBe(0);
  expect(pointToPointEase(0.5).progress).toBeCloseTo(0.5, 3);
  expect(pointToPointEase(0.5).speedRatio).toBeCloseTo(1, 3);
  expect(pointToPointEase(1).progress).toBe(1);
  expect(pointToPointEase(1).speedRatio).toBe(0);
});

test("every moving 2D action physically translates from Point A without staying frozen in place", () => {
  const movingActions = Object.keys(LOCOMOTION_PROFILE) as ActorAction[];
  expect(movingActions.length).toBeGreaterThanOrEqual(10);

  for (const action of movingActions) {
    const spec = CharacterSpecSchema.parse({
      id: `a_${action}`,
      role: "soldier",
      action,
      x: -4,
      z: 0,
      facing: "right",
    });
    const f0 = evaluateActor3d(spec, 0, 91, 30);
    const fEarly = evaluateActor3d(spec, 6, 91, 30);
    const fMid = evaluateActor3d(spec, 45, 91, 30);
    const fEnd = evaluateActor3d(spec, 90, 91, 30);

    expect(f0.x, `${action} start`).toBeCloseTo(-4, 3);
    expect(fEnd.x, `${action} moved right`).toBeGreaterThan(-4 + 1.5);
    // Acceleration: displacement in first 6 frames is smaller than displacement over 6 mid frames
    const earlyStep = fEarly.x - f0.x;
    const midStep = evaluateActor3d(spec, 51, 91, 30).x - fMid.x;
    expect(midStep, `${action} accelerates`).toBeGreaterThan(earlyStep);
  }
});

test("moveTo shorthand accelerates smoothly from Point A to exact Point B", () => {
  const spec = CharacterSpecSchema.parse({
    id: "runner",
    role: "soldier",
    action: "charge",
    x: -18,
    z: 2,
    moveTo: [14, -4],
  });
  const f0 = evaluateActor3d(spec, 0, 91, 30);
  const fMid = evaluateActor3d(spec, 45, 91, 30);
  const fEnd = evaluateActor3d(spec, 90, 91, 30);

  expect(f0.x).toBeCloseTo(-18, 3);
  expect(f0.z).toBeCloseTo(2, 3);
  expect(fMid.x).toBeCloseTo(-2, 1);
  expect(fEnd.x).toBeCloseTo(14, 3);
  expect(fEnd.z).toBeCloseTo(-4, 3);
  expect(evaluateActor3d(spec, 45, 91, 30)).toEqual(fMid);
});
