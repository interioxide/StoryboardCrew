import { describe, expect, test } from "vitest";
import * as THREE from "three";
import {
  buildLimbScale,
  makeBlinkArcShape,
  makeEarConchaShape,
  makeEarShape,
  makeEyelidCreaseShape,
  makeEyeScleraShape,
  makeFaceCoreShadowShape,
  makeFootwearShape,
  makeBootShaftShape,
  BOOT_SHAFT_TOP,
  makeFrontNoseBridgeShape,
  makeFrontNoseShapes,
  makeLowerLipShadowShape,
  makeOpenMouthContours,
  makePelvisBridgeShape,
  makeTaperedBrowShape,
  makeUpperLashArcShape,
  type EyeShapeKind,
  type FootwearSilhouetteKind,
  type NoseShapeKind,
} from "../../remotion/lib/anatomyShapes.js";

function shapeBounds(shape: THREE.Shape) {
  const pts = shape.getPoints(16);
  const xs = pts.map(p => p.x);
  const ys = pts.map(p => p.y);
  return {
    count: pts.length,
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
  };
}

describe("pure 2D anatomy and footwear shape builders", () => {
  test("anatomical ears and concha curves produce valid mirrored non-degenerate polygons", () => {
    const earL = shapeBounds(makeEarShape(-1, "front"));
    const earR = shapeBounds(makeEarShape(1, "front"));
    const earSide = shapeBounds(makeEarShape(1, "side"));
    const concha = shapeBounds(makeEarConchaShape(1));

    expect(earL.width).toBeGreaterThan(0.06);
    expect(earL.height).toBeGreaterThan(0.14);
    expect(earL.width).toBeCloseTo(earR.width, 4);
    expect(earL.minX).toBeCloseTo(-earR.maxX, 4);
    expect(earSide.width).toBeGreaterThan(0.05);
    expect(concha.height).toBeGreaterThan(0.06);
  });

  test("tapered eyebrows are fuller at the inner head and narrower at the outer tail", () => {
    const browR = makeTaperedBrowShape(0.19, 0.048, 0.018, 1);
    const pts = browR.getPoints(20);
    const innerYs = pts.filter(p => p.x < -0.07).map(p => p.y);
    const outerYs = pts.filter(p => p.x > 0.07).map(p => p.y);
    const innerSpan = Math.max(...innerYs) - Math.min(...innerYs);
    const outerSpan = Math.max(...outerYs) - Math.min(...outerYs);
    expect(innerSpan).toBeGreaterThan(outerSpan * 1.4);

    const crease = shapeBounds(makeEyelidCreaseShape(0.14, 0.024));
    expect(crease.width).toBeCloseTo(0.14, 2);
    expect(crease.height).toBeGreaterThan(0.01);
  });

  test("front nose bridge and pelvis bridge have valid anatomical proportions", () => {
    const nose = shapeBounds(makeFrontNoseBridgeShape());
    expect(nose.width).toBeGreaterThan(0.02);
    expect(nose.height).toBeGreaterThan(0.07);

    const pelvis = shapeBounds(makePelvisBridgeShape(0.62));
    expect(pelvis.width).toBeGreaterThan(0.5);
    expect(pelvis.height).toBeGreaterThan(0.18);
  });

  test("sculpted footwear silhouettes render distinct valid geometries across all styles", () => {
    const styles: FootwearSilhouetteKind[] = ["shoes", "sneakers", "boots", "barefoot", "barefoot-front", "barefoot-back", "back"];
    const heights: Record<string, number> = {};
    for (const style of styles) {
      const b = shapeBounds(makeFootwearShape(style));
      expect(b.count, style).toBeGreaterThan(10);
      expect(b.width, style).toBeGreaterThan(0.16);
      expect(b.height, style).toBeGreaterThan(0.08);
      heights[style] = b.height;
    }
    expect(heights.boots!).toBeGreaterThanOrEqual(heights.shoes!);
    expect(heights.sneakers!).toBeGreaterThan(heights.barefoot!);
    // The tall boot shaft is a separate shin-aligned piece pivoting on the ankle at (0, 0)
    const shaft = shapeBounds(makeBootShaftShape());
    expect(shaft.height).toBeGreaterThan(heights.shoes! * 1.3);
    expect(shaft.maxY).toBeCloseTo(BOOT_SHAFT_TOP, 3);
    expect(Math.abs(shaft.minX + shaft.maxX)).toBeLessThan(0.002);
    // Rounded bottom stays above the sole (ankle-frame sole ≈ -0.05) so it never pokes under the foot
    expect(shaft.minY).toBeGreaterThan(-0.05);
  });

  test("buildLimbScale differentiates stocky, slim, feminine, and average builds", () => {
    expect(buildLimbScale("stocky")).toBeGreaterThan(buildLimbScale("average"));
    expect(buildLimbScale("slim")).toBeLessThan(buildLimbScale("average"));
    expect(buildLimbScale("average", true)).toBeLessThan(buildLimbScale("average", false));
  });

  test("sculpted eye shapes, lash arcs, blinks, front nose variants, and face core shadow produce valid contours", () => {
    const eyeShapes: EyeShapeKind[] = ["round", "almond", "hooded", "wide"];
    for (const kind of eyeShapes) {
      const b = shapeBounds(makeEyeScleraShape(0.14, 0.12, kind, 1));
      expect(b.count, kind).toBeGreaterThan(10);
      expect(b.width, kind).toBeCloseTo(0.14, 2);
      expect(b.height, kind).toBeGreaterThan(0.08);
    }
    const lash = shapeBounds(makeUpperLashArcShape(0.14, 0.05));
    expect(lash.width).toBeGreaterThan(0.12);
    const blink = shapeBounds(makeBlinkArcShape(0.148));
    expect(blink.width).toBeCloseTo(0.148, 2);
    expect(blink.height).toBeGreaterThan(0.015);

    const noseKinds: NoseShapeKind[] = ["straight", "button", "aquiline", "broad"];
    const noseWidths: Record<string, number> = {};
    for (const nk of noseKinds) {
      const n = makeFrontNoseShapes(nk);
      const bb = shapeBounds(n.bridge);
      const tb = shapeBounds(n.tipArc);
      expect(bb.height, nk).toBeGreaterThan(0.05);
      expect(tb.width, nk).toBeGreaterThan(0.04);
      noseWidths[nk] = tb.width;
    }
    expect(noseWidths.broad!).toBeGreaterThan(noseWidths.button!);

    const faceShadow = shapeBounds(makeFaceCoreShadowShape());
    expect(faceShadow.width).toBeGreaterThan(0.25);
    expect(faceShadow.height).toBeGreaterThan(0.6);

    const openA = makeOpenMouthContours(0.18, 0.12, false);
    const openO = makeOpenMouthContours(0.12, 0.11, true);
    expect(shapeBounds(openA.cavity).width).toBeCloseTo(0.18, 2);
    expect(shapeBounds(openA.rim).width).toBeGreaterThan(shapeBounds(openA.cavity).width);
    expect(shapeBounds(openA.upperTeeth).width).toBeLessThan(shapeBounds(openA.cavity).width);
    expect(shapeBounds(openA.tongue).height).toBeGreaterThan(0.015);
    expect(shapeBounds(openO.cavity).width).toBeCloseTo(0.12, 2);
    expect(shapeBounds(makeLowerLipShadowShape(0.18)).width).toBeGreaterThan(0.08);
  });
});
