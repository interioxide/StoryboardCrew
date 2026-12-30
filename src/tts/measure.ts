import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { ChannelConfig } from "../config/channel.js";
import { tmpdir } from "node:os";
import type { Synthesizer } from "./synthesize.js";
import { wavSeconds } from "./duration.js";
import { type ParsedScript, narrationParts } from "../script/scriptMd.js";
import { stripScriptTags } from "../script/tags.js";
import { expandNumbersForTts, type ExpandOpts } from "../render/numbers.js";
import { synthKey } from "../render/voice.js";

export type Seconds = (wavPath: string) => Promise<number>;

/** Durations of text already measured, so unchanged parts don't call TTS again (or spend credits on paid engines). */
export type MeasureCache = { get(spoken: string): number | undefined; set(spoken: string, seconds: number): void };

export const MEASURE_CACHE_PATH = ".cache/measure.json";

/** A JSON-file cache keyed by the voice fingerprint (synthKey) and the exact text sent to TTS. */
export function createMeasureCache(path: string, voice: ChannelConfig["voice"]): MeasureCache {
  const read = (): Record<string, number> => {
    try { return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {}; } catch { return {}; }
  };
  return {
    get: spoken => read()[synthKey(voice, spoken)],
    set(spoken, secs) {
      const all = read();
      all[synthKey(voice, spoken)] = secs;
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, JSON.stringify(all));
    },
  };
}

export async function measureText(text: string, synth: Synthesizer, seconds: Seconds = wavSeconds, cache?: MeasureCache, expandOpts?: ExpandOpts): Promise<number> {
  const spoken = expandNumbersForTts(stripScriptTags(text), expandOpts);
  const hit = cache?.get(spoken);
  if (hit !== undefined) return hit;
  const dir = mkdtempSync(join(tmpdir(), "measure-"));
  try {
    const wav = join(dir, "part.wav");
    await synth.toWav(spoken, wav);
    const secs = await seconds(wav);
    cache?.set(spoken, secs);
    return secs;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export async function measureScript(
  s: ParsedScript,
  synth: Synthesizer,
  seconds: Seconds = wavSeconds,
  cache?: MeasureCache,
  expandOpts?: ExpandOpts,
): Promise<{ hookSeconds: number; narrationSeconds: number }> {
  const [hook, ...rest] = narrationParts(s);
  const hookSeconds = await measureText(hook, synth, seconds, cache, expandOpts);
  let narrationSeconds = hookSeconds;
  for (const part of rest) narrationSeconds += await measureText(part, synth, seconds, cache, expandOpts);
  return { hookSeconds, narrationSeconds };
}
