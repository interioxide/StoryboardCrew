import { test, expect } from "vitest";
import { collectJumpDustVfx } from "../../remotion/lib/jumpDust.js";
import { billboardYaw, contextualToolTipDir, evaluateActor3d, evaluateActorPose, evaluateHandState, heldPropGripTransform, isSeatedAction, isSideViewAction, resolveCharacterProfileLayout, shouldCharacterLipSync } from "../../remotion/lib/actor3d.js";
import type { CharacterSpec } from "../../src/script/scriptJson.js";

test("billboardYaw rotates only horizontally toward the camera and stays finite directly beneath crane shots", () => {
  expect(billboardYaw([0, 3, 10], [0, 0, 0])).toBeCloseTo(0, 5);
  expect(billboardYaw([10, 3, 0], [0, 0, 0])).toBeCloseTo(Math.PI / 2, 5);
  expect(billboardYaw([-10, 3, 0], [0, 0, 0])).toBeCloseTo(-Math.PI / 2, 5);
  // Camera directly overhead (crane shot): returns 0 with no NaN
  expect(billboardYaw([0, 15, 0], [0, 0, 0])).toBe(0);
});

test("shouldCharacterLipSync disables character lip-sync project-wide across all roles", () => {
  expect(shouldCharacterLipSync({ role: "citizen" })).toBe(false);
  expect(shouldCharacterLipSync({ role: "executive" })).toBe(false);
  expect(shouldCharacterLipSync({ role: "narrator" })).toBe(false);
  expect(shouldCharacterLipSync({ role: "executive", speaking: true })).toBe(false);
  expect(shouldCharacterLipSync({ role: "narrator", speaking: true })).toBe(false);
  expect(shouldCharacterLipSync({ role: "narrator", speaking: false })).toBe(false);
});

test("evaluateActorPose produces distinct grounded story-driven poses and closed mouth when not speaking", () => {
  const base: CharacterSpec = {
    role: "citizen",
    expression: "neutral",
    action: "standing",
    prop: "none",
    position: "center",
  };

  const standState = evaluateActor3d(base, 30, 90, 30);
  const standSilent = evaluateActorPose(standState, 1.0, false);
  expect(standSilent.mouthOpen).toBe(false);

  const standTalking = evaluateActorPose(standState, 1.0, true, "D");
  expect(standTalking.mouthOpen).toBe(true);
  expect(standTalking.mouthHeight).toBeGreaterThan(standSilent.mouthHeight);

  const crossed = evaluateActorPose(evaluateActor3d({ ...base, action: "arms_crossed" }, 30, 90, 30), 1.0, false);
  const facepalm = evaluateActorPose(evaluateActor3d({ ...base, action: "facepalm" }, 30, 90, 30), 1.0, false);
  const sneak = evaluateActorPose(evaluateActor3d({ ...base, action: "sneak" }, 30, 90, 30), 1.0, false);

  expect(crossed.armLRot + crossed.elbowLRot).toBeGreaterThan(1.0);
  expect(facepalm.armRRot + facepalm.elbowRRot).toBeGreaterThan(2.5);
  expect(facepalm.elbowRRot).toBeGreaterThan(1.5);
  expect(facepalm.headTiltZ).toBeLessThan(0);
  expect(sneak.bodyOffsetY).toBeLessThan(-0.1);
  expect(sneak.torsoTiltZ).toBeLessThan(-0.1);
});

test("evaluateActor3d keeps walk bounce grounded and calm", () => {
  const walker: CharacterSpec = {
    role: "worker",
    expression: "neutral",
    action: "standing",
    prop: "none",
    position: "center",
    choreography: [
      { atPct: 0, x: -3, z: 2, mode: "stand" },
      { atPct: 1, x: 3, z: 2, mode: "walk" },
    ],
  };
  // The walk bob is a hip dip at the contact pose (never a lift off the floor), so planted feet can reach the ground.
  let maxY = -Infinity;
  let minY = Infinity;
  for (let f = 0; f <= 90; f++) {
    const y = evaluateActor3d(walker, f, 91, 30).y;
    maxY = Math.max(maxY, y);
    minY = Math.min(minY, y);
  }
  expect(maxY).toBeLessThanOrEqual(0);
  expect(maxY - minY).toBeGreaterThan(0.02);
  expect(minY).toBeGreaterThanOrEqual(-0.045);
});

test("characterShading glows less in dark moods so characters take the scene's light", async () => {
  const { characterShading } = await import("../../remotion/lib/actor3d.js");
  expect(characterShading("night").emissiveIntensity).toBeLessThan(characterShading("day").emissiveIntensity);
  expect(characterShading("day")).toEqual({ emissiveIntensity: 0.12, tint: "#FFFFFF" });
  expect(characterShading("noir")).toEqual({ emissiveIntensity: 0.08, tint: "#DCE3EE" });
});

test("rimLight sits opposite the key light and is wider in dark moods", async () => {
  const { rimLight } = await import("../../remotion/lib/lighting.js");
  expect(rimLight("night", 8, 1).side).toBe(-1);
  expect(rimLight("night", -8, 1).side).toBe(1);
  expect(rimLight("night", 8, -1).side).toBe(1);
  expect(rimLight("night", 8, 1).width).toBeGreaterThan(rimLight("day", 8, 1).width);
  expect(rimLight("night", 8, 1).color).toBe("#38BDF8");
});

test("characters and reaction beats accept fx including face_flush", async () => {
  const { CharacterSpecSchema } = await import("../../src/script/scriptJson.js");
  expect(CharacterSpecSchema.safeParse({ role: "citizen", fx: "face_flush" }).success).toBe(true);
  expect(CharacterSpecSchema.safeParse({ role: "citizen", reactions: [{ atPct: 0.5, fx: "sweat_drop" }] }).success).toBe(true);
});

test("blinkOffset is deterministic, per character, and within one 90-frame blink cycle", async () => {
  const { blinkOffset, actorKey } = await import("../../remotion/lib/actor3d.js");
  const h = blinkOffset("hero");
  const v = blinkOffset("villain");
  expect(h).not.toBe(v);
  expect(blinkOffset("hero")).toBe(h);
  for (const o of [h, v]) {
    expect(o).toBeGreaterThanOrEqual(0);
    expect(o).toBeLessThanOrEqual(89);
  }
  const anon: CharacterSpec = { role: "citizen", expression: "neutral", action: "standing", position: "center", x: 0.5, z: 0 } as unknown as CharacterSpec;
  expect(actorKey(anon, 0)).not.toBe(actorKey(anon, 1));
  expect(actorKey({ ...anon, id: "hero" }, 3)).toBe("hero");
});

test("a reaction eases the face into the new expression instead of snapping", async () => {
  const spec = { role: "citizen", expression: "neutral", action: "standing", position: "center", x: 0.5, z: 0, reactions: [{ atPct: 0.5, expression: "shocked" }] } as unknown as CharacterSpec;
  const dur = 91;
  const reactFrame = Math.ceil(0.5 * (dur - 1));
  const at = (f: number) => evaluateActorPose(evaluateActor3d(spec, f, dur, 30), f / 30, false).eyeHeight;
  const mid = at(reactFrame + 1);
  expect(mid).toBeGreaterThan(0.115);
  expect(mid).toBeLessThan(0.135);
  expect(at(reactFrame + 15)).toBeCloseTo(0.135, 6);
  expect(at(reactFrame - 2)).toBeCloseTo(0.115, 6);
});

test("turn eases toward profile while walking sideways and three-quarter when standing sideways", () => {
  const base = { role: "citizen", expression: "neutral", action: "standing", position: "center", x: 0.5, z: 0 } as unknown as CharacterSpec;
  const walker = { ...base, choreography: [{ atPct: 0, x: -3, z: 0, mode: "walk" }, { atPct: 1, x: 3, z: 0, mode: "walk" }] } as unknown as CharacterSpec;
  const turnAt = (spec: CharacterSpec, f: number) => evaluateActorPose(evaluateActor3d(spec, f, 90, 30), f / 30, false).turn;
  expect(turnAt(walker, 45)).toBeGreaterThan(0.8);
  expect(turnAt({ ...base, flipX: true } as CharacterSpec, 45)).toBeCloseTo(-0.4, 5);
  expect(turnAt(base, 45)).toBe(0);
});

test("gazeOffset moves the pupils toward the target and stays near centre for the camera", async () => {
  const { gazeOffset } = await import("../../remotion/lib/actor3d.js");
  expect(gazeOffset([0, 0, 0], [3, 0, 0], 1, "a").x).toBeGreaterThan(0.02);
  expect(gazeOffset([0, 0, 0], [-3, 0, 0], 1, "a").x).toBeLessThan(-0.02);
  for (const t of [0, 0.7, 1.9, 3.3, 5]) {
    const g = gazeOffset([0, 0, 0], "camera", t, "a");
    expect(Math.abs(g.x)).toBeLessThanOrEqual(0.008);
    expect(Math.abs(g.y)).toBeLessThanOrEqual(0.02);
  }
  const far = gazeOffset([0, 0, 0], [100, 50, 0], 1, "a");
  expect(Math.abs(far.x)).toBeLessThanOrEqual(0.035 + 1e-9);
  expect(Math.abs(far.y)).toBeLessThanOrEqual(0.02 + 1e-9);
});

