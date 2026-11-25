import type { WordTiming } from "../../src/render/types.js";
export const wt = (text: string, startMs: number, endMs: number): WordTiming => ({ text, startMs, endMs });
/** Each word gets 300 ms, back to back. */
export const words = (s: string): WordTiming[] => s.split(/\s+/).filter(Boolean).map((t, i) => wt(t, i * 300, i * 300 + 300));

import { mkdtempSync, copyFileSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import type { Run } from "../../src/render/ffmpeg.js";

export const tmp = () => mkdtempSync(join(tmpdir(), "render-"));

/** A fake `run` that records calls and, for ffmpeg, copies the -i input (or writes a stub) to the last arg. */
export function recordingRun() {
  const calls: { cmd: string; args: string[] }[] = [];
  const run: Run = async (cmd, args) => {
    calls.push({ cmd, args });
    if (cmd === "ffmpeg") {
      const out = args.at(-1)!;
      mkdirSync(dirname(out), { recursive: true });
      const i = args.indexOf("-i");
      const input = i >= 0 ? args[i + 1]! : "";
      if (input && !input.includes("=")) copyFileSync(input, out); else writeFileSync(out, "RIFFstub");
    }
    return { code: 0, stderr: "" };
  };
  return Object.assign(run, { calls });
}
export const enoentRun: Run = async (cmd) => { throw Object.assign(new Error(`spawn ${cmd} ENOENT`), { code: "ENOENT" }); };
