import type { ScriptJson } from "../script/scriptJson.js";
import { FORMAT } from "./format.js";
import { ffmpeg, tool, type Run } from "./ffmpeg.js";

export type Probe = { durationSeconds: number; width: number; height: number; videoStreams: number; audioStreams: number; fps?: number; videoCodec?: string; audioSampleRate?: number };

export type LoudnessStats = {
  integratedLufs: number;
  truePeakDbtp: number;
  lra: number;
  threshold: number;
  offset: number;
};

/** AAC encoding can lift true peaks by a few tenths of a dB, so peaks are limited this far below the target. */
export const TP_ENCODER_HEADROOM_DB = 0.5;

/** Normalize loudness to −14 LUFS / −1 dBTP; the video stream is copied untouched. */
export const loudnorm = (run: Run, inMp4: string, outMp4: string, videoSeconds: number, targetLufs = -14, targetTp = -1, sampleRate = 48000) =>
  ffmpeg(run, ["-i", inMp4, "-c:v", "copy", "-af", `loudnorm=I=${targetLufs}:TP=${targetTp - TP_ENCODER_HEADROOM_DB}:LRA=11`, "-ar", String(sampleRate), "-c:a", "aac", "-b:a", "192k",
    "-t", videoSeconds.toFixed(3), "-movflags", "+faststart"], outMp4);

/** Parses FFmpeg loudnorm JSON block from stderr. */
export function parseLoudnormJson(stderr: string): LoudnessStats | null {
  const m = stderr.match(/\{\s*"input_i"\s*:[\s\S]*?\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]) as Record<string, string>;
    const integratedLufs = Number(j.input_i);
    const truePeakDbtp = Number(j.input_tp);
    const lra = Number(j.input_lra);
    const threshold = Number(j.input_thresh);
    const offset = Number(j.target_offset);
    if (![integratedLufs, truePeakDbtp, lra, threshold, offset].every(Number.isFinite)) return null;
    return { integratedLufs, truePeakDbtp, lra, threshold, offset };
  } catch {
    return null;
  }
}

/** Measures integrated LUFS and true peak dBTP via FFmpeg loudnorm analysis pass. */
export async function measureLoudness(run: Run, mediaPath: string, targetLufs = -14, targetTp = -1): Promise<LoudnessStats | null> {
  const r = await tool(run, "ffmpeg", [
    "-i", mediaPath, "-vn", "-af", `loudnorm=I=${targetLufs}:TP=${targetTp}:LRA=11:print_format=json`, "-f", "null", "-",
  ]);
  return parseLoudnormJson(r.stderr);
}

/** Two-pass FFmpeg loudnorm mastering (exact linear gain when pass 1 succeeds, safe fallback otherwise). */
export async function twoPassLoudnorm(
  run: Run,
  inMp4: string,
  outMp4: string,
  videoSeconds: number,
  opts: { targetLufs?: number; targetTp?: number; sampleRate?: number; audioBitrateKbps?: number } = {},
) {
  const targetLufs = opts.targetLufs ?? -14;
  const targetTp = (opts.targetTp ?? -1) - TP_ENCODER_HEADROOM_DB;
  const sampleRate = opts.sampleRate ?? 48000;
  const bitrate = `${opts.audioBitrateKbps ?? 192}k`;

  const stats = await measureLoudness(run, inMp4, targetLufs, targetTp);
  const filter = stats
    ? `loudnorm=I=${targetLufs}:TP=${targetTp}:LRA=11:measured_I=${stats.integratedLufs}:measured_TP=${stats.truePeakDbtp}:measured_LRA=${stats.lra}:measured_thresh=${stats.threshold}:offset=${stats.offset}:linear=true`
    : `loudnorm=I=${targetLufs}:TP=${targetTp}:LRA=11`;

  return ffmpeg(
    run,
    ["-i", inMp4, "-c:v", "copy", "-af", filter, "-ar", String(sampleRate), "-c:a", "aac", "-b:a", bitrate, "-t", videoSeconds.toFixed(3), "-movflags", "+faststart"],
    outMp4,
  );
}