test("gazeTarget: default looks at the nearest other character; alone looks at camera; ids resolve", async () => {
  const { gazeTarget, EYE_HEIGHT_2D } = await import("../../remotion/lib/actor3d.js");
  const chars = [
    { id: "a", role: "citizen" },
    { id: "b", role: "worker" },
    { id: "c", role: "narrator" },
  ] as unknown as CharacterSpec[];
  const pos: [number, number][] = [[0, 0], [1, 0], [5, 0]];
  expect(gazeTarget(0, chars, pos, [undefined, undefined, undefined])).toEqual([1, EYE_HEIGHT_2D, 0]);
  expect(gazeTarget(2, chars, pos, [undefined, undefined, undefined])).toEqual([1, EYE_HEIGHT_2D, 0]); // no character lip-syncs
  expect(gazeTarget(0, chars.slice(0, 1), pos, [undefined])).toBe("camera");
  expect(gazeTarget(0, chars, pos, ["speaker", undefined, undefined])).toBe("camera");
  expect(gazeTarget(1, chars, pos, [undefined, "a", undefined])).toEqual([0, EYE_HEIGHT_2D, 0]);
  expect(gazeTarget(1, chars, pos, [undefined, "camera", undefined])).toBe("camera");
  expect(gazeTarget(1, chars, pos, [undefined, "nobody", undefined])).toBe("camera");
});

test("actingBlend anticipates, overshoots and settles", async () => {
  const { actingBlend } = await import("../../remotion/lib/actor3d.js");
  expect(actingBlend(0)).toBe(0);
  expect(actingBlend(0.15)).toBeLessThan(0);
  let peak = -Infinity;
  for (let t = 0.5; t <= 0.9; t += 0.01) peak = Math.max(peak, actingBlend(t));
  expect(peak).toBeGreaterThan(1.05);
  expect(actingBlend(1)).toBe(1);
});

test("hand shapes: point for pointing actions, open for presenting/shrug, fist otherwise", () => {
  const base = { role: "citizen", expression: "neutral", position: "center", x: 0.5, z: 0 } as unknown as CharacterSpec;
  const hand = (action: string) => evaluateActorPose(evaluateActor3d({ ...base, action } as CharacterSpec, 30, 90, 30), 1, false).handR;
  expect(hand("point_object")).toBe("point");
  expect(hand("shrug")).toBe("open");
  expect(hand("standing")).toBe("fist");
});

test("bodyProportions: explicit builds differ; unset builds jitter per key within bounds", async () => {
  const { bodyProportions, bodyHeightScale } = await import("../../remotion/lib/actor3d.js");
  expect(bodyProportions("tall", "a").height).toBeGreaterThan(bodyProportions("short", "a").height);
  expect(bodyProportions("stocky", "a")).toEqual({ height: 0.96, torsoW: 1.04, headScale: 0.80, eyeSpacing: 0.17, size: 1 });
  // A child is shrunk evenly to about two-thirds adult height, with a head that is large for its body.
  const kid = bodyProportions("child", "a");
  const adult = bodyProportions("average", "a");
  expect(bodyHeightScale(kid)).toBeGreaterThan(0.55);
  expect(bodyHeightScale(kid)).toBeLessThan(0.7);
  expect(kid.headScale / kid.height).toBeGreaterThan((adult.headScale / adult.height) * 1.15);
  const a = bodyProportions(undefined, "a");
  const b = bodyProportions(undefined, "b");
  expect(a.height !== b.height || a.torsoW !== b.torsoW).toBe(true);
  for (const p of [a, b]) {
    expect(Math.abs(p.height - 1.0)).toBeLessThanOrEqual(0.04);
    expect(Math.abs(p.torsoW - 0.88)).toBeLessThanOrEqual(0.05);
    expect(Math.abs(p.eyeSpacing - 0.16)).toBeLessThanOrEqual(0.012);
    expect(p.headScale).toBe(0.78);
  }
});

test("grounded locomotion modes (swim, sit, climb, fall) and documentary actions evaluate cleanly", () => {
  const base = { role: "citizen", expression: "neutral", action: "standing", prop: "none", position: "center" } as CharacterSpec;
  const swim = evaluateActorPose(
    evaluateActor3d({ ...base, choreography: [{ atPct: 0, x: -2, z: 0, mode: "swim" }, { atPct: 1, x: 2, z: 0, mode: "swim" }] }, 30, 90, 30),
    1.0,
    false,
  );
  expect(swim.torsoTiltZ).toBeLessThan(-0.25);

  const sit = evaluateActorPose(
    evaluateActor3d({ ...base, choreography: [{ atPct: 0, x: 0, z: 0, mode: "sit" }, { atPct: 1, x: 0, z: 0, mode: "sit" }] }, 30, 90, 30),
    1.0,
    false,
  );
  expect(sit.legLRot).toBeGreaterThan(0.5);
  expect(sit.kneeLRot).toBeLessThan(-0.5);

  const shake = evaluateActorPose(evaluateActor3d({ ...base, action: "head_shake" }, 10, 90, 30), 0.3, false);
  expect(Math.abs(shake.headShakeX)).toBeGreaterThan(0.01);

  const salute = evaluateActorPose(evaluateActor3d({ ...base, action: "salute" }, 30, 90, 30), 1.0, false);
  expect(salute.armRRot).toBeGreaterThan(1.2);
  expect(salute.elbowRRot).toBeGreaterThan(1.2);

  for (const action of ["nod", "write", "read", "carry", "row", "pray", "sigh"] as const) {
    const p = evaluateActorPose(evaluateActor3d({ ...base, action }, 30, 90, 30), 1.0, false);
    expect(Number.isFinite(p.armRRot)).toBe(true);
    expect(Number.isFinite(p.kneeLRot)).toBe(true);
  }

  // Carry arms reach right (+1) for left-side carrier, and mirror left (-1) for right-side carrier
  const carryRight = evaluateActorPose(evaluateActor3d({ ...base, action: "carry" }, 30, 90, 30), 1.0, false, undefined, 1);
  const carryLeft = evaluateActorPose(evaluateActor3d({ ...base, action: "carry" }, 30, 90, 30), 1.0, false, undefined, -1);
  expect(carryRight.armLRot).toBeGreaterThan(0);
  expect(carryRight.armRRot).toBeGreaterThan(0);
  expect(carryLeft.armLRot).toBeLessThan(0);
  expect(carryLeft.armRRot).toBeLessThan(0);
  expect(carryLeft.elbowLRot).toBeLessThan(0);
  expect(carryLeft.elbowRRot).toBeLessThan(0);
});

test("a shouting character yells with a wide, pulsing open mouth even when not the narrator's voice", () => {
  const spec = { role: "citizen", expression: "shouting", action: "standing", prop: "none", position: "center" } as unknown as CharacterSpec;
  const st = evaluateActor3d(spec, 30, 90, 30);
  const heights = [0.9, 1.0, 1.1, 1.2, 1.3, 1.4].map(t => evaluateActorPose(st, t, false));
  for (const p of heights) {
    expect(p.mouthOpen).toBe(true);
    expect(p.mouthMood).toBe("open");
    expect(p.mouthHeight).toBeGreaterThanOrEqual(0.11); // a big yell, wider than a surprised "o" (0.085)
    expect(p.browTilt).toBeGreaterThan(0.2); // angry brows
  }
  const hs = heights.map(p => p.mouthHeight);
  expect(Math.max(...hs) - Math.min(...hs)).toBeGreaterThan(0.025); // the mouth moves, not a frozen O
});

test("running / run_panic without choreography sprints quickly away from centre (auto-flee)", () => {
  const base = { role: "soldier", expression: "scared", prop: "none", position: "right", x: 1, z: 2 } as unknown as CharacterSpec;
  const start = evaluateActor3d({ ...base, action: "run_panic" } as CharacterSpec, 0, 90, 30);
  const later = evaluateActor3d({ ...base, action: "run_panic" } as CharacterSpec, 30, 90, 30);
  expect(later.moveMode).toBe("sprint");
  expect(later.x - start.x).toBeGreaterThan(2.5); // > 2.5 units in 1 s, moving away (+x for right side)
  expect(later.facing).toBe("right");
  const left = evaluateActor3d({ ...base, x: -1, action: "running" } as CharacterSpec, 30, 90, 30);
  expect(left.x).toBeLessThan(-2.5);
  // Running left leans forward (positive torsoTiltZ), running right leans forward (negative torsoTiltZ)
  const leftPose = evaluateActorPose(left, 1.0, false);
  const rightPose = evaluateActorPose(later, 1.0, false);
  expect(leftPose.torsoTiltZ).toBeGreaterThan(0);
  expect(rightPose.torsoTiltZ).toBeLessThan(0);
});

test("combat/social actions, action-relative timing, directional reachDir, and waypoint-local fall", async () => {
  const base = { role: "soldier", expression: "determined", action: "standing", prop: "none", position: "center" } as CharacterSpec;
  for (const action of ["sword_swing", "aim_weapon", "block_shield", "charge", "throw", "kneel", "bow_respect", "wave", "clap"] as const) {
    const p = evaluateActorPose(evaluateActor3d({ ...base, action }, 30, 90, 30), 1.0, false);
    expect(Number.isFinite(p.armRRot)).toBe(true);
    expect(Number.isFinite(p.torsoTiltZ)).toBe(true);
  }

  // Pointing respects reachDir (-1 points left arm, +1 points right arm)
  const ptRight = evaluateActorPose(evaluateActor3d({ ...base, action: "pointing" }, 30, 90, 30), 1.0, false, undefined, 1);
  const ptLeft = evaluateActorPose(evaluateActor3d({ ...base, action: "pointing" }, 30, 90, 30), 1.0, false, undefined, -1);
  expect(ptRight.armRRot).toBeGreaterThan(1.0);
  expect(ptLeft.armLRot).toBeLessThan(-1.0);

  // Action-relative elapsed time resets to 0 at reaction beat
  const reactSpec: CharacterSpec = { ...base, reactions: [{ atPct: 0.5, action: "slam_desk" }] };
  const atReaction = evaluateActor3d(reactSpec, 45, 90, 30);
  expect(atReaction.actionElapsedSec).toBeLessThan(0.1);

  // Mid-scene fall starts elevated above y=0 instead of snapping straight to ground
  const fallSpec: CharacterSpec = {
    ...base,
    choreography: [
      { atPct: 0.5, x: 0, z: 0, mode: "stand" },
      { atPct: 1.0, x: 0, z: 0, mode: "fall" },
    ],
  };
  const fallEarly = evaluateActor3d(fallSpec, 50, 90, 30);
  const fallLate = evaluateActor3d(fallSpec, 88, 90, 30);
  expect(fallEarly.y).toBeGreaterThan(1.0);
  expect(fallLate.y).toBeLessThan(fallEarly.y);

  // Indoor side-wall clamp and VFX impact jolt in camera3dPose
  const { camera3dPose } = await import("../../remotion/lib/camera3d.js");
  const clamped = camera3dPose("side-track", 60, 90, 0, { targetPos: [14, 0, 0], backWallZ: -8.5, handheld: 0 });
  expect(clamped.pos[0]).toBeLessThanOrEqual(12.1);

  const calm = camera3dPose("static", 15, 90, 0, { handheld: 0, impactJolt: 0 });
  const jolted = camera3dPose("static", 15, 90, 0, { handheld: 0, impactJolt: 0.85 });
  expect(Math.hypot(jolted.pos[0] - calm.pos[0], jolted.pos[1] - calm.pos[1])).toBeGreaterThan(0.05);
});

