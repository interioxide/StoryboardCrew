import { createHash } from "node:crypto";

const AUDIO = /\.(mp3|wav|m4a)$/i;

/** The music track for a video: the pinned pick if it still exists, else a stable pick by slug, else null. */
export function pickMusic(files: string[], slug: string, pinned: string | null): string | null {
  const tracks = files.filter(f => AUDIO.test(f) && !f.startsWith(".")).sort();
  if (tracks.length === 0) return null;
  if (pinned && tracks.includes(pinned)) return pinned;
  const h = parseInt(createHash("sha1").update(slug).digest("hex").slice(0, 8), 16);
  return tracks[h % tracks.length]!;
}
