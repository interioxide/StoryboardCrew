import { describe, expect, test } from "vitest";
import { getOrganicMeshGeometry } from "../../remotion/lib/geo/organic.js";
import { buildRoomTrimSpecs } from "../../remotion/lib/geo/trim.js";
import { ORGANIC_PRESETS } from "../../src/script/scriptJson.js";

describe("deterministic organic geometry & architectural room trim", () => {
  test("getOrganicMeshGeometry is deterministic and cached for every preset", () => {
    for (const preset of ORGANIC_PRESETS) {
      const a = getOrganicMeshGeometry(preset, [0.8, 0.5, 0.7], 7);
      const b = getOrganicMeshGeometry(preset, [0.8, 0.5, 0.7], 7);
      expect(a).toBe(b);
      expect(a.attributes.position!.count).toBeGreaterThan(20);
      expect(a.attributes.normal!.count).toBe(a.attributes.position!.count);
    }
  });

  test("buildRoomTrimSpecs emits crown molding, chair rails, and pilasters when enabled and empty when disabled", () => {
    const enabledModern = buildRoomTrimSpecs({ enabled: true, era: "modern" });
    expect(enabledModern.length).toBeGreaterThanOrEqual(6);
    expect(enabledModern.every(s => s.kind === "wood")).toBe(true);

    const enabledMedieval = buildRoomTrimSpecs({ enabled: true, era: "medieval" });
    expect(enabledMedieval.every(s => s.kind === "stone")).toBe(true);

    expect(buildRoomTrimSpecs({ enabled: false, era: "modern" })).toEqual([]);
  });
});
