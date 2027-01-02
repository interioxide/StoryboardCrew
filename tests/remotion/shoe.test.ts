import { describe, expect, test } from "vitest";
import { collarPoints, openingHalfWidth, shoeLayout, upperGeometries, upperPoint, upperReach, type ShoeKind } from "../../remotion/lib/shoeGeometry.js";

describe("unworn shoe", () => {
  for (const kind of ["leather", "clog"] as ShoeKind[]) {
    test(`${kind}: open where the foot goes in, closed over the toe`, () => {
      expect(upperReach(kind, 0.25)).toBeLessThan(Math.PI / 2);
      expect(upperReach(kind, 0.8)).toBe(Math.PI / 2);
      expect(upperPoint(kind, 0.25, upperReach(kind, 0.25), 1)[0]).toBeCloseTo(openingHalfWidth(kind, 0.25), 5);
      const rim = collarPoints(kind);
      expect(rim[0]![2]).toBeCloseTo(rim.at(-1)![2], 5);
      for (const geo of upperGeometries(kind)) {
        for (const v of geo.getAttribute("position").array) expect(Number.isFinite(v)).toBe(true);
      }
    });
  }

  test("the longer side of the box is the length, and a wide box with no turn shows side-on", () => {
    const wide = shoeLayout([0.45, 0.28, 0.24]);
    expect(wide.size[2]).toBeGreaterThan(0.35);
    expect(wide.yaw).toBeGreaterThan(0.8);
    expect(shoeLayout([0.45, 0.28, 0.24], 1.2).yaw).toBe(0);
    expect(shoeLayout([0.16, 0.16, 0.36]).yaw).toBe(0);
  });
});
