import { expect, test } from "vitest";
import {
  evaluateActorPose,
  headHeight,
  headPoint,
  isLyingAction,
  isSideViewAction,
  LYING_BODY_RADIUS,
  LYING_CENTER_Y,
  LYING_HEAD_DX,
  lyingAmount,
  lyingBodyLayout,
  resolveCharacterProfileLayout,
  type Actor3dState,
} from "../../remotion/lib/actor3d.js";
import { collectSceneObstacles, resolveCharacterObstacles } from "../../remotion/lib/obstacles3d.js";
import { DRESSING_FOOTPRINT, WALL_DRESSING } from "../../remotion/lib/dressing.js";

function makeLyingState(overrides: Partial<Actor3dState> = {}): Actor3dState {
  return {
    x: 0,
    y: 0,
    z: 0,
    facing: "right",
    turn: 1,
    action: "lying",
    prevAction: "lying",
    actionBlend: 1,
    bodyBlend: 1,
    headBlend: 1,
    actionT: 1,
    actionElapsedSec: 2,
    expression: "sad",
    prevExpression: "sad",
    expressionBlend: 1,
    fx: undefined,
    moveMode: "stand",
    stridePhase: 0,
    ...overrides,
  };
}

test("isLyingAction and lyingAmount distinguish lying/sleeping and blend smoothly", () => {
  expect(isLyingAction("lying")).toBe(true);
  expect(isLyingAction("sleeping")).toBe(true);
  expect(isLyingAction("carried")).toBe(false);
  expect(isLyingAction("standing")).toBe(false);

  expect(lyingAmount(makeLyingState({ action: "lying", prevAction: "lying", bodyBlend: 1 }))).toBe(1);
  expect(lyingAmount(makeLyingState({ action: "lying", prevAction: "standing", bodyBlend: 0 }))).toBe(0);
  expect(lyingAmount(makeLyingState({ action: "lying", prevAction: "standing", bodyBlend: 0.5 }))).toBeCloseTo(0.5);
  expect(lyingAmount(makeLyingState({ action: "standing", prevAction: "lying", bodyBlend: 0.25 }))).toBeCloseTo(0.75);
});

test("lyingBodyLayout centers body across heights, mirrors facing cleanly, and elevates on bed surfaces", () => {
  for (const h of [0.72, 0.88, 1.0, 1.14]) {
    const r = lyingBodyLayout({ facing: "right", bodyHeight: h, surfaceY: 0.9, lying: 1 });
    const l = lyingBodyLayout({ facing: "left", bodyHeight: h, surfaceY: 0.9, lying: 1 });

    expect(r.rotZ).toBeCloseTo(Math.PI / 2);
    expect(l.rotZ).toBeCloseTo(Math.PI / 2);
    expect(r.mirrorX).toBe(1);
    expect(l.mirrorX).toBe(-1);

    // Midpoint (y = LYING_CENTER_Y) maps to world x = 0 for both facings
    const centerWorldR = r.mirrorX * (r.offsetX - LYING_CENTER_Y) * h;
    const centerWorldL = l.mirrorX * (l.offsetX - LYING_CENTER_Y) * h;
    expect(centerWorldR).toBeCloseTo(0);
    expect(centerWorldL).toBeCloseTo(0);

    // Head (y = 2.5) sits at -headDx for right and +headDx for left, with face normal (+X local) pointing +Y (upward)
    expect(r.headDx).toBeCloseTo(-LYING_HEAD_DX * h);
    expect(l.headDx).toBeCloseTo(LYING_HEAD_DX * h);
    expect(r.poseY).toBeCloseTo(0.9 + LYING_BODY_RADIUS);
    expect(r.shadowY).toBeCloseTo(0.9 + 0.012);
    expect(r.shadowScaleX).toBeGreaterThan(r.shadowScaleZ * 2);
  }
});

