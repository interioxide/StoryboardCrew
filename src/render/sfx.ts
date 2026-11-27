import { existsSync } from "node:fs";
import { join } from "node:path";
import { ffmpeg, type Run } from "./ffmpeg.js";
import type { SfxName } from "./types.js";

export type ExtendedSfxName =
  | SfxName
  | "impact"
  | "cartoon"
  | "sting"
  | "riser"
  | "record_scratch"
  | "fact_ding"
  | "opener"
  | "loop_end";

/** lavfi recipes: short, deterministic, phone-speaker highpass >= 90 Hz, no licensing. */
const RECIPES: Record<SfxName, string[]> = {
  pop: ["-f", "lavfi", "-i", "sine=frequency=880:duration=0.12", "-af", "highpass=f=90,afade=t=in:d=0.005,afade=t=out:st=0.02:d=0.1,volume=0.9"],
  whoosh: ["-f", "lavfi", "-i", "anoisesrc=d=0.4:c=pink:a=0.6:s=7", "-af", "highpass=f=400,lowpass=f=4000,afade=t=in:d=0.15,afade=t=out:st=0.2:d=0.2"],
  blip: ["-f", "lavfi", "-i", "sine=frequency=1320:duration=0.06", "-af", "highpass=f=90,afade=t=out:st=0.01:d=0.05,volume=0.8"],
};

const EXTENDED_RECIPES: Record<Exclude<ExtendedSfxName, SfxName>, string[]> = {
  impact: ["-f", "lavfi", "-i", "sine=frequency=110:duration=0.18", "-af", "highpass=f=90,afade=t=out:st=0.01:d=0.17,volume=0.95"],
  cartoon: ["-f", "lavfi", "-i", "sine=frequency=620:duration=0.14", "-af", "highpass=f=90,asetrate=48000*1.18,aresample=48000,afade=t=out:st=0.02:d=0.11"],
  sting: ["-f", "lavfi", "-i", "sine=frequency=523:duration=0.28", "-af", "highpass=f=90,afade=t=in:d=0.01,afade=t=out:st=0.06:d=0.22,volume=0.85"],
  riser: ["-f", "lavfi", "-i", "anoisesrc=d=0.45:c=pink:a=0.4:s=11", "-af", "highpass=f=240,lowpass=f=5000,afade=t=in:d=0.38,afade=t=out:st=0.40:d=0.05"],
  record_scratch: ["-f", "lavfi", "-i", "anoisesrc=d=0.18:c=white:a=0.45:s=19", "-af", "bandpass=f=1800:width_type=q:w=1.8,afade=t=out:st=0.05:d=0.13"],
  fact_ding: ["-f", "lavfi", "-i", "sine=frequency=1046.5:duration=0.24", "-af", "highpass=f=90,afade=t=in:d=0.005,afade=t=out:st=0.03:d=0.21,volume=0.82"],
  opener: ["-f", "lavfi", "-i", "sine=frequency=740:duration=0.16", "-af", "highpass=f=90,afade=t=in:d=0.004,afade=t=out:st=0.02:d=0.14,volume=0.85"],
  loop_end: ["-f", "lavfi", "-i", "sine=frequency=587.3:duration=0.15", "-af", "highpass=f=90,afade=t=in:d=0.01,afade=t=out:st=0.03:d=0.12,volume=0.75"],
};

/** Paths of core pop/whoosh/blip: assets/sfx/<name>.wav if present, else generated once into the cache. */
export async function ensureSfx(run: Run, cacheDir = ".cache/sfx", overrideDir = "assets/sfx"): Promise<Record<SfxName, string>> {
  const out = {} as Record<SfxName, string>;
  for (const name of Object.keys(RECIPES) as SfxName[]) {
    const mine = join(overrideDir, `${name}.wav`);
    if (existsSync(mine)) { out[name] = mine; continue; }
    const gen = join(cacheDir, `${name}.wav`);
    if (!existsSync(gen)) await ffmpeg(run, [...RECIPES[name], "-ar", "48000", "-ac", "2"], gen);
    out[name] = gen;
  }
  return out;
}

/** Ensures all extended studio SFX (impact, cartoon, sting, riser, sonic branding, etc.). */
export async function ensureExtendedSfx(run: Run, cacheDir = ".cache/sfx", overrideDir = "assets/sfx"): Promise<Record<ExtendedSfxName, string>> {
  const base = await ensureSfx(run, cacheDir, overrideDir);
  const out = { ...base } as Record<ExtendedSfxName, string>;
  for (const name of Object.keys(EXTENDED_RECIPES) as Exclude<ExtendedSfxName, SfxName>[]) {
    const mine = join(overrideDir, `${name}.wav`);
    if (existsSync(mine)) { out[name] = mine; continue; }
    const gen = join(cacheDir, `${name}.wav`);
    if (!existsSync(gen)) await ffmpeg(run, [...EXTENDED_RECIPES[name], "-ar", "48000", "-ac", "2"], gen);
    out[name] = gen;
  }
  return out;
}

/** Deterministic variant rotation (1..N) + slight pitch multiplier (0.95..1.05) to avoid SFX fatigue. */
export function pickSfxVariant(category: ExtendedSfxName, occurrenceIndex: number, variants = 4): {
  category: ExtendedSfxName;
  variantIndex: number;
  pitchRatio: number;
} {
  const count = Math.max(1, variants);
  const variantIndex = Math.abs(occurrenceIndex) % count;
  const offsets = [-0.04, 0.0, 0.035, -0.02, 0.05, -0.035, 0.02, -0.01];
  const pitchRatio = Math.round((1 + (offsets[variantIndex % offsets.length] ?? 0)) * 1000) / 1000;
  return { category, variantIndex, pitchRatio };
}

/** Optional BPM beat-snapping: snaps a frame to the nearest beat if within `maxSnapFrames`. */
export function snapFrameToBeat(frame: number, fps: number, bpm?: number, maxSnapFrames = 3): number {
  if (!bpm || bpm <= 0) return frame;
  const framesPerBeat = (60 / bpm) * fps;
  const nearest = Math.round(frame / framesPerBeat) * framesPerBeat;
  return Math.abs(nearest - frame) <= maxSnapFrames ? Math.round(nearest) : frame;
}
