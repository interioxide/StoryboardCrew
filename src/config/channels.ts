import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { z } from "zod";
import { type PronunciationMap, loadPronunciationMap } from "../tts/pronunciation.js";
import { FINISHES, type VideoFinish } from "../../remotion/lib/finish.js";
import { CHARACTER_STYLES, type CharacterStyle } from "../../remotion/lib/people/settings.js";
import { CAMERA_STYLES, type CameraStyle } from "../../remotion/lib/world/places.js";
import { CHANNEL_ID_RE, LOOKS, type VideoFormat, type VideoLook } from "../script/scriptJson.js";
import { type ChannelConfig, VOICE_ENGINES, type Voice, loadChannel } from "./channel.js";
import { ConfigError } from "./errors.js";
import { readJsonWith } from "./readJson.js";
import { type StyleBible, loadStyleBible } from "./styleBible.js";

export { CHANNEL_ID_RE };
export const CHANNELS_DIR = "channels";
export const VIDEOS_DIR = "videos";

/** The channel folder a video sits in: videos/<channel>/<slug>/ → <channel>. Undefined for any other layout. */
export function folderChannel(videoDir: string): string | undefined {
  const parent = dirname(resolve(videoDir));
  if (basename(dirname(parent)) !== VIDEOS_DIR) return undefined;
  const id = basename(parent);
  return CHANNEL_ID_RE.test(id) ? id : undefined;
}

export type ChannelBundle = {
  id: string;
  dir: string;
  channel: ChannelConfig;
  styleBible: StyleBible;
  pronunciation: PronunciationMap;
  logoPath: string | null;
};

const IndexSchema = z.object({ default: z.string().regex(CHANNEL_ID_RE) });

/** Sorted ids of folders under `root` that hold a channel.json. */
export function listChannelIds(root = CHANNELS_DIR): string[] {
  if (!existsSync(root)) return [];
  return readdirSync(root, { withFileTypes: true })
    .filter(d => d.isDirectory() && CHANNEL_ID_RE.test(d.name) && existsSync(join(root, d.name, "channel.json")))
    .map(d => d.name)
    .sort();
}

/** The default channel from `<root>/index.json`. */
export function defaultChannelId(root = CHANNELS_DIR): string {
  const indexPath = join(root, "index.json");
  const id = readJsonWith(indexPath, IndexSchema).default;
  if (!listChannelIds(root).includes(id))
    throw new ConfigError(`${indexPath}: default channel "${id}" has no folder ${join(root, id)} with a channel.json`);
  return id;
}

/** The `Channel: <id>` line of a brief.md, if any. A Channel line that isn't a bare id throws (never a silent default). */
export function readBriefChannel(briefMd: string | undefined): string | undefined {
  const raw = briefMd?.match(/^[*_]*Channel\b[*_]*:?[*_]*[ \t]*(.*)$/im)?.[1]?.trim();
  if (raw === undefined) return undefined;
  if (!CHANNEL_ID_RE.test(raw)) throw new ConfigError(`brief.md: Channel: "${raw}" is not a channel id (use e.g. "Channel: wizzy-tl")`);
  return raw;
}

function scriptJsonChannel(videoDir: string): string | undefined {
  const p = join(videoDir, "script.json");
  if (!existsSync(p)) return undefined;
  try {
    const ch = (JSON.parse(readFileSync(p, "utf8")) as { channel?: unknown }).channel;
    return typeof ch === "string" ? ch : undefined;
  } catch {
    return undefined; // malformed script.json is reported by validate itself
  }
}

/** The brief.md Channel: line of a video dir, if any. */
export function briefChannel(videoDir: string): string | undefined {
  const p = join(videoDir, "brief.md");
  return existsSync(p) ? readBriefChannel(readFileSync(p, "utf8")) : undefined;
}

/** The brief.md Format: line of a video dir: "16:9" → landscape-16x9, "9:16" → short-9x16, absent → undefined. */
export function readBriefFormat(briefMd: string | undefined): VideoFormat | undefined {
  const raw = briefMd?.match(/^[*_]*Format\b[*_]*:?[*_]*[ \t]*(.*)$/im)?.[1]?.trim();
  if (raw === undefined) return undefined;
  if (raw === "16:9") return "landscape-16x9";
  if (raw === "9:16") return "short-9x16";
  throw new ConfigError(`brief.md: Format: "${raw}" is not a format (use "Format: 16:9" or "Format: 9:16")`);
}

