import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { assertChannelExists, CHANNELS_DIR, defaultChannelId, readBriefChannel, VIDEOS_DIR } from "../config/channels.js";

export type ChannelUsage = {
  id: string;
  isDefault: boolean;
  /** Videos (paths under videos/) whose script.json `channel`, brief.md `Channel:` or videos/<channel>/ folder names this channel. */
  videos: string[];
  /** When this is the default: videos that name no channel, so they use it implicitly. */
  implicitVideos: string[];
  /** assets/LICENSES.csv rows for files inside channels/<id>/. */
  licenseRows: string[];
};

export type UsageOpts = { root?: string; channelsRoot?: string };

function videoChannel(dir: string): string | undefined {
  const script = join(dir, "script.json");
  if (existsSync(script)) {
    try {
      const ch = (JSON.parse(readFileSync(script, "utf8")) as { channel?: unknown }).channel;
      if (typeof ch === "string") return ch;
    } catch {
      /* unreadable script.json: fall through to brief.md */
    }
  }
  const brief = join(dir, "brief.md");
  if (!existsSync(brief)) return undefined;
  try {
    return readBriefChannel(readFileSync(brief, "utf8"));
  } catch {
    return undefined; // malformed Channel: line; validate reports it
  }
}

/** Everything that depends on a channel, so it can be removed safely. Read-only. */
export function channelUsage(id: string, opts: UsageOpts = {}): ChannelUsage {
  const root = opts.root ?? ".";
  const channelsRoot = opts.channelsRoot ?? join(root, CHANNELS_DIR);
  assertChannelExists(id, channelsRoot);
  const isDefault = defaultChannelId(channelsRoot) === id;
  const videosDir = join(root, VIDEOS_DIR);
  const subdirs = (d: string) => (existsSync(d) ? readdirSync(d, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort() : []);
  const isVideo = (d: string) => existsSync(join(d, "brief.md")) || existsSync(join(d, "script.json"));
  // videos/<channel>/<slug>/ (the folder names the channel), plus older flat videos/<slug>/ folders
  const named: (readonly [string, string | undefined])[] = [];
  for (const top of subdirs(videosDir)) {
    const d = join(videosDir, top);
    if (isVideo(d)) named.push([top, videoChannel(d)]);
    else for (const slug of subdirs(d)) named.push([`${top}/${slug}`, videoChannel(join(d, slug)) ?? top]);
  }
  named.sort(([a], [b]) => a.localeCompare(b));
  const ledger = join(root, "assets", "LICENSES.csv");
  return {
    id,
    isDefault,
    videos: named.filter(([, ch]) => ch === id).map(([s]) => s),
    implicitVideos: isDefault ? named.filter(([, ch]) => ch === undefined).map(([s]) => s) : [],
    licenseRows: existsSync(ledger)
      ? readFileSync(ledger, "utf8").split("\n").filter(l => l.startsWith(`channels/${id}/`))
      : [],
  };
}

export type ChannelUsageDeps = UsageOpts & { log: (s: string) => void; err: (s: string) => void };

/** `npm run channel-usage -- <id>`: exit 0 safe to remove · 1 bad input · 2 blocked (it is the default channel). Videos never block removal. */
export function main(argv: string[], deps: ChannelUsageDeps): number {
  const id = argv[0];
  if (!id) {
    deps.err("Usage: npm run channel-usage -- <channel id>");
    return 1;
  }
  let u: ChannelUsage;
  try {
    u = channelUsage(id, deps);
  } catch (e) {
    deps.err((e as Error).message);
    return 1;
  }
  const list = (xs: string[]) => (xs.length ? xs.map(x => `  - ${x}`).join("\n") : "  (none)");
  deps.log(`channel: ${u.id}`);
  deps.log(`default channel: ${u.isDefault ? "yes" : "no"}`);
  deps.log(`videos naming it (they keep their files; to re-validate or re-render one later, switch it to another channel):\n${list(u.videos)}`);
  if (u.isDefault) deps.log(`videos with no Channel (they use the default):\n${list(u.implicitVideos)}`);
  deps.log(`LICENSES.csv rows for its files:\n${list(u.licenseRows)}`);
  if (u.isDefault) {
    deps.log("BLOCKED: it is the default channel: set another default in channels/index.json first");
    return 2;
  }
  deps.log(`safe to remove: delete channels/${u.id}/${u.licenseRows.length ? " and the LICENSES.csv rows above" : ""}${u.videos.length ? `; its ${u.videos.length} video(s) are not touched (videos keep their files)` : ""}`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = main(process.argv.slice(2), { log: console.log, err: console.error });
}
