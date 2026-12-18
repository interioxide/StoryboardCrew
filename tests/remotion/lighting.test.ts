import { describe, expect, test } from "vitest";
import {
  blendLightMood,
  cameraRelativeRimPos,
  keyDirectionFromAngles,
  LIGHTING,
  moodFor,
  shadowFrustumFor,
} from "../../remotion/lib/lighting.js";
import type { Scene3dSpec } from "../../src/script/scriptJson.js";

const MOODS: Scene3dSpec["lighting"][] = [
  "day", "golden", "night", "dramatic", "noir",
  "overcast", "candlelit", "storm", "clinical", "sunset",
];

describe("lighting mood calibration (PBR vs toon)", () => {
  test("every mood in PBR mode raises IBL envIntensity, boosts key/fill contrast, and lightens post-tonemap grade", () => {
    for (const m of MOODS) {
      const toon = moodFor(m, "toon");
      const pbr = moodFor(m, "pbr");
      expect(toon).toEqual(LIGHTING[m]);
      expect(pbr.envIntensity).toBeGreaterThan(toon.envIntensity);
      expect(pbr.ambientIntensity).toBeLessThan(toon.ambientIntensity);
      expect(pbr.fillIntensity).toBeLessThan(toon.fillIntensity);
      expect(pbr.keyIntensity).toBeGreaterThan(toon.keyIntensity);
      expect(pbr.keyIntensity / pbr.fillIntensity).toBeGreaterThan(2.5);
      expect(pbr.rimIntensity).toBeGreaterThan(toon.rimIntensity);
      expect(pbr.grade.opacity).toBeLessThan(toon.grade.opacity);
    }
  });

  test("blendLightMood interpolates smoothly between existing and new moods in PBR mode", () => {
    const start = moodFor("overcast", "pbr");
    const end = moodFor("sunset", "pbr");
    const mid = blendLightMood("overcast", "sunset", 0.5, "pbr");
    expect(mid.envIntensity).toBeCloseTo((start.envIntensity + end.envIntensity) / 2, 4);
    expect(mid.ambientIntensity).toBeCloseTo((start.ambientIntensity + end.ambientIntensity) / 2, 4);
    expect(mid.grade.opacity).toBeCloseTo((start.grade.opacity + end.grade.opacity) / 2, 4);
    expect(blendLightMood("overcast", "sunset", 0, "pbr")).toEqual(start);
    expect(blendLightMood("overcast", "sunset", 1, "pbr")).toEqual(end);
  });

  test("keyDirectionFromAngles converts spherical degrees into a 3D light position", () => {
    const front = keyDirectionFromAngles(0, 45, 10);
    expect(front[0]).toBeCloseTo(0, 4);
    expect(front[1]).toBeCloseTo(Math.SQRT1_2 * 10, 3);
    expect(front[2]).toBeCloseTo(Math.SQRT1_2 * 10, 3);

    const right = keyDirectionFromAngles(90, 30, 10);
    expect(right[0]).toBeGreaterThan(8);
    expect(right[1]).toBeCloseTo(5, 3);
    expect(right[2]).toBeCloseTo(0, 4);
  });

  test("cameraRelativeRimPos places the rim light behind the subject relative to the active camera", () => {
    const rimFrontCam = cameraRelativeRimPos([0, 2, 8], [0, 1, 0], 12, 7.5);
    const rimBackCam = cameraRelativeRimPos([0, 2, -8], [0, 1, 0], 12, 7.5);
    // When camera is at +Z, rim sits at -Z; when camera orbits to -Z, rim moves to +Z
    expect(rimFrontCam[2]).toBeLessThan(-6);
    expect(rimBackCam[2]).toBeGreaterThan(6);
    expect(rimFrontCam[1]).toBe(7.5);
  });

  test("shadowFrustumFor tightens for showcase and rooms and expands for aerial shots", () => {
    const showcase = shadowFrustumFor({ isShowcase: true, focusPoint: [1.31, 0.8, -2.14] });
    const room = shadowFrustumFor({ isRoom: true });
    const standard = shadowFrustumFor({});
    const aerial = shadowFrustumFor({ isAerial: true });

    expect(showcase.halfSize).toBeLessThan(room.halfSize);
    expect(room.halfSize).toBeLessThan(aerial.halfSize);
    expect(standard.halfSize).toBeLessThan(aerial.halfSize);
    expect(showcase.normalBias).toBeLessThan(aerial.normalBias);
    // Focus point is snapped to 0.25m increments to prevent shadow shimmer
    expect(showcase.center).toEqual([1.25, 0, -2.25]);
  });
});
