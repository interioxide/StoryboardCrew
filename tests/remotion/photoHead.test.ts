import { describe, expect, test } from "vitest";
import { HEAD_HALF_W, HEAD_SPAN_Y } from "../../remotion/lib/actor3d.js";
import {
  computePhotoHeadLayout,
  FACE_FX_TOP_Z,
  PHOTO_HEAD_BASE_HEIGHT,
  PHOTO_HEAD_HEADWEAR_Z,
  PHOTO_HEAD_INK,
  PHOTO_HEAD_MAX_WIDTH,
  PHOTO_HEAD_NECK_H,
  PHOTO_HEAD_NECK_POS_Y,
  PHOTO_HEAD_NECK_W,
  PHOTO_HEAD_NECK_W_FEMININE,
  PHOTO_HEAD_NECK_Y,
  PHOTO_HEAD_OUTLINE_PAD,
  PHOTO_HEAD_Z,
} from "../../remotion/lib/photoHead.js";

describe("photoHead layout & Z layering", () => {
  test("matches canonical original 2D character head size and tucks neck under chin", () => {
    expect(PHOTO_HEAD_BASE_HEIGHT).toBeCloseTo(HEAD_SPAN_Y[1] - HEAD_SPAN_Y[0], 5);
    expect(PHOTO_HEAD_MAX_WIDTH).toBeCloseTo(HEAD_HALF_W * 2, 5);
    // Chin overlaps slightly below HEAD_SPAN_Y[0] so the top of the 2D neck never shows.
    expect(PHOTO_HEAD_NECK_Y).toBeLessThan(HEAD_SPAN_Y[0]);
    expect(PHOTO_HEAD_NECK_W).toBeLessThan(0.23);
    expect(PHOTO_HEAD_NECK_W_FEMININE).toBeLessThan(0.2);
    expect(PHOTO_HEAD_NECK_POS_Y + PHOTO_HEAD_NECK_H / 2).toBeLessThan(0.68);
    expect(PHOTO_HEAD_OUTLINE_PAD).toBe(0.025);
    expect(PHOTO_HEAD_INK).toBe("#1D1D1F");
  });

  test("caps overly wide cutouts to original 2D head width while preserving aspect ratio", () => {
    const wide = computePhotoHeadLayout({ width: 400, height: 200, anchorY: 0.1 });
    expect(wide.planeW).toBeCloseTo(PHOTO_HEAD_MAX_WIDTH, 5);
    expect(wide.planeH).toBeCloseTo(PHOTO_HEAD_MAX_WIDTH * 0.5, 5);
  });

  test("reaction symbols sit strictly above headwear and photo-head cutout", () => {
    expect(PHOTO_HEAD_Z).toBeLessThan(PHOTO_HEAD_HEADWEAR_Z);
    expect(PHOTO_HEAD_HEADWEAR_Z).toBeLessThan(FACE_FX_TOP_Z);
    expect(FACE_FX_TOP_Z).toBe(0.06);
  });

  test("preserves aspect ratio and scales cleanly", () => {
    const layout = computePhotoHeadLayout({ width: 200, height: 400, anchorY: 0.1, scale: 1.25 });
    expect(layout.planeH).toBeCloseTo(PHOTO_HEAD_BASE_HEIGHT * 1.25, 5);
    expect(layout.planeW).toBeCloseTo(layout.planeH * 0.5, 5);
  });

  test("seats chin anchor at neck top and applies offsets", () => {
    const layout = computePhotoHeadLayout({ width: 300, height: 300, anchorY: 0.1, offsetX: 0.05, offsetY: -0.02 });
    const bottomEdge = layout.posY - layout.planeH / 2;
    const anchorWorldY = bottomEdge + 0.1 * layout.planeH;
    expect(anchorWorldY).toBeCloseTo(PHOTO_HEAD_NECK_Y - 0.02, 5);
    expect(layout.posX).toBe(0.05);
    expect(layout.posZ).toBe(PHOTO_HEAD_Z);
  });

  test("respects facingFlip and flipX mirroring", () => {
    expect(computePhotoHeadLayout({ width: 100, height: 100, anchorY: 0.1, facingFlip: 1 }).scaleX).toBe(1);
    expect(computePhotoHeadLayout({ width: 100, height: 100, anchorY: 0.1, facingFlip: -1 }).scaleX).toBe(-1);
    expect(computePhotoHeadLayout({ width: 100, height: 100, anchorY: 0.1, facingFlip: 1, flipX: true }).scaleX).toBe(-1);
    expect(computePhotoHeadLayout({ width: 100, height: 100, anchorY: 0.1, facingFlip: -1, flipX: true }).scaleX).toBe(1);
  });
});
