import { existsSync } from "node:fs";
import { join } from "node:path";
import { ToolUnavailableError } from "./errors.js";
import type { WordTiming } from "./types.js";

/** whisper.cpp 1.5.5 builds with plain `make` (newer versions need cmake). */
export const WHISPER = { dir: ".cache/whisper", version: "1.5.5", model: "base.en" } as const;

export type WhisperLang = "en" | "tl";
export type Transcribe = (wav16k: string) => Promise<WordTiming[]>;

export function whisperModelFor(language: WhisperLang): "base.en" | "base" {
  return language === "tl" ? "base" : "base.en";
}

const lib = () => import("@remotion/install-whisper-cpp");

export async function ensureWhisper(log: (s: string) => void, language: WhisperLang = "en"): Promise<void> {
  const model = whisperModelFor(language);
  try {
    const { installWhisperCpp, downloadWhisperModel } = await lib();
    if (!existsSync(WHISPER.dir)) log(`setup: building whisper.cpp ${WHISPER.version} into ${WHISPER.dir} (one time)…`);
    await installWhisperCpp({ to: WHISPER.dir, version: WHISPER.version, printOutput: false });
    if (!existsSync(join(WHISPER.dir, `ggml-${model}.bin`))) log(`setup: downloading whisper model ${model} (~150 MB, one time)…`);
    await downloadWhisperModel({ model, folder: WHISPER.dir, printOutput: false });
  } catch (e) {
    throw new ToolUnavailableError(
      `whisper.cpp setup failed: ${(e as Error).message} (needs Xcode command line tools: xcode-select --install; ` +
        `if a half-built ${WHISPER.dir} exists, delete it and try again)`,
    );
  }
}

/** Whisper's tokens → words: a token starting with a space starts a word; markers like [BLANK_AUDIO] are dropped. */
export function tokensToWords(captions: { text: string; startMs: number; endMs: number }[]): WordTiming[] {
  const words: WordTiming[] = [];
  let open = false;
  for (const c of captions) {
    const t = c.text.trim();
    if (!t || /^\[.*\]$/.test(t)) { open = false; continue; }
    const last = words.at(-1);
    if (open && last && !/^\s/.test(c.text)) {
      last.text += t;
      last.endMs = Math.max(last.endMs, c.endMs);
    } else {
      words.push({ text: t, startMs: c.startMs, endMs: c.endMs });
    }
    open = true;
  }
  return words;
}

export function createWhisperTranscribe(language: WhisperLang = "en"): Transcribe {
  const model = whisperModelFor(language);
  return async wav16k => {
    const { transcribe, toCaptions } = await lib();
    let out;
    try {
      out = await transcribe({
        inputPath: wav16k, whisperPath: WHISPER.dir, whisperCppVersion: WHISPER.version,
        model, modelFolder: WHISPER.dir, tokenLevelTimestamps: true, printOutput: false, language,
      });
    } catch (e) {
      throw new ToolUnavailableError(`whisper.cpp failed: ${(e as Error).message}`);
    }
    return tokensToWords(toCaptions({ whisperCppOutput: out }).captions);
  };
}

export const whisperTranscribe: Transcribe = createWhisperTranscribe("en");
