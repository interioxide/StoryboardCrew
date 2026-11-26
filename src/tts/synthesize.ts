import { execFile } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { promisify } from "node:util";
import type { ChannelConfig } from "../config/channel.js";

const execFileAsync = promisify(execFile);

export interface Synthesizer {
  toWav(text: string, outPath: string): Promise<void>;
}

export class TtsUnavailableError extends Error {
  override name = "TtsUnavailableError";
}

export const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";

export function createKokoroSynthesizer(voice: ChannelConfig["voice"]): Synthesizer {
  let model: Promise<any> | undefined;
  const load = () =>
    (model ??= import("kokoro-js").then(({ KokoroTTS }) =>
      KokoroTTS.from_pretrained(MODEL_ID, { dtype: "q8", device: "cpu" }),
    ));
  return {
    async toWav(text, outPath) {
      try {
        const tts = await load();
        const audio = await tts.generate(text, { voice: voice.id, speed: voice.speed });
        await audio.save(outPath);
      } catch (e) {
        model = undefined;
        throw new TtsUnavailableError((e as Error).message ?? String(e));
      }
    },
  };
}

/** Free Microsoft Edge neural TTS (supports Tagalog/Filipino voices like `fil-PH-AngeloNeural`). */
export function createEdgeSynthesizer(voice: ChannelConfig["voice"]): Synthesizer {
  const ratePct = Math.round((voice.speed - 1) * 100);
  const rate = `${ratePct >= 0 ? "+" : ""}${ratePct}%`;
  return {
    async toWav(text, outPath) {
      const mp3Path = `${outPath}.edge.mp3`;
      let tts: any;
      try {
        const { MsEdgeTTS, OUTPUT_FORMAT } = await import("msedge-tts");
        tts = new MsEdgeTTS();
        await tts.setMetadata(voice.id, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
        const { audioStream } = tts.toStream(text, { rate });
        const chunks: Buffer[] = [];
        for await (const chunk of audioStream) chunks.push(Buffer.from(chunk));
        writeFileSync(mp3Path, Buffer.concat(chunks));
        await execFileAsync("ffmpeg", ["-y", "-v", "error", "-i", mp3Path, "-ar", "24000", "-ac", "1", "-c:a", "pcm_s16le", outPath]);
      } catch (e) {
        throw new TtsUnavailableError((e as Error).message ?? String(e));
      } finally {
        try { tts?.close?.(); } catch {}
        try { rmSync(mp3Path, { force: true }); } catch {}
      }
    },
  };
}

export function createSynthesizer(voice: ChannelConfig["voice"]): Synthesizer {
  return voice.engine === "edge-tts" ? createEdgeSynthesizer(voice) : createKokoroSynthesizer(voice);
}
