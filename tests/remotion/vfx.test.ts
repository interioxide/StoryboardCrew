import { describe, expect, test } from "vitest";
import {
  FLAME_TONGUE_PROFILE,
  SPARK_STREAK_PROFILE,
  TEARDROP_PROFILE,
  smokePuffOpacity,
} from "../../remotion/lib/vfxShapes.js";
import { DressingItemSchema, Prop3dSchema, SetPieceSchema, Vfx3dSchema } from "../../src/script/scriptJson.js";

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

  test("battlefield dust-cloud and ember-haze VFX and ±60u staging bounds parse cleanly", () => {
    expect(Vfx3dSchema.parse({ kind: "dust-cloud", pos: [28, 0, -4], scale: 1.8 }).kind).toBe("dust-cloud");
    expect(Vfx3dSchema.parse({ kind: "ember-haze", pos: [-24, 0.5, 6] }).kind).toBe("ember-haze");
    expect(Prop3dSchema.parse({ type: "flag", x: 28, z: -6 }).x).toBe(28);
    expect(SetPieceSchema.parse({ name: "far_fort", pos: [30, 0, -5], parts: [{ shape: "box", size: [1, 1, 1], pos: [0, 0.5, 0], color: "#554433" }] }).pos[0]).toBe(30);
    expect(DressingItemSchema.parse({ kind: "crate", pos: [26, 0, 2] }).pos[0]).toBe(26);
    expect(() => Vfx3dSchema.parse({ kind: "dust-cloud", pos: [75, 0, 0] })).toThrow();
  });
});
