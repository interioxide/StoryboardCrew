import { existsSync } from "node:fs";
import { join } from "node:path";
import { ffmpeg, type Run } from "./ffmpeg.js";
import type { SfxName } from "./types.js";

/** lavfi recipes: short, deterministic, no licensing. */
const RECIPES: Record<SfxName, string[]> = {
  pop: ["-f", "lavfi", "-i", "sine=frequency=880:duration=0.12", "-af", "afade=t=in:d=0.005,afade=t=out:st=0.02:d=0.1,volume=0.9"],
  whoosh: ["-f", "lavfi", "-i", "anoisesrc=d=0.4:c=pink:a=0.6:s=7", "-af", "highpass=f=400,lowpass=f=4000,afade=t=in:d=0.15,afade=t=out:st=0.2:d=0.2"],
  blip: ["-f", "lavfi", "-i", "sine=frequency=1320:duration=0.06", "-af", "afade=t=out:st=0.01:d=0.05,volume=0.8"],
};

/** Paths of pop/whoosh/blip: assets/sfx/<name>.wav if present, else generated once into the cache. */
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
