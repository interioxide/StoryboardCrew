import { describe, expect, it } from "vitest";
import {
  SIXTEEN_WAY_FACINGS,
  cameraPitchParallaxY,
  facingHorizontalDir,
  facingToYaw,
  facingVisualYawDeg,
  resolveCameraRelativeFacing,
  resolveCharacterProfileLayout,
  viewWhileTurning,
  yawToFacing,
} from "../../remotion/lib/actor3d.ts";
import { CharacterFacingSchema } from "../../src/script/scriptJson.ts";
import { FRONT_HEAD_OUTLINE, HEAD_OUTLINES, earPlacement, morphHeadOutline, resampleClosedOutline } from "../../remotion/lib/profileShapes.ts";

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

  it("interpolates torsoScaleX, shoulder/leg X, and arm Z continuously across 0°, 90°, 180°, and 270° with zero boundary snaps", () => {
    const actor = { facing: "front" as const, moveMode: "stand" as const, action: "standing" as const, facingYaw: 0 };
    const samples = 180;
    const prev = viewWhileTurning(actor, 0, "world");
    let last = prev;
    for (let i = 1; i <= samples; i++) {
      const camYaw = -(i / samples) * Math.PI * 2;
      const cur = viewWhileTurning(actor, camYaw, "world");
      // Step size is 2°; silhouette metrics must vary smoothly with no sector-boundary jumps.
      expect(Math.abs(cur.torsoScaleX - last.torsoScaleX)).toBeLessThan(0.03);
      expect(Math.abs(cur.leftShoulderXScale - last.leftShoulderXScale)).toBeLessThan(0.05);
      expect(Math.abs(cur.rightShoulderXScale - last.rightShoulderXScale)).toBeLessThan(0.05);
      expect(Math.abs(cur.leftLegX - last.leftLegX)).toBeLessThan(0.02);
      expect(Math.abs(cur.leftArmZ - last.leftArmZ)).toBeLessThan(0.015);
      expect(Math.abs(cur.rightArmZ - last.rightArmZ)).toBeLessThan(0.015);
      last = cur;
    }
    // Gentle orbit crossing 11.25° (Math.PI / 16) must not snap.
    const before11 = viewWhileTurning(actor, -(Math.PI / 16 - 0.01), "world");
    const after11 = viewWhileTurning(actor, -(Math.PI / 16 + 0.01), "world");
    expect(Math.abs(after11.torsoScaleX - before11.torsoScaleX)).toBeLessThan(0.01);
    expect(Math.abs(after11.faceShiftX - before11.faceShiftX)).toBeLessThan(0.01);
  });

  it("compresses farEyeScaleX and recedingEarScaleX smoothly toward 0 before side hide boundaries", () => {
    const actor = { facing: "front" as const, moveMode: "stand" as const, action: "standing" as const, facingYaw: 0 };
    const front = viewWhileTurning(actor, 0, "world");
    const mid = viewWhileTurning(actor, -Math.PI / 4, "world");
    const nearSide = viewWhileTurning(actor, -1.35, "world");
    expect(front.farEyeScaleX).toBe(1);
    expect(mid.farEyeScaleX!).toBeLessThan(1);
    expect(mid.farEyeScaleX!).toBeGreaterThan(nearSide.farEyeScaleX!);
    expect(nearSide.farEyeScaleX!).toBeLessThan(0.08);
    expect(front.recedingEarScaleX).toBe(1);
    expect(mid.recedingEarScaleX!).toBeLessThan(0.05);
  });

  it("bounds cameraPitchParallaxY cleanly for high-angle and low-angle cameras", () => {
    expect(cameraPitchParallaxY(0)).toBeCloseTo(0, 6);
    expect(cameraPitchParallaxY(0.4)).toBeLessThan(0);
    expect(cameraPitchParallaxY(-0.4)).toBeGreaterThan(0);
    expect(cameraPitchParallaxY(1.2)).toBe(cameraPitchParallaxY(0.55));
    expect(cameraPitchParallaxY(-1.2)).toBe(cameraPitchParallaxY(-0.55));
  });

  it("resamples and morphs head silhouettes with consistent vertex count, winding, and smooth 2°-step deltas across 0°..180°", () => {
    const resampledFront = resampleClosedOutline(FRONT_HEAD_OUTLINE, 48);
    const resampledSide = resampleClosedOutline(HEAD_OUTLINES.side, 48);
    expect(resampledFront).toHaveLength(48);
    expect(resampledSide).toHaveLength(48);
    // Top crown vertex sits near y ≈ 0.86 at index 0
    expect(resampledFront[0]![1]).toBeGreaterThan(0.84);
    expect(resampledSide[0]![1]).toBeGreaterThan(0.84);

    let prev = morphHeadOutline(0);
    expect(prev).toHaveLength(48);
    for (let deg = 2; deg <= 180; deg += 2) {
      const cur = morphHeadOutline((deg * Math.PI) / 180);
      expect(cur).toHaveLength(48);
      let maxDelta = 0;
      for (let i = 0; i < 48; i++) {
        const d = Math.hypot(cur[i]![0] - prev[i]![0], cur[i]![1] - prev[i]![1]);
        if (d > maxDelta) maxDelta = d;
      }
      // 2° morph step must be smooth with no vertex jumps or winding flips
      expect(maxDelta).toBeLessThan(0.035);
      prev = cur;
    }
    // Cached identity for identical 2° bucket
    expect(morphHeadOutline((44.2 * Math.PI) / 180)).toBe(morphHeadOutline((44.4 * Math.PI) / 180));
    // Dynamic ear placement stays anchored cleanly to morphed outline
    const ear = earPlacement("three-quarter", false, morphHeadOutline((30 * Math.PI) / 180));
    expect(ear.x).toBeLessThan(-0.35);
  });
});
