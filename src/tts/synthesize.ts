import type { ChannelConfig } from "../config/channel.js";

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
