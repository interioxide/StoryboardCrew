import { describe, expect, test } from "vitest";
import {
  buildBoulderData,
  buildFoliageCanopyData,
  buildMountainRidgeData,
  buildPineTierData,
  buildSculptedIslandData,
} from "../../remotion/lib/terrain3d.js";

describe("remotion/lib/terrain3d", () => {
  test("buildMountainRidgeData generates finite, bounded, CPU-friendly alpine ridges with slope-aware snow", () => {
    const mesh = buildMountainRidgeData({
      width: 32,
      depth: 8,
      maxHeight: 11,
      segsX: 44,
      segsZ: 12,
      seed: 17,
      style: "alpine",
    });

    expect(mesh.triangleCount).toBeLessThanOrEqual(2500);
    expect(mesh.positions.length).toBe((44 + 1) * (12 + 1) * 3);
    expect(mesh.normals.length).toBe(mesh.positions.length);
    expect(mesh.colors.length).toBe(mesh.positions.length);

    let maxY = -Infinity;
    let highBrightCount = 0;
    let lowDarkCount = 0;

    for (let i = 0; i < mesh.positions.length / 3; i++) {
      const y = mesh.positions[i * 3 + 1]!;
      const nx = mesh.normals[i * 3]!;
      const ny = mesh.normals[i * 3 + 1]!;
      const nz = mesh.normals[i * 3 + 2]!;
      const r = mesh.colors[i * 3]!;
      const g = mesh.colors[i * 3 + 1]!;
      const b = mesh.colors[i * 3 + 2]!;

      expect(Number.isFinite(y)).toBe(true);
      expect(Math.hypot(nx, ny, nz)).toBeCloseTo(1, 3);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThanOrEqual(1);
      if (y > maxY) maxY = y;
      const lum = (r + g + b) / 3;
      if (y > 6.5 && ny > 0.65 && lum > 0.45) highBrightCount++;
      if (y < 2.0 && lum < 0.35) lowDarkCount++;
    }

    expect(maxY).toBeGreaterThan(5.0);
    expect(highBrightCount).toBeGreaterThan(0);
    expect(lowDarkCount).toBeGreaterThan(0);
  });

  test("temperate, tropical, and arid mountain styles are deterministic", () => {
    for (const style of ["temperate", "tropical", "arid"] as const) {
      const a = buildMountainRidgeData({ width: 28, depth: 7, maxHeight: 8, style, seed: 9 });
      const b = buildMountainRidgeData({ width: 28, depth: 7, maxHeight: 8, style, seed: 9 });
      expect(a.positions).toEqual(b.positions);
      expect(a.colors).toEqual(b.colors);
      expect(a.triangleCount).toBeGreaterThan(200);
    }
  });

  test("foliage canopy, pine tier, boulder, and island builders produce valid meshes with vertex shading", () => {
    const canopy = buildFoliageCanopyData({ radius: 0.9, baseHex: "#2D6A4F" });
    const pine = buildPineTierData({ radius: 0.85, height: 1.4, baseHex: "#166534" });
    const boulder = buildBoulderData({ radius: 0.6, rockHex: "#64748B", mossHex: "#3F6F3E" });
    const island = buildSculptedIslandData();

    for (const m of [canopy, pine, boulder, island]) {
      expect(m.triangleCount).toBeGreaterThan(60);
      expect(m.positions.length).toBe(m.normals.length);
      expect(m.positions.length).toBe(m.colors.length);
      for (let i = 0; i < m.positions.length; i += 3) {
        expect(Number.isFinite(m.positions[i]!)).toBe(true);
        expect(Math.hypot(m.normals[i]!, m.normals[i + 1]!, m.normals[i + 2]!)).toBeCloseTo(1, 2);
      }
    }
  });
});
