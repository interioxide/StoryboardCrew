import sharp from "sharp";
import { describe, expect, test } from "vitest";
import {
  assertMinimumResolution,
  buildPhotoHeadCutout,
  combineSegmentMasks,
  computeAnchorY,
  computePaddedFaceCrop,
  computeSquareFaceCrop,
  isHeadShaped,
  keepLargestComponent,
  type SegmentMask,
} from "../../src/assets/photoHeadCrop.js";

/** Generates a textured synthetic photo buffer (passes photographic variance check). */
async function makeTexturedPhoto(width = 240, height = 240): Promise<Buffer> {
  const buf = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const noise = ((x * 37 + y * 17) ^ (x * y)) & 0x3f;
      buf[i] = 140 + noise;
      buf[i + 1] = 110 + ((noise * 3) & 0x3f);
      buf[i + 2] = 95 + ((noise * 5) & 0x3f);
      buf[i + 3] = 255;
    }
  }
  return sharp(buf, { raw: { width, height, channels: 4 } }).png().toBuffer();
}

function makeCircleMask(width: number, height: number, cx: number, cy: number, r: number): Uint8Array {
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) out[y * width + x] = 255;
    }
  }
  return out;
}

describe("photoHeadCrop helpers", () => {
  test("rejects low-resolution images", () => {
    expect(() => assertMinimumResolution(120, 240)).toThrow(/too small/i);
    expect(() => assertMinimumResolution(240, 240)).not.toThrow();
  });

  test("keeps only largest connected component", () => {
    const mask = new Uint8Array(100);
    // 3x3 main block
    for (const i of [0, 1, 2, 10, 11, 12, 20, 21, 22]) mask[i] = 255;
    // stray pixel
    mask[88] = 255;
    const cleaned = keepLargestComponent(mask, 10, 10);
    expect(cleaned[11]).toBe(255);
    expect(cleaned[88]).toBe(0);
  });

  test("combineSegmentMasks keeps face+hair and excludes neck/cloth/background", () => {
    const w = 10, h = 10;
    const skin = new Uint8Array(100); skin[22] = 255; skin[23] = 255;
    const lEye = new Uint8Array(100); lEye[12] = 255;
    const nose = new Uint8Array(100); nose[22] = 255;
    const neck = new Uint8Array(100); neck[55] = 255;
    const cloth = new Uint8Array(100); cloth[85] = 255;
    const res = combineSegmentMasks([
      { label: "skin", width: w, height: h, data: skin },
      { label: "l_eye", width: w, height: h, data: lEye },
      { label: "nose", width: w, height: h, data: nose },
      { label: "neck", width: w, height: h, data: neck },
      { label: "cloth", width: w, height: h, data: cloth },
    ], w, h);
    expect(res.headMask[22]).toBe(255);
    expect(res.headMask[12]).toBe(255);
    expect(res.headMask[55]).toBe(0);
    expect(res.headMask[85]).toBe(0);
    expect(res.hasEyes).toBe(true);
    expect(res.hasNoseOrMouth).toBe(true);
  });

  test("computePaddedFaceCrop returns bounded crop box", () => {
    const mask = makeCircleMask(400, 400, 200, 180, 20);
    const box = computePaddedFaceCrop(mask, 400, 400);
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(200);
    expect(box!.left).toBeGreaterThanOrEqual(0);
    expect(box!.top).toBeGreaterThanOrEqual(0);
  });

  test("computeSquareFaceCrop is square, holds the face and stays inside the photo", () => {
    for (const [cx, cy] of [[200, 180], [20, 20], [380, 590]] as const) {
      const box = computeSquareFaceCrop(makeCircleMask(400, 600, cx, cy, 70), 400, 600)!;
      expect(box.width).toBe(box.height);
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.top).toBeGreaterThanOrEqual(0);
      expect(box.left + box.width).toBeLessThanOrEqual(400);
      expect(box.top + box.height).toBeLessThanOrEqual(600);
      expect(cx).toBeGreaterThanOrEqual(box.left);
      expect(cx).toBeLessThanOrEqual(box.left + box.width);
    }
    expect(computeSquareFaceCrop(new Uint8Array(100), 10, 10)).toBeNull();
  });

  test("isHeadShaped accepts real head proportions and rejects wide or ragged scraps", () => {
    expect(isHeadShaped({ width: 311, height: 399, headFill: 0.67 })).toBe(true);
    expect(isHeadShaped({ width: 145, height: 100, headFill: 0.7 })).toBe(false);
    expect(isHeadShaped({ width: 80, height: 100, headFill: 0.46 })).toBe(false);
  });

  test("buildPhotoHeadCutout produces tightly cropped transparent RGBA PNG with anchorY", async () => {
    const w = 240, h = 240;
    const bytes = await makeTexturedPhoto(w, h);
    const segments: SegmentMask[] = [
      { label: "skin", width: w, height: h, data: makeCircleMask(w, h, 120, 120, 42) },
      { label: "hair", width: w, height: h, data: makeCircleMask(w, h, 120, 90, 46) },
      { label: "l_eye", width: w, height: h, data: makeCircleMask(w, h, 105, 112, 6) },
      { label: "nose", width: w, height: h, data: makeCircleMask(w, h, 120, 125, 6) },
      { label: "neck", width: w, height: h, data: makeCircleMask(w, h, 120, 185, 22) },
    ];
    const res = await buildPhotoHeadCutout(bytes, segments, { outline: true });
    expect(res.width).toBeLessThan(w);
    expect(res.height).toBeLessThan(h);
    expect(res.anchorY).toBeGreaterThan(0);
    expect(res.anchorY).toBeLessThan(0.5);
    const meta = await sharp(res.png).metadata();
    expect(meta.format).toBe("png");
    expect(meta.channels).toBe(4);
    expect(computeAnchorY(segments[0]!.data, w, h)).toBeGreaterThan(0);
  });

  test("rejects flat solid images and masks without facial features", async () => {
    const flat = await sharp({ create: { width: 240, height: 240, channels: 4, background: { r: 200, g: 200, b: 200, alpha: 1 } } }).png().toBuffer();
    await expect(buildPhotoHeadCutout(flat, [])).rejects.toThrow(/non-photographic/i);

    const textured = await makeTexturedPhoto(240, 240);
    await expect(buildPhotoHeadCutout(textured, [
      { label: "hair", width: 240, height: 240, data: makeCircleMask(240, 240, 120, 120, 30) },
    ])).rejects.toThrow(/no usable human face/i);
  });
});
