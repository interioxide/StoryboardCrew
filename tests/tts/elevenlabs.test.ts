import { test, expect } from "vitest";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { ChannelSchema } from "../../src/config/channel.js";
import { createElevenLabsSynthesizer, ELEVENLABS_DEFAULT_MODEL, TtsUnavailableError } from "../../src/tts/synthesize.js";

test("ChannelSchema accepts elevenlabs voice config", () => {
  const raw = JSON.parse(readFileSync("channels/wizzy-en/channel.json", "utf8"));
  raw.voice = {
    engine: "elevenlabs",
    id: "JBFqnCBsd6RMkjVDRZzb",
    speed: 1.0,
    modelId: "eleven_turbo_v2_5",
    stability: 0.45,
    similarityBoost: 0.8,
  };
  const parsed = ChannelSchema.parse(raw);
  expect(parsed.voice.engine).toBe("elevenlabs");
  expect(parsed.voice.modelId).toBe("eleven_turbo_v2_5");
});

test("createElevenLabsSynthesizer throws TtsUnavailableError when API key is missing", async () => {
  const prev = process.env.ELEVENLABS_API_KEY;
  delete process.env.ELEVENLABS_API_KEY;
  try {
    const synth = createElevenLabsSynthesizer({ engine: "elevenlabs", id: "voice_123", speed: 1.0 }, { apiKey: "" });
    await expect(synth.toWav("Hello world", join(tmpdir(), "x.wav"))).rejects.toThrow(TtsUnavailableError);
  } finally {
    if (prev !== undefined) process.env.ELEVENLABS_API_KEY = prev;
  }
});

test("createElevenLabsSynthesizer posts text with xi-api-key and converts MP3 to WAV", async () => {
  const dir = mkdtempSync(join(tmpdir(), "el-"));
  const outWav = join(dir, "line.wav");
  let capturedUrl = "";
  let capturedHeaders: Record<string, string> = {};
  let capturedBody: any = null;
  let mp3Seen = false;

  const synth = createElevenLabsSynthesizer(
    { engine: "elevenlabs", id: "voice_abc", speed: 1.05 },
    {
      apiKey: "sk_test_123",
      fetchImpl: (async (url: string | URL | Request, init?: RequestInit) => {
        capturedUrl = String(url);
        capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
        capturedBody = JSON.parse(String(init?.body ?? "{}"));
        return new Response(new Uint8Array([0x49, 0x44, 0x33]), { status: 200 });
      }) as typeof fetch,
      toWavFromMp3: async (mp3Path, wavPath) => {
        mp3Seen = existsSync(mp3Path);
        writeFileSync(wavPath, "RIFF");
      },
    },
  );

  await synth.toWav("Why did Rome fall?", outWav);
  expect(capturedUrl).toContain("/v1/text-to-speech/voice_abc?");
  expect(capturedHeaders["xi-api-key"]).toBe("sk_test_123");
  expect(capturedBody.text).toBe("Why did Rome fall?");
  expect(capturedBody.model_id).toBe(ELEVENLABS_DEFAULT_MODEL);
  expect(capturedBody.voice_settings.speed).toBe(1.05);
  expect(mp3Seen).toBe(true);
  expect(existsSync(outWav)).toBe(true);
  expect(existsSync(`${outWav}.11labs.mp3`)).toBe(false);
});

test("createElevenLabsSynthesizer surfaces HTTP errors as TtsUnavailableError", async () => {
  const dir = mkdtempSync(join(tmpdir(), "el-err-"));
  const synth = createElevenLabsSynthesizer(
    { engine: "elevenlabs", id: "voice_abc", speed: 1.0 },
    {
      apiKey: "sk_bad",
      fetchImpl: (async () => new Response("Unauthorized", { status: 401 })) as typeof fetch,
    },
  );
  await expect(synth.toWav("Test", join(dir, "out.wav"))).rejects.toThrow(/401/);
});
