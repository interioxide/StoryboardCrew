import { describe, expect, it } from "vitest";
import {
  BUILTIN_FLAG_CANVAS,
  flagClothVertex,
  getBurgundyBranchKnots,
  getChinaSmallStarOffsets,
  getPhilippinesEmblemLayout,
  getPhilippinesSunRays,
  getUsCantonStars,
} from "../../remotion/lib/flags.js";
import { BUILTIN_FLAG_IDS } from "../../src/script/era.js";

describe("flag geometry & historical emblem math", () => {
  it("computes exact 50, 45, and 48 US canton star layouts inside normalized bounds", () => {
    for (const count of [50, 45, 48] as const) {
      const stars = getUsCantonStars(count);
      expect(stars).toHaveLength(count);
      for (const s of stars) {
        expect(s.x).toBeGreaterThan(0);
        expect(s.x).toBeLessThan(1);
        expect(s.y).toBeGreaterThan(0);
        expect(s.y).toBeLessThan(1);
        expect(s.radius).toBeGreaterThan(0.03);
      }
    }
  });

  it("computes Philippine equilateral triangle, 8 ray triplets, and 3 oriented corner stars", () => {
    const { width: w, height: h } = BUILTIN_FLAG_CANVAS;
    const rays = getPhilippinesSunRays();
    expect(rays).toHaveLength(8);
    for (const r of rays) {
      expect(r.main).toHaveLength(4);
      expect(r.flanks).toHaveLength(2);
      expect(r.flanks[0]).toHaveLength(4);
      expect(r.flanks[1]).toHaveLength(4);
    }

    const layout = getPhilippinesEmblemLayout(w, h);
    expect(layout.tipX).toBeCloseTo(h * (Math.sqrt(3) / 2), 3);
    expect(layout.cornerStars).toHaveLength(3);
    // Sun center sits strictly inside the hoist triangle
    expect(layout.sunX).toBeGreaterThan(0);
    expect(layout.sunX).toBeLessThan(layout.tipX);
  });

  it("aims China's 4 small stars toward the large star center", () => {
    const { largeStar, smallStars } = getChinaSmallStarOffsets(1.6);
    expect(smallStars).toHaveLength(4);
    expect(largeStar.x).toBeCloseTo(5 / 30, 5);
    for (const s of smallStars) {
      expect(Number.isFinite(s.angle)).toBe(true);
      expect(s.x).toBeGreaterThan(largeStar.x);
    }
  });

  it("generates 12 outward-pointing Burgundy branch knot quads across both cross arms", () => {
    const knots = getBurgundyBranchKnots(1024, 640);
    expect(knots).toHaveLength(12);
    for (const poly of knots) {
      expect(poly).toHaveLength(4);
      for (const [x, y] of poly) {
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(1024);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(640);
      }
    }
  });

  it("clamps pole hoist edge at u=0 and gently pleats wall banners", () => {
    const hoist = flagClothVertex(0, 0.5, 1.75, 1.1, 2.5, false, false);
    expect(hoist).toEqual({ dx: 0, dy: 0, dz: 0 });

    const fly = flagClothVertex(1, 0.5, 1.75, 1.1, 2.5, false, false);
    expect(fly.dy).toBeLessThan(0);
    expect(Math.abs(fly.dz)).toBeGreaterThan(0);

    const wall = flagClothVertex(0.5, 0.5, 2.2, 1.55, 2.5, false, true);
    expect(wall.dx).toBe(0);
    expect(wall.dy).toBe(0);
  });

  it("registers Spain colonial/burgundy, 1897 Katipunan, and historical US 45/48 flags in BUILTIN_FLAG_IDS", () => {
    for (const id of [
      "spain", "spain-colonial", "spain-burgundy", "spanish-empire", "cross-of-burgundy",
      "katipunan-kkk", "katipunan-supremo", "katipunan-magdiwang", "katipunan-magdalo",
      "usa-45", "usa-48",
    ]) {
      expect(BUILTIN_FLAG_IDS.has(id)).toBe(true);
    }
  });
});
