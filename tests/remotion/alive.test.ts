import { test, expect } from "vitest";
import { blinkAmountAt, evaluateAliveLayer, eyeDartAt } from "../../remotion/lib/alive.js";
import { DEFAULT_STYLE_BIBLE } from "../../remotion/lib/styleBible.js";

const cfg = DEFAULT_STYLE_BIBLE.alive_layer;

test("evaluateAliveLayer is deterministic, breathes smoothly, and honors [freeze]", () => {
  const a1 = evaluateAliveLayer(42, 30, cfg, { seed: 7 });
  const a2 = evaluateAliveLayer(42, 30, cfg, { seed: 7 });
  expect(a1).toEqual(a2);
  expect(a1.breathScaleY).not.toBe(1);
  // Volume-preserving breath: scaleX * scaleY^(1/2) ~= 1
  expect(Math.abs(a1.breathScaleX * Math.sqrt(a1.breathScaleY) - 1)).toBeLessThan(0.01);

  const frozen = evaluateAliveLayer(42, 30, cfg, { seed: 7, frozen: true });
  expect(frozen.blinkAmount).toBe(0);
  expect(frozen.breathScaleY).toBe(1);
  expect(frozen.holdDriftX).toBe(0);
});

test("blinkAmountAt produces periodic blinks and eyeDartAt moves pupils over time", () => {
  const blinks = Array.from({ length: 300 }, (_, f) => blinkAmountAt(f, 30, cfg, 99));
  expect(blinks.some(b => b > 0.7)).toBe(true);
  expect(blinks.some(b => b === 0)).toBe(true);

  const d1 = eyeDartAt(10, 30, cfg, 99);
  const d2 = eyeDartAt(140, 30, cfg, 99);
  expect(d1.x !== d2.x || d1.y !== d2.y).toBe(true);
});
