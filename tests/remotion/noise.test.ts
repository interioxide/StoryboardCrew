import { describe, expect, test } from "vitest";
import {
  hash2i,
  heightfieldToNormalRGBA,
  tileFbm2D,
  tileRidged2D,
  tileValueNoise2D,
  tileWorley2D,
} from "../../remotion/lib/noise.js";

describe("remotion/lib/noise", () => {
  test("hash2i and tileable noise functions are deterministic and bounded in [0, 1]", () => {
    for (let i = 0; i < 40; i++) {
      const x = i * 0.37 - 4.2;
      const y = i * 0.53 + 1.1;
      const h = hash2i(i, i * 3, 7);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(1);
      expect(hash2i(i, i * 3, 7)).toBe(h);

      const v = tileValueNoise2D(x, y, 8, 8, 11);
      const f = tileFbm2D(x, y, 8, 8, 4, 11);
      const r = tileRidged2D(x, y, 8, 8, 4, 11);
      const w = tileWorley2D(x, y, 8, 8, 11);

      for (const n of [v, f, r, w]) {
        expect(Number.isFinite(n)).toBe(true);
        expect(n).toBeGreaterThanOrEqual(0);
        expect(n).toBeLessThanOrEqual(1);
      }

      expect(tileValueNoise2D(x, y, 8, 8, 11)).toBe(v);
      expect(tileFbm2D(x, y, 8, 8, 4, 11)).toBe(f);
      expect(tileRidged2D(x, y, 8, 8, 4, 11)).toBe(r);
      expect(tileWorley2D(x, y, 8, 8, 11)).toBe(w);
    }
  });

  test("periodic noise wraps seamlessly across period boundaries", () => {
    const period = 6;
    for (const s of [0, 0.25, 1.7, 4.9]) {
      expect(tileValueNoise2D(0, s, period, period, 5)).toBeCloseTo(tileValueNoise2D(period, s, period, period, 5), 10);
      expect(tileValueNoise2D(s, 0, period, period, 5)).toBeCloseTo(tileValueNoise2D(s, period, period, period, 5), 10);

      expect(tileFbm2D(0, s, period, period, 4, 5)).toBeCloseTo(tileFbm2D(period, s, period, period, 4, 5), 10);
      expect(tileFbm2D(s, 0, period, period, 4, 5)).toBeCloseTo(tileFbm2D(s, period, period, period, 4, 5), 10);

      expect(tileRidged2D(0, s, period, period, 4, 5)).toBeCloseTo(tileRidged2D(period, s, period, period, 4, 5), 10);
      expect(tileWorley2D(0, s, period, period, 5)).toBeCloseTo(tileWorley2D(period, s, period, period, 5), 10);
    }
  });

  test("heightfieldToNormalRGBA produces unit-length tangent-space normals", () => {
    const size = 16;
    const heights = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        heights[y * size + x] = tileFbm2D((x / size) * 4, (y / size) * 4, 4, 4, 3, 21);
      }
    }
    const rgba = heightfieldToNormalRGBA(heights, size, size, 2.2);
    expect(rgba.length).toBe(size * size * 4);
    for (let i = 0; i < size * size; i++) {
      const nx = (rgba[i * 4]! / 255) * 2 - 1;
      const ny = (rgba[i * 4 + 1]! / 255) * 2 - 1;
      const nz = (rgba[i * 4 + 2]! / 255) * 2 - 1;
      const len = Math.hypot(nx, ny, nz);
      expect(len).toBeGreaterThan(0.95);
      expect(len).toBeLessThan(1.05);
      expect(nz).toBeGreaterThan(0);
      expect(rgba[i * 4 + 3]).toBe(255);
    }
  });
});
