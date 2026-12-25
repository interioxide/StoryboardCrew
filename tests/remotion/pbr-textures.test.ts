import { describe, expect, test } from "vitest";
import { getSurfacePbrSet } from "../../remotion/three/textures.js";

describe("procedural PBR texture bundles (getSurfacePbrSet)", () => {
  test("returns synchronized cached albedo, normal, roughness, and AO DataTextures for textured kinds", () => {
    const a = getSurfacePbrSet("wood", "clean");
    const b = getSurfacePbrSet("wood", "clean");
    expect(a).not.toBeNull();
    expect(a).toBe(b); // cached by (kind, finish)
    expect(a!.map.image.width).toBe(256);
    expect(a!.normalMap.image.width).toBe(256);
    expect(a!.roughnessMap.image.width).toBe(256);
    expect(a!.aoMap.image.width).toBe(256);
  });

  test("wet and aged finishes darken albedo modulation relative to clean finish", () => {
    const clean = getSurfacePbrSet("stone", "clean")!;
    const wet = getSurfacePbrSet("stone", "wet")!;
    const aged = getSurfacePbrSet("stone", "aged")!;

    const avgLuma = (data: Uint8Array) => {
      let sum = 0;
      const n = data.length / 4;
      for (let i = 0; i < data.length; i += 4) sum += data[i]!;
      return sum / n;
    };

    const cleanLuma = avgLuma(clean.map.image.data as Uint8Array);
    const wetLuma = avgLuma(wet.map.image.data as Uint8Array);
    const agedLuma = avgLuma(aged.map.image.data as Uint8Array);

    expect(wetLuma).toBeLessThan(cleanLuma);
    expect(agedLuma).toBeLessThan(cleanLuma);
    // Clean albedo still has non-flat tonal variation
    const d = clean.map.image.data as Uint8Array;
    let min = 255;
    let max = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i]! < min) min = d[i]!;
      if (d[i]! > max) max = d[i]!;
    }
    expect(max - min).toBeGreaterThan(15);
  });

  test("returns null for smooth/non-textured kinds like glass or plastic", () => {
    expect(getSurfacePbrSet("glass", "clean")).toBeNull();
    expect(getSurfacePbrSet("plastic", "clean")).toBeNull();
  });
});
