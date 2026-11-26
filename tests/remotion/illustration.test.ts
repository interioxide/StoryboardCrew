import { test, expect } from "vitest";
import { cameraTransform, characterEntrance, layerAnimationCss } from "../../remotion/lib/illustration.js";

test("cameraTransform computes deterministic zoom, pan, and impact/shake curves", () => {
  expect(cameraTransform("zoom-in", 0)).toEqual({ scale: 1, translateX: 0, translateY: 0 });
  expect(cameraTransform("zoom-in", 1).scale).toBeGreaterThan(1.05);

  expect(cameraTransform("zoom-out", 0).scale).toBeGreaterThan(1.05);
  expect(cameraTransform("zoom-out", 1)).toEqual({ scale: 1, translateX: 0, translateY: 0 });

  expect(cameraTransform("pan-left", 1).translateX).toBeLessThan(-10);
  expect(cameraTransform("pan-right", 1).translateX).toBeGreaterThan(10);
  expect(cameraTransform("impact-zoom", 0.5, 5, 3).scale).toBeGreaterThan(1.1);
  expect(cameraTransform("shake-zoom", 0.2, 5, 3).translateX).not.toBe(0);
  expect(cameraTransform("none", 0.5)).toEqual({ scale: 1, translateX: 0, translateY: 0 });
});

test("layerAnimationCss sizes root svg to 100%, applies 3-plane parallax, hides main layer before revealAt, and sets arrow opacity only on the group", () => {
  const before = layerAnimationCss("s2", 0, 30, 3, 0);
  expect(before).toContain("width: 100%");
  expect(before).toContain("height: 100%");
  expect(before).toContain("#s2-layer-bg");
  expect(before).toContain("#s2-layer-main");
  expect(before).toMatch(/#s2-layer-main\s*\{[^}]*opacity:\s*0/);

  const after = layerAnimationCss("s2", 30, 30, 3, 0.5);
  expect(after).toContain("#s2-layer-bg");
  expect(after).toContain("#s2-layer-mid");
  expect(after).toContain("#s2-layer-main");
  expect(after).toContain("#s2-layer-accent-1");
  expect(after).toContain("#s2-layer-accent-2");
  expect(after).toContain("#s2-layer-pulse");
  expect(after).toMatch(/#s2-layer-arrows\s*\{[^}]*opacity:/);
  expect(after).toMatch(/#s2-layer-arrows\s+\*\s*\{[^}]*stroke-dashoffset:/);
  expect(after).not.toMatch(/#s2-layer-arrows\s+\*\s*\{[^}]*opacity:/);
});

test("characterEntrance uses scene-local frame so scenes 2+ still animate in after enterAt", () => {
  expect(characterEntrance(0, 3, 30)).toBe(0);
  expect(characterEntrance(2, 3, 30)).toBe(0);
  expect(characterEntrance(15, 3, 30)).toBeGreaterThan(0.5);
});
