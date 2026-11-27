import { test, expect } from "vitest";
import { tokensToWords } from "../../src/render/whisper.js";
import { sceneTimings } from "../../src/render/timings.js";
import { tmp, wt } from "./helpers.js";

const c = (text: string, startMs: number, endMs: number) => ({ text, startMs, endMs });
const item = (narration: string, audioSeconds: number, key = "k1") => ({ id: "s1", narration, wav16k: "s1.wav", audioSeconds, key });

test("tokens merge into words and markers are dropped", () => {
  expect(tokensToWords([c(" NV", 0, 100), c("IDIA", 100, 300), c(" [BLANK_AUDIO]", 300, 400), c(" was", 400, 500), c(" [_TT_150]", 500, 500)]))
    .toEqual([wt("NVIDIA", 0, 300), wt("was", 400, 500)]);
});
test("first token starts a word even without a space", () => {
  expect(tokensToWords([c("Why", 0, 100), c(" did", 100, 200)])).toEqual([wt("Why", 0, 100), wt("did", 100, 200)]);
});
test("blank whisper output falls back to even spread", async () => {
  const logs: string[] = [];
  const [s] = await sceneTimings([item("one two three four", 2.0)], { dir: tmp(), transcribe: async () => [], force: false, log: m => logs.push(m) });
  expect(s!.words.map(w => w.text)).toEqual(["one", "two", "three", "four"]);
  expect(s!.words[0]!.startMs).toBe(0);
  expect(s!.words[3]!.endMs).toBe(2000);
  expect(s!.audioSeconds).toBe(2.0);
  expect(logs.join("\n")).toMatch(/timings for s1 are approximate/);
});
test("good match does not warn", async () => {
  const logs: string[] = [];
  await sceneTimings([item("one two", 1)], { dir: tmp(), transcribe: async () => [wt("one", 0, 400), wt("two", 400, 900)], force: false, log: m => logs.push(m) });
  expect(logs.join("\n")).not.toMatch(/approximate/);
});
test("cached timings are reused when the key matches", async () => {
  let calls = 0;
  const transcribe = async () => { calls++; return [wt("hi", 0, 500)]; };
  const dir = tmp();
  await sceneTimings([item("hi", 1)], { dir, transcribe, force: false, log: () => {} });
  await sceneTimings([item("hi", 1)], { dir, transcribe, force: false, log: () => {} });
  expect(calls).toBe(1);
  await sceneTimings([item("hi", 1, "k2")], { dir, transcribe, force: false, log: () => {} });
  expect(calls).toBe(2);
  await sceneTimings([item("hi", 1, "k2")], { dir, transcribe, force: true, log: () => {} });
  expect(calls).toBe(3);
});
test("display narration change invalidates timing cache even with same voice key", async () => {
  const dir = tmp();
  const transcribe = async () => [wt("thirty", 0, 500), wt("tons", 500, 900)];
  const [a] = await sceneTimings([item("thirty tons", 1, "same")], { dir, transcribe, force: false, log: () => {} });
  const [b] = await sceneTimings([item("30 tons", 1, "same")], { dir, transcribe, force: false, log: () => {} });
  expect(a!.words.map(w => w.text)).toEqual(["thirty", "tons"]);
  expect(b!.words.map(w => w.text)).toEqual(["30", "tons"]);
});
test("transcribe always gets an absolute path (whisper.cpp runs in its own folder)", async () => {
  const seen: string[] = [];
  await sceneTimings([{ ...item("hi", 1), wav16k: "videos/x/render/voice-16k/s1.wav" }],
    { dir: tmp(), transcribe: async p => { seen.push(p); return []; }, force: false, log: () => {} });
  expect(seen[0]).toMatch(/^\/.*videos\/x\/render\/voice-16k\/s1\.wav$/);
});
