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

export const to16kMono = (run: Run, inWav: string, outWav: string) =>
  ffmpeg(run, ["-i", inWav, "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le"], outWav);
