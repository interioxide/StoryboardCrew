import { describe, expect, test } from "vitest";
import { ANIMAL_PRESETS, evaluateAnimal3d } from "../../remotion/lib/animal3d.js";
import { ANIMAL_SPECIES, AnimalSpecSchema } from "../../src/script/scriptJson.js";

describe("sculpted anatomical animal rigs", () => {
  test("every registered animal species has a preset and evaluates finite kinematics", () => {
    for (const species of ANIMAL_SPECIES) {
      const preset = ANIMAL_PRESETS[species];
      expect(preset, species).toBeDefined();
      const spec = AnimalSpecSchema.parse({ species, pos: [0, 0, 0] });
      const kin = evaluateAnimal3d(spec, 30, 90, 30);
      expect(Number.isFinite(kin.x), species).toBe(true);
      expect(Number.isFinite(kin.y), species).toBe(true);
      expect(Number.isFinite(kin.z), species).toBe(true);
      expect(Number.isFinite(kin.breathScaleY), species).toBe(true);
      if (preset.archetype === "quadruped") {
        expect(kin.y, species).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