test("terrified and crying expressions evaluate distinct brows, open mouths, and shoulder postures", () => {
  const base = { role: "citizen", expression: "neutral", action: "standing", prop: "none", position: "center" } as CharacterSpec;
  const terrified = evaluateActorPose(evaluateActor3d({ ...base, expression: "terrified" }, 30, 90, 30), 1.0, false);
  expect(terrified.eyeHeight).toBeGreaterThan(0.14);
  expect(terrified.browLiftY).toBeGreaterThan(0.04);
  expect(terrified.mouthOpen).toBe(true);
  expect(terrified.mouthMood).toBe("open");
  expect(terrified.shoulderLift).toBeGreaterThan(0.04);

  const crying = evaluateActorPose(evaluateActor3d({ ...base, expression: "crying" }, 30, 90, 30), 1.0, false);
  expect(crying.browTilt).toBeLessThan(-0.25);
  expect(crying.mouthOpen).toBe(true);
  expect(crying.mouthMood).toBe("frown");
  expect(crying.shoulderLift).toBeLessThan(-0.02);
});

test("clap animation swings hands clearly apart and meets at chest center with synchronized impact burst", async () => {
  const { clapPulse } = await import("../../remotion/lib/actor3d.js");
  const { hoseLimbPoints } = await import("../../remotion/lib/hoseLimb.js");
  const spec = { role: "citizen", expression: "happy", action: "clap", prop: "none", position: "center" } as CharacterSpec;

  const handX = (tSec: number) => {
    const pose = evaluateActorPose(evaluateActor3d(spec, Math.round(tSec * 30), 90, 30), tSec, false);
    const lPts = hoseLimbPoints([-0.36, 0.82], pose.armLRot, pose.elbowLRot, 0.34, 0.38);
    const rPts = hoseLimbPoints([0.36, 0.82], pose.armRRot, pose.elbowRRot, 0.34, 0.38);
    return { lx: lPts[lPts.length - 1]![0], rx: rPts[rPts.length - 1]![0], handR: pose.handR };
  };

  // At phase ~0.23 (tSec ≈ 0.23 / 2.6 = 0.088s): palms meet upright near chest center without crossing even on slim build
  const tStrike = 0.23 / 2.6;
  const atStrike = handX(tStrike);
  expect(atStrike.lx).toBeLessThanOrEqual(0.01);
  expect(atStrike.rx).toBeGreaterThanOrEqual(-0.01);
  expect(Math.abs(atStrike.lx)).toBeLessThan(0.08);
  expect(Math.abs(atStrike.rx)).toBeLessThan(0.08);
  expect(atStrike.handR).toBe("open");
  expect(clapPulse(tStrike).impact).toBeGreaterThan(0.7);

  // At phase ~0.85 (tSec ≈ 0.85 / 2.6 = 0.327s): hands open wide apart with no impact burst
  const tOpen = 0.85 / 2.6;
  const atOpen = handX(tOpen);
  expect(atOpen.rx - atOpen.lx).toBeGreaterThan(0.42);
  expect(clapPulse(tOpen).impact).toBe(0);
});

test("computeNeighborClearance separates overlapping billboard planes and damps outstretched arms during orbits", async () => {
  const { computeNeighborClearance } = await import("../../remotion/lib/actor3d.js");
  // Two characters at (-1, 0) and (+1, 0) viewed from an angled 55° orbit camera
  const actors = [
    { x: -1.0, z: 0, action: "pointing" as const },
    { x: 1.0, z: 0, action: "shrug" as const },
  ];
  const clearances = computeNeighborClearance(actors, [9.5, 3.0, 6.5], [0, 2.0, 0]);
  // Projected horizontal distance shrinks to ~1.12u, so neighbor gaps are detected
  expect(clearances[0]!.gapR).toBeLessThan(1.5);
  expect(clearances[1]!.gapL).toBeLessThan(1.5);

  // When two characters are nearly co-planar from the camera, depthNudge pushes them apart
  const coplanar = computeNeighborClearance(
    [
      { x: -0.6, z: 0, action: "shrug" as const },
      { x: 0.6, z: 0, action: "shrug" as const },
    ],
    [0, 3.0, 12.0],
    [0, 2.0, 0],
  );
  expect(Math.hypot(...coplanar[0]!.depthNudge)).toBeGreaterThan(0.1);
  expect(coplanar[0]!.depthNudge[1]).toBeCloseTo(-coplanar[1]!.depthNudge[1], 5);

  // Outstretched right arm (pointing right) is damped inward when a neighbor is right next to it
  const spec = { role: "citizen", expression: "neutral", action: "pointing", prop: "none", position: "center" } as CharacterSpec;
  const st = evaluateActor3d(spec, 30, 90, 30);
  const freePose = evaluateActorPose(st, 1.0, false, undefined, 1);
  const crampedPose = evaluateActorPose(st, 1.0, false, undefined, 1, { gapL: Infinity, gapR: 0.95 });
  expect(crampedPose.armRRot).toBeLessThan(freePose.armRRot - 0.5);

  // Two-shot at gap = 1.70: reaching arm stops cleanly before the midpoint (0.85u) so hands never penetrate neighbor's body
  const handOverSpec = { role: "leader", expression: "neutral", action: "hand_over", prop: "document", position: "left" } as CharacterSpec;
  const handOverSt = evaluateActor3d(handOverSpec, 30, 90, 30);
  const safePose = evaluateActorPose(handOverSt, 1.0, false, undefined, 1, { gapL: Infinity, gapR: 1.7 }, { rightProp: "document" });
  const reachX = 0.38 + 0.34 * Math.sin(Math.max(0, safePose.armRRot)) + 0.38 * Math.sin(Math.max(0, safePose.armRRot + safePose.elbowRRot));
  expect(reachX).toBeLessThan(0.85);
});

test("seeded actorPersonality eliminates clone lockstep between identical characters with different actorIds", async () => {
  const { actorPersonality } = await import("../../remotion/lib/actor3d.js");
  const pA = actorPersonality("senator-a");
  const pB = actorPersonality("senator-b");
  expect(pA.phaseOffset).not.toBe(pB.phaseOffset);
  expect(pA.breathRate).not.toBe(pB.breathRate);
  expect(pA.fidgetCadence).toBeGreaterThanOrEqual(2.1);
  expect(pA.fidgetCadence).toBeLessThanOrEqual(3.6);

  const spec: CharacterSpec = {
    role: "citizen",
    expression: "neutral",
    action: "standing",
    prop: "none",
    position: "center",
  };
  const st = evaluateActor3d(spec, 45, 120, 30);
  const poseA = evaluateActorPose(st, 1.5, false, undefined, 1, undefined, { actorId: "senator-a" });
  const poseB = evaluateActorPose(st, 1.5, false, undefined, 1, undefined, { actorId: "senator-b" });
  expect(poseA.breathScaleY).not.toBeCloseTo(poseB.breathScaleY, 4);
  expect(poseA.torsoTiltZ !== poseB.torsoTiltZ || poseA.headTiltZ !== poseB.headTiltZ).toBe(true);
});

test("resolveCharacterProfileLayout keeps both arms in front of the torso during side/3-quarter clapping", async () => {
  const { resolveCharacterProfileLayout } = await import("../../remotion/lib/actor3d.js");
  for (const facing of ["left", "right"] as const) {
    const threeQ = resolveCharacterProfileLayout(facing, "stand", "clap");
    expect(threeQ.leftArmZ).toBeGreaterThan(0);
    expect(threeQ.rightArmZ).toBeGreaterThan(0);
    const side = resolveCharacterProfileLayout(facing, "walk", "clap");
    // During side-view locomotion, keep near arm in front and far arm behind torso so opposite-swinging sleeves never fuse
    if (facing === "right") {
      expect(side.leftArmZ).toBeGreaterThan(0);
      expect(side.rightArmZ).toBeLessThan(0);
    } else {
      expect(side.rightArmZ).toBeGreaterThan(0);
      expect(side.leftArmZ).toBeLessThan(0);
    }
    const moto = resolveCharacterProfileLayout(facing, "stand", "ride_moto");
    expect(moto.isSide).toBe(true);
    // A bike's frame is open, so both legs show (see ride-bike.test.ts).
    expect(moto.hideFarLeg).toBeFalsy();
    // Pure side profile: near arm in front of chest, far arm behind chest
    if (facing === "right") {
      expect(moto.leftArmZ).toBeGreaterThan(0);
      expect(moto.rightArmZ).toBeLessThan(0);
    } else {
      expect(moto.rightArmZ).toBeGreaterThan(0);
      expect(moto.leftArmZ).toBeLessThan(0);
    }
  }
});

