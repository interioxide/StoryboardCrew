import { describe, expect, it } from "vitest";
import { computeFireLightFlicker } from "../../remotion/three/fireTextures.js";

describe("realistic procedural fire lighting", () => {
  it("produces deterministic, positive multi-harmonic flickering firelight across frames", () => {
    const a = computeFireLightFlicker(10, 0, 2);
    const aRepeat = computeFireLightFlicker(10, 0, 2);
    const b = computeFireLightFlicker(14, 0, 2);

    expect(a).toEqual(aRepeat);
    expect(a.primaryIntensity).toBeGreaterThan(2.5);
    expect(a.coreIntensity).toBeGreaterThan(1.0);
    expect(a.distance).toBeGreaterThan(12);
    expect(a.primaryIntensity).not.toBe(b.primaryIntensity);
  });

  it("scales firelight illumination intensity and reach with fire scale", () => {
    const small = computeFireLightFlicker(5, 1, 1);
    const large = computeFireLightFlicker(5, 1, 4);

    expect(large.primaryIntensity).toBeGreaterThan(small.primaryIntensity);
    expect(large.distance).toBeGreaterThan(small.distance);
  });
});
