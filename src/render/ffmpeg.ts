import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { RenderFailedError, ToolUnavailableError } from "./errors.js";

export type Run = (cmd: string, args: string[]) => Promise<{ code: number; stderr: string; stdout?: string }>;

/** Spawns without a shell. Rejects with code ENOENT when the binary is missing. */
export const runCommand: Run = (cmd, args) =>
  new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "", stderr = "";
    p.stdout.on("data", d => (stdout += d));
    p.stderr.on("data", d => (stderr += d));
    p.on("error", reject);
    p.on("close", code => resolve({ code: code ?? 1, stdout, stderr }));
  });

/** Runs a tool; missing binary → ToolUnavailableError, non-zero exit → RenderFailedError. */
export async function tool(run: Run, cmd: "ffmpeg" | "ffprobe", args: string[]) {
  let r;
  try {
    r = await run(cmd, args);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT")
      throw new ToolUnavailableError(`${cmd} not found. Install FFmpeg (brew install ffmpeg).`);
    throw e;
  }
  if (r.code !== 0) throw new RenderFailedError(`${cmd} failed: ${r.stderr.trim().split("\n").slice(-3).join(" | ")}`);
  return r;
}

export async function ffmpeg(run: Run, args: string[], out: string) {
  mkdirSync(dirname(out), { recursive: true });
  return tool(run, "ffmpeg", ["-y", "-v", "error", ...args, out]);
}

const TRIM = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04";

export const trimSilence = (run: Run, inWav: string, outWav: string) =>
  ffmpeg(run, ["-i", inWav, "-af", `${TRIM},areverse,${TRIM},areverse`], outWav);

export type VoiceChainOpts = {
  highpassHz?: number;
  mudCutHz?: number;
  mudCutDb?: number;
  presenceHz?: number;
  presenceDb?: number;
  compRatio?: number;
  maxSilenceGapS?: number;
  preservePause?: boolean;
};

/** Builds the FFmpeg broadcast voice chain: HPF 80Hz, 250Hz mud cut, 4kHz presence, de-ess, comp, limiter, silence trim. */
export function buildVoiceFilterChain(opts: VoiceChainOpts = {}): string {
  const hp = opts.highpassHz ?? 80;
  const mudHz = opts.mudCutHz ?? 250;
  const mudDb = opts.mudCutDb ?? -2.5;
  const presHz = opts.presenceHz ?? 4000;
  const presDb = opts.presenceDb ?? 2.5;
  const ratio = opts.compRatio ?? 3.5;
  const maxGap = opts.maxSilenceGapS ?? 0.3;

  const filters = [
    TRIM,
    "areverse",
    TRIM,
    "areverse",
    `highpass=f=${hp}`,
    `equalizer=f=${mudHz}:t=q:w=1.2:g=${mudDb}`,
    `equalizer=f=${presHz}:t=q:w=1.4:g=${presDb}`,
    "equalizer=f=7000:t=q:w=2.0:g=-2.0",
    `acompressor=threshold=-18dB:ratio=${ratio}:attack=10:release=120:makeup=2`,
    "alimiter=limit=-1dB",
  ];
  if (!opts.preservePause) {
    filters.push(`silenceremove=stop_periods=-1:stop_duration=${maxGap.toFixed(2)}:stop_threshold=-45dB`);
  }
  return filters.join(",");
}

export const processVoice = (run: Run, inWav: string, outWav: string, opts: VoiceChainOpts = {}) =>
  ffmpeg(run, ["-i", inWav, "-af", buildVoiceFilterChain(opts), "-ar", "48000", "-c:a", "pcm_s16le"], outWav);

/** Ducks music under narration using FFmpeg sidechaincompress + phone-speaker highpass low-cut. */
export const sidechainDuckMusic = (
  run: Run,
  voiceWav: string,
  musicWav: string,
  outWav: string,
  opts: { lowcutHz?: number; musicVolumeDb?: number } = {},
) => {
  const lowcut = opts.lowcutHz ?? 90;
  const gainDb = opts.musicVolumeDb ?? -20;
  const filter = `[0:a]highpass=f=${lowcut},volume=${gainDb}dB[m];[m][1:a]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=250[ducked]`;
  return ffmpeg(run, ["-i", musicWav, "-i", voiceWav, "-filter_complex", filter, "-map", "[ducked]", "-ar", "48000"], outWav);
};

export const to16kMono = (run: Run, inWav: string, outWav: string) =>
  ffmpeg(run, ["-i", inWav, "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le"], outWav);
