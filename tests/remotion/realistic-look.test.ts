import { readFileSync } from "node:fs";
import { ScriptJsonSchema, VFX_3D_KINDS } from "../../src/script/scriptJson.js";
import { describe, expect, it } from "vitest";
import { MATERIAL_PRESETS, type SurfaceMaterialKind } from "../../remotion/lib/materials.js";
import { LIGHTING, moodFor } from "../../remotion/lib/lighting.js";
import { REALISTIC_SKY, realisticMood } from "../../remotion/lib/realisticLight.js";
import { patternFor } from "../../remotion/lib/realisticSurface.js";
import { treesFor } from "../../remotion/lib/realisticTrees.js";

const LAID: SurfaceMaterialKind[] = ["brick", "water", "thatch", "fur", "feather", "scales", "tissue", "membrane", "roof-tile", "wicker", "food-grain", "food-baked", "food-fruit", "food-sauce"];

describe("the realistic look", () => {
  it("gives every surface its own pattern, or keeps a laid one on purpose", () => {
    const missing = (Object.keys(MATERIAL_PRESETS) as SurfaceMaterialKind[]).filter(k => !patternFor(k));
    expect(missing.sort()).toEqual([...LAID].sort());
  });
  it("has light and sky for every mood, and leaves the illustrated mood alone", () => {
    for (const mood of Object.keys(LIGHTING) as (keyof typeof LIGHTING)[]) {
      const before = JSON.stringify(moodFor(mood, "pbr"));
      expect(realisticMood(moodFor(mood, "pbr"), mood).skyZenith).toBe(REALISTIC_SKY[mood].zenith);
      expect(JSON.stringify(moodFor(mood, "pbr"))).toBe(before);
    }
  });
  it("plants the same trees every time, never in the middle of the stage or in water", () => {
    const trees = treesFor("broad", 40, z => z < -50);
    expect(trees).toEqual(treesFor("broad", 40, z => z < -50));
    expect(trees.every(p => p.z >= -50 && (Math.abs(p.x) > 4 || p.z < -20))).toBe(true);
  });
});

describe("the effects reel (tests/fixtures/realistic-effects)", () => {
  const reel = ScriptJsonSchema.parse(JSON.parse(readFileSync("tests/fixtures/realistic-effects/script.json", "utf8")));
  it("shows every effect once in the realistic look, except paper, notes and money, which stay drawn", () => {
    expect(reel.look).toBe("realistic");
    const shown = reel.scenes.flatMap(s => (s.scene3d?.vfx ?? []).map(v => v.kind));
    expect([...shown].sort()).toEqual(VFX_3D_KINDS.filter(k => !["confetti", "musical-notes", "money-burst"].includes(k)).sort());
  });
});
