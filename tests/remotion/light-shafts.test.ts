import { describe, expect, test } from "vitest";
import { computeLightShafts, getLightShaftTexture } from "../../remotion/lib/lightShafts.js";

describe("modular volumetric light shafts (LightShafts3D)", () => {
  test("produces deterministic window sunbeams in sunlit moods and respects practicalGlow=0 opt-out", () => {
    const a = computeLightShafts({ mode: "window-sunbeam", lighting: "golden", practicalGlow: 0.18, frame: 42 });
    const b = computeLightShafts({ mode: "window-sunbeam", lighting: "golden", practicalGlow: 0.18, frame: 42 });
    expect(a).toEqual(b);
    expect(a.length).toBe(3);
    expect(a[0]!.opacity).toBeGreaterThan(0);

    // Disabled when practicalGlow is 0 or lighting is dark
    expect(computeLightShafts({ mode: "window-sunbeam", lighting: "golden", practicalGlow: 0, frame: 42 })).toEqual([]);
    expect(computeLightShafts({ mode: "window-sunbeam", lighting: "night", practicalGlow: 0.18, frame: 42 })).toEqual([]);
  });

  test("produces practical cones in dark moods and caches alpha gradient texture", () => {
    const cones = computeLightShafts({
      mode: "practical-cone",
      lighting: "candlelit",
      practicalGlow: 0.2,
      frame: 10,
      anchors: [[0, 3, -2]],
    });
    expect(cones.length).toBe(1);
    expect(cones[0]!.opacity).toBeGreaterThan(0);

    const t1 = getLightShaftTexture();
    const t2 = getLightShaftTexture();
    expect(t1).toBe(t2);
  });
});
