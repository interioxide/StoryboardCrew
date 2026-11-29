import { test, expect } from "vitest";
import * as THREE from "three";
import { toonGradient, toonMaterialProps } from "../../remotion/three/toon.js";

test("toonGradient is a cached 3-step light ramp with nearest filtering", () => {
  const g = toonGradient(3);
  expect(Array.from(g.image.data as Uint8Array)).toEqual([115, 191, 255]);
  expect(g.magFilter).toBe(THREE.NearestFilter);
  expect(toonGradient(3)).toBe(g);
});

test("toonMaterialProps uses the gradient and white base colour when a map is given", () => {
  const map = new THREE.Texture();
  expect(toonMaterialProps("#FF0000").gradientMap).toBe(toonGradient(3));
  expect(toonMaterialProps("#FF0000").color).toBe("#FF0000");
  expect(toonMaterialProps("#FF0000", map).color).toBe("#FFFFFF");
});

test("environment light is capped at 0.25 under toon shading", async () => {
  const { moodFor } = await import("../../remotion/lib/lighting.js");
  for (const l of ["day", "golden", "night", "dramatic", "noir"] as const) expect(moodFor(l).envIntensity).toBeLessThanOrEqual(0.25);
});