test("tearEyePositions aligns crying tears to exact visible eye coordinates across front, 3/4, side, and back profiles", async () => {
  const { tearEyePositions } = await import("../../remotion/lib/actor3d.js");
  // 3/4 left profile: both eyes shifted left by faceShiftX (-0.10)
  const left3Q = tearEyePositions({ faceShiftX: -0.1, eyeSpacing: 0.16, isSide: false, isBack: false, showLeftEye: true, showRightEye: true });
  expect(left3Q.map(e => Number(e.x.toFixed(2)))).toEqual([-0.26, 0.06]);
  // Pure side profile: single leading eye at faceShiftX
  const sideLeft = tearEyePositions({ faceShiftX: -0.19, eyeSpacing: 0.16, isSide: true, isBack: false, showLeftEye: true, showRightEye: false });
  expect(sideLeft).toHaveLength(1);
  expect(sideLeft[0]!.x).toBeCloseTo(-0.19);
  // Back view: no tears rendered on back of head
  expect(tearEyePositions({ isBack: true })).toEqual([]);
});

test("eyeGlintPosition anchors eye_glint on the visible eye (never the ear) across front, 3/4, side, and back profiles", async () => {
  const { eyeGlintPosition } = await import("../../remotion/lib/actor3d.js");
  // Front profile: left eye at -eyeSpacing
  expect(eyeGlintPosition({ faceShiftX: 0, eyeSpacing: 0.17, isSide: false, isBack: false })).toEqual({ x: -0.17, y: 0.46 });
  // Pure side-right profile (facing right): single eye at +faceShiftX (+0.19), never at -0.17 (the ear)
  const sideRight = eyeGlintPosition({ faceShiftX: 0.19, eyeSpacing: 0.17, isSide: true, isBack: false, showLeftEye: false, showRightEye: true });
  expect(sideRight).not.toBeNull();
  expect(sideRight!.x).toBeCloseTo(0.19);
  expect(sideRight!.y).toBeCloseTo(0.46);
  // Pure side-left profile: single eye at -0.19
  const sideLeft = eyeGlintPosition({ faceShiftX: -0.19, eyeSpacing: 0.17, isSide: true, isBack: false, showLeftEye: true, showRightEye: false });
  expect(sideLeft!.x).toBeCloseTo(-0.19);
  // 3/4-right profile: leading right eye
  const right3Q = eyeGlintPosition({ faceShiftX: 0.1, eyeSpacing: 0.16, isSide: false, isBack: false, showLeftEye: true, showRightEye: true });
  expect(right3Q!.x).toBeCloseTo(0.26);
  // Back view: hidden
  expect(eyeGlintPosition({ isBack: true })).toBeNull();
});

test("gazeOffset performs crisp 2-frame cartoon saccades with steady holds (not linear drift)", async () => {
  const { gazeOffset } = await import("../../remotion/lib/actor3d.js");
  const samples = Array.from({ length: 180 }, (_, f) => gazeOffset([0, 0, 0], "camera", f / 30, "saccade-hero").x);
  // Count consecutive frames that hold exact same x value (steady gaze hold between darts)
  let steadyFrames = 0;
  for (let i = 1; i < samples.length; i++) {
    if (Math.abs(samples[i]! - samples[i - 1]!) < 1e-6) steadyFrames++;
  }
  expect(steadyFrames).toBeGreaterThan(130); // majority of frames are steady holds
  // Nervous gaze darts more frequently than calm gaze
  const calmChanges = samples.reduce((n, v, i) => (i > 0 && Math.abs(v - samples[i - 1]!) > 1e-4 ? n + 1 : n), 0);
  const nervousSamples = Array.from({ length: 180 }, (_, f) => gazeOffset([0, 0, 0], "camera", f / 30, "saccade-hero", { nervous: true }).x);
  const nervousChanges = nervousSamples.reduce((n, v, i) => (i > 0 && Math.abs(v - nervousSamples[i - 1]!) > 1e-4 ? n + 1 : n), 0);
  expect(nervousChanges).toBeGreaterThan(calmChanges);
});

test("emotion-driven body physics measurably differentiates excited, angry, terrified, sad, and smug postures", () => {
  const base: CharacterSpec = {
    role: "citizen",
    expression: "neutral",
    action: "standing",
    prop: "none",
    position: "center",
  };
  const poseFor = (expression: CharacterSpec["expression"], t = 1.2) =>
    evaluateActorPose(evaluateActor3d({ ...base, expression }, Math.round(t * 30), 120, 30), t, false, undefined, 1, undefined, { actorId: "actor-1" });

  const excited = poseFor("excited");
  const angry = poseFor("angry");
  const terrified = poseFor("terrified");
  const sad = poseFor("sad");
  const smug = poseFor("smug");

  // Excited has buoyant lifted posture vs sad's slumped shoulders & downward head droop
  expect(excited.shoulderLift).toBeGreaterThan(sad.shoulderLift + 0.05);
  expect(excited.headTiltZ).toBeGreaterThan(sad.headTiltZ + 0.08);
  // Angry leans forward (negative torsoTiltZ) vs smug's poised lean-back (positive torsoTiltZ)
  expect(angry.torsoTiltZ).toBeLessThan(smug.torsoTiltZ - 0.06);
  // Terrified raises shoulders higher than sad and introduces high-frequency tremor across frames
  expect(terrified.shoulderLift).toBeGreaterThan(sad.shoulderLift + 0.08);
  const terrT1 = poseFor("terrified", 1.0);
  const terrT2 = poseFor("terrified", 1.0 + 1 / 30);
  expect(Math.abs(terrT2.kneeLRot - terrT1.kneeLRot)).toBeGreaterThan(0.01);
});

test("character proportions stay unstretched (squashX === 1, squashY === 1) while knee-dip anticipation and shoulder/torso/head pop drive reactions", () => {
  const spec: CharacterSpec = {
    role: "citizen",
    expression: "neutral",
    action: "standing",
    prop: "none",
    position: "center",
    reactions: [{ atPct: 0.5, expression: "shocked", action: "gasp" }],
  };
  const dur = 91;
  const reactFrame = Math.ceil(0.5 * (dur - 1));
  const baseline = evaluateActorPose(evaluateActor3d(spec, reactFrame - 5, dur, 30), (reactFrame - 5) / 30, false, undefined, 1, undefined, { actorId: "pop-hero" });
  let minBodyOffsetY = baseline.bodyOffsetY;
  let maxKneeBend = 0;
  let maxShoulderLift = baseline.shoulderLift;
  for (let f = reactFrame; f <= reactFrame + 12; f++) {
    const p = evaluateActorPose(evaluateActor3d(spec, f, dur, 30), f / 30, false, undefined, 1, undefined, { actorId: "pop-hero" });
    expect(p.squashX).toBe(1);
    expect(p.squashY).toBe(1);
    minBodyOffsetY = Math.min(minBodyOffsetY, p.bodyOffsetY);
    maxKneeBend = Math.max(maxKneeBend, Math.abs(p.kneeLRot));
    maxShoulderLift = Math.max(maxShoulderLift, p.shoulderLift);
  }
  expect(minBodyOffsetY).toBeLessThan(baseline.bodyOffsetY - 0.015);
  expect(maxKneeBend).toBeGreaterThan(0.15);
  expect(maxShoulderLift).toBeGreaterThan(baseline.shoulderLift + 0.02);
});

test("emphasisPulse and computeSocialContext trigger measurable reactive pose and gaze shifts", async () => {
  const { computeSocialContext } = await import("../../remotion/lib/actor3d.js");
  const base: CharacterSpec = {
    role: "citizen",
    expression: "neutral",
    action: "standing",
    prop: "none",
    position: "left",
    x: -1.5,
    z: 2.0,
  };
  const stSpeaker = evaluateActor3d(base, 30, 90, 30);
  const calmSpeaker = evaluateActorPose(stSpeaker, 1.0, true, undefined, 1, undefined, { actorId: "spk", emphasisPulse: 0 });
  const punchSpeaker = evaluateActorPose(stSpeaker, 1.0, true, undefined, 1, undefined, { actorId: "spk", emphasisPulse: 1 });
  expect(punchSpeaker.browLiftY).toBeGreaterThan(calmSpeaker.browLiftY + 0.01);
  expect(punchSpeaker.armRRot).toBeGreaterThan(calmSpeaker.armRRot + 0.08);

  // Listening character nods & lifts brows on delayed listenerEmphasisPulse
  const calmListener = evaluateActorPose(stSpeaker, 1.0, false, undefined, 1, undefined, { actorId: "lst", listenerEmphasisPulse: 0 });
  const nodListener = evaluateActorPose(stSpeaker, 1.0, false, undefined, 1, undefined, { actorId: "lst", listenerEmphasisPulse: 1 });
  expect(nodListener.headTiltZ).toBeLessThan(calmListener.headTiltZ - 0.03);
  expect(nodListener.browLiftY).toBeGreaterThan(calmListener.browLiftY + 0.008);

  // Neighbor slamming desk causes nearby character to snap gaze toward them and flinch/lean back
  const slammer: CharacterSpec = { ...base, id: "boss", action: "slam_desk", expression: "angry", x: -1.5, z: 2.0 };
  const bystander: CharacterSpec = { ...base, id: "aide", action: "standing", expression: "neutral", x: 1.5, z: 2.0 };
  const stSlammer = evaluateActor3d(slammer, 10, 90, 30);
  const stBystander = evaluateActor3d(bystander, 10, 90, 30);
  const socials = computeSocialContext([stSlammer, stBystander], 30);
  expect(socials[1]!.reactiveGaze).toBeDefined();
  expect(socials[1]!.reactiveGaze![0]).toBeCloseTo(stSlammer.x, 4);
  expect(socials[1]!.reactiveFlinch).toBeGreaterThan(0.3);
  expect(socials[1]!.reactiveLean).toBeLessThan(0); // leans away from boss on left

  const calmBystander = evaluateActorPose(stBystander, 10 / 30, false, undefined, 1, undefined, { actorId: "aide" });
  const startledBystander = evaluateActorPose(stBystander, 10 / 30, false, undefined, 1, undefined, { actorId: "aide", social: socials[1] });
  expect(startledBystander.torsoTiltZ).toBeLessThan(calmBystander.torsoTiltZ - 0.02);
  expect(startledBystander.shoulderLift).toBeGreaterThan(calmBystander.shoulderLift + 0.01);
});

