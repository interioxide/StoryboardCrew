import { describe, expect, test } from "vitest";
import { bandBase, crownLayers, CROWN_RADIUS, type CrownView } from "../../remotion/lib/crownShapes.js";

describe("crown", () => {
  for (const view of ["front", "side", "rear"] as CrownView[]) {
    test(`${view}: a ring with points behind and in front of the velvet cap`, () => {
      const layers = crownLayers(view);
      const velvet = layers.find(l => l.role === "velvet")!.z;
      expect(layers.some(l => l.role === "goldDark" && l.z < velvet)).toBe(true);
      expect(layers.some(l => l.role === "gold" && l.z > velvet)).toBe(true);
      for (const l of layers) {
        for (const [x, y] of l.pts) {
          expect(Math.abs(x)).toBeLessThan(CROWN_RADIUS * 1.25);
          expect(y).toBeGreaterThan(-0.06);
          expect(y).toBeLessThan(0.45);
        }
      }
    });
  }

  test("the near edge of the band dips below its ends", () => {
    expect(bandBase(0)).toBeLessThan(bandBase(CROWN_RADIUS * 0.9));
  });
});
