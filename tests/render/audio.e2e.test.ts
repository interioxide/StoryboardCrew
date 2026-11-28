import { test, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { synthesizeScenes } from "../../src/render/voice.js";
import { ensureSfx } from "../../src/render/sfx.js";
import { runCommand } from "../../src/render/ffmpeg.js";
import { createKokoroSynthesizer } from "../../src/tts/synthesize.js";
import { wavSeconds } from "../../src/tts/duration.js";
import { loadChannel } from "../../src/config/channel.js";
import { tmp } from "./helpers.js";
import { join } from "node:path";

const e2e = process.env.RENDER_E2E === "1";

test.skipIf(!e2e)("real Kokoro + ffmpeg: trimmed, 16 kHz, sfx", async () => {
  const voice = loadChannel("channels/wizzy-en/channel.json").voice, dir = tmp();
  const [r] = await synthesizeScenes(
    [{ id: "s1", role: "hook", narration: "Why did London burn?", template: "did-you-know", pose: "idle", onScreenText: [], templateProps: {} }],
    { dir, voice, synth: createKokoroSynthesizer(voice), run: runCommand, seconds: wavSeconds, force: false, log: () => {} },
  );
  const raw = await wavSeconds(join(dir, "voice-raw/s1.wav"));
  expect(r!.audioSeconds).toBeLessThan(raw);
  expect(r!.audioSeconds).toBeGreaterThan(1.0);
  const rate = execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=sample_rate", "-of", "csv=p=0", r!.wav16k]).toString().trim();
  expect(rate).toBe("16000");
  const sfx = await ensureSfx(runCommand, join(tmp(), "sfx"), join(tmp(), "none"));
  for (const p of Object.values(sfx)) expect(await wavSeconds(p)).toBeGreaterThan(0.03);
});
