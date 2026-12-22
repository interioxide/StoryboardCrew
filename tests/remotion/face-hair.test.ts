import { describe, expect, test } from "vitest";
import {
  FRONT_HAIR_OUTLINES,
  FRONT_HEAD_OUTLINE,
  HEAD_OUTLINES,
  SIDE_FACE,
  edgesAt,
  headYaw,
  morphHeadOutline,
} from "../../remotion/lib/profileShapes.js";

describe("angled head shape", () => {
  test("a three-quarter head never grows the side profile's nose and lips", () => {
    expect(morphHeadOutline(headYaw("three-quarter", Math.PI / 2))).toEqual(morphHeadOutline(Math.PI / 4));
    expect(morphHeadOutline(headYaw("back-three-quarter", Math.PI / 2))).toEqual(morphHeadOutline((3 * Math.PI) / 4));
    expect(headYaw("side", Math.PI / 2)).toBe(Math.PI / 2);
    expect(headYaw("three-quarter", 0.3)).toBe(0.3);
  });
});

describe("anatomical 2D character face shapes and organic hair outlines", () => {
  test("FRONT_HEAD_OUTLINE preserves the canonical bounding box and tapers cleanly from temples to jaw", () => {
    const xs = FRONT_HEAD_OUTLINE.map(([x]) => x);
    const ys = FRONT_HEAD_OUTLINE.map(([, y]) => y);
    expect(Math.min(...xs)).toBeCloseTo(-0.41, 2);
    expect(Math.max(...xs)).toBeCloseTo(0.41, 2);
    expect(Math.min(...ys)).toBeCloseTo(-0.02, 2);
    expect(Math.max(...ys)).toBeCloseTo(0.86, 2);

    const temple = edgesAt(FRONT_HEAD_OUTLINE, 0.56)!;
    const cheek = edgesAt(FRONT_HEAD_OUTLINE, 0.32)!;
    const jaw = edgesAt(FRONT_HEAD_OUTLINE, 0.1)!;
    expect(temple[1] - temple[0]).toBeGreaterThan(cheek[1] - cheek[0]);
    expect(cheek[1] - cheek[0]).toBeGreaterThan(jaw[1] - jaw[0]);
  });

  test("SIDE_FACE feature anchors stay cleanly inside the refined side head outline", () => {
    const eyeSpan = edgesAt(HEAD_OUTLINES.side, SIDE_FACE.eye[1])!;
    expect(SIDE_FACE.eye[0]).toBeGreaterThan(eyeSpan[0]);
    expect(SIDE_FACE.eye[0]).toBeLessThan(eyeSpan[1]);

    const mouthSpan = edgesAt(HEAD_OUTLINES.side, SIDE_FACE.mouthFront[1])!;
    expect(SIDE_FACE.mouthFront[0]).toBeGreaterThan(mouthSpan[0]);
    expect(SIDE_FACE.mouthFront[0]).toBeLessThanOrEqual(mouthSpan[1] + 0.01);
  });

  test("FRONT_HAIR_OUTLINES provide smooth multi-point silhouettes covering the crown", () => {
    for (const [name, pts] of Object.entries(FRONT_HAIR_OUTLINES)) {
      expect(pts.length, name).toBeGreaterThan(30);
      const xs = pts.map(([x]) => x);
      expect(Math.min(...xs), name).toBeLessThan(-0.4);
      expect(Math.max(...xs), name).toBeGreaterThan(0.4);
    }
  });

});
