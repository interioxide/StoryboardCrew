import { describe, expect, test } from "vitest";
import * as THREE from "three";
import {
  buildLimbScale,
  makeEarConchaShape,
  makeEarShape,
  makeEyelidCreaseShape,
  makeFootwearShape,
  makeFrontNoseBridgeShape,
  makePelvisBridgeShape,
  makeTaperedBrowShape,
  type FootwearSilhouetteKind,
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
    const styles: FootwearSilhouetteKind[] = ["shoes", "sneakers", "boots", "barefoot", "back"];
    const heights: Record<string, number> = {};
    for (const style of styles) {
      const b = shapeBounds(makeFootwearShape(style));
      expect(b.count, style).toBeGreaterThan(10);
      expect(b.width, style).toBeGreaterThan(0.18);
      expect(b.height, style).toBeGreaterThan(0.08);
      heights[style] = b.height;
    }
    expect(heights.boots!).toBeGreaterThan(heights.shoes! * 1.3);
    expect(heights.sneakers!).toBeGreaterThan(heights.barefoot!);
  });

  test("buildLimbScale differentiates stocky, slim, feminine, and average builds", () => {
    expect(buildLimbScale("stocky")).toBeGreaterThan(buildLimbScale("average"));
    expect(buildLimbScale("slim")).toBeLessThan(buildLimbScale("average"));
    expect(buildLimbScale("average", true)).toBeLessThan(buildLimbScale("average", false));
  });
});
