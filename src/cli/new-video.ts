import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { slugify, uniqueSlug } from "../video/slug.js";
import { assertChannelExists, defaultChannelId, loadChannelBundle, readBriefVoice, VIDEOS_DIR } from "../config/channels.js";
import { LOOKS, type VideoLook } from "../script/scriptJson.js";
import { FINISHES, type VideoFinish } from "../../remotion/lib/finish.js";
import { CHARACTER_STYLES, type CharacterStyle } from "../../remotion/lib/people/settings.js";
import { CAMERA_STYLES, PLACES, readyPlaces, type CameraStyle, type PlaceInfo } from "../../remotion/lib/world/places.js";
import { STRUCTURES, type Structure } from "../script/checks.js";

/** root: where videos/ is created · channelsRoot: the channels folder (default channels/). The video goes in videos/<channel>/<slug>/. */
export type NewVideoDeps = { root: string; today: string; log: (s: string) => void; err: (s: string) => void; channelsRoot?: string; /** Places for one-take videos (default: the real list). */ places?: Record<string, PlaceInfo> };

export function main(argv: string[], deps: NewVideoDeps): number {
  let duration: number | undefined;
  let channel: string | undefined;
  let voice: string | undefined;
  let format: "9:16" | "16:9" = "9:16";
  let mode: "documentary" | "fiction" = "documentary";
  let structure: Structure | undefined;
  let photoHeads = false;
  let look: VideoLook | undefined;
  let finish: VideoFinish | undefined;
  let camera: CameraStyle | undefined;
  let characters: CharacterStyle | undefined;
  const topicArgs: string[] = [];
  const parseDur = (raw: string | undefined): number | null => {
    if (!raw) return null;
    const n = Number(raw.replace(/s$/i, ""));
    return Number.isInteger(n) && n >= 10 && n <= 3600 ? n : null;
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === "--duration") {
      const n = parseDur(argv[++i]);
      if (n === null) {
        deps.err('Usage: npm run new-video -- "<topic>" [--format 9:16|16:9] [--duration <seconds>]  (--duration must be an integer 10–3600)');
        return 1;
      }
      duration = n;
    } else if (a.startsWith("--duration=")) {
      const n = parseDur(a.slice(11));
      if (n === null) {
        deps.err('Usage: npm run new-video -- "<topic>" [--format 9:16|16:9] [--duration <seconds>]  (--duration must be an integer 10–3600)');
        return 1;
      }
      duration = n;
    } else if (a === "--voice" || a.startsWith("--voice=")) {
      const v = a === "--voice" ? argv[++i] : a.slice(8);
      try {
        if (!v) throw new Error('Usage: npm run new-video -- "<topic>" --voice <engine>:<id>[@<speed>]');
        readBriefVoice(`Voice: ${v}`);
      } catch (e) {
        deps.err((e as Error).message);
        return 1;
      }
      voice = v;
    } else if (a === "--format" || a.startsWith("--format=")) {
      const v = a === "--format" ? argv[++i] : a.slice(9);
      if (v !== "9:16" && v !== "16:9") {
        deps.err('Usage: npm run new-video -- "<topic>" [--format 9:16|16:9]  (--format must be 9:16 or 16:9)');
        return 1;
      }
      format = v;
    } else if (a === "--look" || a.startsWith("--look=")) {
      const v = a === "--look" ? argv[++i] : a.slice(7);
      if (!v || !(LOOKS as readonly string[]).includes(v)) {
        deps.err(`Usage: npm run new-video -- "<topic>" [--look ${LOOKS.join("|")}]`);
        return 1;
      }
      look = v as VideoLook;
    } else if (a === "--finish" || a.startsWith("--finish=")) {
      const v = a === "--finish" ? argv[++i] : a.slice(9);
      if (!v || !(FINISHES as readonly string[]).includes(v)) {
        deps.err(`Usage: npm run new-video -- "<topic>" [--finish ${FINISHES.join("|")}]`);
        return 1;
      }
      finish = v as VideoFinish;
    } else if (a === "--characters" || a.startsWith("--characters=")) {
      const v = (a === "--characters" ? argv[++i] : a.slice(13))?.toLowerCase();
      if (!v || !(CHARACTER_STYLES as readonly string[]).includes(v)) {
        deps.err(`Usage: npm run new-video -- "<topic>" [--characters ${CHARACTER_STYLES.join("|")}]`);
        return 1;
      }
      characters = v as CharacterStyle;
    } else if (a === "--structure" || a.startsWith("--structure=")) {
      const v = (a === "--structure" ? argv[++i] : a.slice(12))?.toLowerCase();
      if (!v || !(STRUCTURES as readonly string[]).includes(v)) {
        deps.err(`Usage: npm run new-video -- "<topic>" [--structure ${STRUCTURES.join("|")}]`);
        return 1;
      }
      structure = v as Structure;
    } else if (a === "--camera" || a.startsWith("--camera=")) {
      const v = (a === "--camera" ? argv[++i] : a.slice(9))?.toLowerCase();
      if (!v || !(CAMERA_STYLES as readonly string[]).includes(v)) {
        deps.err(`Usage: npm run new-video -- "<topic>" [--camera ${CAMERA_STYLES.join("|")}]`);
        return 1;
      }
      camera = v as CameraStyle;
    } else if (a === "--fiction") {
      mode = "fiction";
    } else if (a === "--photo-heads") {
      photoHeads = true;
    } else if (a === "--mode" || a.startsWith("--mode=")) {
      const v = a === "--mode" ? argv[++i] : a.slice(7);
      if (v !== "documentary" && v !== "fiction") {
        deps.err('Usage: npm run new-video -- "<topic>" [--fiction]  (--mode must be documentary or fiction)');
        return 1;
      }
      mode = v;
    } else if (a === "--channel" || a.startsWith("--channel=")) {
      const id = a === "--channel" ? argv[++i] : a.slice(10);
      try {
        if (!id) throw new Error('Usage: npm run new-video -- "<topic>" --channel <id>');
        assertChannelExists(id, deps.channelsRoot);
      } catch (e) {
        deps.err((e as Error).message);
        return 1;
      }
      channel = id;
    } else {
      topicArgs.push(a);
    }
  }
  const topic = topicArgs.join(" ").trim();
  const base = slugify(topic);
  if (!topic || !base) {
    deps.err('Usage: npm run new-video -- "<topic>" [--format 9:16|16:9] [--duration <seconds>]  (topic must contain letters or numbers)');
    return 1;
  }
  if (camera && camera !== "scenes") {
    const why = format === "16:9" ? "one-take videos are vertical only; use --format 9:16 or --camera scenes" : readyPlaces(deps.places ?? PLACES).length === 0 ? "no place is ready for one-take videos yet; use --camera scenes" : undefined;
    if (why) { deps.err(`--camera ${camera}: ${why}`); return 1; }
  }
  let ch: string;
  try {
    ch = channel ?? defaultChannelId(deps.channelsRoot);
  } catch (e) {
    deps.err((e as Error).message);
    return 1;
  }
  try {
    const flags = loadChannelBundle(ch, deps.channelsRoot).styleBible.render_flags;
    look ??= flags.look;
    if (finish === "cinematic" && look !== "realistic") { deps.err("--finish cinematic needs the realistic look; leave it out or use --look realistic"); return 1; }
    finish ??= flags.finish;
    const oneTake = camera !== undefined && camera !== "scenes", heads = photoHeads && mode !== "fiction";
    if (characters === "3d" && look !== "realistic") { deps.err("--characters 3d needs the realistic look; use --look realistic or --characters 2d"); return 1; }
    if (characters === "2d" && oneTake) { deps.err(`--characters 2d: one-take videos have 3D people; leave it out or use --camera scenes`); return 1; }
    if (heads && (characters === "3d" || (oneTake && look === "realistic"))) { deps.err("--photo-heads: photo heads need 2D characters and separate scenes, and cannot be used with 3D ones; leave out one of the two"); return 1; }
    characters ??= look !== "realistic" ? "2d" : oneTake ? "3d" : heads ? "2d" : flags.characters;
  } catch (e) {
    deps.err((e as Error).message);
    return 1;
  }
  const videos = join(deps.root, VIDEOS_DIR, ch);
  const slug = uniqueSlug(base, s => existsSync(join(videos, s)));
  const dir = join(videos, slug);
  mkdirSync(dir, { recursive: true });
  const durationLine = duration !== undefined ? `Duration: ${duration}s\n` : "";
  const channelLine =
    `Channel: ${ch}\n` +
    (mode === "fiction" ? "Mode: fiction\n" : "") +
    (voice !== undefined ? `Voice: ${voice}\n` : "") +
    (format === "16:9" ? "Format: 16:9\n" : "") +
    `Look: ${look}\n` +
    (look === "realistic" ? `Finish: ${finish}\n` : "") +
    `Characters: ${characters}\n` +
    (camera !== undefined ? `Camera: ${camera}\n` : "") +
    (structure !== undefined ? `Structure: ${structure}\n` : "") +
    (photoHeads && mode !== "fiction" ? "PhotoHeads: on\n" : "");
  writeFileSync(join(dir, "brief.md"), `# Brief\n\nTopic: ${topic}\n${channelLine}${durationLine}Date: ${deps.today}\nNames: hide-all\n`);
  deps.log(slug);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const today = new Date().toLocaleDateString("en-CA");
  process.exit(main(process.argv.slice(2), { root: process.cwd(), today, log: console.log, err: console.error }));
}
