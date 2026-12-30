import { describe, expect, it } from "vitest";
import { CITIES, NOISE_SIZE as S, noiseVolume, spaceRock } from "../../remotion/lib/cosmos.js";

describe("realistic space objects", () => {
  const v = noiseVolume();
  it("makes the same noise every time, using its whole range", () => {
    expect(v.length).toBe(S ** 3 * 4);
    expect(Buffer.compare(Buffer.from(v), Buffer.from(noiseVolume()))).toBe(0);
    for (let c = 0; c < 4; c++) {
      let [lo, hi] = [255, 0];
      for (let i = c; i < v.length; i += 4) { lo = Math.min(lo, v[i]!); hi = Math.max(hi, v[i]!); }
      expect(lo, `channel ${c}`).toBeLessThan(6);
      expect(hi, `channel ${c}`).toBeGreaterThan(249);
    }
  });
  it("repeats the noise without a seam", () => {
    const at = (x: number, y: number, z: number, c: number) => v[((z * S + y) * S + x) * 4 + c]!;
    for (let c = 0; c < 4; c++) {
      const step = (from: number, to: number) => { let sum = 0; for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) sum += Math.abs(at(from, a, b, c) - at(to, a, b, c)); return sum / S ** 2; };
      const inside = (step(10, 11) + step(30, 31) + step(47, 48) + step(20, 21)) / 4;
      expect(step(S - 1, 0), `channel ${c}`).toBeLessThan(inside * 1.8);
    }
  });
  it("sculpts closed rock, the size of the drawn asteroid", () => {
    for (const g of [spaceRock(1, [96, 60]), spaceRock(7, [96, 60], 0.42)]) {
      const p = g.getAttribute("position");
      expect((p.array as Float32Array).every(Number.isFinite)).toBe(true);
      g.computeBoundingSphere();
      expect(g.boundingSphere!.radius).toBeGreaterThan(0.4);
      expect(g.boundingSphere!.radius).toBeLessThan(1);
    }
  });
  it("lists cities at real places", () => {
    for (const [lon, lat, k] of CITIES) { expect(Math.abs(lon)).toBeLessThanOrEqual(180); expect(Math.abs(lat)).toBeLessThan(66); expect(k).toBeGreaterThan(0); expect(k).toBeLessThanOrEqual(1); }
  });
});
