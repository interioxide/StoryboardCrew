import { describe, expect, test } from "vitest";
import {
  GARMENT_FINISHES,
  beltBuckleWidth,
  footwearHemLayer,
  garmentMaterialProps,
  lowerGarmentKinematics,
  lowerGarmentScale,
  resolveHairUnderHeadwear,
  sleeveRenderConfig,
  upperGarmentFinish,
} from "../../remotion/lib/clothing.js";

describe("2D character clothing finishes, sleeves, and multi-view proportions", () => {
  test("garmentMaterialProps differentiates metal, leather, silk, and matte fabric finishes", () => {
    const metal = garmentMaterialProps("metal");
    const fabric = garmentMaterialProps("fabric");
    const leather = garmentMaterialProps("leather");
    const silk = garmentMaterialProps("silk");
    expect(metal.metalness).toBeGreaterThan(0.7);
    expect(metal.roughness).toBeLessThan(0.35);
    expect(fabric.metalness).toBe(0);
    expect(fabric.roughness).toBeGreaterThanOrEqual(0.85);
    expect(leather.roughness).toBeLessThan(fabric.roughness);
    expect(silk.roughness).toBeLessThan(leather.roughness);
    expect(Object.keys(GARMENT_FINISHES)).toEqual(["fabric", "leather", "metal", "silk"]);
    expect(upperGarmentFinish("cuirass")).toBe("metal");
    expect(upperGarmentFinish("kimono")).toBe("silk");
    expect(upperGarmentFinish("blazer")).toBe("fabric");
  });

  test("sleeveRenderConfig handles all 5 schema sleeve styles with proper splits and widths", () => {
    const full = sleeveRenderConfig("full", "#2563EB", "#E6B89C", "#1E3A8A");
    expect(full.split).toBeUndefined();
    expect(full.blendShoulder).toBe(true);

    const short = sleeveRenderConfig("short", "#2563EB", "#E6B89C", "#1E3A8A");
    expect(short.split?.distalColor).toBe("#E6B89C");
    expect(short.split?.splitAt).toBeLessThan(0.5);

    const rolled = sleeveRenderConfig("rolled", "#2563EB", "#E6B89C", "#1E3A8A");
    expect(rolled.split?.distalColor).toBe("#E6B89C");
    expect(rolled.split?.splitAt).toBeGreaterThan(0.55);

    const wide = sleeveRenderConfig("wide", "#2563EB", "#E6B89C", "#1E3A8A");
    expect(Array.isArray(wide.widths)).toBe(true);
    expect((wide.widths as readonly number[])[2]).toBeGreaterThan((wide.widths as readonly number[])[0]!);

    const sleeveless = sleeveRenderConfig("sleeveless", "#2563EB", "#E6B89C", "#1E3A8A");
    expect(sleeveless.proximalColor).toBe("#E6B89C");
    expect(sleeveless.blendShoulder).toBe(false);
  });

  test("lowerGarmentScale narrows side/3/4 silhouettes and adds dynamic stride flare", () => {
    const front = lowerGarmentScale("front", 1, 0);
    const tq = lowerGarmentScale("three-quarter", 0.82, 0);
    const sideStand = lowerGarmentScale("side", 0.64, 0);
    const sideWalk = lowerGarmentScale("side", 0.64, 0.35);
    expect(front.widthScale).toBe(1);
    expect(tq.widthScale).toBeLessThan(front.widthScale);
    expect(sideStand.widthScale).toBeLessThan(tq.widthScale);
    expect(sideWalk.strideFlare).toBeGreaterThan(sideStand.strideFlare);
  });

  test("beltBuckleWidth and footwearHemLayer adapt cleanly across profile views and boot styles", () => {
    expect(beltBuckleWidth("front")).toBeGreaterThan(beltBuckleWidth("side"));
    expect(beltBuckleWidth("side")).toBeGreaterThan(0);
    expect(beltBuckleWidth("back")).toBe(0);

    const boots = footwearHemLayer("boots");
    const shoes = footwearHemLayer("shoes");
    const sneakers = footwearHemLayer("sneakers");
    expect(boots.tucked).toBe(true);
    expect(boots.shoeZDelta).toBeGreaterThan(shoes.shoeZDelta);
    expect(shoes.tucked).toBe(false);
    expect(shoes.legDrop).toBeGreaterThan(0);
    // Regression: every footwear style must clear HoseLimb cuff (+0.004) + |OUTLINE_Z| (0.004) to prevent Z-fighting
    for (const style of ["shoes", "sneakers", "boots", "combat-boots", "greaves", "barefoot", "sandals", "waraji"]) {
      expect(footwearHemLayer(style).shoeZDelta).toBeGreaterThan(0.008);
    }
    expect(sneakers.shoeZDelta).toBe(shoes.shoeZDelta);
  });

  test("resolveHairUnderHeadwear keeps hair visible under helmets while suppressing full cloth enclosures", () => {
    for (const helmet of ["helmet", "kabuto", "visor-helmet", "morion", "roman-galea", "viking-helmet"]) {
      const res = resolveHairUnderHeadwear("long", helmet);
      expect(res.renderHair, helmet).toBe(true);
      expect(res.underHat, helmet).toBe(true);
      expect(res.underHelmet, helmet).toBe(true);
    }

    for (const enclosure of ["hood", "headscarf", "hijab"]) {
      const res = resolveHairUnderHeadwear("long", enclosure);
      expect(res.renderHair, enclosure).toBe(false);
    }

    expect(resolveHairUnderHeadwear("long", "headband")).toEqual({
      renderHair: true,
      underHat: false,
      underHelmet: false,
    });
    expect(resolveHairUnderHeadwear("bald", "helmet").renderHair).toBe(false);
    expect(resolveHairUnderHeadwear(undefined, "helmet").renderHair).toBe(false);
  });

  test("lowerGarmentKinematics tracks articulated leg swing, knees, shins, and running stride flare", () => {
    const idle = lowerGarmentKinematics({
      leftHipX: -0.2,
      rightHipX: 0.2,
      leftLegRot: 0,
      rightLegRot: 0,
      leftKneeRot: 0,
      rightKneeRot: 0,
    });
    expect(idle.leftLegRot).toBe(0);
    expect(idle.rightLegRot).toBe(0);
    expect(idle.skirtFlare).toBe(0);
    expect(idle.skirtTiltRot).toBe(0);
    expect(idle.leftKneePos[0]).toBeCloseTo(-0.2, 5);
    expect(idle.leftKneePos[1]).toBeCloseTo(0.5, 5);

    const running = lowerGarmentKinematics({
      leftHipX: -0.18,
      rightHipX: 0.18,
      leftLegRot: 0.72,
      rightLegRot: -0.64,
      leftKneeRot: -0.45,
      rightKneeRot: -0.55,
    }, 0.68);
    expect(running.leftLegRot).toBeCloseTo(0.72, 5);
    expect(running.rightLegRot).toBeCloseTo(-0.64, 5);
    expect(running.leftShinRot).toBeCloseTo(0.72 - 0.45, 5);
    expect(running.rightShinRot).toBeCloseTo(-0.64 - 0.55, 5);
    expect(running.leftKneePos[0]).toBeCloseTo(-0.18 + 0.42 * Math.sin(0.72), 5);
    expect(running.leftKneePos[1]).toBeCloseTo(0.92 - 0.42 * Math.cos(0.72), 5);
    expect(running.rightKneePos[0]).toBeCloseTo(0.18 + 0.42 * Math.sin(-0.64), 5);
    expect(running.skirtFlare).toBeGreaterThan(0.5);
    expect(running.skirtFlare).toBeLessThanOrEqual(0.85);
    expect(Math.abs(running.flapSwingRot)).toBeGreaterThan(0.1);
  });
});