/** Detects internal silence gaps exceeding `minDurationS` via FFmpeg silencedetect. */
export async function detectSilenceGaps(run: Run, mediaPath: string, minDurationS = 0.35): Promise<{ start: number; end: number; duration: number }[]> {
  const r = await tool(run, "ffmpeg", [
    "-i", mediaPath, "-vn", "-af", `silencedetect=noise=-45dB:d=${minDurationS.toFixed(2)}`, "-f", "null", "-",
  ]);
  const gaps: { start: number; end: number; duration: number }[] = [];
  let curStart: number | null = null;
  for (const line of r.stderr.split("\n")) {
    const ms = line.match(/silence_start:\s*([0-9.]+)/);
    if (ms) curStart = Number(ms[1]);
    const me = line.match(/silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)/);
    if (me) {
      const end = Number(me[1]);
      const duration = Number(me[2]);
      gaps.push({ start: curStart ?? Math.max(0, end - duration), end, duration });
      curStart = null;
    }
  }
  return gaps;
}

/**
 * Frozen-picture ranges (seconds): stretches of at least `minDurationS` where the downscaled picture does not change.
 * Downscaling first ignores film grain, so only a still camera and still subjects count as frozen.
 */
export async function detectFrozenRanges(run: Run, mp4: string, minDurationS = 0.2): Promise<{ start: number; end: number; duration: number }[]> {
  const r = await tool(run, "ffmpeg", [
    "-v", "info", "-i", mp4, "-an", "-vf", `scale=72:128,freezedetect=n=-50dB:d=${minDurationS.toFixed(2)}`, "-f", "null", "-",
  ]);
  return parseFreezeDetect(r.stderr);
}

/** Parses ffmpeg freezedetect log lines into ranges. */
export function parseFreezeDetect(stderr: string): { start: number; end: number; duration: number }[] {
  const out: { start: number; end: number; duration: number }[] = [];
  let start: number | null = null;
  for (const line of stderr.split("\n")) {
    const ms = line.match(/freeze_start:\s*([0-9.]+)/);
    if (ms) start = Number(ms[1]);
    const md = line.match(/freeze_duration:\s*([0-9.]+)/);
    const me = line.match(/freeze_end:\s*([0-9.]+)/);
    if (md && start !== null) {
      const duration = Number(md[1]);
      out.push({ start, end: start + duration, duration });
      start = null;
    } else if (me && start !== null) {
      const end = Number(me[1]);
      out.push({ start, end, duration: end - start });
      start = null;
    }
  }
  return out;
}

/** Share (0..100) of the video that is frozen, ignoring frozen time inside `excluded` ranges (e.g. the outro card). */
export function frozenPct(ranges: { start: number; end: number }[], durationS: number, excluded: [number, number][] = []): number {
  if (durationS <= 0) return 0;
  let total = 0;
  for (const r of ranges) {
    let d = r.end - r.start;
    for (const [a, b] of excluded) d -= Math.max(0, Math.min(r.end, b) - Math.max(r.start, a));
    total += Math.max(0, d);
  }
  const counted = durationS - excluded.reduce((s, [a, b]) => s + Math.max(0, b - a), 0);
  return counted <= 0 ? 0 : (total / counted) * 100;
}

