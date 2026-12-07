import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { alignWords } from "./align.js";
import { WHISPER, type Transcribe } from "./whisper.js";
import type { SceneAudio, WordTiming } from "./types.js";

/** heard: Whisper's raw transcript (QA checks it for dates the voice localized). */
type Cached = { key: string; words: WordTiming[]; matchRatio: number; heard?: string };
export type TimingItem = { id: string; narration: string; wav16k: string; audioSeconds: number; key: string };
export type TimingOpts = { dir: string; transcribe: Transcribe; force: boolean; log: (s: string) => void };

/** Word timings per scene, cached in <dir>/timings.json by voice key + whisper model + display narration. */
export async function sceneTimings(items: TimingItem[], o: TimingOpts): Promise<SceneAudio[]> {
  const path = join(o.dir, "timings.json");
  const cache: Record<string, Cached> = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
  const out: SceneAudio[] = [];
  for (const it of items) {
    const key = `${it.key}|${WHISPER.model}|${it.narration}`;
    let c = cache[it.id];
    if (o.force || !c || c.key !== key) {
      const heard = await o.transcribe(resolve(it.wav16k));
      const r = alignWords(it.narration, heard, it.audioSeconds * 1000);
      c = { key, ...r, heard: heard.map(w => w.text).join(" ") };
      cache[it.id] = c;
      mkdirSync(o.dir, { recursive: true });
      writeFileSync(path, JSON.stringify(cache, null, 2));
    }
    if (c.matchRatio < 0.6) o.log(`warning: timings for ${it.id} are approximate (${Math.round(c.matchRatio * 100)}% of words matched)`);
    out.push({ id: it.id, audioSeconds: it.audioSeconds, words: c.words });
  }
  return out;
}
