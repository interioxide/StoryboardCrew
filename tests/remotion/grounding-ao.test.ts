import { describe, expect, test } from "vitest";
import { getAoWallPlaneGeometry } from "../../remotion/lib/geo/vertexAo.js";
import { getContactShadowTexture, getRectContactShadowTexture } from "../../remotion/three/textures.js";

describe("zero-cost vertex AO & shape-matched contact shadows", () => {
  test("getAoWallPlaneGeometry bakes darker floor/ceiling/corner vertex AO and caches geometry", () => {
    const geoA = getAoWallPlaneGeometry(10, 5);
    const geoB = getAoWallPlaneGeometry(10, 5);
    expect(geoA).toBe(geoB);

    const pos = geoA.attributes.position!;
    const col = geoA.attributes.color!;
    expect(col).toBeDefined();

    let centerShade = 0;
    let bottomCornerShade = 1;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const r = col.getX(i);
      if (Math.abs(x) < 0.7 && Math.abs(y) < 0.5) centerShade = Math.max(centerShade, r);
      if (y < -2.4 && Math.abs(x) > 4.5) bottomCornerShade = Math.min(bottomCornerShade, r);
    }
    expect(centerShade).toBeCloseTo(1.0, 2);
    expect(bottomCornerShade).toBeLessThan(0.75);
  });

  test("getRectContactShadowTexture generates cached rounded-rect SDF alpha distinct from round shadow", () => {
    const round = getContactShadowTexture();
    const rectA = getRectContactShadowTexture();
    const rectB = getRectContactShadowTexture();
    expect(rectA).toBe(rectB);
    expect(rectA).not.toBe(round);

    const data = rectA.image.data as Uint8Array;
    // Center pixel (32, 32) is opaque; outer corner (0, 0) is transparent
    const centerAlpha = data[(32 * 64 + 32) * 4 + 3]!;
    const cornerAlpha = data[3]!;
    expect(centerAlpha).toBeGreaterThan(240);
    expect(cornerAlpha).toBe(0);
  });
});
