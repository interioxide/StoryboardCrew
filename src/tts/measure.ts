import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import type { Synthesizer } from "./synthesize.js";
import { wavSeconds } from "./duration.js";
import { type ParsedScript, narrationParts } from "../script/scriptMd.js";
import { stripScriptTags } from "../script/tags.js";
import { expandNumbersForTts } from "../render/numbers.js";

export type Seconds = (wavPath: string) => Promise<number>;

export async function measureText(text: string, synth: Synthesizer, seconds: Seconds = wavSeconds): Promise<number> {
  const dir = mkdtempSync(join(tmpdir(), "measure-"));
  try {
    const wav = join(dir, "part.wav");
    await synth.toWav(expandNumbersForTts(stripScriptTags(text)), wav);
    return await seconds(wav);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export async function measureScript(
  s: ParsedScript,
  synth: Synthesizer,
  seconds: Seconds = wavSeconds,
): Promise<{ hookSeconds: number; narrationSeconds: number }> {
  const [hook, ...rest] = narrationParts(s);
  const hookSeconds = await measureText(hook, synth, seconds);
  let narrationSeconds = hookSeconds;
  for (const part of rest) narrationSeconds += await measureText(part, synth, seconds);
  return { hookSeconds, narrationSeconds };
}
