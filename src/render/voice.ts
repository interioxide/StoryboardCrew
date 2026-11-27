import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ChannelConfig } from "../config/channel.js";
import type { Scene } from "../script/scriptJson.js";
import { MODEL_ID, TtsUnavailableError, type Synthesizer } from "../tts/synthesize.js";
import { applyPronunciation, type PronunciationMap } from "../tts/pronunciation.js";
import { parseTaggedNarration } from "../script/tags.js";
import { expandNumbersForTts } from "./numbers.js";
import { ToolUnavailableError } from "./errors.js";
import { processVoice, to16kMono, trimSilence, type Run, type VoiceChainOpts } from "./ffmpeg.js";

export function voiceKey(voice: ChannelConfig["voice"], narration: string, chainTag = ""): string {
  return createHash("sha1").update(`${voice.id}|${voice.speed}|${MODEL_ID}|${chainTag}|${narration}`).digest("hex");
}

export type SceneVoice = { id: string; wav: string; wav16k: string; audioSeconds: number; key: string; reused: boolean };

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
};

const asTool = (e: unknown, what: string) =>
  e instanceof TtsUnavailableError ? new ToolUnavailableError(`${what}: ${e.message}`) : e;

/** One processed WAV per scene in <dir>/public/voice, cached by voice settings + narration. */
export async function synthesizeScenes(scenes: Scene[], o: VoiceOpts): Promise<SceneVoice[]> {
  const indexPath = join(o.dir, "voice-index.json");
  const index: Record<string, string> = existsSync(indexPath) ? JSON.parse(readFileSync(indexPath, "utf8")) : {};
  const out: SceneVoice[] = [];
  const chainTag = o.voiceChain ? JSON.stringify(o.voiceChain) : "";
  for (const s of scenes) {
    const parsed = parseTaggedNarration(s.narration);
    const expanded = expandNumbersForTts(parsed.spokenText);
    const spokenForTts = o.pronunciation ? applyPronunciation(expanded, o.pronunciation) : expanded;
    const key = voiceKey(o.voice, spokenForTts, chainTag);
    const raw = join(o.dir, "voice-raw", `${s.id}.wav`);
    const wav = join(o.dir, "public", "voice", `${s.id}.wav`);
    const wav16k = join(o.dir, "voice-16k", `${s.id}.wav`);
    const reused = !o.force && index[s.id] === key && existsSync(wav) && existsSync(wav16k);
    if (!reused) {
      mkdirSync(join(o.dir, "voice-raw"), { recursive: true });
      try {
        await o.synth.toWav(spokenForTts, raw);
      } catch (e) {
        throw asTool(e, "Kokoro unavailable");
      }
      if (o.voiceChain) {
        await processVoice(o.run, raw, wav, { ...o.voiceChain, preservePause: parsed.hasPause });
      } else {
        await trimSilence(o.run, raw, wav);
      }
      await to16kMono(o.run, wav, wav16k);
      index[s.id] = key;
      writeFileSync(indexPath, JSON.stringify(index, null, 2));
    }
    let audioSeconds: number;
    try {
      audioSeconds = await o.seconds(wav);
    } catch (e) {
      throw asTool(e, "ffprobe unavailable");
    }
    out.push({ id: s.id, wav, wav16k, audioSeconds, key, reused });
  }
  return out;
}
