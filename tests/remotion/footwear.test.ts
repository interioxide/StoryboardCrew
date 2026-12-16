import { describe, expect, test } from "vitest";
import { FOOTWEAR_ANKLE_OFFSET_X, resolveFootwearFlipX, resolveFootwearRotZ } from "../../remotion/lib/footwear.js";

describe("footwear alignment and ankle pivot", () => {
  test("FOOTWEAR_ANKLE_OFFSET_X aligns ankle center to local origin", () => {
    expect(FOOTWEAR_ANKLE_OFFSET_X).toBeCloseTo(0.042, 4);
  });

  test("resolveFootwearFlipX uses symmetric outward stance in front view and profile direction in side/3/4 views", () => {
    expect(resolveFootwearFlipX(0, "L")).toBe(-1);
    expect(resolveFootwearFlipX(0, "R")).toBe(1);
    expect(resolveFootwearFlipX(1, "L")).toBe(1);
    expect(resolveFootwearFlipX(1, "R")).toBe(1);
    expect(resolveFootwearFlipX(-1, "L")).toBe(-1);
    expect(resolveFootwearFlipX(-1, "R")).toBe(-1);
  });

  test("resolveFootwearRotZ keeps flat sole on upright ground stance and aligns smoothly with diagonal shins mid-air", () => {
    // Upright ground stance stays flat
    expect(resolveFootwearRotZ(0.1, 0, 0)).toBe(0);
    // Striding heel-toe pitch preserved when grounded
    expect(resolveFootwearRotZ(0.2, 0.18, 0)).toBeCloseTo(0.18, 4);
    // Steep diagonal shin on ground gets subtle clamped relief
    expect(resolveFootwearRotZ(-0.9, 0, 0)).toBeLessThan(-0.1);
    expect(resolveFootwearRotZ(-0.9, 0, 0)).toBeGreaterThanOrEqual(-0.22);
    // Airborne leap aligns footwear smoothly with shin angle
    expect(resolveFootwearRotZ(-0.9, 0, 1)).toBeCloseTo(-0.468, 3);
    expect(resolveFootwearRotZ(0.8, 0, 1)).toBeCloseTo(0.416, 3);
  });
});
