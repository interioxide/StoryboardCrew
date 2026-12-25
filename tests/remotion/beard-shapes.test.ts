import { describe, expect, it } from "vitest";
import { FRONT_BEARDS, frontBeardPlacement, lock, type FrontBeardStyle } from "../../remotion/lib/beardShapes.js";

describe("front beard shapes", () => {
  it.each(Object.entries(FRONT_BEARDS))("%s is symmetric, stays under the nose and covers the chin", (_, beard) => {
    for (const [x, y] of beard.outline) {
      expect(beard.outline.some(([mx, my]) => Math.abs(mx + x) < 1e-9 && my === y)).toBe(true);
      if (Math.abs(x) < 0.15) expect(y).toBeLessThan(0.03);
    }
    expect(Math.min(...beard.outline.map(p => p[1]))).toBeLessThan(-0.3);
  });

  it("makes a lock that is pointed at both ends", () => {
    const pts = lock([0, 0], [0, -1], 0, 0.2);
    expect(pts[0]).toEqual([0, 0]);
    expect(pts[8]).toEqual([0, -1]);
    expect(Math.max(...pts.map(p => Math.abs(p[0])))).toBeCloseTo(0.1);
  });

  it("keeps front-view beards centered at x=0 with scaleX=1", () => {
    for (const style of Object.keys(FRONT_BEARDS) as FrontBeardStyle[]) {
      expect(frontBeardPlacement(style, false, 0.18, 0.006, 0.87)).toEqual({ x: 0, scaleX: 1 });
    }
  });

  it("keeps goatee aligned with mouth/mustache in 3/4 view instead of shifting onto the cheek", () => {
    const pos = frontBeardPlacement("goatee", true, 0.18, 0.006, 0.87);
    expect(pos.x).toBeCloseTo(0.006);
    expect(pos.scaleX).toBeCloseTo(0.87);
  });

  it.each(["beard", "full-beard", "long-beard"] as const)("anchors jaw-wrapping %s to head center in 3/4 view", style => {
    const pos = frontBeardPlacement(style, true, 0.18, 0.006, 0.87);
    expect(pos.x).toBeCloseTo(-0.19);
    expect(pos.scaleX).toBeCloseTo(0.95);
  });
});
