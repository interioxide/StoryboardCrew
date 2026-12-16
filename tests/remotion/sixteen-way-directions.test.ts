import { describe, expect, it } from "vitest";
import {
  SIXTEEN_WAY_FACINGS,
  facingHorizontalDir,
  facingToYaw,
  facingVisualYawDeg,
  resolveCameraRelativeFacing,
  resolveCharacterProfileLayout,
  yawToFacing,
} from "../../remotion/lib/actor3d.ts";
import { CharacterFacingSchema } from "../../src/script/scriptJson.ts";

describe("16-way 2D character directions", () => {
  it("accepts all 16 canonical 22.5° facing values in CharacterFacingSchema and round-trips yaw", () => {
    expect(SIXTEEN_WAY_FACINGS).toHaveLength(16);
    for (const f of SIXTEEN_WAY_FACINGS) {
      expect(CharacterFacingSchema.safeParse(f).success, f).toBe(true);
      const yaw = facingToYaw(f);
      expect(yawToFacing(yaw)).toBe(f);
    }
  });

  it("cycles deterministically through all 16 views during a 360° camera orbit", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 16; i++) {
      const camYaw = -(i * Math.PI) / 8;
      seen.add(resolveCameraRelativeFacing("front", camYaw, "world"));
    }
    expect(seen.size).toBe(16);
  });

  it("smoothly graduates torso width and facial shift across 0°, 22.5°, 45°, 67.5°, and 90°", () => {
    const p0 = resolveCharacterProfileLayout("front", "stand", "standing", false, true);
    const p22 = resolveCharacterProfileLayout("front-front-right", "stand", "standing", false, true);
    const p45 = resolveCharacterProfileLayout("front-right", "stand", "standing", false, true);
    const p67 = resolveCharacterProfileLayout("right-front-right", "stand", "standing", false, true);
    const p90 = resolveCharacterProfileLayout("right", "stand", "standing", false, true);

    expect(facingVisualYawDeg("front-front-right")).toBe(22.5);
    expect(facingVisualYawDeg("right-front-right")).toBe(67.5);
    expect(p0.torsoScaleX).toBeGreaterThan(p22.torsoScaleX);
    expect(p22.torsoScaleX).toBeGreaterThan(p45.torsoScaleX);
    expect(p45.torsoScaleX).toBeGreaterThan(p67.torsoScaleX);
    expect(p67.torsoScaleX).toBeGreaterThan(p90.torsoScaleX);

    expect(p0.faceShiftX).toBeLessThan(p22.faceShiftX);
    expect(p22.faceShiftX).toBeLessThan(p45.faceShiftX);
    expect(p45.faceShiftX).toBeLessThan(p67.faceShiftX);
    expect(p67.faceShiftX).toBeLessThan(p90.faceShiftX);

    expect(facingHorizontalDir("front-front-left")).toBe(-1);
    expect(facingHorizontalDir("right-back-right")).toBe(1);
    expect(facingHorizontalDir("front")).toBe(0);
    expect(facingHorizontalDir("back")).toBe(0);
  });
});
