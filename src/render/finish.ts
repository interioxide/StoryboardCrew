import type { ScriptJson } from "../script/scriptJson.js";
import { FORMAT } from "./format.js";
import { ffmpeg, tool, type Run } from "./ffmpeg.js";

export type Probe = { durationSeconds: number; width: number; height: number; videoStreams: number; audioStreams: number };

/** Normalize loudness to −14 LUFS / −1 dBTP; the video stream is copied untouched. */
export const loudnorm = (run: Run, inMp4: string, outMp4: string, videoSeconds: number) =>
  ffmpeg(run, ["-i", inMp4, "-c:v", "copy", "-af", "loudnorm=I=-14:TP=-1:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "192k",
    "-t", videoSeconds.toFixed(3), "-movflags", "+faststart"], outMp4);

export async function probe(run: Run, mp4: string): Promise<Probe> {
  const r = await tool(run, "ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", mp4]);
  const j = JSON.parse(r.stdout ?? "{}") as { streams?: { codec_type?: string; width?: number; height?: number }[]; format?: { duration?: string } };
  const streams = j.streams ?? [];
  const video = streams.filter(s => s.codec_type === "video");
  return {
    durationSeconds: Number(j.format?.duration ?? NaN),
    width: video[0]?.width ?? 0,
    height: video[0]?.height ?? 0,
    videoStreams: video.length,
    audioStreams: streams.filter(s => s.codec_type === "audio").length,
  };
}

export function checkOutput(p: Probe): string[] {
  const errs: string[] = [];
  if (!(p.durationSeconds <= 60)) errs.push(`video is ${p.durationSeconds.toFixed(1)} s; over the 60 s Shorts limit`);
  if (p.videoStreams !== 1) errs.push(`expected 1 video stream, found ${p.videoStreams}`);
  if (p.audioStreams !== 1) errs.push(`expected 1 audio stream, found ${p.audioStreams}`);
  if (p.width !== FORMAT.width || p.height !== FORMAT.height)
    errs.push(`video is ${p.width}×${p.height}; expected ${FORMAT.width}×${FORMAT.height}`);
  return errs;
}

export function uploadText(m: ScriptJson["metadata"]): string {
  return `TITLE\n${m.title}\n\nDESCRIPTION\n${m.description}\n\nHASHTAGS\n${m.hashtags.join(" ")}\n`;
}
