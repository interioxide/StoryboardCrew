import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

/**
 * `npm run fetch-refs -- videos/<channel>/<slug>`: downloads the reference photos listed in research.md
 * (`## Reference images`) into `refs/<id>.<ext>`, so the art-director, illustrator and scene-reviewer can look at
 * the real people they draw instead of describing them from memory. Research-time only (never at render time).
 * The photos are for reference: they are never traced, embedded in a video or committed.
 */

export type RefEntry = { id: string; url: string | null };
export type FetchRefsDeps = {
  log: (s: string) => void;
  err: (s: string) => void;
  fetchJson?: (url: string) => Promise<unknown>;
  fetchImage?: (url: string) => Promise<{ contentType: string; bytes: Buffer }>;
};

const USAGE = "Usage: npm run fetch-refs -- videos/<channel>/<slug> [--force]";
const MAX_BYTES = 15 * 1024 * 1024;
const WIDTH = 800;
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };
const IMAGE_PATH = /\.(jpe?g|png|webp|gif)$/i;

/** `- <id>: <url | none …>` lines of the `## Reference images` section of research.md. */
export function parseReferenceImages(researchMd: string): RefEntry[] {
  const m = researchMd.match(/^##[ \t]+Reference images[ \t]*\n([\s\S]*?)(?=^##[ \t]|(?![\s\S]))/im);
  if (!m) return [];
  const out: RefEntry[] = [];
  for (const line of m[1]!.split("\n")) {
    const e = line.match(/^\s*[-*][ \t]+`?([a-z0-9_]+)`?[ \t]*:[ \t]*(\S+)/i);
    if (!e) continue;
    const target = e[2]!;
    out.push({ id: e[1]!.toLowerCase(), url: /^https?:\/\//i.test(target) ? target : null });
  }
  return out;
}

const filePath = (name: string) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURI(decodeURIComponent(name))}?width=${WIDTH}`;

/** Commons file name from an upload.wikimedia.org URL (original or /thumb/ variant). */
function uploadFileName(u: URL): string {
  const parts = u.pathname.split("/").filter(Boolean);
  const i = parts.indexOf("thumb");
  return i >= 0 ? parts[i + 3]! : parts.at(-1)!;
}

/** The image to download for a reference link: Wikipedia page → its lead image; Commons file page or upload URL → an 800px copy; else a direct image URL. */
export async function resolveImageUrl(link: string, fetchJson: (url: string) => Promise<unknown>): Promise<string> {
  const u = new URL(link);
  if (/(^|\.)wikipedia\.org$/i.test(u.hostname) && u.pathname.startsWith("/wiki/")) {
    const title = u.pathname.slice("/wiki/".length);
    const j = (await fetchJson(`https://${u.hostname}/api/rest_v1/page/summary/${title}`)) as { originalimage?: { source?: string } };
    const src = j?.originalimage?.source;
    if (!src) throw new Error(`the Wikipedia page ${link} has no lead image; link a Commons file page instead`);
    return filePath(uploadFileName(new URL(src)));
  }
  if (/^commons\.wikimedia\.org$/i.test(u.hostname) && /^\/wiki\/File:/i.test(u.pathname)) return filePath(u.pathname.slice("/wiki/File:".length));
  if (/^upload\.wikimedia\.org$/i.test(u.hostname)) return filePath(uploadFileName(u));
  if (IMAGE_PATH.test(u.pathname)) return link;
  throw new Error(`${link} is not an image, a Wikipedia page or a Commons file page`);
}

// A generic client name: no personal or project details go to outside services.
const HEADERS = { "user-agent": "reference-image-fetch/1.0 (educational research; image reference only)" };

async function realFetchJson(url: string): Promise<unknown> {
  const r = await fetch(url, { headers: { ...HEADERS, accept: "application/json" }, signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
  return r.json();
}

async function realFetchImage(url: string): Promise<{ contentType: string; bytes: Buffer }> {
  const r = await fetch(url, { headers: HEADERS, redirect: "follow", signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
  const bytes = Buffer.from(await r.arrayBuffer());
  if (bytes.length > MAX_BYTES) throw new Error(`image is over ${MAX_BYTES / 1024 / 1024} MB`);
  return { contentType: (r.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase(), bytes };
}

/** Exit codes: 0 all references saved (or none listed) · 1 some failed · 3 usage. */
export async function main(argv: string[], deps: FetchRefsDeps): Promise<number> {
  const dir = argv.find(a => !a.startsWith("--"));
  if (!dir) { deps.err(USAGE); return 3; }
  const force = argv.includes("--force");
  const researchPath = join(dir, "research.md");
  if (!existsSync(researchPath)) { deps.err(`${researchPath} not found`); return 3; }
  const entries = parseReferenceImages(readFileSync(researchPath, "utf8"));
  if (!entries.length) { deps.log("no ## Reference images in research.md: nothing to fetch"); return 0; }

  const fetchJson = deps.fetchJson ?? realFetchJson;
  const fetchImage = deps.fetchImage ?? realFetchImage;
  const refsDir = join(dir, "refs");
  mkdirSync(refsDir, { recursive: true });
  const index = ["# Reference photos", "", "For likeness only: never trace them, embed them in a video, or commit them.", ""];
  let failed = 0;
  for (const e of entries) {
    if (!e.url) {
      index.push(`- ${e.id}: no reference image (research.md says none: draw from the period sources in ## Visual cues)`);
      deps.log(`${e.id}: none listed`);
      continue;
    }
    const existing = Object.values(EXT).map(x => join(refsDir, `${e.id}.${x}`)).find(p => existsSync(p));
    if (existing && !force) {
      index.push(`- ${e.id}: refs/${existing.split("/").pop()} (from ${e.url})`);
      deps.log(`${e.id}: already saved (${existing})`);
      continue;
    }
    try {
      const imageUrl = await resolveImageUrl(e.url, fetchJson);
      const img = await fetchImage(imageUrl);
      const ext = EXT[img.contentType];
      if (!ext) throw new Error(`not an image (${img.contentType || "no content-type"}) at ${imageUrl}`);
      const out = join(refsDir, `${e.id}.${ext}`);
      writeFileSync(out, img.bytes);
      index.push(`- ${e.id}: refs/${e.id}.${ext} (from ${e.url})`);
      deps.log(`${e.id}: saved ${out}`);
    } catch (err) {
      failed++;
      index.push(`- ${e.id}: FAILED (${(err as Error).message}); link another photo in research.md and run fetch-refs again`);
      deps.err(`${e.id}: ${(err as Error).message}`);
    }
  }
  writeFileSync(join(refsDir, "index.md"), index.join("\n") + "\n");
  return failed ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main(process.argv.slice(2), { log: console.log, err: console.error }).then(code => { process.exitCode = code; });
}
