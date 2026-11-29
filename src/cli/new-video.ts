import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { slugify, uniqueSlug } from "../video/slug.js";
import { assertChannelExists, defaultChannelId, readBriefVoice, VIDEOS_DIR } from "../config/channels.js";

/** root: where videos/ is created · channelsRoot: the channels folder (default channels/). The video goes in videos/<channel>/<slug>/. */
export type NewVideoDeps = { root: string; today: string; log: (s: string) => void; err: (s: string) => void; channelsRoot?: string };

export function main(argv: string[], deps: NewVideoDeps): number {
  let mode: "2d" | "3d" | "2.5d" = "2d";
  let duration: number | undefined;
  let channel: string | undefined;
  let voice: string | undefined;
  let format: "9:16" | "16:9" = "9:16";
  const topicArgs: string[] = [];
  const parseDur = (raw: string | undefined): number | null => {
    if (!raw) return null;
    const n = Number(raw.replace(/s$/i, ""));
    return Number.isInteger(n) && n >= 10 && n <= 3600 ? n : null;
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === "--mode") {
      const val = argv[++i]?.toLowerCase();
      if (val !== "2d" && val !== "3d" && val !== "2.5d") {
        deps.err('Usage: npm run new-video -- "<topic>" [--mode 2d|3d|2.5d] [--format 9:16|16:9] [--duration <seconds>]  (--mode must be 2d, 3d, or 2.5d)');
        return 1;
      }
      mode = val;
    } else if (a.startsWith("--mode=")) {
      const val = a.slice(7).toLowerCase();
      if (val !== "2d" && val !== "3d" && val !== "2.5d") {
        deps.err('Usage: npm run new-video -- "<topic>" [--mode 2d|3d|2.5d] [--format 9:16|16:9] [--duration <seconds>]  (--mode must be 2d, 3d, or 2.5d)');
        return 1;
      }
      mode = val;
    } else if (a === "--duration") {
      const n = parseDur(argv[++i]);
      if (n === null) {
        deps.err('Usage: npm run new-video -- "<topic>" [--mode 2d|3d] [--format 9:16|16:9] [--duration <seconds>]  (--duration must be an integer 10–3600)');
        return 1;
      }
      duration = n;
    } else if (a.startsWith("--duration=")) {
      const n = parseDur(a.slice(11));
      if (n === null) {
        deps.err('Usage: npm run new-video -- "<topic>" [--mode 2d|3d] [--format 9:16|16:9] [--duration <seconds>]  (--duration must be an integer 10–3600)');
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
    deps.err('Usage: npm run new-video -- "<topic>" [--mode 2d|3d] [--format 9:16|16:9] [--duration <seconds>]  (topic must contain letters or numbers)');
    return 1;
  }
  let ch: string;
  try {
    ch = channel ?? defaultChannelId(deps.channelsRoot);
  } catch (e) {
    deps.err((e as Error).message);
    return 1;
  }
  const videos = join(deps.root, VIDEOS_DIR, ch);
  const slug = uniqueSlug(base, s => existsSync(join(videos, s)));
  const dir = join(videos, slug);
  mkdirSync(dir, { recursive: true });
  const durationLine = duration !== undefined ? `Duration: ${duration}s\n` : "";
  const channelLine = `Channel: ${ch}\n` + (voice !== undefined ? `Voice: ${voice}\n` : "") + (format === "16:9" ? "Format: 16:9\n" : "");
  writeFileSync(join(dir, "brief.md"), `# Brief\n\nTopic: ${topic}\nMode: ${mode}\n${channelLine}${durationLine}Date: ${deps.today}\n`);
  deps.log(slug);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const today = new Date().toLocaleDateString("en-CA");
  process.exit(main(process.argv.slice(2), { root: process.cwd(), today, log: console.log, err: console.error }));
}
