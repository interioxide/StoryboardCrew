import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { loadChannel, type ChannelConfig } from "../config/channel.js";
import { parseScriptMd } from "../script/scriptMd.js";
import { createKokoroSynthesizer, TtsUnavailableError, type Synthesizer } from "../tts/synthesize.js";
import { measureText, measureScript, type Seconds } from "../tts/measure.js";

export type MeasureDeps = {
  synth: Synthesizer;
  seconds?: Seconds;
  channel: ChannelConfig;
  log: (s: string) => void;
  err: (s: string) => void;
};

const USAGE = 'Usage: npm run measure-hook -- "<hook text>"  |  npm run measure-hook -- --full <path/to/script.md>';
const f2 = (n: number) => n.toFixed(2);
const f1 = (n: number) => n.toFixed(1);

export async function main(argv: string[], deps: MeasureDeps): Promise<number> {
  const [lo, hi] = deps.channel.limits.hookSeconds;
  const max = deps.channel.limits.narrationMaxSeconds;
  const hookErr = (s: number) => `hook is ${f2(s)} s; limit ${f1(lo)}–${f1(hi)} s`;
  try {
    if (argv[0] === "--full") {
      if (!argv[1]) { deps.err(USAGE); return 1; }
      const script = parseScriptMd(readFileSync(argv[1], "utf8"));
      const r = await measureScript(script, deps.synth, deps.seconds);
      deps.log(`hookSeconds: ${f2(r.hookSeconds)}`);
      deps.log(`narrationSeconds: ${f2(r.narrationSeconds)}`);
      let code = 0;
      if (r.hookSeconds < lo || r.hookSeconds > hi) { deps.err(hookErr(r.hookSeconds)); code = 1; }
      if (r.narrationSeconds > max) { deps.err(`narration is ${f2(r.narrationSeconds)} s; limit ${max} s`); code = 1; }
      return code;
    }
    const text = argv.join(" ").trim();
    if (!text) { deps.err(USAGE); return 1; }
    const s = await measureText(text, deps.synth, deps.seconds);
    deps.log(f2(s));
    if (s < lo || s > hi) { deps.err(hookErr(s)); return 1; }
    return 0;
  } catch (e) {
    if (e instanceof TtsUnavailableError) { deps.err(`Kokoro unavailable: ${e.message}`); return 2; }
    deps.err((e as Error).message);
    return 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const channel = loadChannel();
  main(process.argv.slice(2), {
    synth: createKokoroSynthesizer(channel.voice),
    channel,
    log: console.log,
    err: console.error,
  }).then(code => { process.exitCode = code; });
}
