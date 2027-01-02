import { describe, expect, test } from "vitest";
import { resolveHairUnderHeadwear } from "../../remotion/lib/clothing.js";
import { tiaraLayers, TIARA_HALF_WIDTH, type TiaraView } from "../../remotion/lib/tiaraShapes.js";

describe("tiara", () => {
  for (const view of ["front", "side", "rear"] as TiaraView[]) {
    test(`${view}: stays on the head`, () => {
      const layers = tiaraLayers(view);
      expect(layers.length).toBeGreaterThan(0);
      for (const l of layers) {
        for (const [x, y] of l.pts) {
          expect(Math.abs(x)).toBeLessThan(TIARA_HALF_WIDTH * 1.15);
          expect(y).toBeGreaterThan(-0.08);
          expect(y).toBeLessThan(0.5);
        }
      }
    });
  }

  test("is worn over the full hairstyle", () => {
    expect(resolveHairUnderHeadwear("bun", "tiara")).toMatchObject({ renderHair: true, underHat: false });
  });
});