test("held props align to palm center and layer gripped items inside the fist", async () => {
  const { HAND_GRIP_OFFSET_Y, handWristAlignRot, heldPropGripTransform, heldPropLocalZ, propClearanceAngle, propWeight } = await import("../../remotion/lib/actor3d.js");
  expect(HAND_GRIP_OFFSET_Y).toBeCloseTo(-0.05, 4);
  // Gripped weapons/props sit behind the fist (+0.004) so curled fingers visibly wrap over the handle
  for (const gripped of ["document", "briefcase", "katana", "spear", "gavel", "scroll", "torch", "smartphone"]) {
    expect(heldPropLocalZ(gripped)).toBeLessThan(0);
  }
  // Shields and bandages layer in front of the hand
  for (const front of ["bandage", "kalasag", "round-shield", "kite-shield", "holo-shield"]) {
    expect(heldPropLocalZ(front)).toBeGreaterThan(0.004);
  }
  // Handled tools angle outward from the forearm so they never point backward up the sleeve
  expect(heldPropGripTransform("gavel", 0).rotZ).toBeLessThan(-0.9);
  expect(heldPropGripTransform("katana", 0.5).rotZ).toBeLessThan(-0.9);
  // Flat handheld items hang downward by their top edge when the arm hangs down, and flip upright when raised
  expect(heldPropGripTransform("document", 0).dy).toBeLessThan(-0.2);
  expect(heldPropGripTransform("document", 1.5).dy).toBeCloseTo(0, 4);

  // Weight classes differentiate heavy, medium, and light props
  expect(propWeight("briefcase")).toBeLessThan(propWeight("gavel"));
  expect(propWeight("gavel")).toBeLessThan(propWeight("document"));

  // Long blades tilt away from close neighbors on the weapon side; clear neighbors or short items stay 0
  expect(propClearanceAngle("kampilan", 1.1)).toBeGreaterThan(0.15);
  expect(propClearanceAngle("kampilan", 3.0)).toBe(0);
  expect(propClearanceAngle("document", 1.1)).toBe(0);

  // Wrist alignment clamps to realistic flexion bounds
  expect(handWristAlignRot(-2.0)).toBe(-0.85);
  expect(handWristAlignRot(2.0)).toBe(0.85);
});

test("prop-aware arm posture bends elbows naturally for weapons, shields, documents, and two-handed firearms", () => {
  const base: CharacterSpec = {
    role: "citizen",
    expression: "neutral",
    action: "standing",
    prop: "none",
    position: "center",
  };
  const stStand = evaluateActor3d(base, 30, 90, 30);
  const empty = evaluateActorPose(stStand, 1.0, false, undefined, 1, undefined, { actorId: "p1" });
  const sword = evaluateActorPose(stStand, 1.0, false, undefined, 1, undefined, { actorId: "p1", rightProp: "kampilan" });
  const briefcase = evaluateActorPose(stStand, 1.0, false, undefined, 1, undefined, { actorId: "p1", rightProp: "briefcase" });
  const shield = evaluateActorPose(stStand, 1.0, false, undefined, 1, undefined, { actorId: "p1", leftProp: "kalasag" });
  const musket = evaluateActorPose(stStand, 1.0, false, undefined, 1, undefined, { actorId: "p1", rightProp: "musket" });

  // Sword bends the right elbow upward/forward instead of stiff empty-handed hang
  expect(sword.elbowRRot).toBeGreaterThan(0.7);
  expect(sword.elbowRRot).toBeGreaterThan(empty.elbowRRot + 0.5);
  // Heavy briefcase keeps arm hanging straight with subtle shoulder weight drop
  expect(briefcase.elbowRRot).toBeLessThan(0.15);
  expect(briefcase.shoulderLift).toBeLessThan(empty.shoulderLift);
  // Offhand shield bends left elbow defensively across torso
  expect(shield.elbowLRot).toBeLessThan(-0.5);
  // Two-handed musket brings free left arm across to support fore-end
  expect(musket.armLRot).toBeGreaterThan(0.2);
  expect(musket.elbowLRot).toBeGreaterThan(0.4);

  // Explicit gesture actions like clap are never overridden by prop-aware idle posture
  const stClap = evaluateActor3d({ ...base, action: "clap" }, 30, 90, 30);
  const clapNoProp = evaluateActorPose(stClap, 1.0, false, undefined, 1, undefined, { actorId: "p1" });
  const clapWithProp = evaluateActorPose(stClap, 1.0, false, undefined, 1, undefined, { actorId: "p1", rightProp: "kampilan" });
  expect(clapWithProp.armRRot).toBeCloseTo(clapNoProp.armRRot, 5);
  expect(clapWithProp.elbowRRot).toBeCloseTo(clapNoProp.elbowRRot, 5);
});

test("physical acting poses (crouch_inspect, seated_perch, seated_lounge, work_tool, shake_panic, hold_sign_up) and comic FX schemas", async () => {
  const { ActorActionSchema, CharacterFxSchema } = await import("../../src/script/scriptJson.js");
  const newActions = [
    "crouch_inspect", "seated_perch", "seated_lounge", "work_tool", "shake_panic", "hold_sign_up",
  ] as const;
  for (const act of newActions) {
    expect(ActorActionSchema.safeParse(act).success).toBe(true);
    const st = evaluateActor3d(
      { role: "worker", expression: "neutral", action: act, prop: "none", position: "center" },
      30,
      90,
      30,
    );
    const pose = evaluateActorPose(st, 1.0, false, undefined, 1, undefined, { actorId: "act-test" });
    expect(Number.isFinite(pose.bodyOffsetY)).toBe(true);
    expect(Number.isFinite(pose.torsoTiltZ)).toBe(true);
    expect(Number.isFinite(pose.legLRot)).toBe(true);
  }

  // crouch_inspect drops hips and bends knees with a subtle grounded torso lean
  const stCrouch = evaluateActor3d({ role: "worker", expression: "curious", action: "crouch_inspect", prop: "none", position: "center" }, 30, 90, 30);
  const pCrouch = evaluateActorPose(stCrouch, 1.0, false, undefined, 1, undefined, { actorId: "c1" });
  expect(pCrouch.bodyOffsetY).toBeLessThan(-0.08);
  expect(Math.abs(pCrouch.torsoTiltZ)).toBeGreaterThan(0.05);
  expect(Math.abs(pCrouch.torsoTiltZ)).toBeLessThan(0.25);
  expect(pCrouch.kneeLRot).toBeLessThan(-0.4);

  // seated_perch dangles legs over time
  const stPerch = evaluateActor3d({ role: "worker", expression: "neutral", action: "seated_perch", prop: "none", position: "center" }, 30, 90, 30);
  const pPerchA = evaluateActorPose(stPerch, 0.2, false, undefined, 1, undefined, { actorId: "p1" });
  const pPerchB = evaluateActorPose(stPerch, 0.9, false, undefined, 1, undefined, { actorId: "p1" });
  expect(pPerchA.legLRot).not.toBeCloseTo(pPerchB.legLRot, 2);

  // shake_panic produces rapid headShakeX jitter
  const stShake = evaluateActor3d({ role: "citizen", expression: "scared", action: "shake_panic", prop: "none", position: "center" }, 30, 90, 30);
  const pShake = evaluateActorPose(stShake, 0.035, false, undefined, 1, undefined, { actorId: "s1" });
  expect(Math.abs(pShake.headShakeX)).toBeGreaterThan(0.02);

  // hold_sign_up raises both arms high
  const stSign = evaluateActor3d({ role: "citizen", expression: "happy", action: "hold_sign_up", prop: "none", position: "center" }, 30, 90, 30);
  const pSign = evaluateActorPose(stSign, 1.0, false, undefined, 1, undefined, { actorId: "sg1" });
  expect(pSign.armLRot).toBeLessThan(-0.9);
  expect(pSign.armRRot).toBeGreaterThan(0.9);

  // New comic emotion FX validate cleanly
  expect(CharacterFxSchema.safeParse("steam_ears").success).toBe(true);
  expect(CharacterFxSchema.safeParse("rage_purple").success).toBe(true);
});

test("seated acting poses (sit_idle, sit_talk, sit_type, sit_write, sit_read, sit_shocked) render bent knees and distinct animations", async () => {
  const { ActorActionSchema } = await import("../../src/script/scriptJson.js");
  const sitActions = ["sit_idle", "sit_talk", "sit_type", "sit_write", "sit_read", "sit_shocked"] as const;
  for (const act of sitActions) {
    expect(ActorActionSchema.safeParse(act).success).toBe(true);
    expect(isSeatedAction(act)).toBe(true);
    const st = evaluateActor3d({ role: "worker", expression: "neutral", action: act, prop: "none", position: "center" }, 30, 90, 30);
    const pose = evaluateActorPose(st, 1.0, false, undefined, 1, undefined, { actorId: `sit_${act}` });
    expect(pose.kneeLRot).toBeLessThan(-0.5);
    expect(pose.kneeRRot).toBeLessThan(-0.5);
    expect(pose.bodyOffsetY).toBeLessThan(-0.1);
  }
  expect(isSeatedAction("standing")).toBe(false);

  // sit_type alternates hands over time
  const stType = evaluateActor3d({ role: "worker", expression: "determined", action: "sit_type", prop: "none", position: "center" }, 30, 90, 30);
  const pTypeA = evaluateActorPose(stType, 0.1, false, undefined, 1, undefined, { actorId: "coder" });
  const pTypeB = evaluateActorPose(stType, 0.32, false, undefined, 1, undefined, { actorId: "coder" });
  expect(pTypeA.armLRot).not.toBeCloseTo(pTypeB.armLRot, 2);

  // sit_shocked raises both arms in alarm
  const stShock = evaluateActor3d({ role: "worker", expression: "shocked", action: "sit_shocked", prop: "none", position: "center" }, 30, 90, 30);
  const pShock = evaluateActorPose(stShock, 0.5, false, undefined, 1, undefined, { actorId: "analyst" });
  expect(pShock.armLRot).toBeLessThan(-0.9);
  expect(pShock.armRRot).toBeGreaterThan(0.9);
});

