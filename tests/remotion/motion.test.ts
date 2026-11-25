import { test, expect } from "vitest";
import { isBlinking, isTalking, mouthOpen, duckedVolume } from "../../remotion/lib/motion.js";

const blinkStarts = (from: number, to: number) => {
  const s: number[] = [];
  for (let f = from; f < to; f++) if (isBlinking(f) && !isBlinking(f - 1)) s.push(f);
  return s;
};

test("blinks are deterministic, 4 frames, 2.5–4 s apart", () => {
  const starts = blinkStarts(0, 900);
  expect(starts.length).toBeGreaterThan(5);
  expect(starts).toEqual(blinkStarts(0, 900));
  for (let i = 1; i < starts.length; i++) {
    const d = starts[i]! - starts[i - 1]!;
    expect(d).toBeGreaterThanOrEqual(75);
    expect(d).toBeLessThanOrEqual(120);
  }
  const s = starts[0]!;
  expect([0, 1, 2, 3].every(k => isBlinking(s + k))).toBe(true);
  expect(isBlinking(s + 4)).toBe(false);
});
test("mouth moves only while talking", () => {
  expect(mouthOpen(10, false)).toBe(0);
  const vals = [0, 1, 2, 3, 4].map(f => mouthOpen(f, true));
  expect(new Set(vals).size).toBeGreaterThan(1);
  for (const v of vals) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
});
test("isTalking follows word timings", () => {
  expect(isTalking(150, [{ text: "a", startMs: 100, endMs: 200 }])).toBe(true);
  expect(isTalking(250, [{ text: "a", startMs: 100, endMs: 200 }])).toBe(false);
});
test("music ducks to 40% while speaking with a ramp", () => {
  expect(duckedVolume(50, 0.1, [[40, 80]])).toBeCloseTo(0.04);
  expect(duckedVolume(10, 0.1, [[40, 80]])).toBeCloseTo(0.1);
  const mid = duckedVolume(37, 0.1, [[40, 80]]);
  expect(mid).toBeLessThan(0.1);
  expect(mid).toBeGreaterThan(0.04);
  expect(duckedVolume(83, 0.1, [[40, 80]])).toBeGreaterThan(0.04);
});

// --- final review I3: ducking follows the video's frames even when the music loops
import { musicVolumeProps } from "../../remotion/lib/motion.js";
test("looped music uses the video's frame for ducking", () => {
  const p = musicVolumeProps(0.1, [[950, 1000]]);
  expect(p.loop).toBe(true);
  expect(p.loopVolumeCurveBehavior).toBe("extend");
  expect(p.volume(960)).toBeCloseTo(0.04);
});

// --- owner feedback: lips moved too much
test("mouth moves gently: small steps per frame, modest range, about 4 opens per second", () => {
  const v = Array.from({ length: 60 }, (_, f) => mouthOpen(f, true));
  for (let f = 1; f < v.length; f++) expect(Math.abs(v[f]! - v[f - 1]!)).toBeLessThanOrEqual(0.2);
  expect(Math.max(...v) - Math.min(...v)).toBeLessThanOrEqual(0.5);
  const peaks = v.filter((x, f) => f > 0 && f < v.length - 1 && x > v[f - 1]! && x >= v[f + 1]!).length;
  expect(peaks).toBeGreaterThanOrEqual(6);   // 2 s of speech
  expect(peaks).toBeLessThanOrEqual(10);
});

// --- lip sync: mouth value for a frame
import { mouthAt } from "../../remotion/lib/motion.js";
test("mouthAt uses the audio envelope when present, else the word-timing fallback", () => {
  expect(mouthAt([0, 0.8, 0.3], 1, 1, false)).toBe(0.8);
  expect(mouthAt([0, 0.8, 0.3], 9, 9, true)).toBe(0);       // past the audio: closed
  expect(mouthAt([], 4, 4, false)).toBe(0);                 // fallback, not talking
  expect(mouthAt([], 4, 4, true)).toBe(mouthOpen(4, true)); // fallback, talking
});
