import type { VideoFormat } from "../script/scriptJson.js";

/** The only place frame sizes and the rate are defined. */
export const FORMATS: Record<VideoFormat, { width: number; height: number }> = {
  "short-9x16": { width: 1080, height: 1920 },
  "landscape-16x9": { width: 1920, height: 1080 },
};
export function frameFor(f: VideoFormat): { width: number; height: number; fps: 30 } {
  return { ...FORMATS[f], fps: 30 };
}
export const FORMAT = frameFor("short-9x16");
export const MAX_FRAMES = 60 * FORMAT.fps;
/** The plan fits to 59.5 s so the encoded audio (AAC adds a few ms) can't push the file over 60 s. */
export const FIT_FRAMES = MAX_FRAMES - FORMAT.fps / 2;
