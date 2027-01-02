import { describe, expect, test } from "vitest";
import {
  CROWD_CHARACTER_SCALE,
  MAX_NECK_YAW,
  classifyHumanBoneRegion,
  crowdBlinkAmount,
  crowdCapeSwayAngle,
  crowdMemberTraits,
  crowdMotion,
  evaluateCrowdMember,
  evaluateCrowdOrigin,
  resolveCrowdMemberWardrobe,
  selectHumanClipName,
  type Vec3,
} from "../../remotion/lib/crowd3d.js";
import type { CrowdSpec } from "../../src/script/scriptJson.js";

function dist(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

describe("crowdMemberTraits", () => {
  test("is 100% deterministic for the same index and options", () => {
    const a = crowdMemberTraits(7, { era: "modern", behavior: "cheer", props: "flags" });
    const b = crowdMemberTraits(7, { era: "modern", behavior: "cheer", props: "flags" });
    expect(a).toEqual(b);
  });

  test("filters anachronistic items out of historical eras", () => {
    for (const era of ["ancient", "medieval", "renaissance", "early-modern"] as const) {
      for (let i = 0; i < 40; i++) {
        const t = crowdMemberTraits(i, { era, behavior: "watch", props: "phones" });
        expect(t.hatKind).not.toBe("cap");
        expect(t.hatKind).not.toBe("fedora");
        expect(t.collarStyle).not.toBe("tie");
        expect(t.hasGlasses).toBe(false);
        expect(t.heldProp).toBe("none");
      }
    }
  });

  test("produces diverse hairstyles, outerwear, sleeves, headwear, and glasses in modern crowds", () => {
    const hairStyles = new Set<string>();
    const outerwear = new Set<string>();
    const sleeves = new Set<string>();
    const hats = new Set<string>();
    let glassesCount = 0;
    let phonesCount = 0;

    for (let i = 0; i < 60; i++) {
      const t = crowdMemberTraits(i, { era: "modern", behavior: "cheer", props: "phones" });
      hairStyles.add(t.hairStyle);
      outerwear.add(t.outerwear);
      sleeves.add(t.sleeveStyle);
      hats.add(t.hatKind);
      if (t.hasGlasses) glassesCount++;
      if (t.heldProp === "phone") phonesCount++;
    }

    expect(hairStyles.size).toBeGreaterThanOrEqual(6);
    expect(outerwear.size).toBeGreaterThanOrEqual(3);
    expect(sleeves.size).toBe(3);
    expect(hats.has("cap")).toBe(true);
    expect(glassesCount).toBeGreaterThan(0);
    expect(phonesCount).toBeGreaterThan(0);
  });

  test("auto props stay clean on watch/cheer/dance and add placards only on protest", () => {
    let watchProps = 0;
    let protestSigns = 0;
    for (let i = 0; i < 40; i++) {
      if (crowdMemberTraits(i, { era: "modern", behavior: "watch", props: "auto" }).heldProp !== "none") watchProps++;
      if (crowdMemberTraits(i, { era: "modern", behavior: "protest", props: "auto" }).heldProp === "sign") protestSigns++;
    }
    expect(watchProps).toBe(0);
    expect(protestSigns).toBeGreaterThan(5);
  });
});

describe("crowdBlinkAmount & crowdMotion", () => {
  test("staggers deterministic blinks and stays open most of the time", () => {
    let blinkFrames = 0;
    let openFrames = 0;
    for (let step = 0; step < 300; step++) {
      const b = crowdBlinkAmount(3, step * 0.03);
      expect(b).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThanOrEqual(1);
      if (b > 0.5) blinkFrames++;
      if (b === 0) openFrames++;
    }
    expect(blinkFrames).toBeGreaterThan(0);
    expect(openFrames).toBeGreaterThan(blinkFrames * 10);
  });

  test("crowdMotion ramps armsUp smoothly after cheerS", () => {
    const [, before] = crowdMotion(2, 1.0, 2.0);
    const [, after] = crowdMotion(2, 3.0, 2.0);
    expect(before).toBe(0);
    expect(after).toBe(1);
  });
});

describe("evaluateCrowdMember kinematics & lookAt", () => {
  const baseSpec: CrowdSpec = {
    pos: [0, -4],
    rows: 2,
    cols: 5,
    spacing: 0.85,
    behavior: "watch",
  };

  test("preserves joint continuity for 2-segment legs and arms across all behaviors", () => {
    for (const behavior of ["watch", "cheer", "dance", "protest", "march", "sit", "stroll", "panic"] as const) {
      const spec: CrowdSpec = { ...baseSpec, behavior };
      const traits = crowdMemberTraits(4, { era: "modern", behavior });
      const pose = evaluateCrowdMember(4, spec, traits, 1.75, undefined);
      const h = traits.heightScale;

      for (const leg of pose.legs) {
        expect(leg.kneeBend).toBeGreaterThanOrEqual(0);
        // Thigh length is exact 0.36 * h (plus tiny 0.02 lateral splay)
        expect(dist(leg.hip, leg.knee)).toBeCloseTo(Math.hypot(0.36 * h, 0.02), 2);
        // Ankle never sinks underground
        expect(leg.ankle[1]).toBeGreaterThanOrEqual(0.05);
        expect(leg.shoePos[1]).toBeGreaterThanOrEqual(0.044);
      }

      for (const arm of pose.arms) {
        expect(dist(arm.shoulder, arm.elbow)).toBeCloseTo(0.27 * h, 2);
        expect(dist(arm.elbow, arm.wrist)).toBeCloseTo(0.25 * h, 2);
      }
    }
  });

  test("sit posture lowers hips and bends knees ~85 degrees", () => {
    const traits = crowdMemberTraits(2, { era: "modern", behavior: "sit" });
    const sitPose = evaluateCrowdMember(2, { ...baseSpec, behavior: "sit" }, traits, 1.0, undefined);
    const watchPose = evaluateCrowdMember(2, { ...baseSpec, behavior: "watch" }, traits, 1.0, undefined);
    expect(sitPose.isSeated).toBe(true);
    expect(sitPose.hipY).toBeLessThan(watchPose.hipY - 0.15);
    expect(sitPose.legs[0].kneeBend).toBeGreaterThan(1.3);
    expect(sitPose.legs[1].kneeBend).toBeGreaterThan(1.3);
  });

  test("march and panic produce active knee flexion during stride", () => {
    for (const behavior of ["march", "panic"] as const) {
      const traits = crowdMemberTraits(1, { era: "modern", behavior });
      let maxKnee = 0;
      for (let t = 0; t < 2; t += 0.05) {
        const pose = evaluateCrowdMember(1, { ...baseSpec, behavior }, traits, t, undefined);
        maxKnee = Math.max(maxKnee, pose.legs[0].kneeBend, pose.legs[1].kneeBend);
      }
      expect(maxKnee).toBeGreaterThan(0.45);
    }
  });

  test("lookAt turns heads toward focal target and clamps neck rotation within ±MAX_NECK_YAW", () => {
    const traits = crowdMemberTraits(0, { era: "modern", behavior: "watch" });
    const leftSpec: CrowdSpec = { ...baseSpec, lookAt: [-10, 0] };
    const rightSpec: CrowdSpec = { ...baseSpec, lookAt: [10, 0] };
    const behindSpec: CrowdSpec = { ...baseSpec, lookAt: [0, -20] };

    const leftPose = evaluateCrowdMember(0, leftSpec, traits, 0.5, undefined);
    const rightPose = evaluateCrowdMember(0, rightSpec, traits, 0.5, undefined);
    const behindPose = evaluateCrowdMember(0, behindSpec, traits, 0.5, undefined);

    expect(leftPose.headYaw).toBeLessThan(rightPose.headYaw);
    for (const p of [leftPose, rightPose, behindPose]) {
      expect(Math.abs(p.headYaw - p.shoulderYaw)).toBeLessThanOrEqual(MAX_NECK_YAW + 1e-6);
    }
    expect(CROWD_CHARACTER_SCALE).toBe(1.24);
  });

  test("frame evaluation is order-independent", () => {
    const spec: CrowdSpec = { ...baseSpec, behavior: "dance", lookAt: [2, 3], props: "flags" };
    const traits = crowdMemberTraits(5, { era: "modern", behavior: "dance", props: "flags" });
    const p1 = evaluateCrowdMember(5, spec, traits, 2.34, 1.0);
    evaluateCrowdMember(5, spec, traits, 9.99, 1.0);
    const p2 = evaluateCrowdMember(5, spec, traits, 2.34, 1.0);
    expect(p1).toEqual(p2);
  });

  test("classifies human GLB bones into clothing regions and maps behaviors to animation clips", () => {
    expect(classifyHumanBoneRegion("Head", "long")).toBe("skin");
    expect(classifyHumanBoneRegion("LeftHand", "long")).toBe("skin");
    expect(classifyHumanBoneRegion("LeftForeArm", "long")).toBe("outfit");
    expect(classifyHumanBoneRegion("LeftForeArm", "short")).toBe("skin");
    expect(classifyHumanBoneRegion("Spine2", "short")).toBe("outfit");
    expect(classifyHumanBoneRegion("LeftUpLeg", "long")).toBe("trouser");
    expect(classifyHumanBoneRegion("RightFoot", "long")).toBe("shoe");

    const clips = [
      "Human Armature|Idle",
      "Human Armature|Walk",
      "Human Armature|Run",
      "Human Armature|Jump",
      "Human Armature|Punch",
      "Human Armature|Working",
    ];
    expect(selectHumanClipName("panic", clips)).toBe("Human Armature|Run");
    expect(selectHumanClipName("march", clips)).toBe("Human Armature|Walk");
    expect(selectHumanClipName("stand", clips, true)).toBe("Human Armature|Jump");
    expect(selectHumanClipName("work", clips)).toBe("Human Armature|Working");
    expect(selectHumanClipName("stand", clips, false)).toBe("Human Armature|Idle");
  });

  test("resolves explicit faction wardrobes, era defaults, commander-only capes, and deterministic cape sway", () => {
    const spec: CrowdSpec = {
      pos: [0, -4],
      rows: 2,
      cols: 5,
      behavior: "march",
      colors: ["#E8E2D5", "#B82925"],
      wardrobe: {
        clothing: "armor-lamellar",
        headwear: "helmet-chinese",
        cape: "commander-only",
        capeColor: "#EAE5DA",
        footwear: "greaves",
        gear: "spear",
        shield: "round",
        shieldColor: "#8C221E",
        accessories: ["pauldrons", "belt-plaque", "sash"],
        trimColor: "#C9A962",
      },
    };
    const t0 = crowdMemberTraits(0, { colors: spec.colors, era: "ancient", behavior: "march" });
    const t2 = crowdMemberTraits(2, { colors: spec.colors, era: "ancient", behavior: "march" });
    const w0 = resolveCrowdMemberWardrobe(0, spec, "ancient", t0);
    const w2 = resolveCrowdMemberWardrobe(2, spec, "ancient", t2);
    expect(w0.clothing).toBe("armor-lamellar");
    expect(w0.headwear).toBe("helmet-chinese");
    expect(w0.cape).toBe("long");
    expect(w2.cape).toBe("none");
    expect(w0.footwear).toBe("greaves");
    expect(w0.gear).toBe("spear");
    expect(w0.shield).toBe("round");
    expect(w0.accessories).toEqual(["pauldrons", "belt-plaque", "sash"]);

    // Bow gear disables shield automatically so archers hold bows with both hands clear
    const bowSpec: CrowdSpec = { ...spec, wardrobe: { ...spec.wardrobe, gear: "bow", shield: "auto" } };
    expect(resolveCrowdMemberWardrobe(1, bowSpec, "ancient", t2).shield).toBe("none");

    // Cape sway is deterministic and stronger when running/panicking than idle
    const swayIdle = crowdCapeSwayAngle(1.2, 0.5, "watch");
    const swayPanic = crowdCapeSwayAngle(1.2, 0.5, "panic");
    expect(swayIdle).toBeCloseTo(crowdCapeSwayAngle(1.2, 0.5, "watch"), 6);
    expect(swayPanic).toBeGreaterThan(swayIdle);
  });

  test("evaluateCrowdOrigin advances smoothly from pos to moveTo and auto-orients along travel heading", () => {
    const moving: CrowdSpec = { pos: [22, -2], moveTo: [8, -2], behavior: "march" };
    const start = evaluateCrowdOrigin(moving, 0, 91);
    const mid = evaluateCrowdOrigin(moving, 45, 91);
    const end = evaluateCrowdOrigin(moving, 90, 91);
    expect(start.x).toBeCloseTo(22, 4);
    expect(mid.x).toBeCloseTo(15, 2);
    expect(end.x).toBeCloseTo(8, 4);
    expect(start.rotY).toBeCloseTo(-Math.PI / 2, 4);

    // Without moveTo, crowd stays fixed at pos with its explicit or default rotY
    const still: CrowdSpec = { pos: [4, -5], rotY: 0.4 };
    expect(evaluateCrowdOrigin(still, 45, 90)).toEqual({ x: 4, z: -5, rotY: 0.4 });
  });
});
