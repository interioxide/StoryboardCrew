import { describe, expect, it } from "vitest";
import { aimGunPropTransform, evaluateActor3d, evaluateActorPose, snappyActingBlend } from "../../remotion/lib/actor3d.js";
import { computeCashStackLayout, parseCashAmountFromText } from "../../remotion/lib/cashStack.js";
import { activeShot, blendCameraPoses, camera3dPose, previousShot, setPieceFocus, shouldSmoothSwoop, type Camera3dPose } from "../../remotion/lib/camera3d.js";
import { blendLightMood, moodFor } from "../../remotion/lib/lighting.js";
import { sceneTransitionStyle, transitionFrames } from "../../remotion/lib/transitions.js";
import { screenDiveBlurPx, screenImpactFlashOpacity, screenSpeedLinesIntensity } from "../../remotion/lib/screenMotion.js";
import { ActorActionSchema, CharacterFxSchema, CharacterSpecSchema, Prop3dSchema, Scene3dSchema, SceneSchema, Shot3dSchema, Vfx3dSchema } from "../../src/script/scriptJson.js";

describe("RicksClips3000 Phase 1 DNA upgrades", () => {
  it("validates new Face FX, 3D VFX, smooth shot, and whip_swoop schema fields", () => {
    expect(CharacterFxSchema.parse("eye_glint")).toBe("eye_glint");
    expect(CharacterFxSchema.parse("rage_glow")).toBe("rage_glow");
    expect(Vfx3dSchema.parse({ kind: "mushroom-cloud", pos: [0, 0, -2], atWord: 4 }).kind).toBe("mushroom-cloud");
    expect(Vfx3dSchema.parse({ kind: "ground-cracks", pos: [0, 0, 0], glow: true }).kind).toBe("ground-cracks");
    expect(Vfx3dSchema.parse({ kind: "debris-burst", pos: [1, 0, 0], particleShape: "plane" }).kind).toBe("debris-burst");
    expect(Shot3dSchema.parse({ atWord: 5, camera: "close-up-push", smooth: true }).smooth).toBe(true);
    expect(SceneSchema.shape.transition.parse("whip_swoop")).toBe("whip_swoop");
  });

  it("snappyActingBlend hits crisp anticipation (-0.16) and overshoot (+1.14) before settling at 1", () => {
    expect(snappyActingBlend(0)).toBe(0);
    expect(snappyActingBlend(0.16)).toBeCloseTo(-0.16, 4);
    expect(snappyActingBlend(0.64)).toBeCloseTo(1.14, 4);
    expect(snappyActingBlend(1)).toBe(1);
  });

  it("blendCameraPoses smoothly interpolates poses and adds mid-swoop banking roll", () => {
    const a: Camera3dPose = { pos: [-4, 2, 10], lookAt: [-2, 1.5, 0], fov: 46, roll: 0, up: [0, 1, 0] };
    const b: Camera3dPose = { pos: [4, 3, 6], lookAt: [2, 2.0, 0], fov: 38, roll: 0, up: [0, 1, 0] };
    const mid = blendCameraPoses(a, b, 0.5);
    expect(mid.pos[0]).toBeCloseTo(0, 4);
    expect(mid.fov).toBeCloseTo(42, 4);
    expect(mid.roll).toBeGreaterThan(0.03);
    const end = blendCameraPoses(a, b, 1);
    expect(end.pos).toEqual(b.pos);
    expect(end.roll).toBeCloseTo(0, 6);
  });

  it("activeShot and previousShot preserve smooth flag across multi-beat scenes", () => {
    const spec = {
      camera: "dolly-in" as const,
      shots: [{ atPct: 0.5, camera: "orbit-right" as const, smooth: true }],
    };
    const cur = activeShot(spec, 0.6);
    expect(cur.index).toBe(1);
    expect(cur.smooth).toBe(true);
    const prev = previousShot(spec, cur.index);
    expect(prev?.index).toBe(0);
    expect(prev?.camera).toBe("dolly-in");
  });

  it("shouldSmoothSwoop enables smooth virtual-drone swoops by default except for instant shock cuts", () => {
    expect(shouldSmoothSwoop("orbit-right")).toBe(true);
    expect(shouldSmoothSwoop("dolly-in")).toBe(true);
    expect(shouldSmoothSwoop("spiral-crane")).toBe(true);
    expect(shouldSmoothSwoop("orbit-right", false)).toBe(false);
    expect(shouldSmoothSwoop("crash-zoom")).toBe(false);
    expect(shouldSmoothSwoop("impact-shake")).toBe(false);
    expect(shouldSmoothSwoop("crash-zoom", true)).toBe(true);
  });

  it("screenSpeedLinesIntensity and screenImpactFlashOpacity respond to whip cameras and high impact jolts", () => {
    expect(screenSpeedLinesIntensity("dolly-in", 0.2, 0)).toBe(0);
    expect(screenSpeedLinesIntensity("whip-pan", 0.17, 0)).toBeGreaterThan(0.7);
    expect(screenSpeedLinesIntensity("dolly-in", 0.5, 0.85)).toBeGreaterThan(0.6);
    expect(screenImpactFlashOpacity(0.5)).toBe(0);
    expect(screenImpactFlashOpacity(0.95)).toBeGreaterThan(0.25);
    expect(screenImpactFlashOpacity(1.0)).toBeLessThanOrEqual(0.38);
  });

  it("whip_swoop transition overlaps for 10 frames at 30fps and keeps full opacity with motion blur", () => {
    expect(transitionFrames("whip_swoop", 30)).toBe(10);
    const outMid = sceneTransitionStyle("whip_swoop", "out", 0.5, 1080, 1920);
    const inMid = sceneTransitionStyle("whip_swoop", "in", 0.5, 1080, 1920);
    expect(outMid.opacity).toBe(1);
    expect(inMid.opacity).toBe(1);
    expect(String(outMid.filter)).toContain("blur(");
    expect(String(inMid.transform)).toContain("scale(");
  });

  it("validates Phase 2 schema fields: sky_vault, projectile-track, cutaway underground, lightingTo, smoke-trails", () => {
    expect(SceneSchema.shape.transition.parse("sky_vault")).toBe("sky_vault");
    expect(Vfx3dSchema.parse({ kind: "smoke-trails", pos: [0, 1, -2], count: 8 }).kind).toBe("smoke-trails");
    const parsed = Scene3dSchema.parse({
      camera: "projectile-track",
      focusSetPiece: "bullet",
      lighting: "day",
      lightingTo: "night",
      enclosure: { type: "room", cutaway: "underground" },
    });
    expect(parsed.camera).toBe("projectile-track");
    expect(parsed.lightingTo).toBe("night");
    expect(parsed.enclosure?.cutaway).toBe("underground");
  });

  it("sky_vault transition runs 12 frames at 30fps with vertical sweep and bright cloud-blur midpoint", () => {
    expect(transitionFrames("sky_vault", 30)).toBe(12);
    const outMid = sceneTransitionStyle("sky_vault", "out", 0.5, 1080, 1920);
    const inMid = sceneTransitionStyle("sky_vault", "in", 0.5, 1080, 1920);
    expect(outMid.opacity).toBe(1);
    expect(inMid.opacity).toBe(1);
    expect(String(outMid.filter)).toContain("brightness(");
    expect(String(inMid.transform)).toContain("translate3d(0,");
  });

  it("aerial-dive camera starts at airborne focusPoint (airplane POV) and dives smoothly onto target actor", () => {
    const startPose = camera3dPose("aerial-dive", 0, 90, 0, {
      focusPoint: [-2, 9.2, 6.5],
      targetPos: [0, 0, 0.2],
    });
    const endPose = camera3dPose("aerial-dive", 89, 90, 0, {
      focusPoint: [-2, 9.2, 6.5],
      targetPos: [0, 0, 0.2],
    });
    expect(startPose.pos[1]).toBeGreaterThan(9.5);
    expect(endPose.pos[1]).toBeLessThan(3.0);
    expect(endPose.lookAt[0]).toBeCloseTo(0, 3);
    expect(screenSpeedLinesIntensity("aerial-dive", 0.22, 0)).toBeGreaterThan(0.5);
    expect(screenDiveBlurPx("aerial-dive", 0.24)).toBeGreaterThan(5.0);
    expect(screenDiveBlurPx("aerial-dive", 0.55)).toBe(0);
    expect(screenDiveBlurPx("dolly-in", 0.24)).toBe(0);
  });

  it("projectile-track camera follows animated flyby setPiece over time and activates speed lines", () => {
    const pieces = [{
      name: "bullet",
      pos: [0, 1.2, 0] as [number, number, number],
      rotY: Math.PI / 2,
      anim: { kind: "flyby" as const, amp: 1, freq: 1 },
      parts: [{ shape: "cylinder" as const, pos: [0, 0, 0] as [number, number, number], size: [0.2, 0.5, 0.2] as [number, number, number], color: "#D4AF37" }],
    }];
    const f0 = setPieceFocus(pieces, "bullet", 0)!;
    const f1 = setPieceFocus(pieces, "bullet", 1.5)!;
    expect(f1.point[0]).toBeGreaterThan(f0.point[0] + 4);
    const pose0 = camera3dPose("projectile-track", 0, 60, 0, { focusPoint: f0.point, focusSize: f0.size, focusRotY: f0.rotY });
    const pose1 = camera3dPose("projectile-track", 45, 60, 0, { focusPoint: f1.point, focusSize: f1.size, focusRotY: f1.rotY });
    expect(pose1.pos[0]).toBeGreaterThan(pose0.pos[0] + 4);
    expect(screenSpeedLinesIntensity("projectile-track", 0.5, 0)).toBeGreaterThan(0.4);
  });

  it("blendLightMood smoothly sweeps day -> night sky, intensity, and grade", () => {
    const day = moodFor("day");
    const night = moodFor("night");
    const mid = blendLightMood("day", "night", 0.5);
    expect(mid.ambientIntensity).toBeCloseTo((day.ambientIntensity + night.ambientIntensity) / 2, 3);
    expect(mid.skyZenith).not.toBe(day.skyZenith);
    expect(mid.skyZenith).not.toBe(night.skyZenith);
    expect(blendLightMood("day", "night", 0)).toEqual(day);
    expect(blendLightMood("day", "night", 1)).toEqual(night);
  });

  it("validates cash-stack currency/denomination and showSourceCredit schema fields", () => {
    const s3 = Scene3dSchema.parse({
      props: [{ type: "cash-stack", currency: "₱", denomination: "1000", x: 0, y: 0.6, z: 1.5, scale: 0.7 }],
    });
    expect(s3.props[0]?.currency).toBe("₱");
    expect(s3.props[0]?.denomination).toBe("1000");
  });

  it("levels firearms horizontally in aim_weapon / quick_draw for both right and left facing targets", () => {
    const rightAim = aimGunPropTransform("musket", "aim_weapon", 1.5, 1);
    expect(rightAim.active).toBe(true);
    expect(rightAim.scaleX).toBe(1);
    // World barrel angle = armRTotal + rotZ - 0.55 == -PI/2 (horizontal right)
    expect(1.5 + rightAim.rotZ - 0.55).toBeCloseTo(-Math.PI / 2, 4);

    const leftAim = aimGunPropTransform("musket", "aim_weapon", -1.5, -1);
    expect(leftAim.active).toBe(true);
    expect(leftAim.scaleX).toBe(-1);
    // Mirrored world barrel angle = armRTotal + rotZ + 0.55 == +PI/2 (horizontal left)
    expect(-1.5 + leftAim.rotZ + 0.55).toBeCloseTo(Math.PI / 2, 4);

    expect(aimGunPropTransform("musket", "standing", 0, 1).active).toBe(false);
  });

  it("validates 6 new RicksClips3000 scene actions and up to 6 chained reactions", () => {
    for (const act of ["hands_on_hips", "faceplant", "dive_cover", "sip_cup", "quick_draw", "finger_wag"] as const) {
      expect(ActorActionSchema.parse(act)).toBe(act);
    }
    const ch = CharacterSpecSchema.parse({
      role: "worker",
      expression: "neutral",
      action: "hands_on_hips",
      reactions: [
        { atPct: 0.1, expression: "curious" },
        { atPct: 0.25, expression: "suspicious" },
        { atPct: 0.4, expression: "shocked", action: "dive_cover" },
        { atPct: 0.55, expression: "angry", action: "finger_wag" },
        { atPct: 0.75, expression: "smug", action: "sip_cup" },
        { atPct: 0.9, expression: "deadpan", action: "quick_draw" },
      ],
    });
    expect(ch.reactions).toHaveLength(6);
  });

  it("staggers reaction lead-lag (eyes -> head +2f -> body +4f) and produces grounded stances, browAsym, and grit mouth", () => {
    const spec = CharacterSpecSchema.parse({
      role: "worker",
      expression: "neutral",
      action: "standing",
      reactions: [{ atPct: 0.5, expression: "angry", action: "hands_on_hips" }],
    });
    // 2 frames after reaction at frame 45 (duration 90 frames, 30 fps):
    // eyes/expression are already moving, head has started its anticipation dip, body hasn't started yet.
    const stEarly = evaluateActor3d(spec, 47, 90, 30);
    expect(stEarly.expressionBlend).toBeGreaterThan(0.5);
    expect(stEarly.headBlend).not.toBe(0);
    expect(stEarly.bodyBlend).toBe(0);

    // 5 frames after reaction: expression has already settled at 1, head is swinging/overshooting ahead of body
    const stMid = evaluateActor3d(spec, 50, 90, 30);
    expect(stMid.expressionBlend).toBe(1);
    expect(stMid.headBlend ?? 0).toBeGreaterThan(stMid.bodyBlend ?? 1);

    // Grounded standing contrapposto (never 0,0,0,0 rigid sticks)
    const calmPose = evaluateActorPose(evaluateActor3d(CharacterSpecSchema.parse({ role: "worker", expression: "neutral", action: "standing" }), 10, 90, 30), 10, false, undefined);
    expect(Math.abs(calmPose.legRRot)).toBeGreaterThan(0.04);
    expect(Math.abs(calmPose.kneeRRot)).toBeGreaterThan(0.05);

    // Wide braced stance + grit mouth on angry; somber worried stays soft frown
    const angryPose = evaluateActorPose(evaluateActor3d(CharacterSpecSchema.parse({ role: "worker", expression: "angry", action: "hands_on_hips" }), 30, 90, 30), 30, false, undefined);
    expect(angryPose.mouthMood).toBe("grit");
    expect(Math.abs(angryPose.legLRot)).toBeGreaterThanOrEqual(0.2);

    const worriedPose = evaluateActorPose(evaluateActor3d(CharacterSpecSchema.parse({ role: "worker", expression: "worried", action: "standing" }), 30, 90, 30), 30, false, undefined);
    expect(worriedPose.mouthMood).toBe("frown");

    // Asymmetric cocked brow on smug
    const smugPose = evaluateActorPose(evaluateActor3d(CharacterSpecSchema.parse({ role: "worker", expression: "smug", action: "sip_cup" }), 30, 90, 30), 30, false, undefined);
    expect(smugPose.browAsym).toBeGreaterThan(0.7);
  });

  it("aligns cash-stack bundle count and strap labels to script amounts and parses narration text", () => {
    expect(parseCashAmountFromText("Ang pang-akit, bonus na hanggang ₱400,000!")).toEqual({ currency: "₱", amount: 400000 });
    expect(parseCashAmountFromText("₱400K na Bonus")).toEqual({ currency: "₱", amount: 400000 });
    expect(parseCashAmountFromText("Paid $1.5 million in cash")).toEqual({ currency: "$", amount: 1_500_000 });

    // ₱400,000 in ₱1,000 notes -> 4 standard 100-bill bundles labeled ₱100K
    const php400k = computeCashStackLayout({ currency: "₱", denomination: "1000", amount: 400000 });
    expect(php400k.bundleCount).toBe(4);
    expect(php400k.bundles).toHaveLength(4);
    expect(php400k.strapLabel).toBe("₱100K");

    // Partial single bundle ($500 in $100 notes)
    const usd500 = computeCashStackLayout({ currency: "$", denomination: "100", amount: 500 });
    expect(usd500.bundleCount).toBe(1);
    expect(usd500.strapLabel).toBe("$500");

    // Schema accepts optional amount on cash-stack
    const parsedProp = Prop3dSchema.parse({ type: "cash-stack", currency: "₱", denomination: "1000", amount: 400000, x: 0, z: 0 });
    expect(parsedProp.amount).toBe(400000);
  });
});
