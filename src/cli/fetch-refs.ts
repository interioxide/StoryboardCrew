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
  fetchHtml?: (url: string) => Promise<string>;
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

/** Trusted government, museum, archive, encyclopedia, and open-license domains whose pages resolve via og:image / twitter:image. */
const RELIABLE_OG_SUFFIXES = [
  ".gov.ph", ".gov", ".gov.uk", ".gov.sg", ".gov.au", ".gob.es",
  "un.org", "who.int",
  "si.edu", "getty.edu", "britishmuseum.org", "npg.org.uk",
  "rijksmuseum.nl", "louvre.fr", "museodelprado.es", "europeana.eu",
  "archive.org", "gallica.bnf.fr", "nypl.org", "nla.gov.au",
  "britannica.com", "nobelprize.org", "worldhistory.org",
  "history.com", "biography.com", "olympics.com",
  "unsplash.com", "pexels.com", "flickr.com",
];

export function isReliablePageHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return RELIABLE_OG_SUFFIXES.some(s => (s.startsWith(".") ? h.endsWith(s) : h === s || h.endsWith(`.${s}`)));
}

/** Extracts og:image or twitter:image URL from an HTML page, resolving relative URLs against `pageUrl`. */
export function extractMetaImage(html: string, pageUrl: string): string | null {
  const metas = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const key of ["og:image", "twitter:image", "twitter:image:src"]) {
    for (const tag of metas) {
      const propMatch = tag.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i);
      if (!propMatch || propMatch[1]!.toLowerCase() !== key) continue;
      const contentMatch = tag.match(/\bcontent\s*=\s*["']([^"']+)["']/i);
      if (contentMatch?.[1]) {
        const raw = contentMatch[1].replace(/&amp;/g, "&").trim();
        try {
          return new URL(raw, pageUrl).toString();
        } catch {
          continue;
        }
      }
    }
  }
  return null;
}

/**
 * The image to download for a reference link:
 * - Wikipedia page → its lead image (Commons 800px)
 * - Wikimedia Commons file page or upload URL → 800px copy
 * - Wikidata item (Q...) → P18 portrait (Commons 800px)
 * - Library of Congress item → archival image via `?fo=json`
 * - Met Museum / Art Institute of Chicago / Cleveland Museum of Art → Open Access API image
 * - Direct image URL (`.jpg/.png/.webp/.gif`)
 * - Allowlisted reliable government, museum, archive, encyclopedia, or open-license page → `og:image` / `twitter:image`
 */
