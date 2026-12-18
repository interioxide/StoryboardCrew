import { test, expect } from "vitest";
import {
  GROUND_TILE_METRES,
  getSurfaceNormalMap,
  getSurfaceRoughnessMap,
  proceduralSurfaceSample,
  worldRepeat,
} from "../../remotion/three/textures.js";

test("worldRepeat tiles a texture by real-world metres, not per plane", () => {
  expect(worldRepeat([96, 96], 2.0)).toEqual([48, 48]);
  const [rx, ry] = worldRepeat([26, 8.8], 2.0);
  expect(rx).toBeCloseTo(13, 5);
  expect(ry).toBeCloseTo(4.4, 5);
});

test("wood tiles are 2 m (8 planks of 0.25 m) and every ground kind has a tile size", () => {
  expect(GROUND_TILE_METRES).toEqual({
    wood: 2.0,
    tile: 2.4,
    cobble: 1.6,
    asphalt: 4.0,
    water: 6.0,
    sand: 3.5,
    grass: 3.0,
    dirt: 3.0,
    tissue: 2.6,
    seabed: 3.6,
  });
});

test("procedural normal and roughness maps generate and cache for expanded PBR kinds", () => {
  const kinds = [
    "wood", "stone", "brick", "rock", "bark", "roof-tile", "stucco", "asphalt", "snow", "sand", "foliage", "thatch",
    "terracotta", "ceramic-glazed", "wicker", "food-grain", "food-baked", "food-fruit", "food-sauce", "brushed-metal",
  ];
  for (const k of kinds) {
    const sample = proceduralSurfaceSample(k, 37, 81, 256);
    expect(sample).toBeGreaterThanOrEqual(0);
    expect(sample).toBeLessThanOrEqual(1);
    const n1 = getSurfaceNormalMap(k);
    const n2 = getSurfaceNormalMap(k);
    expect(n1).not.toBeNull();
    expect(n1).toBe(n2);
    expect(getSurfaceRoughnessMap(k)).not.toBeNull();
  }
  expect(getSurfaceNormalMap("matte")).toBeNull();
});
