import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { briefChannel, folderChannel, loadVideoChannel, resolveChannelId } from "../config/channels.js";
import { loadTemplates } from "../config/templates.js";
import { parseScriptMd } from "../script/scriptMd.js";
import { checkScriptMd, checkScriptJson, parseBriefDuration } from "../script/checks.js";

export type ValidateDeps = { log: (s: string) => void; err: (s: string) => void; channelsRoot?: string };

function read(path: string): string {
  try {
    return readFileSync(path, "utf8");
  } catch {
    throw new Error(`cannot read ${path}`);
  }
}

function readBriefDuration(dir: string): number | undefined {
  const briefPath = join(dir, "brief.md");
  return existsSync(briefPath) ? parseBriefDuration(readFileSync(briefPath, "utf8")) : undefined;
}

/** script.json must carry the channel brief.md names, and agree with it. */
export function channelConsistencyErrors(scriptChannel: string | undefined, briefCh: string | undefined, folderCh?: string): string[] {
  const errs: string[] = [];
  if (briefCh !== undefined) {
    if (scriptChannel === undefined) errs.push(`script.json is missing "channel": "${briefCh}" (brief.md names it)`);
    else if (scriptChannel !== briefCh) errs.push(`script.json channel "${scriptChannel}" does not match brief.md Channel: ${briefCh}`);
  }
  const named = scriptChannel ?? briefCh;
  if (folderCh !== undefined && named !== undefined && named !== folderCh)
    errs.push(`video folder is under videos/${folderCh}/ but its channel is ${named}: move it to videos/${named}/`);
  return errs;
}

/** All errors for a script.json (reads the sibling script.md and research.md). Throws on unreadable files or bad config. */
export function validateScriptJsonFile(path: string, channelsRoot?: string): string[] {
  const dir = dirname(path);
  const researchMd = read(join(dir, "research.md"));
  let json: unknown;
  try {
    json = JSON.parse(read(path));
  } catch (e) {
    if ((e as Error).message.startsWith("cannot read")) throw e;
    throw new Error(`${path}: not valid JSON (${(e as Error).message})`);
  }
  const scriptMd = parseScriptMd(read(join(dir, "script.md")));
  const readAsset = (rel: string) => (existsSync(join(dir, rel)) ? readFileSync(join(dir, rel), "utf8") : null);
  const scriptChannel = (json as { channel?: unknown } | null)?.channel;
  const consistency = channelConsistencyErrors(typeof scriptChannel === "string" ? scriptChannel : undefined, briefChannel(dir), folderChannel(dir));
  return [...consistency, ...checkScriptJson(json, {
    channel: loadVideoChannel(dir, channelsRoot).channel,
    templates: loadTemplates(),
    scriptMd,
    researchMd,
    readAsset,
    targetDurationSeconds: readBriefDuration(dir),
  })];
}

export function main(argv: string[], deps: ValidateDeps): number {
  const path = argv[0];
  if (!path || !/\.(md|json)$/.test(path)) {
    deps.err("Usage: npm run validate -- videos/<channel>/<slug>/script.md | videos/<channel>/<slug>/script.json");
    return 1;
  }
  try {
    const dir = dirname(path);
    const id = resolveChannelId(dir, deps.channelsRoot);
    deps.log(`channel: ${id}`);
    const { channel } = loadVideoChannel(dir, deps.channelsRoot);
    const researchMd = read(join(dir, "research.md"));
    let errs: string[];
    if (path.endsWith(".md")) {
      errs = checkScriptMd(parseScriptMd(read(path)), {
        channel,
        researchMd,
        targetDurationSeconds: readBriefDuration(dir),
      });
    } else {
      errs = validateScriptJsonFile(path, deps.channelsRoot);
    }
    if (errs.length === 0) { deps.log("OK"); return 0; }
    errs.forEach(e => deps.log(e));
    return 1;
  } catch (e) {
    deps.err((e as Error).message);
    return 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = main(process.argv.slice(2), { log: console.log, err: console.error });
}
