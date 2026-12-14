import { describe, expect, test } from "vitest";
import { blendLightMood, LIGHTING, moodFor, shadowFrustumFor } from "../../remotion/lib/lighting.js";
import type { Scene3dSpec } from "../../src/script/scriptJson.js";

const MOODS: Scene3dSpec["lighting"][] = ["day", "golden", "night", "dramatic", "noir"];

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
      expect(pbr.keyIntensity / pbr.fillIntensity).toBeGreaterThan(4);
      expect(pbr.rimIntensity).toBeGreaterThan(toon.rimIntensity);
      expect(pbr.grade.opacity).toBeLessThan(toon.grade.opacity);
    }
  });

  test("blendLightMood interpolates smoothly between moods in PBR mode", () => {
    const start = moodFor("day", "pbr");
    const end = moodFor("night", "pbr");
    const mid = blendLightMood("day", "night", 0.5, "pbr");
    expect(mid.envIntensity).toBeCloseTo((start.envIntensity + end.envIntensity) / 2, 4);
    expect(mid.ambientIntensity).toBeCloseTo((start.ambientIntensity + end.ambientIntensity) / 2, 4);
    expect(mid.grade.opacity).toBeCloseTo((start.grade.opacity + end.grade.opacity) / 2, 4);
    expect(blendLightMood("day", "night", 0, "pbr")).toEqual(start);
    expect(blendLightMood("day", "night", 1, "pbr")).toEqual(end);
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