export function briefFormat(videoDir: string): VideoFormat | undefined {
  const p = join(videoDir, "brief.md");
  return existsSync(p) ? readBriefFormat(readFileSync(p, "utf8")) : undefined;
}

/** The brief.md `Look:` line, absent → undefined (a video made before looks were recorded). */
export function readBriefLook(briefMd: string | undefined): VideoLook | undefined {
  const raw = briefMd?.match(/^[*_]*Look\b[*_]*:?[*_]*[ \t]*(.*)$/im)?.[1]?.trim().toLowerCase();
  if (raw === undefined) return undefined;
  if ((LOOKS as readonly string[]).includes(raw)) return raw as VideoLook;
  throw new ConfigError(`brief.md: Look: "${raw}" is not a look (use "Look: realistic" or "Look: illustrated")`);
}

export function briefLook(videoDir: string): VideoLook | undefined {
  const p = join(videoDir, "brief.md");
  return existsSync(p) ? readBriefLook(readFileSync(p, "utf8")) : undefined;
}

/** The brief.md `Finish:` line, absent → undefined (a video made before finishes were recorded, or an illustrated one). */
export function readBriefFinish(briefMd: string | undefined): VideoFinish | undefined {
  const raw = briefMd?.match(/^[*_]*Finish\b[*_]*:?[*_]*[ \t]*(.*)$/im)?.[1]?.trim().toLowerCase();
  if (raw === undefined) return undefined;
  if ((FINISHES as readonly string[]).includes(raw)) return raw as VideoFinish;
  throw new ConfigError(`brief.md: Finish: "${raw}" is not a finish (use "Finish: cinematic" or "Finish: standard")`);
}

/** The brief.md `Characters:` line, absent → undefined (a video made before the choice was recorded, drawn with 2D people). */
export function readBriefCharacters(briefMd: string | undefined): CharacterStyle | undefined {
  const raw = briefMd?.match(/^[*_]*Characters\b[*_]*:[*_]*[ \t]*(.*)$/im)?.[1]?.trim().toLowerCase();
  if (raw === undefined) return undefined;
  if ((CHARACTER_STYLES as readonly string[]).includes(raw)) return raw as CharacterStyle;
  throw new ConfigError(`brief.md: Characters: "${raw}" is not a character style (use "Characters: 3d" or "Characters: 2d")`);
}

export function briefCharacters(videoDir: string): CharacterStyle | undefined {
  const p = join(videoDir, "brief.md");
  return existsSync(p) ? readBriefCharacters(readFileSync(p, "utf8")) : undefined;
}

export function briefFinish(videoDir: string): VideoFinish | undefined {
  const p = join(videoDir, "brief.md");
  return existsSync(p) ? readBriefFinish(readFileSync(p, "utf8")) : undefined;
}

/** The brief.md `Camera:` line, absent → undefined (a video made before the choice existed). */
export function readBriefCamera(briefMd: string | undefined): CameraStyle | undefined {
  const raw = briefMd?.match(/^[*_]*Camera\b[*_]*:?[*_]*[ \t]*(.*)$/im)?.[1]?.trim().toLowerCase();
  if (!raw) return undefined;
  if ((CAMERA_STYLES as readonly string[]).includes(raw)) return raw as CameraStyle;
  throw new ConfigError(`brief.md: Camera: "${raw}" is not a camera style (use ${CAMERA_STYLES.join(", ")})`);
}

/** How a one-take is made: one place that changes ("world", also when nothing is said) or a flight through ordinary places. */
export const SHOT_KINDS = ["world", "places"] as const;
export type ShotKind = (typeof SHOT_KINDS)[number];
export function readBriefShot(briefMd: string | undefined): ShotKind {
  const raw = briefMd?.match(/^[*_]*Shot\b[*_]*:?[*_]*[ \t]*(.*)$/im)?.[1]?.trim().toLowerCase();
  if (!raw) return "world";
  if ((SHOT_KINDS as readonly string[]).includes(raw)) return raw as ShotKind;
  throw new ConfigError(`brief.md: Shot: "${raw}" is not a kind of one-take (use ${SHOT_KINDS.join(", ")})`);
}
export function briefShot(videoDir: string): ShotKind {
  const p = join(videoDir, "brief.md");
  return readBriefShot(existsSync(p) ? readFileSync(p, "utf8") : undefined);
}