test("front/back hand states, inward thumb flip, and side-mirrored object grips", () => {
  // Back-of-hand poses vs palm-forward poses
  expect(evaluateHandState("sit_type", "right", -1.1).facing).toBe("back");
  expect(evaluateHandState("sit_type", "right", -1.1).flipThumb).toBe(true);
  expect(evaluateHandState("sit_type", "left", 1.1).flipThumb).toBe(true);
  expect(evaluateHandState("wave", "right", 0.3).facing).toBe("front");
  expect(evaluateHandState("wave", "right", 0.3).flipThumb).toBe(false);
  expect(evaluateHandState("sit_shocked", "left", -0.8).facing).toBe("front");
  expect(evaluateHandState("slam_desk", "right", -0.2).shape).toBe("fist");
  expect(evaluateHandState("slam_desk", "right", -0.2).facing).toBe("back");

  // Side-mirrored object grips across all archetypes
  const gavelR = heldPropGripTransform("gavel", 0, "right");
  const gavelL = heldPropGripTransform("gavel", 0, "left");
  expect(gavelR.grip).toBe("power");
  expect(gavelL.grip).toBe("power");
  expect(gavelR.rotZ).toBeCloseTo(-1.15, 5);
  expect(gavelL.rotZ).toBeCloseTo(1.15, 5);

  const docR = heldPropGripTransform("document", 0, "right");
  const docL = heldPropGripTransform("document", 0, "left");
  expect(docR.grip).toBe("pinch");
  expect(docR.dx).toBeGreaterThan(0);
  expect(docL.dx).toBeLessThan(0);

  const briefR = heldPropGripTransform("briefcase", 0, "right");
  expect(briefR.grip).toBe("top-carry");
});

test("4-direction character profile layouts (front, 3/4 & side left/right, back) and mid-scene turns", async () => {
  const { CharacterSpecSchema } = await import("../../src/script/scriptJson.js");

  // Front profile preserves symmetric baseline
  const front = resolveCharacterProfileLayout("front", "stand", "standing");
  expect(front.mode).toBe("front");
  expect(front.torsoScaleX).toBe(1);
  expect(front.showLeftEar).toBe(true);
  expect(front.showRightEar).toBe(true);
  expect(front.showLeftEye).toBe(true);
  expect(front.showRightEye).toBe(true);
  expect(front.showFrontTorsoDetails).toBe(true);

  // Standing left/right uses expressive 3/4 profile (both eyes visible, mirrored near/far limb depth)
  const standRight = resolveCharacterProfileLayout("right", "stand", "presenting");
  const standLeft = resolveCharacterProfileLayout("left", "stand", "presenting");
  expect(standRight.mode).toBe("three-quarter");
  expect(standLeft.mode).toBe("three-quarter");
  expect(standRight.showLeftEye && standRight.showRightEye).toBe(true);
  expect(standRight.showLeftEar && !standRight.showRightEar).toBe(true);
  expect(standLeft.showRightEar && !standLeft.showLeftEar).toBe(true);
  expect(standRight.leftArmZ).toBeGreaterThan(0);
  expect(standRight.rightArmZ).toBeLessThan(0);
  expect(standLeft.rightArmZ).toBeGreaterThan(0);
  expect(standLeft.leftArmZ).toBeLessThan(0);
  // Both legs must always sit behind the torso/belt (z < -0.01) while preserving near > far depth
  expect(standRight.leftLegZ).toBeLessThan(-0.01);
  expect(standRight.rightLegZ).toBeLessThan(-0.01);
  expect(standRight.leftLegZ).toBeGreaterThan(standRight.rightLegZ);
  expect(standLeft.leftLegZ).toBeLessThan(-0.01);
  expect(standLeft.rightLegZ).toBeLessThan(-0.01);
  expect(standLeft.rightLegZ).toBeGreaterThan(standLeft.leftLegZ);
  expect(standRight.footDir).toBe(1);
  expect(standLeft.footDir).toBe(-1);

  // Walking left/right switches to crisp full side profile (single leading eye, narrow torso)
  const walkRight = resolveCharacterProfileLayout("right", "walk", "standing");
  const walkLeft = resolveCharacterProfileLayout("left", "walk", "standing");
  expect(walkRight.mode).toBe("side");
  expect(walkLeft.mode).toBe("side");
  expect(walkRight.leftLegZ).toBeLessThan(-0.01);
  expect(walkRight.rightLegZ).toBeLessThan(-0.01);
  expect(walkRight.leftLegZ).toBeGreaterThan(walkRight.rightLegZ);
  expect(walkLeft.rightLegZ).toBeGreaterThan(walkLeft.leftLegZ);
  expect(walkRight.torsoScaleX).toBeLessThan(standRight.torsoScaleX);
  expect(walkRight.showRightEye && !walkRight.showLeftEye).toBe(true);
  expect(walkLeft.showLeftEye && !walkLeft.showRightEye).toBe(true);

  // Back profile hides face & front clothing, forces dorsal hands, puts arms behind torso
  const back = resolveCharacterProfileLayout("back", "stand", "standing");
  expect(back.isBack).toBe(true);
  expect(back.showLeftEye || back.showRightEye).toBe(false);
  expect(back.showFrontTorsoDetails).toBe(false);
  expect(back.forceBackHands).toBe(true);
  expect(back.leftArmZ).toBeLessThan(0);
  expect(back.rightArmZ).toBeLessThan(0);
  expect(back.footDir).toBe(0);

  // Schema & evaluateActor3d: explicit facing + mid-scene reaction turn ("back" -> "front")
  const spec = CharacterSpecSchema.parse({
    role: "worker",
    expression: "neutral",
    action: "standing",
    facing: "back",
    reactions: [{ atPct: 0.5, facing: "front", expression: "shocked" }],
  });
  expect(evaluateActor3d(spec, 5, 90, 30).facing).toBe("back");
  expect(evaluateActor3d(spec, 60, 90, 30).facing).toBe("front");

  // Choreography waypoints infer "back" when walking away along -Z and "right" when walking +X
  const walkSpec = CharacterSpecSchema.parse({
    role: "citizen",
    x: 0,
    z: 2,
    choreography: [
      { atPct: 0, x: 0, z: 2, mode: "walk" },
      { atPct: 0.5, x: 0, z: -2, mode: "walk" },
      { atPct: 1, x: 3, z: -2, mode: "walk" },
    ],
  });
  expect(evaluateActor3d(walkSpec, 20, 100, 30).facing).toBe("back");
  expect(evaluateActor3d(walkSpec, 75, 100, 30).facing).toBe("right");

  // Physical locomotion & dynamic actions (hop/jump, sprint, climb, swim, dive_cover, tumble) switch cleanly
  expect(resolveCharacterProfileLayout("right", "hop", "standing").mode).toBe("side");
  expect(resolveCharacterProfileLayout("left", "sprint", "running").mode).toBe("side");
  expect(resolveCharacterProfileLayout("right", "swim", "standing").mode).toBe("side");
  expect(resolveCharacterProfileLayout("left", "stand", "dive_cover").mode).toBe("side");
  expect(resolveCharacterProfileLayout("right", "stand", "tumble").mode).toBe("side");
  const climbSpec = CharacterSpecSchema.parse({
    role: "worker",
    choreography: [
      { atPct: 0, x: 0, z: 0, mode: "climb" },
      { atPct: 1, x: 0, z: 0, mode: "climb" },
    ],
  });
  expect(evaluateActor3d(climbSpec, 45, 90, 30).facing).toBe("back");
});

test("big_laugh rocks back holding the belly, doubles over, and laughs whatever the expression", () => {
  const pose = (sec: number, talking = false) =>
    evaluateActorPose(evaluateActor3d({ role: "citizen", expression: "neutral", action: "big_laugh", prop: "none", position: "center" }, sec * 30, 180, 30), sec, talking, undefined, 1, undefined, { actorId: "laugher" });
  const back = pose(0.8);
  const folded = pose(2);
  expect(back.torsoTiltZ).toBeGreaterThan(0.1);
  expect(folded.torsoTiltZ).toBeLessThan(-0.2);
  expect(folded.bodyOffsetY).toBeLessThan(back.bodyOffsetY);
  // Both forearms fold in to the belly, then only the right arm leaves it to slap.
  expect(back.elbowLRot).toBeGreaterThan(1.4);
  expect(back.elbowRRot).toBeLessThan(-1.4);
  expect(folded.elbowLRot).toBeGreaterThan(1.4);
  expect(folded.elbowRRot).toBeGreaterThan(-0.6);
  expect(back).toMatchObject({ mouthMood: "smile", mouthOpen: true });
  expect(pose(0.8, true).mouthMood).not.toBe("smile"); // lip-sync wins while speaking
});

