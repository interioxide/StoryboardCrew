import { test, expect } from "vitest";
import { join } from "node:path";
import { ensureWhisper, whisperTranscribe } from "../../src/render/whisper.js";
import { alignWords } from "../../src/render/align.js";
import { synthesizeScenes } from "../../src/render/voice.js";
import { runCommand } from "../../src/render/ffmpeg.js";
import { createKokoroSynthesizer } from "../../src/tts/synthesize.js";
import { wavSeconds } from "../../src/tts/duration.js";
import { loadChannel } from "../../src/config/channel.js";
import { tmp } from "./helpers.js";

test.skipIf(process.env.RENDER_E2E !== "1")("whisper.cpp times Kokoro speech", async () => {
  await ensureWhisper(console.log);
  const voice = loadChannel("channels/wizzy-en/channel.json").voice, narration = "Why did London burn so fast in sixteen sixty-six?";
  const [v] = await synthesizeScenes(
    [{ id: "s1", role: "hook", narration, template: "did-you-know", pose: "idle", onScreenText: [], templateProps: {} }],
    { dir: tmp(), voice, synth: createKokoroSynthesizer(voice), run: runCommand, seconds: wavSeconds, force: false, log: () => {} },
  );
  const heard = await whisperTranscribe(v!.wav16k);
  const r = alignWords(narration, heard, v!.audioSeconds * 1000);
  expect(r.matchRatio).toBeGreaterThanOrEqual(0.75);
  for (let i = 1; i < r.words.length; i++) expect(r.words[i]!.startMs).toBeGreaterThanOrEqual(r.words[i - 1]!.endMs);
});
