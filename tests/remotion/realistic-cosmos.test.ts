import { describe, expect, it } from "vitest";
import { CITIES, cosmicWeb, COSMIC_RADIUS, galaxyField, NOISE_SIZE as S, noiseVolume, spaceRock, UNIVERSE_GLY } from "../../remotion/lib/cosmos.js";
import { sceneCamera } from "../../remotion/lib/sceneCamera.js";
import { Scene3dSchema } from "../../src/script/scriptJson.js";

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
  it("spreads galaxies evenly through the ball, the same way every time", () => {
    const { pos } = galaxyField(4000);
    expect(galaxyField(4000).pos).toEqual(pos);
    const r = Array.from({ length: 4000 }, (_, i) => Math.hypot(pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!));
    expect(Math.max(...r)).toBeLessThanOrEqual(1.0001);
    expect(r.filter(v => v < 0.5).length / 4000).toBeCloseTo(0.125, 1);
    // No rows: neighbours in the list are unrelated.
    let c = 0; for (let i = 0; i < 3999; i++) c += pos[i * 3 + 1]! * pos[i * 3 + 4]!;
    expect(Math.abs(c / 3999)).toBeLessThan(0.02);
  });
  it("gathers the cosmic web in threads, leaving voids", () => {
    const { pos, heat } = cosmicWeb(8000), cells = new Set<string>();
    expect(pos.every(Number.isFinite)).toBe(true);
    expect(heat.every(h => h >= 0 && h <= 1)).toBe(true);
    for (let i = 0; i < 8000; i++) cells.add([0, 1, 2].map(k => Math.floor(pos[i * 3 + k]! * 8)).join());
    const even = new Set<string>(), f = galaxyField(8000).pos;
    for (let i = 0; i < 8000; i++) even.add([0, 1, 2].map(k => Math.floor(f[i * 3 + k]! * 8)).join());
    expect(cells.size).toBeLessThan(even.size * 0.7);
  });
  it("puts the layers of the observable universe at their real distances", () => {
    // Distance today of light sent at scale factor a, in a flat universe with Planck 2018 values.
    const E = (a: number) => Math.sqrt(9.2e-5 / a ** 4 + 0.3111 / a ** 3 + 0.6888);
    const gly = (from: number, to = 1) => { const n = 20000, h = Math.log(to / from) / n; let sum = 0; for (let i = 0; i < n; i++) { const a = from * Math.exp((i + 0.5) * h); sum += h / (a * E(a)); } return (299792.458 / 67.66) * 3.26156e-3 * sum; };
    expect(gly(1, 1e4)).toBeCloseTo(UNIVERSE_GLY.eventHorizon, 0);
    expect(gly(1 / 15.44)).toBeCloseTo(UNIVERSE_GLY.farthestGalaxy, 0);
    expect(gly(1 / 31)).toBeCloseTo(UNIVERSE_GLY.firstStars, 0);
    expect(gly(1 / 1090.8)).toBeCloseTo(UNIVERSE_GLY.firstLight, 0);
    expect(Math.abs(gly(1e-9) - UNIVERSE_GLY.particleHorizon)).toBeLessThan(0.5);
  });
  it("frames a cosmic prop at its own size", () => {
    const { pose } = sceneCamera({
      scene3d: Scene3dSchema.parse({ camera: "static", enclosure: { type: "space" }, props: [{ type: "horizon-sphere", x: 40, y: 5, z: 30 }], shots: [{ atPct: 0.5, camera: "macro-prop-orbit", focusProp: 0, smooth: false }] }),
      characters: [], durationFrames: 100, fps: 30, width: 1080, height: 1920, handheld: 0,
    } as unknown as Parameters<typeof sceneCamera>[0], 90);
    const d = Math.hypot(pose.pos[0] - 40, pose.pos[1] - 5, pose.pos[2] - 30);
    expect(Math.atan(COSMIC_RADIUS["horizon-sphere"]! / d)).toBeLessThan((pose.fov * Math.PI) / 360);
    expect(d).toBeLessThan(18);
  });
  it("lists cities at real places", () => {
    for (const [lon, lat, k] of CITIES) { expect(Math.abs(lon)).toBeLessThanOrEqual(180); expect(Math.abs(lat)).toBeLessThan(66); expect(k).toBeGreaterThan(0); expect(k).toBeLessThanOrEqual(1); }
  });
});
