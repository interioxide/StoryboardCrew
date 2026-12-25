import { describe, expect, test } from "vitest";
import {
  buildBoulderData,
  buildFoliageCanopyData,
  buildShrubData,
  SHRUB_SIZE,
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

  test("closed puff meshes (canopy, boulder) face outward so back-face culling keeps their outer shell", () => {
    const meshes = [
      buildFoliageCanopyData({ radius: 0.9, baseHex: "#2D6A4F" }),
      buildBoulderData({ radius: 0.6, rockHex: "#64748B", mossHex: "#3F6F3E" }),
    ];
    for (const m of meshes) {
      let outward = 0;
      let inward = 0;
      for (let t = 0; t < m.indices.length; t += 3) {
        const [ia, ib, ic] = [m.indices[t]!, m.indices[t + 1]!, m.indices[t + 2]!];
        const p = (i: number) => [m.positions[i * 3]!, m.positions[i * 3 + 1]!, m.positions[i * 3 + 2]!];
        const [a, b, c] = [p(ia), p(ib), p(ic)];
        const u = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!];
        const v = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!];
        const n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
        if (Math.hypot(n[0]!, n[1]!, n[2]!) < 1e-6) continue; // zero-area pole triangle
        const centroid = [(a[0]! + b[0]! + c[0]!) / 3, (a[1]! + b[1]! + c[1]!) / 3, (a[2]! + b[2]! + c[2]!) / 3];
        const dot = n[0]! * centroid[0]! + n[1]! * centroid[1]! + n[2]! * centroid[2]!;
        if (dot > 1e-9) outward++;
        else if (dot < -1e-9) inward++; // ~0 = edge-on sliver at the pole, harmless
      }
      expect(inward).toBe(0);
      expect(outward).toBeGreaterThan(60);
      // Smoothed vertex normals at the crown point up, not into the mesh
      let topIdx = 0;
      for (let i = 0; i < m.positions.length / 3; i++) if (m.positions[i * 3 + 1]! > m.positions[topIdx * 3 + 1]!) topIdx = i;
      expect(m.normals[topIdx * 3 + 1]!).toBeGreaterThan(0.5);
    }
  });

  test("shrub: leafy multi-lobe crown on the ground, outward-facing, deterministic and varied", () => {
    const a = buildShrubData({ baseHex: "#2E6A36", seed: 3 });
    const b = buildShrubData({ baseHex: "#2E6A36", seed: 3 });
    const c = buildShrubData({ baseHex: "#2E6A36", seed: 4 });
    expect(a.positions).toEqual(b.positions);
    expect(a.positions).not.toEqual(c.positions);
    let minY = Infinity, maxY = -Infinity, maxR = 0;
    for (let i = 0; i < a.positions.length; i += 3) {
      minY = Math.min(minY, a.positions[i + 1]!);
      maxY = Math.max(maxY, a.positions[i + 1]!);
      maxR = Math.max(maxR, Math.hypot(a.positions[i]!, a.positions[i + 2]!));
      expect(Math.hypot(a.normals[i]!, a.normals[i + 1]!, a.normals[i + 2]!)).toBeCloseTo(1, 2);
    }
    expect(minY).toBeGreaterThanOrEqual(0); // never sinks into the ground
    expect(maxY).toBeGreaterThan(SHRUB_SIZE.height * 0.75);
    expect(maxY).toBeLessThan(SHRUB_SIZE.height * 1.35);
    expect(maxR * 2).toBeGreaterThan(SHRUB_SIZE.width * 0.7);
    expect(maxR * 2).toBeLessThan(SHRUB_SIZE.width * 1.3);
    // Lit crown is lighter than the shaded base
    const lum = (i: number) => a.colors[i * 3]! + a.colors[i * 3 + 1]! + a.colors[i * 3 + 2]!;
    let top = 0, bottom = 0;
    for (let i = 0; i < a.positions.length / 3; i++) {
      if (a.positions[i * 3 + 1]! > maxY - 0.08) top = Math.max(top, lum(i));
      if (a.positions[i * 3 + 1]! < 0.08) bottom = Math.max(bottom, lum(i));
    }
    expect(top).toBeGreaterThan(bottom);
    // Lobe shells face outward from their own centres (checked on the crown's top vertex normal)
    let topIdx = 0;
    for (let i = 0; i < a.positions.length / 3; i++) if (a.positions[i * 3 + 1]! > a.positions[topIdx * 3 + 1]!) topIdx = i;
    expect(a.normals[topIdx * 3 + 1]!).toBeGreaterThan(0.3);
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
