import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { TtsUnavailableError } from "./synthesize.js";

const run = promisify(execFile);

export async function wavSeconds(path: string): Promise<number> {
  try {
    const { stdout } = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path]);
    const n = Number(stdout.trim());
    if (!Number.isFinite(n)) throw new Error(`unexpected ffprobe output: ${stdout.trim()}`);
    return n;
  } catch (e) {
    throw new TtsUnavailableError(`ffprobe failed: ${(e as Error).message}`);
  }
}
