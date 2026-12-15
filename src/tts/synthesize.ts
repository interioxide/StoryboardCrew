import { execFile } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { promisify } from "node:util";
import type { ChannelConfig } from "../config/channel.js";
import { stripEnglishMarks } from "../render/numbers.js";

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
        const audio = await tts.generate(stripEnglishMarks(text), { voice: voice.id, speed: voice.speed });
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
        const { audioStream } = tts.toStream(stripEnglishMarks(text), { rate });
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

export const ELEVENLABS_DEFAULT_MODEL = "eleven_multilingual_v2";

export type ElevenLabsDeps = {
  apiKey?: string;
  fetchImpl?: typeof fetch;
  toWavFromMp3?: (mp3Path: string, wavPath: string) => Promise<void>;
  /** Joins WAV pieces (same format) into one WAV, in order. */
  concatWavs?: (parts: string[], outPath: string) => Promise<void>;
};

/** Splits text on ⟦English⟧ marks into ordered pieces; joining punctuation (", ") at a piece's edges is dropped. */
export function splitEnglishPieces(text: string): { text: string; english: boolean }[] {
  const out: { text: string; english: boolean }[] = [];
  for (const [i, part] of text.split(/[⟦⟧]/).entries()) {
    const t = part.replace(/^[\s,;:]+/, "").replace(/[\s,;:]+$/, "");
    if (/[\p{L}\p{N}]/u.test(t)) out.push({ text: t, english: i % 2 === 1 });
  }
  return out;
}

/** Silence trimmed off each piece's ends, then a short breath between pieces so the joined line flows. */
const PIECE_GAP_S = 0.08;
const TRIM = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02";
const defaultConcatWavs = async (parts: string[], outPath: string) => {
  const inputs = parts.flatMap(p => ["-i", p]);
  const trims = parts.map((_, i) =>
    `[${i}:a]${TRIM},areverse,${TRIM},areverse${i < parts.length - 1 ? `,apad=pad_dur=${PIECE_GAP_S}` : ""}[p${i}]`);
  const filter = `${trims.join(";")};${parts.map((_, i) => `[p${i}]`).join("")}concat=n=${parts.length}:v=0:a=1[a]`;
  await execFileAsync("ffmpeg", ["-y", "-v", "error", ...inputs, "-filter_complex", filter, "-map", "[a]", "-c:a", "pcm_s16le", outPath]);
};

/** ElevenLabs neural TTS via REST API (requires ELEVENLABS_API_KEY env var). */
export function createElevenLabsSynthesizer(voice: ChannelConfig["voice"], deps: ElevenLabsDeps = {}): Synthesizer {
  const fetchFn = deps.fetchImpl ?? fetch;
  const apiSpeed = Math.max(0.7, Math.min(1.2, voice.speed));
  const extraTempo = Math.abs(voice.speed - apiSpeed) > 1e-4 ? voice.speed / apiSpeed : 1;
  const convert =
    deps.toWavFromMp3 ??
    (async (mp3Path: string, wavPath: string) => {
      const afArgs = extraTempo !== 1 ? ["-af", `atempo=${extraTempo.toFixed(6)}`] : [];
      await execFileAsync("ffmpeg", ["-y", "-v", "error", "-i", mp3Path, ...afArgs, "-ar", "24000", "-ac", "1", "-c:a", "pcm_s16le", wavPath]);
    });

  const concat = deps.concatWavs ?? defaultConcatWavs;

  /** One TTS request. language "en" pins English; if the model rejects language_code, it is retried without it. */
  async function voicePiece(text: string, outPath: string, language?: "en"): Promise<void> {
      const apiKey = (deps.apiKey ?? process.env.ELEVENLABS_API_KEY)?.trim();
      if (!apiKey) {
        throw new TtsUnavailableError("ELEVENLABS_API_KEY is not set in environment");
      }
      const mp3Path = `${outPath}.11labs.mp3`;
      try {
        const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice.id)}?output_format=mp3_44100_128`;
        const speed = Math.max(0.7, Math.min(1.2, voice.speed));
        const post = (lang?: "en") => fetchFn(url, {
          method: "POST",
          headers: {
            "xi-api-key": apiKey,
            "content-type": "application/json",
            accept: "audio/mpeg",
          },
          body: JSON.stringify({
            text,
            model_id: voice.modelId ?? ELEVENLABS_DEFAULT_MODEL,
            ...(lang ? { language_code: lang } : {}),
            voice_settings: {
              stability: voice.stability ?? 0.5,
              similarity_boost: voice.similarityBoost ?? 0.75,
              speed,
            },
          }),
        });
        let res = await post(language);
        if (!res.ok && language && res.status >= 400 && res.status < 500 && res.status !== 401 && res.status !== 429) {
          const detail = await res.text().catch(() => "");
          if (/language/i.test(detail)) res = await post();
          else throw new TtsUnavailableError(`ElevenLabs API error (${res.status}): ${detail.slice(0, 240) || res.statusText}`);
        }
        if (!res.ok) {
          const detail = (await res.text().catch(() => "")).slice(0, 240);
          throw new TtsUnavailableError(`ElevenLabs API error (${res.status}): ${detail || res.statusText}`);
        }
        const buf = Buffer.from(await res.arrayBuffer());
        writeFileSync(mp3Path, buf);
        await convert(mp3Path, outPath);
      } catch (e) {
        if (e instanceof TtsUnavailableError) throw e;
        throw new TtsUnavailableError((e as Error).message ?? String(e));
      } finally {
        try { rmSync(mp3Path, { force: true }); } catch {}
      }
  }

  return {
    async toWav(text, outPath) {
      const pieces = splitEnglishPieces(text);
      if (!/[⟦⟧]/.test(text) || pieces.length === 0) return voicePiece(stripEnglishMarks(text), outPath);
      if (pieces.length === 1) return voicePiece(pieces[0]!.text, outPath, pieces[0]!.english ? "en" : undefined);
      const parts = pieces.map((_, i) => `${outPath}.part${i}.wav`);
      try {
        for (const [i, p] of pieces.entries()) await voicePiece(p.text, parts[i]!, p.english ? "en" : undefined);
        try {
          await concat(parts, outPath);
        } catch (e) {
          throw new TtsUnavailableError(`joining voice pieces failed: ${(e as Error).message ?? String(e)}`);
        }
      } finally {
        for (const p of parts) try { rmSync(p, { force: true }); } catch {}
      }
    },
  };
}

export function createSynthesizer(voice: ChannelConfig["voice"]): Synthesizer {
  if (voice.engine === "edge-tts") return createEdgeSynthesizer(voice);
  if (voice.engine === "elevenlabs") return createElevenLabsSynthesizer(voice);
  return createKokoroSynthesizer(voice);
}
