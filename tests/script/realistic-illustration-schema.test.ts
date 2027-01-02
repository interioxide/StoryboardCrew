import { describe, expect, it } from "vitest";
import {
  LATHE_PRESETS,
  LIGHTING_MOODS,
  Scene3dSchema,
  SetPiecePartSchema,
  SURFACE_FINISHES,
} from "../../src/script/scriptJson.js";

describe("realistic 3D illustration schema extensions", () => {
  it("accepts all 10 lighting moods and optional keyAzimuth/keyElevation overrides", () => {
    for (const mood of LIGHTING_MOODS) {
      const parsed = Scene3dSchema.parse({
        lighting: mood,
        lightingTo: "sunset",
        keyAzimuth: -45,
        keyElevation: 35,
      });
      expect(parsed.lighting).toBe(mood);
      expect(parsed.keyAzimuth).toBe(-45);
      expect(parsed.keyElevation).toBe(35);
    }
  });

  it("rejects out-of-range keyAzimuth / keyElevation values", () => {
    expect(() => Scene3dSchema.parse({ lighting: "day", keyAzimuth: 220 })).toThrow();
    expect(() => Scene3dSchema.parse({ lighting: "day", keyElevation: 95 })).toThrow();
  });

  it("accepts optional finish and lathePreset on SetPiecePartSchema while staying backward-compatible", () => {
    const legacy = SetPiecePartSchema.parse({
      shape: "box",
      size: [1, 1, 1],
      color: "#8B5A2B",
    });
    expect(legacy.finish).toBeUndefined();
    expect(legacy.lathePreset).toBeUndefined();

    for (const finish of SURFACE_FINISHES) {
      for (const lathePreset of LATHE_PRESETS) {
        const part = SetPiecePartSchema.parse({
          shape: "lathe",
          size: [0.5, 1.0, 0.5],
          color: "#C28840",
          material: "ceramic",
          finish,
          lathePreset,
        });
        expect(part.finish).toBe(finish);
        expect(part.lathePreset).toBe(lathePreset);
      }
    }
  });
});
