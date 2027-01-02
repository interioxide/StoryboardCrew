import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ChannelConfig } from "../config/channel.js";
import type { Scene } from "../script/scriptJson.js";
import { ELEVENLABS_DEFAULT_MODEL, MODEL_ID, TtsUnavailableError, type Synthesizer } from "../tts/synthesize.js";
import { applyPronunciation, type PronunciationMap } from "../tts/pronunciation.js";
import { parseTaggedNarration } from "../script/tags.js";
import { expandNumbersForTts, stripEnglishMarks } from "./numbers.js";
import { ToolUnavailableError } from "./errors.js";
import { processVoice, to16kMono, trimSilence, type Run, type VoiceChainOpts } from "./ffmpeg.js";

/** The pre-split cache key (raw + processed together). Kept only to recognize caches written before synthKey existed. */
export function voiceKey(voice: ChannelConfig["voice"], narration: string, chainTag = ""): string {
  return createHash("sha1").update(`${voice.id}|${voice.speed}|${MODEL_ID}|${chainTag}|${narration}`).digest("hex");
}

/** Fingerprint of one TTS recording: everything the engine is sent. Same key = same recording = no new TTS call (or credits). */
export function synthKey(voice: ChannelConfig["voice"], text: string): string {
  const engine =
    voice.engine === "elevenlabs"
      ? `${voice.modelId ?? ELEVENLABS_DEFAULT_MODEL}|${voice.stability ?? 0.5}|${voice.similarityBoost ?? 0.75}`
      : voice.engine === "kokoro" ? MODEL_ID : "";
  return createHash("sha1").update(`${voice.engine}|${voice.id}|${voice.speed}|${engine}|${text}`).digest("hex");
}

const outKey = (raw: string, chainTag: string) => createHash("sha1").update(`${raw}|${chainTag}`).digest("hex");

/** reused: the processed files were kept · synthesized: the TTS engine was called (credits on paid engines). */
export type SceneVoice = { id: string; wav: string; wav16k: string; audioSeconds: number; key: string; reused: boolean; synthesized: boolean };

/** reuse: keep the processed files · reprocess: re-run the voice chain on the saved raw recording · synthesize: call TTS. */
export type VoiceAction = "reuse" | "reprocess" | "synthesize";
export type VoicePlanItem = { id: string; action: VoiceAction; text: string; chars: number; rawKey: string; key: string; hasPause: boolean };

export type VoiceOpts = {
  dir: string;
  voice: ChannelConfig["voice"];
  synth: Synthesizer;
  run: Run;
  seconds: (wav: string) => Promise<number>;
  force: boolean;
  log: (s: string) => void;
  pronunciation?: PronunciationMap;
  voiceChain?: VoiceChainOpts;
  /** Mark month dates for English (Tagalog channel on ElevenLabs): only lines with a date get a new synthKey. */
  englishDates?: boolean;
  /** Pronounce calendar day numbers as cardinals ("December 1" -> "December one") for Tagalog channels. */
  cardinalDates?: boolean;
};

const asTool = (e: unknown, what: string) =>
  e instanceof TtsUnavailableError ? new ToolUnavailableError(`${what}: ${e.message}`) : e;

type IndexEntry = { raw?: string; out?: string };
const indexPathOf = (dir: string) => join(dir, "voice-index.json");
const paths = (dir: string, id: string) => ({
  raw: join(dir, "voice-raw", `${id}.wav`),
  wav: join(dir, "public", "voice", `${id}.wav`),
  wav16k: join(dir, "voice-16k", `${id}.wav`),
});

function readIndex(dir: string): Record<string, string | IndexEntry> {
  const p = indexPathOf(dir);
  return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : {};
}

/** What each scene needs, without calling TTS. Use it to preview the characters a paid engine would bill. */
export function planVoices(scenes: Scene[], o: VoiceOpts): VoicePlanItem[] {
  const index = readIndex(o.dir);
  const chainTag = o.voiceChain ? JSON.stringify(o.voiceChain) : "";
  return scenes.map(s => {
    const parsed = parseTaggedNarration(s.narration);
    const expanded = expandNumbersForTts(parsed.spokenText, {
      markEnglishDates: o.englishDates ?? false,
      cardinalDates: o.cardinalDates ?? false,
    });
    const text = applyPronunciation(expanded, o.pronunciation ?? {});
    const rawKey = synthKey(o.voice, text);
    // [pause] changes the silence trimming but not the spoken text, so it has to be part of the processed file's key.
    const key = outKey(rawKey, o.voiceChain && parsed.hasPause ? `${chainTag}|pause` : chainTag);
    const p = paths(o.dir, s.id);
    const stored = index[s.id];
    // A legacy string entry that matches the old key means these exact files came from this voice + text + chain.
    const entry: IndexEntry =
      typeof stored === "string" ? (stored === voiceKey(o.voice, text, chainTag) ? { raw: rawKey, out: key } : {}) : (stored ?? {});
    const action: VoiceAction = o.force
      ? "synthesize"
      : entry.out === key && existsSync(p.wav) && existsSync(p.wav16k)
        ? "reuse"
        : entry.raw === rawKey && existsSync(p.raw) ? "reprocess" : "synthesize";
    return { id: s.id, action, text, chars: stripEnglishMarks(text).length, rawKey, key, hasPause: parsed.hasPause };
  });
}

/** One processed WAV per scene in <dir>/public/voice. The raw TTS recording is cached by synthKey, the processed one also by the voice chain. */
export async function synthesizeScenes(scenes: Scene[], o: VoiceOpts): Promise<SceneVoice[]> {
  const index = readIndex(o.dir);
  const out: SceneVoice[] = [];
  for (const item of planVoices(scenes, o)) {
    const { raw, wav, wav16k } = paths(o.dir, item.id);
    if (item.action === "synthesize") {
      mkdirSync(join(o.dir, "voice-raw"), { recursive: true });
      try {
        await o.synth.toWav(item.text, raw);
      } catch (e) {
        throw asTool(e, `${o.voice.engine === "kokoro" ? "Kokoro" : o.voice.engine} unavailable`);
      }
    }
    if (item.action !== "reuse") {
      if (o.voiceChain) {
        await processVoice(o.run, raw, wav, { ...o.voiceChain, preservePause: item.hasPause });
      } else {
        await trimSilence(o.run, raw, wav);
      }
      await to16kMono(o.run, wav, wav16k);
    }
    const stored = index[item.id];
    if (item.action !== "reuse" || typeof stored === "string") {
      index[item.id] = { raw: item.rawKey, out: item.key };
      writeFileSync(indexPathOf(o.dir), JSON.stringify(index, null, 2));
    }
    let audioSeconds: number;
    try {
      audioSeconds = await o.seconds(wav);
    } catch (e) {
      throw asTool(e, "ffprobe unavailable");
    }
    out.push({ id: item.id, wav, wav16k, audioSeconds, key: item.key, reused: item.action === "reuse", synthesized: item.action === "synthesize" });
  }
  return out;
}