test("all 36 scenario character actions validate, animate smoothly, and honor seated/cinematic physics", async () => {
  const { ActorActionSchema } = await import("../../src/script/scriptJson.js");
  const allNewActions = [
    // Diplomacy, Conflict & Interpersonal
    "handshake", "surrender", "argue", "shove", "pat_shoulder", "beckon", "cover_ears", "cover_eyes",
    // Media, Courtroom & Modern Tech
    "phone_call", "scroll_phone", "podium_speech", "gavel_bang", "megaphone_shout", "take_photo",
    // Science, Espionage & Discovery
    "binoculars", "telescope_look", "eavesdrop", "pour_flask", "read_map", "steal_grab",
    // Travel, Labor & Exploration
    "steer_wheel", "ride_mount", "march", "dig_shovel", "climb_ladder", "swim_stroke",
    // Seated & Social
    "sit_raise_hand", "sit_cheer", "sit_sleep", "toast_drink",
    // Comedy & High-Retention
    "double_take", "count_money", "wipe_sweat", "beg_plead", "mic_drop", "faint",
  ] as const;

  const standingSt = evaluateActor3d({ role: "citizen", expression: "neutral", action: "standing", prop: "none", position: "center" }, 24, 90, 30);
  const standingPose = evaluateActorPose(standingSt, 0.8, false, undefined, 1, undefined, { actorId: "ref" });

  for (const act of allNewActions) {
    expect(ActorActionSchema.safeParse(act).success).toBe(true);
    const stA = evaluateActor3d({ role: "citizen", expression: "neutral", action: act, prop: "none", position: "center" }, 12, 90, 30);
    const stB = evaluateActor3d({ role: "citizen", expression: "neutral", action: act, prop: "none", position: "center" }, 36, 90, 30);
    const poseA = evaluateActorPose(stA, 0.4, false, undefined, 1, undefined, { actorId: `act_${act}` });
    const poseB = evaluateActorPose(stB, 1.2, false, undefined, 1, undefined, { actorId: `act_${act}` });

    // Every joint must remain finite and well-behaved
    for (const p of [poseA, poseB]) {
      expect(Number.isFinite(p.bodyOffsetY)).toBe(true);
      expect(Number.isFinite(p.torsoTiltZ)).toBe(true);
      expect(Number.isFinite(p.armLRot)).toBe(true);
      expect(Number.isFinite(p.elbowLRot)).toBe(true);
      expect(Number.isFinite(p.armRRot)).toBe(true);
      expect(Number.isFinite(p.elbowRRot)).toBe(true);
      expect(Number.isFinite(p.legLRot)).toBe(true);
      expect(Number.isFinite(p.kneeLRot)).toBe(true);
      expect(Number.isFinite(p.headTiltZ)).toBe(true);
    }

    // Distinct silhouette from plain standing
    const diffFromStanding =
      Math.abs(poseB.armLRot - standingPose.armLRot) +
      Math.abs(poseB.armRRot - standingPose.armRRot) +
      Math.abs(poseB.elbowLRot - standingPose.elbowLRot) +
      Math.abs(poseB.elbowRRot - standingPose.elbowRRot) +
      Math.abs(poseB.bodyOffsetY - standingPose.bodyOffsetY);
    expect(diffFromStanding).toBeGreaterThan(0.25);
  }

  // New seated actions have bent seated knees and sit_sleep closes eyes
  for (const sitAct of ["sit_raise_hand", "sit_cheer", "sit_sleep"] as const) {
    expect(isSeatedAction(sitAct)).toBe(true);
    const st = evaluateActor3d({ role: "worker", expression: "neutral", action: sitAct, prop: "none", position: "center" }, 30, 90, 30);
    const pose = evaluateActorPose(st, 1.0, false, undefined, 1, undefined, { actorId: sitAct });
    expect(pose.kneeLRot).toBeLessThan(-0.5);
    expect(pose.kneeRRot).toBeLessThan(-0.5);
    expect(pose.bodyOffsetY).toBeLessThan(-0.1);
    if (sitAct === "sit_sleep") {
      expect(pose.eyeHeight).toBeLessThanOrEqual(0.05);
    }
    if (sitAct === "sit_raise_hand") {
      expect(pose.armRRot).toBeGreaterThan(2.0);
    }
  }

  // Cinematic multi-stage beats: faint drops smoothly; double_take snaps headShakeX; gavel_bang compresses on impact
  const faintStart = evaluateActorPose(evaluateActor3d({ role: "citizen", expression: "surprised", action: "faint", prop: "none", position: "center" }, 6, 90, 30), 0.2, false);
  const faintEnd = evaluateActorPose(evaluateActor3d({ role: "citizen", expression: "surprised", action: "faint", prop: "none", position: "center" }, 42, 90, 30), 1.4, false);
  expect(faintEnd.bodyOffsetY).toBeLessThan(faintStart.bodyOffsetY - 0.4);
  expect(faintEnd.eyeHeight).toBeLessThanOrEqual(0.05);

  const dtBefore = evaluateActorPose(evaluateActor3d({ role: "citizen", expression: "curious", action: "double_take", prop: "none", position: "center" }, 6, 90, 30), 0.2, false);
  const dtAfter = evaluateActorPose(evaluateActor3d({ role: "citizen", expression: "shocked", action: "double_take", prop: "none", position: "center" }, 18, 90, 30), 0.6, false);
  expect(dtBefore.headShakeX).toBeLessThan(0);
  expect(dtAfter.headShakeX).toBeGreaterThan(0);

  // Side-profile locomotion actions switch cleanly when facing left/right
  for (const loco of ["march", "swim_stroke", "climb_ladder", "dig_shovel", "steal_grab", "shove"] as const) {
    expect(resolveCharacterProfileLayout("right", "stand", loco).mode).toBe("side");
  }

  // Sleeping actions (horizontal `sleeping`, desk nap `sleep_desk`) + `zzz` FX
  const { CharacterFxSchema } = await import("../../src/script/scriptJson.js");
  expect(ActorActionSchema.safeParse("sleeping").success).toBe(true);
  expect(ActorActionSchema.safeParse("sleep_desk").success).toBe(true);
  expect(CharacterFxSchema.safeParse("zzz").success).toBe(true);
  expect(isSeatedAction("sleep_desk")).toBe(true);
  expect(isSeatedAction("sleeping")).toBe(false);

  const sleepPose = evaluateActorPose(evaluateActor3d({ role: "citizen", expression: "neutral", action: "sleeping", prop: "none", position: "center" }, 30, 90, 30), 1.0, false);
  expect(sleepPose.eyeHeight).toBeLessThanOrEqual(0.05);
  expect(sleepPose.kneeLRot).toBeLessThan(-0.1);
  expect(Math.abs(sleepPose.armRRot)).toBeLessThan(0.5); // rests along the body, not up in the air

  const deskSleepPose = evaluateActorPose(evaluateActor3d({ role: "worker", expression: "neutral", action: "sleep_desk", prop: "none", position: "center" }, 30, 90, 30), 1.0, false);
  expect(deskSleepPose.eyeHeight).toBeLessThanOrEqual(0.05);
  expect(deskSleepPose.kneeLRot).toBeLessThan(-0.5);
  expect(deskSleepPose.bodyOffsetY).toBeLessThan(-0.2);

  // Thumbs up & thumbs down approval/verdict gestures
  expect(ActorActionSchema.safeParse("thumbs_up").success).toBe(true);
  expect(ActorActionSchema.safeParse("thumbs_down").success).toBe(true);
  const tuPose = evaluateActorPose(evaluateActor3d({ role: "leader", expression: "happy", action: "thumbs_up", prop: "none", position: "center" }, 24, 90, 30), 0.8, false);
  const tdPose = evaluateActorPose(evaluateActor3d({ role: "leader", expression: "angry", action: "thumbs_down", prop: "none", position: "center" }, 24, 90, 30), 0.8, false);
  expect(tuPose.handR).toBe("thumbs_up");
  expect(tuPose.handRState.shape).toBe("thumbs_up");
  expect(tdPose.handR).toBe("thumbs_down");
  expect(tdPose.handRState.shape).toBe("thumbs_down");
});

test("dance action is smooth: valid schema, low-amplitude, no high-frequency jitter", async () => {
  const { ActorActionSchema } = await import("../../src/script/scriptJson.js");
  expect(ActorActionSchema.safeParse("dance").success).toBe(true);
  const st = evaluateActor3d({ role: "citizen", expression: "happy", action: "dance", prop: "none", position: "center" }, 30, 90, 30);
  let maxTilt = 0, maxStep = 0, maxLegStep = 0, maxHip = 0;
  let minLegL = Infinity, maxLegL = -Infinity;
  let prevTilt: number | null = null, prevLegL: number | null = null;
  for (let i = 0; i < 90; i++) {
    const pose = evaluateActorPose(st, i / 30, false, undefined, 1, undefined, { actorId: "dn1" });
    expect(Number.isFinite(pose.bodyOffsetY)).toBe(true);
    expect(Number.isFinite(pose.hipShiftX)).toBe(true);
    maxTilt = Math.max(maxTilt, Math.abs(pose.torsoTiltZ));
    maxHip = Math.max(maxHip, Math.abs(pose.hipShiftX));
    minLegL = Math.min(minLegL, pose.legLRot);
    maxLegL = Math.max(maxLegL, pose.legLRot);
    if (prevTilt !== null) maxStep = Math.max(maxStep, Math.abs(pose.torsoTiltZ - prevTilt));
    if (prevLegL !== null) maxLegStep = Math.max(maxLegStep, Math.abs(pose.legLRot - prevLegL));
    prevTilt = pose.torsoTiltZ;
    prevLegL = pose.legLRot;
  }
  expect(maxTilt).toBeLessThan(0.15);
  expect(maxStep).toBeLessThan(0.03); // frame-to-frame torso change stays gentle
  expect(maxLegStep).toBeLessThan(0.05); // smooth alternating leg step-touch, zero snaps
  expect(maxLegL - minLegL).toBeGreaterThan(0.12); // legs actively step/bend instead of frozen sticks
  expect(maxHip).toBeGreaterThan(0.08); // visible smooth lateral hip weight shift

  // Two dancers with different actorIds groove organically out of clone lockstep
  const p1 = evaluateActorPose(st, 0.5, false, undefined, 1, undefined, { actorId: "dancer_woman" });
  const p2 = evaluateActorPose(st, 0.5, false, undefined, 1, undefined, { actorId: "dancer_man" });
  expect(Math.abs(p1.hipShiftX - p2.hipShiftX)).toBeGreaterThan(0.01);

  // Even when dancing with terrified expression + walk choreography, dance stays silky smooth (no 25.5Hz shiver or flat side snap)
  const terrifiedWalkDance = evaluateActor3d(
    {
      role: "citizen",
      expression: "terrified",
      action: "dance",
      prop: "none",
      position: "center",
      choreography: [
        { atPct: 0, x: -1, z: 1, mode: "walk" },
        { atPct: 1, x: 1, z: 1, mode: "walk" },
      ],
    },
    30,
    90,
    30,
  );
  expect(resolveCharacterProfileLayout(terrifiedWalkDance.facing, terrifiedWalkDance.moveMode, terrifiedWalkDance.action).isSide).toBe(false);
  let maxArmStep = 0, prevArmL: number | null = null;
  for (let i = 0; i < 60; i++) {
    const pose = evaluateActorPose(terrifiedWalkDance, i / 30, false, undefined, 1, undefined, { actorId: "terrified_dancer" });
    if (prevArmL !== null) maxArmStep = Math.max(maxArmStep, Math.abs(pose.armLRot - prevArmL));
    prevArmL = pose.armLRot;
  }
  expect(maxArmStep).toBeLessThan(0.09); // zero high-frequency scareTremor jitter on arms
});

