import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ChannelConfig } from "../config/channel.js";
import type { Scene } from "../script/scriptJson.js";
import { MODEL_ID, TtsUnavailableError, type Synthesizer } from "../tts/synthesize.js";
import { ToolUnavailableError } from "./errors.js";
import { to16kMono, trimSilence, type Run } from "./ffmpeg.js";

export function voiceKey(voice: ChannelConfig["voice"], narration: string): string {
  return createHash("sha1").update(`${voice.id}|${voice.speed}|${MODEL_ID}|${narration}`).digest("hex");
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
};

const asTool = (e: unknown, what: string) =>
  e instanceof TtsUnavailableError ? new ToolUnavailableError(`${what}: ${e.message}`) : e;

/** One trimmed WAV per scene in <dir>/public/voice, cached by voice settings + narration. */
export async function synthesizeScenes(scenes: Scene[], o: VoiceOpts): Promise<SceneVoice[]> {
  const indexPath = join(o.dir, "voice-index.json");
  const index: Record<string, string> = existsSync(indexPath) ? JSON.parse(readFileSync(indexPath, "utf8")) : {};
  const out: SceneVoice[] = [];
  for (const s of scenes) {
    const key = voiceKey(o.voice, s.narration);
    const raw = join(o.dir, "voice-raw", `${s.id}.wav`);
    const wav = join(o.dir, "public", "voice", `${s.id}.wav`);
    const wav16k = join(o.dir, "voice-16k", `${s.id}.wav`);
    const reused = !o.force && index[s.id] === key && existsSync(wav) && existsSync(wav16k);
    if (!reused) {
      mkdirSync(join(o.dir, "voice-raw"), { recursive: true });
      try {
        await o.synth.toWav(s.narration, raw);
      } catch (e) {
        throw asTool(e, "Kokoro unavailable");
      }
      await trimSilence(o.run, raw, wav);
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
