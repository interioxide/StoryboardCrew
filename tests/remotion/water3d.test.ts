import { describe, expect, test } from "vitest";
import { getShoreFoamTexture, getWaterNormalTexture, waterWaveAt } from "../../remotion/three/waterTex.js";

describe("remotion/three/Water3D", () => {
  test("waterWaveAt is deterministic and returns bounded height, pitch, and roll", () => {
    const a = waterWaveAt(2.5, -4.0, 1.25, 0.09);
    const b = waterWaveAt(2.5, -4.0, 1.25, 0.09);
    expect(a).toEqual(b);
    expect(Math.abs(a.y)).toBeLessThanOrEqual(0.091);
    expect(Number.isFinite(a.pitch)).toBe(true);
    expect(Number.isFinite(a.roll)).toBe(true);
  });

  test("ocean and river normal maps and shore foam texture generate and cache cleanly", () => {
    const ocean1 = getWaterNormalTexture("ocean");
    const ocean2 = getWaterNormalTexture("ocean");
    const river = getWaterNormalTexture("river");
    expect(ocean1).toBe(ocean2);
    expect(ocean1).not.toBe(river);
    expect(ocean1.image.width).toBe(256);

    const foam1 = getShoreFoamTexture();
    const foam2 = getShoreFoamTexture();
    expect(foam1).toBe(foam2);
    expect(foam1.image.width).toBe(256);
    expect(foam1.image.height).toBe(64);
  });
});
