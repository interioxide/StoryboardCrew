import { test, expect } from "vitest";
import { readPcm16, mouthEnvelope } from "../../src/render/lipsync.js";
import { wav, tone, silence } from "./helpers.js";

test("readPcm16 reads samples and rate", () => {
  const p = readPcm16(wav([0, 0.5, -0.5]))!;
  expect(p.sampleRate).toBe(16000);
  expect(p.samples.length).toBe(3);
  expect(p.samples[1]).toBeCloseTo(0.5, 3);
});
test("readPcm16 returns null for a file that isn't a 16-bit PCM WAV", () => {
  expect(readPcm16(Buffer.from("RIFFstub"))).toBeNull();
});
test("one value per video frame, all between 0 and 1", () => {
  const p = readPcm16(wav([...tone(0.5, 0.5), ...silence(0.5)]))!;
  const m = mouthEnvelope(p, 30);
  expect(m).toHaveLength(30);
  for (const v of m) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
});
test("silence keeps the mouth closed", () => {
  expect(mouthEnvelope(readPcm16(wav(silence(1)))!, 30).every(v => v === 0)).toBe(true);
});
test("speech opens the mouth and a pause closes it within 3 frames", () => {
  const m = mouthEnvelope(readPcm16(wav([...tone(0.5, 0.5), ...silence(0.5)]))!, 30);
  expect(Math.max(...m.slice(2, 14))).toBeGreaterThan(0.7);
  expect(m.slice(18)).toEqual(Array(12).fill(0));
});
test("louder syllables open wider than quiet ones", () => {
  const m = mouthEnvelope(readPcm16(wav([...tone(0.4, 0.6), ...tone(0.4, 0.05)]))!, 30);
  const loud = Math.max(...m.slice(3, 10)), quiet = Math.max(...m.slice(16, 23));
  expect(loud).toBeGreaterThan(quiet + 0.2);
  expect(quiet).toBeGreaterThan(0);
});

test("steady speech still opens and closes per syllable", () => {
  // 1 s of 'speech': amplitude swings 0.5 ↔ 0.2 four times a second (syllables), never silent
  const rate = 16000;
  const s = Array.from({ length: rate }, (_, i) => {
    const amp = 0.35 + 0.15 * Math.cos((2 * Math.PI * 4 * i) / rate);
    return amp * Math.sin((2 * Math.PI * 220 * i) / rate);
  });
  const m = mouthEnvelope(readPcm16(wav(s))!, 30).slice(3, 27);
  expect(Math.max(...m) - Math.min(...m)).toBeGreaterThanOrEqual(0.35);
  expect(Math.min(...m)).toBeGreaterThan(0);   // still voiced: never fully shut
});
