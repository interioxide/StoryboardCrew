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
  | "loop_end"
  | "whip_whoosh"
  | "zoom_punch"
  | "zoom_swish"
  | "glide_whoosh"
  | "paper_rustle"
  | "unroll"
  | "stamp_thud"
  | "quill_scratch"
  | "message_ping"
  | "firework_launch"
  | "firework_burst"
  | "toilet_flush"
  | "toilet_gulp"
  | "water_pour"
  | "water_trickle";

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
  whip_whoosh: ["-f", "lavfi", "-i", "anoisesrc=d=0.24:c=pink:a=0.75:s=23", "-af", "highpass=f=700,lowpass=f=5500,afade=t=in:d=0.04,afade=t=out:st=0.08:d=0.16,volume=0.85"],
  zoom_punch: ["-f", "lavfi", "-i", "sine=frequency=135:duration=0.22", "-f", "lavfi", "-i", "anoisesrc=d=0.22:c=pink:a=0.5:s=29", "-filter_complex", "[0:a]highpass=f=90,afade=t=in:d=0.006,afade=t=out:st=0.03:d=0.19,volume=0.85[a0];[1:a]highpass=f=500,lowpass=f=3200,afade=t=in:d=0.02,afade=t=out:st=0.06:d=0.16,volume=0.55[a1];[a0][a1]amix=inputs=2:duration=longest:normalize=0"],
  zoom_swish: ["-f", "lavfi", "-i", "anoisesrc=d=0.34:c=pink:a=0.5:s=31", "-af", "highpass=f=350,lowpass=f=2600,afade=t=in:d=0.12,afade=t=out:st=0.16:d=0.18,volume=0.55"],
  glide_whoosh: ["-f", "lavfi", "-i", "anoisesrc=d=0.46:c=pink:a=0.45:s=37", "-af", "highpass=f=240,lowpass=f=1800,afade=t=in:d=0.18,afade=t=out:st=0.22:d=0.24,volume=0.5"],
  // Document reveal: paper lifted/landing, scroll unrolling, stamp slam, quill writing.
  paper_rustle: ["-f", "lavfi", "-i", "anoisesrc=d=0.32:c=white:a=0.5:s=41", "-af", "highpass=f=900,lowpass=f=7000,tremolo=f=26:d=0.75,afade=t=in:d=0.02,afade=t=out:st=0.18:d=0.14,volume=0.6"],
  unroll: ["-f", "lavfi", "-i", "anoisesrc=d=0.5:c=pink:a=0.5:s=43", "-af", "highpass=f=300,lowpass=f=2600,tremolo=f=13:d=0.55,afade=t=in:d=0.05,afade=t=out:st=0.32:d=0.18,volume=0.6"],
  stamp_thud: ["-f", "lavfi", "-i", "sine=frequency=96:duration=0.2", "-f", "lavfi", "-i", "anoisesrc=d=0.05:c=white:a=0.6:s=47", "-filter_complex", "[0:a]highpass=f=90,afade=t=in:d=0.003,afade=t=out:st=0.02:d=0.18,volume=0.95[a0];[1:a]highpass=f=1200,afade=t=out:st=0.005:d=0.045,volume=0.6[a1];[a0][a1]amix=inputs=2:duration=longest:normalize=0"],
  message_ping: ["-f", "lavfi", "-i", "sine=frequency=1320:duration=0.09", "-f", "lavfi", "-i", "sine=frequency=1760:duration=0.16", "-filter_complex", "[0:a]afade=t=in:d=0.004,afade=t=out:st=0.05:d=0.04,volume=0.32[a0];[1:a]adelay=70,afade=t=in:st=0.07:d=0.004,afade=t=out:st=0.12:d=0.11,volume=0.3[a1];[a0][a1]amix=inputs=2:duration=longest:normalize=0"],
  // An aerial shell leaving its mortar (a dull thump and rushing gas) and opening in the sky (a boom, its echo, falling crackle).
  firework_launch: ["-f", "lavfi", "-i", "sine=frequency=104:duration=0.5", "-f", "lavfi", "-i", "anoisesrc=d=0.8:c=pink:a=0.7:s=61", "-filter_complex", "[0:a]highpass=f=90,afade=t=in:d=0.003,afade=t=out:st=0.03:d=0.3,volume=0.95[a0];[1:a]highpass=f=180,lowpass=f=1900,afade=t=in:d=0.004,afade=t=out:st=0.05:d=0.7:curve=exp,volume=0.7[a1];[a0][a1]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.9"],
  firework_burst: ["-f", "lavfi", "-i", "sine=frequency=98:duration=0.6", "-f", "lavfi", "-i", "anoisesrc=d=1.5:c=brown:a=0.9:s=67", "-f", "lavfi", "-i", "anoisesrc=d=1.5:c=white:a=0.5:s=71", "-filter_complex", "[0:a]highpass=f=90,afade=t=in:d=0.002,afade=t=out:st=0.04:d=0.5,volume=0.9[a0];[1:a]highpass=f=95,lowpass=f=1300,afade=t=in:d=0.002,afade=t=out:st=0.05:d=1.35:curve=exp,volume=1.6[a1];[2:a]highpass=f=2600,lowpass=f=8000,agate=threshold=0.42:ratio=9:attack=0.1:release=6,afade=t=in:st=0.25:d=0.2,afade=t=out:st=0.6:d=0.9,volume=0.16[a2];[a0][a1][a2]amix=inputs=3:duration=longest:normalize=0,alimiter=limit=0.9"],
  // A cistern emptying into a bowl, the gulp as air breaks the suction, a pail thrown in, and a thin stream.
  toilet_flush: ["-f", "lavfi", "-i", "anoisesrc=d=3.4:c=pink:a=0.8:s=83", "-f", "lavfi", "-i", "anoisesrc=d=3.4:c=brown:a=0.9:s=89", "-filter_complex", "[0:a]highpass=f=350,lowpass=f=4200,tremolo=f=9:d=0.25,afade=t=in:d=0.25,afade=t=out:st=1.5:d=1.9,volume=0.75[a0];[1:a]highpass=f=95,lowpass=f=700,tremolo=f=5:d=0.45,afade=t=in:d=0.35,afade=t=out:st=1.8:d=1.6,volume=1.3[a1];[a0][a1]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.85"],
  toilet_gulp: ["-f", "lavfi", "-i", "aevalsrc='0.6*sin(2*PI*(150*t+26*sin(2*PI*6.5*t)))*pow(abs(sin(PI*6.5*t)),3)':d=1.3:s=48000", "-f", "lavfi", "-i", "anoisesrc=d=1.3:c=pink:a=0.7:s=97", "-filter_complex", "[0:a]highpass=f=95,afade=t=in:d=0.04,afade=t=out:st=0.6:d=0.7[a0];[1:a]highpass=f=300,lowpass=f=1500,tremolo=f=6.5:d=0.9,afade=t=in:d=0.05,afade=t=out:st=0.5:d=0.8,volume=0.5[a1];[a0][a1]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.9"],
  water_pour: ["-f", "lavfi", "-i", "anoisesrc=d=1.9:c=pink:a=0.9:s=101", "-af", "highpass=f=220,lowpass=f=3600,tremolo=f=12:d=0.4,afade=t=in:d=0.12,afade=t=out:st=0.9:d=1.0,volume=0.9"],
  water_trickle: ["-f", "lavfi", "-i", "anoisesrc=d=2.6:c=white:a=0.4:s=103", "-af", "highpass=f=1300,lowpass=f=5200,tremolo=f=17:d=0.7,afade=t=in:d=0.25,afade=t=out:st=1.6:d=1.0,volume=0.35"],
  quill_scratch: ["-f", "lavfi", "-i", "anoisesrc=d=0.6:c=white:a=0.4:s=53", "-af", "bandpass=f=4200:width_type=q:w=1.2,tremolo=f=11:d=0.8,afade=t=in:d=0.03,afade=t=out:st=0.45:d=0.15,volume=0.45"],
};