test("Rhubarb visemes map to distinct visemeKind and talking preserves emotional mouthCornerBias", () => {
  const base: CharacterSpec = { role: "citizen", expression: "angry", action: "standing", prop: "none", position: "center" };
  const stAngry = evaluateActor3d(base, 20, 90, 30);
  const pD = evaluateActorPose(stAngry, 0.5, true, "D");
  const pE = evaluateActorPose(stAngry, 0.5, true, "E");
  const pG = evaluateActorPose(stAngry, 0.5, true, "G");
  const pH = evaluateActorPose(stAngry, 0.5, true, "H");
  expect(pD.visemeKind).toBe("wide");
  expect(pE.visemeKind).toBe("round");
  expect(pG.visemeKind).toBe("dental");
  expect(pH.visemeKind).toBe("tongue");
  expect(pD.mouthCornerBias).toBeLessThan(-0.5);
  expect(pD.mouthMood).toBe("frown");

  const stHappy = evaluateActor3d({ ...base, expression: "happy" }, 20, 90, 30);
  const pHappyTalk = evaluateActorPose(stHappy, 0.5, true, "C");
  expect(pHappyTalk.visemeKind).toBe("parted");
  expect(pHappyTalk.mouthCornerBias).toBeGreaterThan(0.5);
  expect(pHappyTalk.mouthMood).toBe("smile");
});

test("cinematic follow-through produces bounded wristLag, turnDipY, unstretched walk, and brow emphasis lift", () => {
  const base: CharacterSpec = { role: "citizen", expression: "neutral", action: "standing", prop: "none", position: "center" };
  const stMidTurn = { ...evaluateActor3d(base, 20, 90, 30), turn: 0.45 };
  const pTurn = evaluateActorPose(stMidTurn, 0.5, false);
  expect(pTurn.turnDipY).toBeLessThan(0);

  const stWalk = { ...evaluateActor3d(base, 20, 90, 30), moveMode: "walk" as const, stridePhase: Math.PI / 2 };
  const pWalk = evaluateActorPose(stWalk, 0.5, false);
  expect(pWalk.squashY).toBe(1);
  expect(pWalk.squashX).toBe(1);
  expect(Math.abs(pWalk.wristLagL)).toBeLessThanOrEqual(0.18);
  expect(Math.abs(pWalk.wristLagR)).toBeLessThanOrEqual(0.18);

  const pCalm = evaluateActorPose(evaluateActor3d(base, 20, 90, 30), 0.5, true, "C", 1, undefined, { emphasisPulse: 0 });
  const pEmph = evaluateActorPose(evaluateActor3d(base, 20, 90, 30), 0.5, true, "C", 1, undefined, { emphasisPulse: 1 });
  expect(pEmph.browLiftY).toBeGreaterThan(pCalm.browLiftY);
});

test("side-view work/manual actions enforce side profile, forward two-hand reach, and keep excited/grin expressions", () => {
  const sideWorkActions = [
    "work_tool", "dig_shovel", "pour_flask", "crouch_inspect",
    "push_cart", "pulling", "row", "plant_rice", "hammer_forge", "crawl",
  ] as const;

  for (const act of sideWorkActions) {
    expect(isSideViewAction(act)).toBe(true);
    const rightLayout = resolveCharacterProfileLayout("right", "stand", act);
    expect(rightLayout.isSide).toBe(true);
    if (act !== "crawl" && act !== "plant_rice") {
      expect(rightLayout.leftArmZ).toBeGreaterThan(0);
      expect(rightLayout.rightArmZ).toBeLessThan(0);
    }
  }

  for (const act of ["work_tool", "dig_shovel", "pour_flask", "crouch_inspect"] as const) {
    const stRight = evaluateActor3d({ role: "scientist", expression: "determined", action: act, prop: "none", position: "center", facing: "right" }, 30, 90, 30);
    const pRight = evaluateActorPose(stRight, 0.5, false);
    expect(pRight.armLRot).toBeGreaterThan(0);
    expect(pRight.armRRot).toBeGreaterThan(0);

    const stLeft = evaluateActor3d({ role: "scientist", expression: "determined", action: act, prop: "none", position: "center", facing: "left" }, 30, 90, 30);
    const pLeft = evaluateActorPose(stLeft, 0.5, false);
    expect(pLeft.armLRot).toBeLessThan(0);
    expect(pLeft.armRRot).toBeLessThan(0);
  }

  // work_tool keeps expression-appropriate mouth instead of forcing a grit-teeth strain mouth (closed on determined)
  for (const exp of ["excited", "determined"] as const) {
    const stWork = evaluateActor3d({ role: "scientist", expression: exp, action: "work_tool", prop: "none", position: "center" }, 30, 90, 30);
    const pWork = evaluateActorPose(stWork, 0.5, false);
    expect(pWork.mouthMood).not.toBe("grit");
    if (exp === "determined") expect(pWork.mouthOpen).toBe(false);
  }

  // work_tool mallet head points FORWARD in the facing direction (never backward into the chest) for both right and left facing
  for (const [facing, dir] of [["right", 1], ["left", -1]] as const) {
    const st = evaluateActor3d({ role: "scientist", expression: "determined", action: "work_tool", prop: "none", position: "center", facing }, 30, 90, 30);
    const p = evaluateActorPose(st, 0.5, false);
    const armRTotal = p.torsoTiltZ + p.armRRot + p.elbowRRot;
    const [tipX, tipY] = contextualToolTipDir(armRTotal, "work_tool", dir);
    expect(tipX * dir).toBeGreaterThan(0);
    expect(tipY).toBeGreaterThan(0);
  }
});

test("stationary stand choreography holds a.facing instead of prematurely snapping to b.facing, and hop legs interpolate y altitude", () => {
  const spec = {
    role: "leader" as const,
    expression: "excited" as const,
    action: "celebrating" as const,
    prop: "none" as const,
    position: "center" as const,
    x: 0.05,
    z: 0.1,
    facing: "front" as const,
    choreography: [
      { atPct: 0, x: 0.05, y: 0, z: 0.1, mode: "stand" as const, facing: "front" as const },
      { atPct: 0.72, x: 0.05, y: 0, z: 0.1, mode: "stand" as const, facing: "right" as const },
      { atPct: 0.85, x: 4, y: 4, z: -3, mode: "hop" as const, facing: "right" as const },
      { atPct: 1, x: 10, y: 6, z: -8, mode: "hop" as const, facing: "right" as const },
    ],
  };
  // Mid-hold at 40%: must still face "front" and stay on the ground (y === 0)
  const midHold = evaluateActor3d(spec, 40, 100, 30);
  expect(midHold.facing).toBe("front");
  expect(midHold.y).toBe(0);
  // Takeoff anticipation crouch right after 72% (e.g. frame 73 -> rawT ~ 0.08): dips smoothly before launch
  const crouch = evaluateActor3d(spec, 73, 100, 30);
  expect(crouch.jumpCrouch ?? 0).toBeGreaterThan(0.2);
  // Mid-leap at 85%: turns "right", rises into the air (y >= 4), and enters athletic airborne jump pose
  const midLeap = evaluateActor3d(spec, 85, 100, 30);
  expect(midLeap.facing).toBe("right");
  expect(midLeap.y).toBeGreaterThanOrEqual(4);
  expect(midLeap.jumpPhase ?? 0).toBeGreaterThan(0.8);
  const leapPose = evaluateActorPose(midLeap, 2.8, false);
  expect(leapPose.legRRot).toBeGreaterThan(0.4);
  expect(leapPose.legLRot).toBeLessThan(-0.3);
});

test("collectJumpDustVfx emits automatic takeoff and landing dust clouds for jumping characters", () => {
  const dust = collectJumpDustVfx([
    {
      x: 0.05,
      z: 0.1,
      choreography: [
        { atPct: 0, x: 0.05, y: 0, z: 0.1, mode: "stand" },
        { atPct: 0.5, x: 0.05, y: 0, z: 0.1, mode: "stand" },
        { atPct: 0.75, x: 4, y: 3.5, z: -2, mode: "hop" },
        { atPct: 1, x: 8, y: 0, z: -4, mode: "hop" },
      ],
    },
  ], "#4E6B47");
  expect(dust).toHaveLength(2);
  expect(dust[0]).toMatchObject({ kind: "dust-cloud", pos: [0.05, 0.08, 0.1] });
  expect(dust[1]).toMatchObject({ kind: "dust-cloud", pos: [8, 0.08, -4] });
});

test("eating and hand-prop actions keep BOTH arms in front of the torso in 3/4 views so props never float detached", () => {
  for (const act of ["eat_fruit", "eat_kamayan", "sit_eat", "karaoke_sing", "ring_bell"] as const) {
    for (const facing of ["front-right", "front-left"] as const) {
      const layout = resolveCharacterProfileLayout(facing, "stand", act);
      expect(layout.leftArmZ).toBeGreaterThan(0);
      expect(layout.rightArmZ).toBeGreaterThan(0);
    }
  }
});
