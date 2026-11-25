import { test, expect } from "vitest";
import { alignWords, normalizeTokens } from "../../src/render/align.js";
import { wt } from "./helpers.js";

test("normalizeTokens", () => {
  expect(normalizeTokens("twenty-five,")).toEqual(["twenty", "five"]);
  expect(normalizeTokens("NVIDIA's")).toEqual(["nvidias"]);
  expect(normalizeTokens(`"exactly`)).toEqual(["exactly"]);
  expect(normalizeTokens("2025")).toEqual(["twenty", "twenty", "five"]);
  expect(normalizeTokens("...")).toEqual([]);
});
test("exact match copies timings", () => {
  const w = [wt("that", 0, 200), wt("reject", 200, 600), wt("was", 600, 800), wt("nvidia", 800, 1300)];
  const r = alignWords("That reject was NVIDIA!", w, 1400);
  expect(r.words.map(x => x.text)).toEqual(["That", "reject", "was", "NVIDIA!"]);
  expect(r.words[3]).toEqual({ text: "NVIDIA!", startMs: 800, endMs: 1300 });
  expect(r.matchRatio).toBe(1);
});
test("whisper misspelling 'in video' still lands NVIDIA on that span", () => {
  const r = alignWords("That was NVIDIA today", [wt("that", 0, 200), wt("was", 200, 400), wt("in", 400, 600), wt("video", 600, 900), wt("today", 900, 1200)], 1300);
  expect(r.words[2].startMs).toBe(400);
  expect(r.words[2].endMs).toBeGreaterThanOrEqual(600);
  expect(r.words[3]).toMatchObject({ startMs: 900, endMs: 1200 });
});
test("whisper digits '2025' match 'twenty twenty-five'", () => {
  const r = alignWords("In twenty twenty-five, it", [wt("in", 0, 100), wt("2025", 100, 900), wt("it", 900, 1000)], 1100);
  expect(r.words[1].startMs).toBe(100);
  expect(r.words[2].endMs).toBe(900);
  expect(r.matchRatio).toBe(1);
});
test("unmatched words are interpolated and timings are monotonic", () => {
  const r = alignWords("one two three four", [wt("one", 0, 200), wt("four", 800, 1000)], 1000);
  expect(r.words[1].startMs).toBeGreaterThanOrEqual(200);
  expect(r.words[2].endMs).toBeLessThanOrEqual(800);
  for (let i = 1; i < 4; i++) expect(r.words[i].startMs).toBeGreaterThanOrEqual(r.words[i - 1].endMs);
});
test("keeps punctuation and aligns quoted/ellipsis words", () => {
  const r = alignWords(`called it "exactly wrong" dollars... from NVIDIA's`,
    [wt("called", 0, 1), wt("it", 1, 2), wt("exactly", 2, 3), wt("wrong", 3, 4), wt("dollars", 4, 5), wt("from", 5, 6), wt("nvidia's", 6, 7)], 8);
  expect(r.words.map(x => x.text)).toEqual(["called", "it", `"exactly`, `wrong"`, "dollars...", "from", "NVIDIA's"]);
  expect(r.matchRatio).toBe(1);
});
test("no whisper words: even spread over the audio", () => {
  const r = alignWords("a b c d", [], 2000);
  expect(r.words[0].startMs).toBe(0);
  expect(r.words[3].endMs).toBe(2000);
  expect(r.matchRatio).toBe(0);
});
test("timings stay inside the audio", () => {
  const r = alignWords("a b", [wt("a", -50, 100), wt("b", 100, 5000)], 1000);
  expect(r.words[0].startMs).toBe(0);
  expect(r.words[1].endMs).toBe(1000);
});