const WHIP_CAMERAS = new Set([
  "whip-pan", "whip-pan-right", "reaction-whip", "fly-in-arrive", "window-push-through", "portal-push-through", "projectile-track", "whip_pan", "whip_swoop", "sky_vault",
]);
const ZOOM_PUNCH_CAMERAS = new Set([
  "snap-zoom", "crash-zoom", "zoom-out-shock", "zoom_punch",
]);
const ZOOM_SWISH_CAMERAS = new Set([
  "dolly-in", "dolly-out", "close-up-push", "low-angle-push", "arc-push", "dutch-push",
  "pull-back-reveal", "macro-prop-orbit", "prop-ecu", "push_in", "pull_out",
  "whip-push-in", "whip-pull-out",
]);
const GLIDE_CAMERAS = new Set([
  "orbit-left", "orbit-right", "orbit-around", "orbit-reveal", "fly-over",
  "drone-pull-away", "drone-orbit", "drone-glide", "drone-reveal", "aerial-dive", "object-dive",
  "crane-up", "crane-down", "pedestal-up", "spiral-crane",
  "tilt-up-reveal", "tilt-down-reveal", "abyss-tilt-down",
  "pan-left", "pan-right", "side-track", "ground-skim", "follow-actor", "chase-actor", "front-follow", "orbit-follow", "focus-shift", "sky-climb-follow",
]);
const IMPACT_CAMERAS = new Set(["impact-shake", "shake"]);
const RISER_CAMERAS = new Set(["dolly-zoom"]);

/**
 * Selects the most appropriate SFX for a 3D or 2D camera movement.
 * Returns `null` for static/framing-only shots so they don't add unwanted noise.
 */
export function sfxForCameraMove(camera: string | undefined): ExtendedSfxName | null {
  if (!camera) return null;
  if (WHIP_CAMERAS.has(camera)) return "whip_whoosh";
  if (ZOOM_PUNCH_CAMERAS.has(camera)) return "zoom_punch";
  if (IMPACT_CAMERAS.has(camera)) return "impact";
  if (RISER_CAMERAS.has(camera)) return "riser";
  if (ZOOM_SWISH_CAMERAS.has(camera)) return "zoom_swish";
  if (GLIDE_CAMERAS.has(camera)) return "glide_whoosh";
  return null;
}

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
