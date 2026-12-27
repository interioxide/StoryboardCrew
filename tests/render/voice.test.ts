import { test, expect } from "vitest";
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { voiceKey, synthKey, planVoices, synthesizeScenes } from "../../src/render/voice.js";
import { trimSilence, to16kMono } from "../../src/render/ffmpeg.js";
import { ToolUnavailableError } from "../../src/render/errors.js";
import { TtsUnavailableError, type Synthesizer } from "../../src/tts/synthesize.js";
import type { Scene } from "../../src/script/scriptJson.js";
import { recordingRun, enoentRun, tmp } from "./helpers.js";

const v = { engine: "kokoro", id: "af_heart", speed: 1 } as const;
const scenes = (texts: string[]): Scene[] =>
  texts.map((narration, i) => ({ id: `s${i + 1}`, role: i ? "body" : "hook", narration, template: "title-card", pose: "idle", onScreenText: [], templateProps: {} }));
const fakeSynth = () => {
  const calls: string[] = [];
  const synth: Synthesizer = {
    async toWav(text, out) { calls.push(text); mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, "RIFFfake"); },
  };
  return Object.assign(synth, { calls });
};
const opts = (dir: string, synth: Synthesizer, extra: object = {}) =>
  ({ dir, voice: v, synth, run: recordingRun(), seconds: async () => 1.5, force: false, log: () => {}, ...extra });

test("voice cache keys", () => {
  expect(voiceKey(v, "Hi.")).toBe(voiceKey(v, "Hi."));
  expect(voiceKey(v, "Hi.")).not.toBe(voiceKey({ ...v, speed: 1.1 }, "Hi."));
  expect(voiceKey(v, "Hi.")).not.toBe(voiceKey({ ...v, id: "am_adam" }, "Hi."));
  expect(voiceKey(v, "Hi.")).not.toBe(voiceKey(v, "Hi!"));
});
test("writes trimmed and 16 kHz files and reports seconds", async () => {
  const dir = tmp();
  const [r] = await synthesizeScenes(scenes(["A."]), opts(dir, fakeSynth()));
  expect(r).toMatchObject({ id: "s1", wav: join(dir, "public/voice/s1.wav"), audioSeconds: 1.5, reused: false });
  expect(existsSync(r!.wav)).toBe(true);
  expect(existsSync(r!.wav16k)).toBe(true);
});
test("second run reuses unchanged scenes and re-synthesizes changed ones", async () => {
  const synth = fakeSynth(), dir = tmp();
  await synthesizeScenes(scenes(["A.", "B."]), opts(dir, synth));
  const r = await synthesizeScenes(scenes(["A.", "B changed."]), opts(dir, synth));
  expect(r.map(x => x.reused)).toEqual([true, false]);
  expect(synth.calls).toEqual(["A.", "B.", "B changed."]);
});
test("force re-synthesizes everything", async () => {
  const synth = fakeSynth(), dir = tmp();
  await synthesizeScenes(scenes(["A."]), opts(dir, synth));
  const r = await synthesizeScenes(scenes(["A."]), opts(dir, synth, { force: true }));
  expect(r.map(x => x.reused)).toEqual([false]);
  expect(synth.calls).toHaveLength(2);
});
test("trimSilence and to16kMono pass the exact filters", async () => {
  const run = recordingRun(), dir = tmp();
  writeFileSync(join(dir, "a.wav"), "x");
  await trimSilence(run, join(dir, "a.wav"), join(dir, "b.wav"));
  await to16kMono(run, join(dir, "a.wav"), join(dir, "c.wav"));
  expect(run.calls[0]!.args.join(" ")).toContain(
    "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04,areverse");
  expect(run.calls[1]!.args.join(" ")).toContain("-ar 16000 -ac 1 -c:a pcm_s16le");
});
test("missing ffmpeg is a ToolUnavailableError", async () => {
  await expect(trimSilence(enoentRun, "a", "b")).rejects.toBeInstanceOf(ToolUnavailableError);
});
test("failing ffmpeg names the stderr", async () => {
  await expect(trimSilence(async () => ({ code: 1, stderr: "bad input" }), "a", "b")).rejects.toThrow(/bad input/);
});
test("TtsUnavailableError becomes ToolUnavailableError", async () => {
  const synth: Synthesizer = { async toWav() { throw new TtsUnavailableError("model download failed"); } };
  await expect(synthesizeScenes(scenes(["A."]), opts(tmp(), synth))).rejects.toThrow(ToolUnavailableError);
  await expect(synthesizeScenes(scenes(["A."]), opts(tmp(), synth))).rejects.toThrow(/Kokoro unavailable: model download failed/);
});

