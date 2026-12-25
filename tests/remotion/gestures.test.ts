import { describe, expect, it } from "vitest";
import { evaluateActor3d, evaluateActorPose, type HandShape } from "../../remotion/lib/actor3d.js";
import {
  evaluateGestureOverlay,
  GESTURE_KINDS,
  GESTURE_REGISTRY,
  getGestureDef,
  MAX_FACE_PITCH_Y,
  MAX_FACE_YAW_X,
} from "../../remotion/lib/gestures.js";
import { HAND_STEPS, mixHands } from "../../remotion/lib/handPose.js";
import { carryOverCharacters, expandGroupReactions } from "../../src/script/carryOver.js";
import {
  ActorActionSchema,
  ActorReactionBeatSchema,
  CharacterGestureSchema,
  CharacterSpecSchema,
  GroupReactionSchema,
} from "../../src/script/scriptJson.js";

const ALL_HAND_SHAPES: HandShape[] = [
  "open",
  "point",
  "fist",
  "thumbs_up",
  "thumbs_down",
  "peace",
  "ok",
  "rock_on",
  "finger_gun",
  "pinch",
];

describe("character-body-gestures", () => {
  it("registers every gesture in both CharacterGestureSchema and ActorActionSchema", () => {
    expect(GESTURE_KINDS.length).toBeGreaterThanOrEqual(14);
    expect(CharacterGestureSchema.safeParse("none").success).toBe(true);
    for (const kind of GESTURE_KINDS) {
      expect(CharacterGestureSchema.safeParse(kind).success).toBe(true);
      expect(ActorActionSchema.safeParse(kind).success).toBe(true);
      expect(GESTURE_REGISTRY[kind]).toBeDefined();
    }
    expect(
      CharacterSpecSchema.safeParse({ role: "citizen", action: "sit_talk", gesture: "thumbs_up" }).success,
    ).toBe(true);
    expect(
      ActorReactionBeatSchema.safeParse({ atWord: 2, gesture: "peace_sign" }).success,
    ).toBe(true);
    expect(
      GroupReactionSchema.safeParse({ atWord: 1, who: "all", gesture: "nod" }).success,
    ).toBe(true);
  });

  it("evaluates every registered gesture deterministically with bounded facial parallax", () => {
    for (const kind of GESTURE_KINDS) {
      const a = evaluateGestureOverlay(kind, { tSec: 0.75, elapsedSec: 0.5, reachDir: 1, energy: 1 });
      const b = evaluateGestureOverlay(kind, { tSec: 0.75, elapsedSec: 0.5, reachDir: 1, energy: 1 });
      expect(a).toEqual(b);
      if (a.facePitchY !== undefined) {
        expect(Math.abs(a.facePitchY)).toBeLessThanOrEqual(MAX_FACE_PITCH_Y);
      }
      if (a.faceYawX !== undefined) {
        expect(Math.abs(a.faceYawX)).toBeLessThanOrEqual(MAX_FACE_YAW_X);
      }
    }
  });

  it("morphs smoothly across all 6 steps for every HandShape pair", () => {
    for (const from of ALL_HAND_SHAPES) {
      for (const to of ALL_HAND_SHAPES) {
        for (let step = 0; step <= HAND_STEPS; step++) {
          const mixed = mixHands(from, to, step);
          expect(mixed.fingers).toHaveLength(4);
          expect(Number.isFinite(mixed.thumb.x)).toBe(true);
          expect(Number.isFinite(mixed.palm.w)).toBe(true);
        }
      }
    }
  });

  it("drives vertical nod, horizontal head-shake, animated shrug, and both-hand gestures", () => {
    const baseSpec = CharacterSpecSchema.parse({ role: "citizen", action: "standing" });

    // Vertical nod
    const nodState = evaluateActor3d({ ...baseSpec, action: "nod" }, 12, 90, 30);
    const nodPose = evaluateActorPose(nodState, 0.4, false);
    expect(nodPose.headDy).toBeLessThan(0);
    expect(nodPose.facePitchY).toBeLessThan(0);

    // Horizontal head_shake
    const shakeState = evaluateActor3d({ ...baseSpec, action: "head_shake" }, 9, 90, 30);
    const shakePose = evaluateActorPose(shakeState, 0.3, false);
    expect(Math.abs(shakePose.headShakeX)).toBeGreaterThan(0.01);
    expect(Math.abs(shakePose.faceYawX)).toBeGreaterThan(0.01);

    // Animated shrug
    const shrugState = evaluateActor3d({ ...baseSpec, action: "shrug" }, 15, 90, 30);
    const shrugPose = evaluateActorPose(shrugState, 0.5, false);
    expect(shrugPose.shoulderLift).toBeGreaterThan(0.04);

    // Two-handed gestures assign both hands
    for (const [action, expectedHand] of [
      ["double_thumbs_up", "thumbs_up"],
      ["finger_guns", "finger_gun"],
      ["air_quotes", "pinch"],
    ] as const) {
      const st = evaluateActor3d({ ...baseSpec, action }, 15, 90, 30);
      const pose = evaluateActorPose(st, 0.5, false);
      expect(pose.handL.shape).toBe(expectedHand);
      expect(pose.handRState.shape).toBe(expectedHand);
      expect(getGestureDef(action).layer).toBe("two-arm");
    }
  });

  it("layers composable gesture overlays onto seated postures without breaking legs", () => {
    const sitIdle = CharacterSpecSchema.parse({ role: "worker", action: "sit_talk" });
    const baseState = evaluateActor3d(sitIdle, 15, 90, 30);
    const basePose = evaluateActorPose(baseState, 0.5, false);

    // Head gesture leaves arms and seated legs untouched
    const nodSeated = evaluateActor3d({ ...sitIdle, gesture: "nod" }, 15, 90, 30);
    const nodSeatedPose = evaluateActorPose(nodSeated, 0.5, false);
    expect(nodSeatedPose.armLRot).toBeCloseTo(basePose.armLRot, 4);
    expect(nodSeatedPose.armRRot).toBeCloseTo(basePose.armRRot, 4);
    expect(nodSeatedPose.legLRot).toBeCloseTo(basePose.legLRot, 4);
    expect(nodSeatedPose.headDy).toBeLessThan(0);

    // One-arm gesture keeps seated legs and left arm intact while raising right hand
    const peaceSeated = evaluateActor3d({ ...sitIdle, gesture: "peace_sign" }, 15, 90, 30);
    const peaceSeatedPose = evaluateActorPose(peaceSeated, 0.5, false);
    expect(peaceSeatedPose.legLRot).toBeCloseTo(basePose.legLRot, 4);
    expect(peaceSeatedPose.armLRot).toBeCloseTo(basePose.armLRot, 4);
    expect(peaceSeatedPose.handRState.shape).toBe("peace");
  });

  it("propagates gesture through expandGroupReactions and carryOverCharacters", () => {
    const chars = [CharacterSpecSchema.parse({ id: "a", role: "citizen", action: "sit_idle" })];
    const expanded = expandGroupReactions(chars, [{ atWord: 2, who: "all", gesture: "ok_sign" }]);
    expect(expanded[0]?.reactions?.[0]?.gesture).toBe("ok_sign");

    const carried = carryOverCharacters([
      {
        characters: [{ ...chars[0]!, gesture: "thumbs_up" }],
        durationSec: 2,
      },
      {
        characters: [CharacterSpecSchema.parse({ id: "a", role: "citizen", continues: true })],
        durationSec: 2,
      },
    ]);
    expect(carried[1]?.[0]?.carry?.gesture).toBe("thumbs_up");
  });
});