test("living lying character breathes with relaxed bent legs; dead lying character is completely still", () => {
  const living1 = evaluateActorPose(makeLyingState({ expression: "sad" }), 0.2, false);
  const living2 = evaluateActorPose(makeLyingState({ expression: "sad" }), 1.4, false);
  expect(living1.breathScaleY).not.toBeCloseTo(living2.breathScaleY, 4);
  expect(living1.kneeRRot).toBeLessThan(-0.2); // relaxed knee bend, not rigid plank
  expect(living1.elbowLRot).toBeGreaterThan(0.3);

  const dead1 = evaluateActorPose(makeLyingState({ expression: "dead", prevExpression: "dead" }), 0.2, false);
  const dead2 = evaluateActorPose(makeLyingState({ expression: "dead", prevExpression: "dead" }), 1.4, false);
  expect(dead1.breathScaleY).toBe(1);
  expect(dead2.breathScaleY).toBe(1);
  expect(dead1.bodyOffsetY).toBeCloseTo(dead2.bodyOffsetY, 6);
  expect(dead1.armLRot).toBeCloseTo(dead2.armLRot, 6);
  expect(dead1.legLRot).toBeCloseTo(dead2.legLRot, 6);
  expect(dead1.headTiltZ).toBeCloseTo(dead2.headTiltZ, 6);
});

test("headHeight and headPoint track bed surface elevation and facing direction", () => {
  expect(headHeight({}, { y: 0, action: "lying" }, 0.9)).toBeCloseTo(0.9 + LYING_BODY_RADIUS);
  // Explicit spec.y overrides automatic bed surfaceY
  expect(headHeight({ y: 0.5 }, { y: 0, action: "lying" }, 0.9)).toBeCloseTo(0.5 + LYING_BODY_RADIUS);

  const right = headPoint({}, { x: 1, y: 0, z: 2, action: "lying", facing: "right" }, 0.9);
  const left = headPoint({}, { x: 1, y: 0, z: 2, action: "lying", facing: "left" }, 0.9);
  expect(right[0]).toBeCloseTo(1 - LYING_HEAD_DX);
  expect(left[0]).toBeCloseTo(1 + LYING_HEAD_DX);
  expect(right[1]).toBeCloseTo(0.9 + LYING_BODY_RADIUS);
  expect(left[1]).toBeCloseTo(0.9 + LYING_BODY_RADIUS);
});

test("resolveCharacterObstacles keeps lying/sleeping characters on a bed while pushing standing characters out", () => {
  const obstacles = collectSceneObstacles(
    { lighting: "day", camera: "static", props: [], setPieces: [], dressing: [{ kind: "bed", pos: [0, 0, -1] }] },
    0,
    DRESSING_FOOTPRINT,
    WALL_DRESSING,
  );
  const resolved = resolveCharacterObstacles(
    [
      { x: 0, y: 0, z: -1, action: "lying" },
      { x: 0, y: 0, z: -1, action: "sleeping" },
      { x: 0, y: 0, z: -1, action: "idle" },
    ],
    obstacles,
  );
  // Lying and sleeping characters remain centered on the bed
  expect(resolved[0]!.x).toBeCloseTo(0);
  expect(resolved[0]!.z).toBeCloseTo(-1);
  expect(resolved[1]!.x).toBeCloseTo(0);
  expect(resolved[1]!.z).toBeCloseTo(-1);
  // Standing character is pushed outside the bed footprint
  const standingDist = Math.hypot(resolved[2]!.x, resolved[2]!.z + 1);
  expect(standingDist).toBeGreaterThan(1.5);
});

test("lying and sleeping use full side profile with both arms resting above the mattress", () => {
  for (const act of ["lying", "sleeping"] as const) {
    expect(isSideViewAction(act)).toBe(true);
    const layout = resolveCharacterProfileLayout("right", "stand", act);
    expect(layout.isSide).toBe(true);
    expect(layout.leftArmZ).toBeGreaterThan(0);
    expect(layout.rightArmZ).toBeGreaterThan(0);

    const pose = evaluateActorPose(makeLyingState({ action: act, prevAction: act }), 0.5, false);
    // +X local maps to +Y (upward off the bed) under +π/2 rotZ, so positive arm angles keep arms on/above the body.
    expect(pose.armLRot).toBeGreaterThan(0);
    expect(pose.armRRot).toBeGreaterThan(0);
  }
});