export async function resolveImageUrl(
  link: string,
  fetchJson: (url: string) => Promise<unknown>,
  fetchHtml?: (url: string) => Promise<string>,
): Promise<string> {
  const u = new URL(link);
  const host = u.hostname.toLowerCase();

  // 1. Wikipedia lead portrait
  if (/(^|\.)wikipedia\.org$/i.test(host) && u.pathname.startsWith("/wiki/")) {
    const title = u.pathname.slice("/wiki/".length);
    const j = (await fetchJson(`https://${u.hostname}/api/rest_v1/page/summary/${title}`)) as { originalimage?: { source?: string } };
    const src = j?.originalimage?.source;
    if (!src) throw new Error(`the Wikipedia page ${link} has no lead image; link a Commons file page instead`);
    return filePath(uploadFileName(new URL(src)));
  }

  // 2. Wikimedia Commons
  if (host === "commons.wikimedia.org" && /^\/wiki\/File:/i.test(u.pathname)) {
    return filePath(u.pathname.slice("/wiki/File:".length));
  }
  if (host === "upload.wikimedia.org") return filePath(uploadFileName(u));

  // 3. Wikidata item (P18 image)
  if (/(^|\.)wikidata\.org$/i.test(host)) {
    const qm = u.pathname.match(/\/wiki\/(Q\d+)/i);
    if (qm) {
      const qid = qm[1]!.toUpperCase();
      const j = (await fetchJson(`https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`)) as {
        entities?: Record<string, { claims?: { P18?: Array<{ mainsnak?: { datavalue?: { value?: string } } }> } }>;
      };
      const file = j?.entities?.[qid]?.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
      if (!file) throw new Error(`the Wikidata item ${link} has no P18 portrait image`);
      return filePath(file.replace(/ /g, "_"));
    }
  }

  // 4. Library of Congress (loc.gov/item/... or loc.gov/pictures/item/...)
  if (/(^|\.)loc\.gov$/i.test(host) && /^\/(?:pictures\/)?item\/[^/]+/i.test(u.pathname)) {
    const apiUrl = `${u.origin}${u.pathname.replace(/\/?$/, "/")}?fo=json`;
    const j = (await fetchJson(apiUrl)) as {
      item?: { image_url?: string[] };
      resources?: Array<{ image?: string }>;
    };
    const candidates = [
      ...(j?.item?.image_url ?? []).filter(s => !/\.svg(\?|$)/i.test(s)).reverse(),
      ...(j?.resources ?? []).map(r => r.image).filter((s): s is string => Boolean(s)),
    ];
    const picked = candidates[0];
    if (!picked) throw new Error(`the Library of Congress item ${link} has no downloadable image`);
    return new URL(picked, link).toString();
  }

  // 5. Metropolitan Museum of Art Open Access API
  if (/(^|\.)metmuseum\.org$/i.test(host)) {
    const mm = u.pathname.match(/\/art\/collection\/search\/(\d+)/i);
    if (mm) {
      const j = (await fetchJson(`https://collectionapi.metmuseum.org/public/collection/v1/objects/${mm[1]}`)) as {
        primaryImageSmall?: string;
        primaryImage?: string;
      };
      const img = j?.primaryImageSmall || j?.primaryImage;
      if (!img) throw new Error(`the Met Museum object ${link} has no open-access image`);
      return img;
    }
  }

  // 6. Art Institute of Chicago Open Access IIIF API
  if (/(^|\.)artic\.edu$/i.test(host)) {
    const am = u.pathname.match(/\/artworks\/(\d+)/i);
    if (am) {
      const j = (await fetchJson(`https://api.artic.edu/api/v1/artworks/${am[1]}?fields=image_id`)) as {
        data?: { image_id?: string };
        config?: { iiif_url?: string };
      };
      const imageId = j?.data?.image_id;
      if (!imageId) throw new Error(`the Art Institute of Chicago artwork ${link} has no IIIF image`);
      const iiif = (j?.config?.iiif_url ?? "https://www.artic.edu/iiif/2").replace(/\/$/, "");
      return `${iiif}/${imageId}/full/843,/0/default.jpg`;
    }
  }

  // 7. Cleveland Museum of Art Open Access API
  if (/(^|\.)clevelandart\.org$/i.test(host)) {
    const cm = u.pathname.match(/\/art\/([^/?#]+)/i);
    if (cm) {
      const j = (await fetchJson(`https://openaccess-api.clevelandart.org/api/artworks/${cm[1]}`)) as {
        data?: { images?: { web?: { url?: string }; print?: { url?: string } } };
      };
      const img = j?.data?.images?.web?.url || j?.data?.images?.print?.url;
      if (!img) throw new Error(`the Cleveland Museum of Art record ${link} has no open-access image`);
      return img;
    }
  }

  // 8. Direct image URL
  if (IMAGE_PATH.test(u.pathname)) return link;

  // 9. Reliable government, museum, archive, encyclopedia, or open-license page via og:image / twitter:image
  if (isReliablePageHost(host) && fetchHtml) {
    const html = await fetchHtml(link);
    const metaImg = extractMetaImage(html, link);
    if (metaImg) return metaImg;
    throw new Error(`no og:image or twitter:image found on ${link}`);
  }

  throw new Error(`${link} is not an image, Wikipedia/Commons/Wikidata, supported museum/archive, or reliable official page`);
}

// A generic client name: no personal or project details go to outside services.
const HEADERS = { "user-agent": "reference-image-fetch/1.0 (educational research; image reference only)" };

async function realFetchJson(url: string): Promise<unknown> {
  const r = await fetch(url, { headers: { ...HEADERS, accept: "application/json" }, signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
  return r.json();
}

async function realFetchHtml(url: string): Promise<string> {
  const r = await fetch(url, { headers: { ...HEADERS, accept: "text/html,application/xhtml+xml" }, redirect: "follow", signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
  return r.text();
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
  const fetchHtml = deps.fetchHtml ?? realFetchHtml;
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
      const imageUrl = await resolveImageUrl(e.url, fetchJson, fetchHtml);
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