const el = { engine: "elevenlabs", id: "nPczCjzI2devNBz1zQrb", speed: 1 } as const;
test("synth fingerprint covers the engine and ElevenLabs settings", () => {
  expect(synthKey(el, "Hi.")).toBe(synthKey(el, "Hi."));
  expect(synthKey(el, "Hi.")).not.toBe(synthKey({ ...el, engine: "edge-tts" }, "Hi."));
  expect(synthKey(el, "Hi.")).not.toBe(synthKey({ ...el, modelId: "eleven_turbo_v2_5" }, "Hi."));
  expect(synthKey(el, "Hi.")).not.toBe(synthKey({ ...el, stability: 0.3 }, "Hi."));
  expect(synthKey(el, "Hi.")).not.toBe(synthKey({ ...el, similarityBoost: 0.9 }, "Hi."));
  // explicit defaults are the same recording as omitted ones
  expect(synthKey(el, "Hi.")).toBe(synthKey({ ...el, modelId: "eleven_multilingual_v2", stability: 0.5, similarityBoost: 0.75 }, "Hi."));
});
test("a voice-chain change re-processes the saved raw recording without calling TTS", async () => {
  const synth = fakeSynth(), dir = tmp();
  const chainA = { highpassHz: 80, mudCutHz: 300, mudCutDb: -2, presenceHz: 3000, presenceDb: 2, compRatio: 3, maxSilenceGapS: 0.6 };
  await synthesizeScenes(scenes(["A."]), opts(dir, synth, { voiceChain: chainA }));
  const r = await synthesizeScenes(scenes(["A."]), opts(dir, synth, { voiceChain: { ...chainA, presenceDb: 4 } }));
  expect(synth.calls).toEqual(["A."]);
  expect(r[0]).toMatchObject({ reused: false, synthesized: false });
});
test("adding [pause] re-processes the saved recording, so the silence is kept without calling TTS", async () => {
  const synth = fakeSynth(), dir = tmp();
  const voiceChain = { highpassHz: 80, mudCutHz: 300, mudCutDb: -2, presenceHz: 3000, presenceDb: 2, compRatio: 3, maxSilenceGapS: 0.3 };
  await synthesizeScenes(scenes(["A? [silence] B."]), opts(dir, synth, { voiceChain }));
  const r = await synthesizeScenes(scenes(["A? [pause] B."]), opts(dir, synth, { voiceChain }));
  expect(synth.calls).toHaveLength(1);
  expect(r[0]).toMatchObject({ reused: false, synthesized: false });
  const again = await synthesizeScenes(scenes(["A? [pause] B."]), opts(dir, synth, { voiceChain }));
  expect(again[0]!.reused).toBe(true);
});
test("a cache written before the split (legacy string key) is still reused", async () => {
  const dir = tmp();
  mkdirSync(join(dir, "public/voice"), { recursive: true });
  mkdirSync(join(dir, "voice-16k"), { recursive: true });
  mkdirSync(join(dir, "voice-raw"), { recursive: true });
  for (const p of ["public/voice/s1.wav", "voice-16k/s1.wav", "voice-raw/s1.wav"]) writeFileSync(join(dir, p), "RIFF");
  writeFileSync(join(dir, "voice-index.json"), JSON.stringify({ s1: voiceKey(v, "A.") }));
  const synth = fakeSynth();
  const r = await synthesizeScenes(scenes(["A."]), opts(dir, synth));
  expect(synth.calls).toEqual([]);
  expect(r[0]).toMatchObject({ reused: true, synthesized: false });
});
test("planVoices lists what each scene needs and the characters TTS would bill", async () => {
  const synth = fakeSynth(), dir = tmp();
  await synthesizeScenes(scenes(["A.", "B."]), opts(dir, synth));
  const plan = planVoices(scenes(["A.", "B is new."]), opts(dir, synth));
  expect(plan.map(p => [p.id, p.action])).toEqual([["s1", "reuse"], ["s2", "synthesize"]]);
  expect(plan[1]!.chars).toBe("B is new.".length);
  expect(planVoices(scenes(["A."]), opts(dir, synth, { force: true }))[0]!.action).toBe("synthesize");
});