export function briefCamera(videoDir: string): CameraStyle | undefined {
  const p = join(videoDir, "brief.md");
  return existsSync(p) ? readBriefCamera(readFileSync(p, "utf8")) : undefined;
}

/** A video's channel: script.json `channel` → brief.md `Channel:` → its videos/<channel>/ folder → default. A named but missing channel throws. */
export function resolveChannelId(videoDir?: string, root = CHANNELS_DIR): string {
  const named = videoDir ? (scriptJsonChannel(videoDir) ?? briefChannel(videoDir) ?? folderChannel(videoDir)) : undefined;
  if (named === undefined) return defaultChannelId(root);
  if (!listChannelIds(root).includes(named))
    throw new ConfigError(
      `channel "${named}" not found (channels: ${listChannelIds(root).join(", ")}). If it was removed, switch this video to another channel: move its folder to videos/<channel>/, set Channel: in brief.md and "channel" in script.json (and its "voice").`,
    );
  return named;
}

export function assertChannelExists(id: string, root = CHANNELS_DIR): void {
  const ids = listChannelIds(root);
  if (!ids.includes(id)) throw new ConfigError(`channel "${id}" not found (channels: ${ids.join(", ")})`);
}

/** Loads and validates every file of one channel. Optional: logo.png, pronunciation.yaml. */
export function loadChannelBundle(id: string, root = CHANNELS_DIR): ChannelBundle {
  assertChannelExists(id, root);
  const dir = join(root, id);
  const logo = join(dir, "logo.png");
  return {
    id,
    dir,
    channel: loadChannel(join(dir, "channel.json")),
    styleBible: loadStyleBible(join(dir, "style_bible.yaml")),
    pronunciation: loadPronunciationMap(join(dir, "pronunciation.yaml")),
    logoPath: existsSync(logo) ? resolve(logo) : null,
  };
}

export type BriefVoice = { engine: Voice["engine"]; id: string; speed?: number };

/** The `Voice: <engine>:<id>[@<speed>]` line of a brief.md, if any. A Voice line that doesn't parse throws. */
export function readBriefVoice(briefMd: string | undefined): BriefVoice | undefined {
  const raw = briefMd?.match(/^[*_]*Voice\b[*_]*:?[*_]*[ \t]*(.*)$/im)?.[1]?.trim();
  if (raw === undefined) return undefined;
  const m = raw.match(/^([a-z-]+):([A-Za-z0-9_.-]+)(?:@(\d+(?:\.\d+)?))?$/);
  if (!m || !(VOICE_ENGINES as readonly string[]).includes(m[1]!))
    throw new ConfigError(`brief.md: Voice: "${raw}" must look like <engine>:<id>[@<speed>] with engine ${VOICE_ENGINES.join(" | ")} (e.g. "Voice: edge-tts:fil-PH-BlessicaNeural@1.0")`);
  const speed = m[3] !== undefined ? Number(m[3]) : undefined;
  if (speed !== undefined && !(speed > 0)) throw new ConfigError(`brief.md: Voice: speed must be > 0 ("${raw}")`);
  return { engine: m[1] as Voice["engine"], id: m[2]!, ...(speed !== undefined ? { speed } : {}) };
}

/** The voice a brief picks: a known voice (default or voiceOptions) keeps its settings; speed in the brief wins; else speed 1.0. */
export function pickVoice(channel: ChannelConfig, picked: BriefVoice | undefined): Voice {
  if (!picked) return channel.voice;
  const known = [channel.voice, ...channel.voiceOptions].find(v => v.engine === picked.engine && v.id === picked.id);
  return { ...(known ?? { engine: picked.engine, id: picked.id, speed: 1 }), ...(picked.speed !== undefined ? { speed: picked.speed } : {}) };
}

/** A video's channel bundle with that video's voice applied (brief.md `Voice:` line, else the channel default). */
export function loadVideoChannel(videoDir?: string, root = CHANNELS_DIR): ChannelBundle {
  const b = loadChannelBundle(resolveChannelId(videoDir, root), root);
  const brief = videoDir && existsSync(join(videoDir, "brief.md")) ? readFileSync(join(videoDir, "brief.md"), "utf8") : undefined;
  return { ...b, channel: { ...b.channel, voice: pickVoice(b.channel, readBriefVoice(brief)) } };
}
