import { test, expect } from "vitest";
import { cameraTransform, layerAnimationCss } from "../../remotion/lib/illustration.js";

test("cameraTransform computes deterministic zoom and pan curves", () => {
  expect(cameraTransform("zoom-in", 0)).toEqual({ scale: 1, translateX: 0 });
  expect(cameraTransform("zoom-in", 1).scale).toBeGreaterThan(1.05);

  expect(cameraTransform("zoom-out", 0).scale).toBeGreaterThan(1.05);
  expect(cameraTransform("zoom-out", 1)).toEqual({ scale: 1, translateX: 0 });

  expect(cameraTransform("pan-left", 1).translateX).toBeLessThan(-10);
  expect(cameraTransform("pan-right", 1).translateX).toBeGreaterThan(10);
  expect(cameraTransform("none", 0.5)).toEqual({ scale: 1, translateX: 0 });
});

test("layerAnimationCss hides main layer before revealAt and animates layers after revealAt", () => {
  const before = layerAnimationCss("s2", 0, 30, 3);
  expect(before).toContain("#s2-layer-main");
  expect(before).toMatch(/#s2-layer-main\s*\{[^}]*opacity:\s*0/);

  const after = layerAnimationCss("s2", 30, 30, 3);
  expect(after).toContain("#s2-layer-main");
  expect(after).toContain("#s2-layer-accent-1");
  expect(after).toContain("#s2-layer-accent-2");
  expect(after).toContain("#s2-layer-arrows");
  expect(after).toMatch(/#s2-layer-arrows[^{]*\{[^}]*stroke-dashoffset:/);
});
