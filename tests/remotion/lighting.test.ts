import { describe, expect, test } from "vitest";
import { blendLightMood, LIGHTING, moodFor } from "../../remotion/lib/lighting.js";
import type { Scene3dSpec } from "../../src/script/scriptJson.js";

const MOODS: Scene3dSpec["lighting"][] = ["day", "golden", "night", "dramatic", "noir"];

describe("lighting mood calibration (PBR vs toon)", () => {
  test("every mood in PBR mode raises IBL envIntensity and reduces flat ambient wash", () => {
    for (const m of MOODS) {
      const toon = moodFor(m, "toon");
      const pbr = moodFor(m, "pbr");
      expect(toon).toEqual(LIGHTING[m]);
      expect(pbr.envIntensity).toBeGreaterThan(toon.envIntensity);
      expect(pbr.ambientIntensity).toBeLessThan(toon.ambientIntensity);
      expect(pbr.keyIntensity).toBeGreaterThan(toon.keyIntensity);
      expect(pbr.rimIntensity).toBeGreaterThan(toon.rimIntensity);
    }
  });

  test("blendLightMood interpolates smoothly between moods in PBR mode", () => {
    const start = moodFor("day", "pbr");
    const end = moodFor("night", "pbr");
    const mid = blendLightMood("day", "night", 0.5, "pbr");
    expect(mid.envIntensity).toBeCloseTo((start.envIntensity + end.envIntensity) / 2, 4);
    expect(mid.ambientIntensity).toBeCloseTo((start.ambientIntensity + end.ambientIntensity) / 2, 4);
    expect(blendLightMood("day", "night", 0, "pbr")).toEqual(start);
    expect(blendLightMood("day", "night", 1, "pbr")).toEqual(end);
  });
});
