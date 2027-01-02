import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import type { ChannelConfig } from "../config/channel.js";
import { assertChannelExists, briefFormat, defaultChannelId, loadChannelBundle, pickVoice, readBriefVoice, resolveChannelId } from "../config/channels.js";
import type { StyleBible } from "../config/styleBibleTypes.js";
import { parseScriptMd, narrationParts, computeNarrationHash } from "../script/scriptMd.js";
import { countWords, effectiveLimits, hookLimits, parseBriefDuration } from "../script/checks.js";
import type { VideoFormat } from "../script/scriptJson.js";
import { createSynthesizer, TtsUnavailableError, type Synthesizer } from "../tts/synthesize.js";
import { createMeasureCache, MEASURE_CACHE_PATH, measureText, measureScript, type MeasureCache, type Seconds } from "../tts/measure.js";

/** Exit codes: 0 in range · 1 hook/narration out of range · 2 TTS/ffprobe unavailable · 3 bad config or input. */
export const EXIT = { OK: 0, OUT_OF_RANGE: 1, TTS_UNAVAILABLE: 2, BAD_INPUT: 3 } as const;

export type MeasureDeps = {
  /** Loads the channel with this id. */
  channel: (id: string) => ChannelConfig;
  /** Loads the channel's style bible (16:9 hook limit); the built-in 16:9 defaults when absent. */
  styleBible?: (id: string) => StyleBible;
  synth: (voice: ChannelConfig["voice"]) => Synthesizer;
  seconds?: Seconds;
  /** Durations already measured for this voice; unchanged parts skip TTS. */
  cache?: (voice: ChannelConfig["voice"]) => MeasureCache;
  log: (s: string) => void;
  err: (s: string) => void;
  channelsRoot?: string;
};

const USAGE = "Usage: npm run measure-hook -- [--channel <id>] [--voice <engine>:<id>[@<speed>]] '<hook text>'  |  npm run measure-hook -- --full <path/to/script.md>";
const f2 = (n: number) => n.toFixed(2);
const f1 = (n: number) => n.toFixed(1);

export async function main(argv: string[], deps: MeasureDeps): Promise<number> {
  let channel: ChannelConfig;
  let script: ReturnType<typeof parseScriptMd> | undefined;
  let text = "";
  let format: VideoFormat | undefined;
  let targetDurationSeconds: number | undefined;
  let styleBible: StyleBible | undefined;
  try {
    let flagVoice: string | undefined;
    const vi = argv.indexOf("--voice");
    if (vi >= 0) {
      flagVoice = argv[vi + 1];
      if (!flagVoice) throw new Error(USAGE);
      argv = [...argv.slice(0, vi), ...argv.slice(vi + 2)];
    }
    let flagChannel: string | undefined;
    const ci = argv.indexOf("--channel");
    if (ci >= 0) {
      flagChannel = argv[ci + 1];
      if (!flagChannel) throw new Error(USAGE);
      assertChannelExists(flagChannel, deps.channelsRoot);
      argv = [...argv.slice(0, ci), ...argv.slice(ci + 2)];
    }
    let id: string;
    if (argv[0] === "--full") {
      id = resolveChannelId(argv[1] ? dirname(argv[1]) : undefined, deps.channelsRoot);
      if (flagChannel !== undefined && flagChannel !== id)
        throw new Error(`--channel ${flagChannel} does not match the script's channel "${id}"`);
    } else id = flagChannel ?? defaultChannelId(deps.channelsRoot);
    deps.err(`channel: ${id}`); // stderr: stdout stays just the measured numbers
    channel = deps.channel(id);
    if (argv[0] === "--full") {
      if (flagVoice !== undefined) throw new Error("--voice can't be used with --full: put the voice in brief.md (Voice: <engine>:<id>)");
      const brief = argv[1] ? join(dirname(argv[1]), "brief.md") : "";
      const briefMd = brief && existsSync(brief) ? readFileSync(brief, "utf8") : undefined;
      channel = { ...channel, voice: pickVoice(channel, readBriefVoice(briefMd)) };
      targetDurationSeconds = parseBriefDuration(briefMd);
      format = argv[1] ? briefFormat(dirname(argv[1])) : undefined;
      if (format === "landscape-16x9") styleBible = deps.styleBible?.(id);
    } else if (flagVoice !== undefined) {
      channel = { ...channel, voice: pickVoice(channel, readBriefVoice(`Voice: ${flagVoice}`)) };
    }
    if (argv[0] === "--full") {
      if (!argv[1]) throw new Error(USAGE);
      let md: string;
      try { md = readFileSync(argv[1], "utf8"); } catch { throw new Error(`cannot read ${argv[1]}`); }
      script = parseScriptMd(md);
    } else {
      text = argv.join(" ").trim();
      if (!text) throw new Error(USAGE);
    }
  } catch (e) {
    deps.err((e as Error).message);
    return EXIT.BAD_INPUT;
  }

  const [lo, hi] = hookLimits(channel, format, styleBible);
  const { narrationMaxSeconds: max } = effectiveLimits(channel, targetDurationSeconds);
  const hookErr = (s: number) => `hook is ${f2(s)} s; limit ${f1(lo)}–${f1(hi)} s`;
  try {
    const synth = deps.synth(channel.voice);
    const cache = deps.cache?.(channel.voice);
    const expandOpts = channel.channel.language === "tl" ? { cardinalDates: true } : undefined;
    if (script) {
      const r = await measureScript(script, synth, deps.seconds, cache, expandOpts);
      deps.log(`hookSeconds: ${f2(r.hookSeconds)}`);
      deps.log(`narrationSeconds: ${f2(r.narrationSeconds)}`);
      deps.log(`words: ${countWords(narrationParts(script))}`);
      deps.log(`narrationHash: ${computeNarrationHash(script)}`);
      let code: number = EXIT.OK;
      if (r.hookSeconds < lo || r.hookSeconds > hi) { deps.err(hookErr(r.hookSeconds)); code = EXIT.OUT_OF_RANGE; }
      if (r.narrationSeconds > max) { deps.err(`narration is ${f2(r.narrationSeconds)} s; limit ${max} s`); code = EXIT.OUT_OF_RANGE; }
      return code;
    }
    const s = await measureText(text, synth, deps.seconds, cache, expandOpts);
    deps.log(f2(s));
    if (s < lo || s > hi) { deps.err(hookErr(s)); return EXIT.OUT_OF_RANGE; }
    return EXIT.OK;
  } catch (e) {
    if (e instanceof TtsUnavailableError) { deps.err(`${channel.voice.engine === "kokoro" ? "Kokoro" : channel.voice.engine} unavailable: ${e.message}`); return EXIT.TTS_UNAVAILABLE; }
    deps.err((e as Error).message);
    return EXIT.BAD_INPUT;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main(process.argv.slice(2), {
    channel: id => loadChannelBundle(id).channel,
    styleBible: id => loadChannelBundle(id).styleBible,
    synth: voice => createSynthesizer(voice),
    cache: voice => createMeasureCache(MEASURE_CACHE_PATH, voice),
    log: console.log,
    err: console.error,
  }).then(code => { process.exitCode = code; });
}
