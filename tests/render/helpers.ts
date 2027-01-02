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
      if (out !== "-") {
        mkdirSync(dirname(out), { recursive: true });
        const i = args.indexOf("-i");
        const input = i >= 0 ? args[i + 1]! : "";
        if (input && !input.includes("=")) copyFileSync(input, out); else writeFileSync(out, "RIFFstub");
      }
    }
    return { code: 0, stderr: "" };
  };
  return Object.assign(run, { calls });
}
export const enoentRun: Run = async (cmd) => { throw Object.assign(new Error(`spawn ${cmd} ENOENT`), { code: "ENOENT" }); };

/** A mono 16-bit WAV buffer from float samples. */
export function wav(samples: number[], rate = 16000): Buffer {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), i * 2));
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + data.length, 4); h.write("WAVE", 8);
  h.write("fmt ", 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write("data", 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}
export const tone = (seconds: number, amp: number, rate = 16000) =>
  Array.from({ length: Math.round(seconds * rate) }, (_, i) => amp * Math.sin((2 * Math.PI * 220 * i) / rate));
export const silence = (seconds: number, rate = 16000) => Array(Math.round(seconds * rate)).fill(0);