export async function probe(run: Run, mp4: string): Promise<Probe> {
  const r = await tool(run, "ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", mp4]);
  const j = JSON.parse(r.stdout ?? "{}") as {
    streams?: { codec_type?: string; codec_name?: string; width?: number; height?: number; r_frame_rate?: string; sample_rate?: string }[];
    format?: { duration?: string };
  };
  const streams = j.streams ?? [];
  const video = streams.filter(s => s.codec_type === "video");
  const audio = streams.filter(s => s.codec_type === "audio");
  const fpsStr = video[0]?.r_frame_rate;
  let fps: number | undefined;
  if (fpsStr && fpsStr.includes("/")) {
    const [num, den] = fpsStr.split("/").map(Number);
    if (num && den) fps = Math.round((num / den) * 100) / 100;
  }
  return {
    durationSeconds: Number(j.format?.duration ?? NaN),
    width: video[0]?.width ?? 0,
    height: video[0]?.height ?? 0,
    videoStreams: video.length,
    audioStreams: audio.length,
    ...(fps !== undefined ? { fps } : {}),
    ...(video[0]?.codec_name ? { videoCodec: video[0].codec_name } : {}),
    ...(audio[0]?.sample_rate ? { audioSampleRate: Number(audio[0].sample_rate) } : {}),
  };
}

export function checkOutput(p: Probe, maxSeconds = 60, expected?: { width: number; height: number }): string[] {
  const errs: string[] = [];
  const expW = expected?.width ?? FORMAT.width;
  const expH = expected?.height ?? FORMAT.height;
  const label = maxSeconds === 60 ? "60 s Shorts limit" : `${maxSeconds} s limit`;
  if (!(p.durationSeconds <= maxSeconds)) errs.push(`video is ${p.durationSeconds.toFixed(1)} s; over the ${label}`);
  if (p.videoStreams !== 1) errs.push(`expected 1 video stream, found ${p.videoStreams}`);
  if (p.audioStreams !== 1) errs.push(`expected 1 audio stream, found ${p.audioStreams}`);
  if (p.width !== expW || p.height !== expH)
    errs.push(`video is ${p.width}×${p.height}; expected ${expW}×${expH}`);
  return errs;
}

/** Title-cases a raw topic while preserving existing uppercase acronyms (e.g. "why GTA VI took 13 years" -> "Why GTA VI Took 13 Years"). */
export function formatTopicTitle(topic: string): string {
  return topic
    .trim()
    .split(/\s+/)
    .map(w => (/^[A-Z0-9]+$/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

/** YouTube needs ≥ 3 timestamps, the first at 0:00, each chapter ≥ 10 s. */
const MIN_CHAPTERS = 3;
const MIN_CHAPTER_S = 10;

const stamp = (sec: number) => {
  const t = Math.floor(sec);
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  const ss = String(s).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};

/**
 * Chapter timestamps for a long-form description, from scenes that open a chapter ("chapter" in script.json).
 * The opening (0:00) is named `introTitle`. Returns "" when YouTube would not accept the list.
 */
export function chaptersBlock(scenes: { startFrame: number; chapter?: string }[], fps: number, introTitle: string, totalFrames: number): string {
  const marks = [{ at: 0, title: introTitle.trim() }];
  for (const s of scenes) if (s.chapter && s.startFrame > 0) marks.push({ at: s.startFrame / fps, title: s.chapter.trim() });
  if (marks.length < MIN_CHAPTERS || !marks[0]!.title) return "";
  const ends = [...marks.slice(1).map(m => m.at), totalFrames / fps];
  if (marks.some((m, i) => ends[i]! - m.at < MIN_CHAPTER_S)) return "";
  return marks.map(m => `${stamp(m.at)} ${m.title}`).join("\n");
}

export function uploadText(m: ScriptJson["metadata"], attributionBlock = "", topic?: string, chapters = ""): string {
  const title = topic?.trim() ? formatTopicTitle(topic) : m.title;
  const base = chapters && !/^0:00 /m.test(m.description) ? `${m.description}\n\n${chapters}` : m.description;
  const desc = attributionBlock && !base.includes("Attributions:")
    ? `${base}\n\n${attributionBlock}`
    : base;
  return `TITLE\n${title}\n\nDESCRIPTION\n${desc}\n\nHASHTAGS\n${m.hashtags.join(" ")}\n`;
}
