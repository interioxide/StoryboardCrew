import type { Run } from "./ffmpeg.js";
import type { Pcm } from "./lipsync.js";
import { mouthEnvelope } from "./lipsync.js";
import type { EmotionalMouthSet, MouthShape, WordTiming } from "./types.js";

export type { EmotionalMouthSet, MouthShape } from "./types.js";

export type MouthCue = { start: number; end: number; value: MouthShape };

export type PostProcessOpts = {
  fps: number;
  totalFrames: number;
  mouthMinHoldFrames: number;
  lipsyncLeadFrames: number;
  emotionalSet?: EmotionalMouthSet;
};

export type LipSyncTrack = {
  /** Per-frame Preston Blair shape (length === totalFrames). */
  shapes: MouthShape[];
  /** Emotional mouth set selected from active expression. */
  emotionalSet: EmotionalMouthSet;
  /** Per-frame head-accent bob amplitude (0..1) aligned to emphasized words. */
  headAccentBob: number[];
  /** Which backend generated the raw cues. */
  engine: "rhubarb" | "fallback";
};

const VALID_SHAPES = new Set<MouthShape>(["A", "B", "C", "D", "E", "F", "G", "H", "X"]);

/** Map expression preset name to one of the 4 emotional mouth sets. */
export function expressionToMouthSet(expression?: string): EmotionalMouthSet {
  switch (expression) {
    case "happy":
    case "grin":
    case "laughing":
    case "smug":
    case "excited":
    case "mind_blown":
      return "talk_happy";
    case "angry":
    case "disgusted":
      return "talk_angry";
    case "scared":
    case "terrified":
    case "crying":
    case "shocked":
    case "sad":
    case "worried":
      return "talk_scared";
    default:
      return "talk_neutral";
  }
}

/** Run free CPU Rhubarb Lip Sync CLI when installed; returns null if unavailable. */
export async function runRhubarbCli(run: Run, wavPath: string): Promise<MouthCue[] | null> {
  try {
    const r = await run("rhubarb", ["-f", "json", "-r", "phonetic", wavPath]);
    if (r.code !== 0 || !r.stdout) return null;
    const parsed = JSON.parse(r.stdout) as { mouthCues?: { start: number; end: number; value: string }[] };
    if (!Array.isArray(parsed.mouthCues)) return null;
    return parsed.mouthCues
      .filter(c => typeof c.start === "number" && typeof c.end === "number" && VALID_SHAPES.has(c.value as MouthShape))
      .map(c => ({ start: c.start, end: c.end, value: c.value as MouthShape }));
  } catch {
    return null;
  }
}

/** Deterministic CPU fallback: maps PCM energy + zero-crossing rate into Preston Blair A–H + X cues. */
export function fallbackPrestonBlair(pcm: Pcm, fps: number): MouthCue[] {
  const env = mouthEnvelope(pcm, fps);
  const hop = pcm.sampleRate / fps;
  const cues: MouthCue[] = [];
  for (let f = 0; f < env.length; f++) {
    const v = env[f]!;
    const a = Math.floor(f * hop);
    const b = Math.min(pcm.samples.length, Math.floor((f + 1) * hop));
    let zc = 0;
    for (let i = a + 1; i < b; i++) {
      if ((pcm.samples[i - 1]! >= 0) !== (pcm.samples[i]! >= 0)) zc++;
    }
    const zcr = b > a + 1 ? zc / (b - a - 1) : 0;
    let shape: MouthShape;
    if (v <= 0.05) shape = "X";
    else if (v < 0.22) shape = "A"; // closed/bilabial consonant
    else if (zcr > 0.14 && v < 0.55) shape = "B"; // clenched / sibilant
    else if (zcr > 0.18) shape = "F"; // F/V fricative
    else if (v >= 0.78) shape = "D"; // wide open AH
    else if (v >= 0.60) shape = f % 2 === 0 ? "C" : "E"; // EH / O
    else if (v >= 0.42) shape = "G"; // rounded OO/W
    else shape = "H"; // L/transition
    cues.push({ start: f / fps, end: (f + 1) / fps, value: shape });
  }
  return cues;
}

/**
 * Post-processes Rhubarb or fallback mouth cues:
 * 1. Shifts shapes earlier by `lipsyncLeadFrames` (mouth leads audio by 1-2 frames).
 * 2. Enforces `mouthMinHoldFrames` to prevent unreadable 1-frame flickers.
 * 3. Collapses isolated A-B-A single-frame jitter back to A.
 */
export function postProcessMouthCues(cues: MouthCue[], opts: PostProcessOpts): MouthShape[] {
  const { fps, totalFrames, mouthMinHoldFrames, lipsyncLeadFrames } = opts;
  const raw: MouthShape[] = Array.from({ length: totalFrames }, () => "X");
  const leadSec = lipsyncLeadFrames / fps;

  for (const c of cues) {
    const startF = Math.max(0, Math.floor((c.start - leadSec) * fps));
    const endF = Math.min(totalFrames, Math.ceil((c.end - leadSec) * fps));
    for (let f = startF; f < endF; f++) raw[f] = c.value;
  }

  // Collapse 1-frame A-B-A jitter first
  for (let f = 1; f + 1 < raw.length; f++) {
    if (raw[f - 1] === raw[f + 1] && raw[f] !== raw[f - 1]) {
      raw[f] = raw[f - 1]!;
    }
  }

  // Enforce minimum hold duration per shape run
  const minHold = Math.max(1, mouthMinHoldFrames);
  const out = [...raw];
  let i = 0;
  while (i < out.length) {
    let j = i + 1;
    while (j < out.length && out[j] === out[i]) j++;
    const runLen = j - i;
    if (runLen < minHold && i > 0) {
      for (let k = i; k < j; k++) out[k] = out[i - 1]!;
    }
    i = j;
  }
  return out;
}

/** Generates subtle head-accent bob impulses (0..1) on *emphasized* words. */
export function buildHeadAccentBob(
  words: WordTiming[],
  emphasisIndices: number[],
  fps: number,
  totalFrames: number,
): number[] {
  const bob = Array.from({ length: totalFrames }, () => 0);
  const emphSet = new Set(emphasisIndices);
  for (let i = 0; i < words.length; i++) {
    if (!emphSet.has(i)) continue;
    const w = words[i]!;
    const startF = Math.max(0, Math.floor((w.startMs / 1000) * fps) - 1);
    const len = Math.max(4, Math.min(10, Math.ceil(((w.endMs - w.startMs) / 1000) * fps)));
    for (let k = 0; k < len && startF + k < totalFrames; k++) {
      const t = k / Math.max(1, len - 1);
      // Smooth sine arch peaking at ~0.35 of the emphasized word
      const amp = Math.sin(Math.min(1, t) * Math.PI);
      bob[startF + k] = Math.max(bob[startF + k]!, Math.round(amp * 100) / 100);
    }
  }
  return bob;
}
