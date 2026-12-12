import { describe, expect, test } from "vitest";
import {
  FLAME_TONGUE_PROFILE,
  SPARK_STREAK_PROFILE,
  TEARDROP_PROFILE,
  smokePuffOpacity,
} from "../../remotion/lib/vfxShapes.js";

describe("sculpted VFX lathe profiles and smoke opacity easing", () => {
  test("teardrop profile starts closed at bulbous base and tapers smoothly to a pointed tip", () => {
    expect(TEARDROP_PROFILE[0]![0]).toBe(0);
    expect(TEARDROP_PROFILE[TEARDROP_PROFILE.length - 1]![0]).toBe(0);
    const maxR = Math.max(...TEARDROP_PROFILE.map(([r]) => r));
    const maxIdx = TEARDROP_PROFILE.findIndex(([r]) => r === maxR);
    // Widest point is in the lower half (bulbous base), tapering to a sharp tip above
    expect(maxIdx).toBeLessThan(TEARDROP_PROFILE.length / 2);
  });

  test("flame tongue and spark streak profiles are closed and non-degenerate", () => {
    for (const prof of [FLAME_TONGUE_PROFILE, SPARK_STREAK_PROFILE]) {
      expect(prof[0]![0]).toBe(0);
      expect(prof[prof.length - 1]![0]).toBe(0);
      expect(Math.max(...prof.map(([r]) => r))).toBeGreaterThan(0.02);
    }
  });

  test("smokePuffOpacity eases smoothly in from 0, peaks cleanly, and fades to 0", () => {
    expect(smokePuffOpacity(0)).toBe(0);
    expect(smokePuffOpacity(0.2)).toBeGreaterThan(0.45);
    expect(smokePuffOpacity(1)).toBe(0);
  });
});
