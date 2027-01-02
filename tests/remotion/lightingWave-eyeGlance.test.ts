import { expect, test } from "vitest";
import { lightingWaveProgress } from "../../remotion/lib/lighting.js";
import { eyeGlanceOffset } from "../../remotion/lib/actor3d.js";
import { resolveReactionTimes, resolveWordTimesDeep } from "../../src/render/plan.js";
import { CharacterSpecSchema, Scene3dSchema } from "../../src/script/scriptJson.js";

test("lightingWave schema parses, resolves atWord -> atPct, and progresses deterministically", () => {
  const parsed = Scene3dSchema.parse({
    lighting: "night",
    lightingWave: { toMood: "candlelit", origin: [1, 1.2, -1], atWord: 2, durationSec: 1.0 },
  });
  const resolved = resolveWordTimesDeep(parsed, [{ startMs: 0 }, { startMs: 500 }, { startMs: 1000 }], 91, 30);
  expect(resolved.lightingWave?.atPct).toBeCloseTo(30 / 90, 3);

  const before = lightingWaveProgress(resolved.lightingWave, 10, 91, 30);
  const mid = lightingWaveProgress(resolved.lightingWave, 45, 91, 30);
  const after = lightingWaveProgress(resolved.lightingWave, 80, 91, 30);
  expect(before).toEqual({ active: false, progress: 0, ringRadius: 0, ringOpacity: 0 });
  expect(mid.active).toBe(true);
  expect(mid.progress).toBeCloseTo(0.5, 3);
  expect(mid.ringOpacity).toBeGreaterThan(0.3);
  expect(after.active).toBe(false);
  expect(after.progress).toBe(1);
  expect(after.ringOpacity).toBe(0);
  expect(lightingWaveProgress(resolved.lightingWave, 45, 91, 30)).toEqual(mid);
});

test("eyeGlance schema parses, resolves atWord -> atPct, and produces clamped deterministic offsets", () => {
  const ch = CharacterSpecSchema.parse({
    id: "hero",
    role: "soldier",
    eyeGlance: { direction: "right", atWord: 1, durationSec: 1.0 },
  });
  const [resolved] = resolveReactionTimes([ch], [{ startMs: 0 }, { startMs: 1000 }], 91, 30);
  expect(resolved!.eyeGlance?.atPct).toBeDefined();

  const before = eyeGlanceOffset(resolved!.eyeGlance, [0, 0, 0], 0, 0, 91, 30);
  const hold = eyeGlanceOffset({ direction: "right", atPct: 0.2, durationSec: 1.0 }, [0, 0, 0], 0, 33, 91, 30);
  const after = eyeGlanceOffset({ direction: "right", atPct: 0.2, durationSec: 1.0 }, [0, 0, 0], 0, 85, 91, 30);
  expect(before).toEqual({ x: 0, y: 0 });
  expect(hold.x).toBeGreaterThan(0.015);
  expect(hold.x).toBeLessThanOrEqual(0.036);
  expect(after).toEqual({ x: 0, y: 0 });

  const targeted = eyeGlanceOffset(
    { direction: "target", targetPos: [-4, 2.5, 0], atPct: 0.2, durationSec: 1.0 },
    [0, 0, 0],
    0,
    33,
    91,
    30,
  );
  expect(targeted.x).toBeLessThan(0);
});
