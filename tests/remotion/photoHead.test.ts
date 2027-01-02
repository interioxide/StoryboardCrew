import { describe, expect, test } from "vitest";
import { HEAD_HALF_W, HEAD_SPAN_Y } from "../../remotion/lib/actor3d.js";
import {
  photoHeadPhotos,
  pickPhotoHead,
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
import { evaluateActor3d } from "../../remotion/lib/actor3d.js";
import { ActorExpressionSchema, CharacterSpecSchema } from "../../src/script/scriptJson.js";
import { PHOTO_HEAD_VARIANTS } from "../../src/script/photoHeadVariants.js";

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

describe("photo-head reaction variants", () => {
  const all = new Set(PHOTO_HEAD_VARIANTS);
  const pick = (o: Partial<Parameters<typeof pickPhotoHead>[0]>) =>
    pickPhotoHead({ available: all, expression: "neutral", prevExpression: "neutral", turned: false, flip: 1, ...o });
  const GROUPS: Record<string, string[]> = {
    happy: ["happy", "excited", "laughing", "grin"],
    serious: ["determined", "angry", "suspicious", "worried", "sad"],
    shocked: ["shocked", "surprised", "mind_blown", "scared", "terrified"],
  };

  test("maps every expression to its photo or the main one", () => {
    for (const expression of ActorExpressionSchema.options) {
      const want = Object.keys(GROUPS).find(k => GROUPS[k]!.includes(expression)) ?? "main";
      expect(pick({ expression }).photo, expression).toBe(want);
      expect(pick({ expression, available: new Set() }).photo).toBe("main");
    }
  });

  test("expression beats angle; angle photos are never mirrored twice", () => {
    expect(pick({ expression: "shocked", turned: true, flip: -1 })).toEqual({ photo: "shocked", facingFlip: -1 });
    expect(pick({ turned: true, flip: -1 })).toEqual({ photo: "left", facingFlip: 1 });
    expect(pick({ turned: true, flip: 1 })).toEqual({ photo: "right", facingFlip: 1 });
    expect(pick({ turned: true, flip: -1, available: new Set(["right"]) })).toEqual({ photo: "right", facingFlip: -1 });
    expect(pick({ turned: true, flip: 1, available: new Set(["left"]) })).toEqual({ photo: "left", facingFlip: -1 });
    expect(pick({ turned: true, flip: -1, available: new Set() })).toEqual({ photo: "main", facingFlip: -1 });
    expect(pick({ turned: false }).photo).toBe("main");
  });

  test("real reaction beats cut once, at the head pop's peak, and later actions never rewind the face", () => {
    const spec = CharacterSpecSchema.parse({
      id: "jane", role: "narrator", position: "center", expression: "neutral",
      reactions: [{ atPct: 0.3, expression: "shocked" }, { atPct: 0.6, action: "celebrating" }],
    });
    const frames = Array.from({ length: 120 }, (_, f) => evaluateActor3d(spec, f, 120, 30));
    const photos = frames.map(st => pick({ expression: st.expression, prevExpression: st.prevExpression, expressionHeadBlend: st.expressionHeadBlend }).photo);
    const swap = photos.indexOf("shocked");
    expect(swap).toBeGreaterThan(36);
    expect(swap).toBeLessThan(46);
    expect(frames[swap - 1]!.expressionHeadBlend!).toBeLessThan(0.5);
    expect(photos.slice(0, swap).every(p => p === "main")).toBe(true);
    expect(photos.slice(swap).every(p => p === "shocked")).toBe(true);
  });

  test("each photo keeps its own size, anchor and placement", () => {
    const photos = photoHeadPhotos(
      { src: "heads/a.png", scale: 1.2, variants: { happy: { src: "heads/b.png", offsetY: 0.1 } } },
      { width: 200, height: 300, anchorY: 0.1, variants: { happy: { width: 90, height: 100, anchorY: 0.05 } } },
    );
    expect(photos.get("main")).toMatchObject({ src: "heads/a.png", scale: 1.2, width: 200, anchorY: 0.1 });
    expect(photos.get("happy")).toMatchObject({ src: "heads/b.png", scale: undefined, offsetY: 0.1, width: 90, anchorY: 0.05 });
  });
});
