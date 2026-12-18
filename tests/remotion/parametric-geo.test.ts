import { describe, expect, test } from "vitest";
import {
  getBeveledGableRoofGeometry,
  getBeveledStairsGeometry,
  getChamferedConeGeometry,
  getChamferedCylinderGeometry,
} from "../../remotion/lib/geo/chamfer.js";
import { getLathePresetGeometry } from "../../remotion/lib/geo/latheProfiles.js";
import { LATHE_PRESETS } from "../../src/script/scriptJson.js";

describe("parametric beveled & lathe geometry kit", () => {
  test("chamfered cylinder, cone, stairs, and gable roof produce valid cached geometries with normals and UVs", () => {
    const cylA = getChamferedCylinderGeometry(0.4, 0.5, 1.2);
    const cylB = getChamferedCylinderGeometry(0.4, 0.5, 1.2);
    expect(cylA).toBe(cylB);
    expect(cylA.attributes.position!.count).toBeGreaterThan(20);
    expect(cylA.attributes.normal!.count).toBe(cylA.attributes.position!.count);
    expect(cylA.attributes.uv!.count).toBe(cylA.attributes.position!.count);

    const cone = getChamferedConeGeometry(0.6, 1.4);
    expect(cone.attributes.position!.count).toBeGreaterThan(20);
    expect(cone.attributes.normal).toBeDefined();

    const stairs = getBeveledStairsGeometry(2.0, 1.2, 2.0, 6, true);
    expect(stairs.attributes.position!.count).toBeGreaterThan(30);
    expect(stairs.attributes.uv).toBeDefined();

    const roof = getBeveledGableRoofGeometry(3.0, 1.5, 4.0, true);
    expect(roof.attributes.position!.count).toBeGreaterThan(20);
    expect(roof.attributes.normal).toBeDefined();
  });

  test("all 9 named lathe presets generate cached revolved silhouettes with valid bounds and normals", () => {
    for (const preset of LATHE_PRESETS) {
      const a = getLathePresetGeometry(preset, 0.35, 0.9);
      const b = getLathePresetGeometry(preset, 0.35, 0.9);
      expect(a).toBe(b);
      a.computeBoundingBox();
      expect(a.boundingBox!.max.y - a.boundingBox!.min.y).toBeCloseTo(0.9, 2);
      expect(a.attributes.normal!.count).toBe(a.attributes.position!.count);
      expect(a.attributes.uv!.count).toBe(a.attributes.position!.count);
    }
  });
});
