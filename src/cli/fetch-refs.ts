import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { parsePhotoVariantId, type PhotoHeadVariant } from "../script/photoHeadVariants.js";

/**
 * `npm run fetch-refs -- videos/<channel>/<slug>`: downloads the reference photos listed in research.md
 * (`## Reference images`) into `refs/<id>.<ext>`, so the art-director, illustrator and scene-reviewer can look at
 * the real people they draw instead of describing them from memory. Research-time only (never at render time).
 * `<id>_<variant>` entries are extra photos of `<id>` for photo-head reactions: a missing one is reported, never fatal.
 * The photos are for reference (or cropped by cut-heads when `PhotoHeads: on`): never traced or committed.
 */

export type RefEntry = { id: string; url: string | null };
export type FetchRefsDeps = {
  log: (s: string) => void;
  err: (s: string) => void;
  fetchJson?: (url: string) => Promise<unknown>;
  fetchHtml?: (url: string) => Promise<string>;
  fetchImage?: (url: string) => Promise<{ contentType: string; bytes: Buffer }>;
};

const USAGE = "Usage: npm run fetch-refs -- videos/<channel>/<slug> [--force] [--photo-mode]";
const MAX_BYTES = 15 * 1024 * 1024;
const WIDTH = 800;
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };
const PHOTO_EXT: Record<string, string> = { "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/webp": "webp" };
const IMAGE_PATH = /\.(jpe?g|png|webp|gif)$/i;

export type SourceTier = "open-license" | "archive" | "institutional" | "direct";
export type RefManifestEntry = {
  id: string;
  /** Set on reaction variants: the main photo's id and which variant this is. */
  person?: string;
  variant?: PhotoHeadVariant;
  status: "ok" | "none" | "failed";
  file?: string;
  sourceUrl: string | null;
  resolvedUrl?: string;
  sourceTier?: SourceTier;
  contentType?: string;
  license?: string;
  credit?: string;
  error?: string;
};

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

/** Trusted government, museum, archive, encyclopedia, open-license, broadcaster, academic, and sports domains whose pages resolve via og:image / twitter:image. */
const RELIABLE_OG_SUFFIXES = [
  // International government & intergovernmental
  ".gov.ph", ".gov", ".gov.uk", ".gov.sg", ".gov.au", ".gob.es",
  ".go.jp", ".go.kr", ".gov.in", ".govt.nz", ".gouv.fr", ".gov.my",
  ".gov.id", ".gov.tw", ".gov.br", ".gov.mx", ".gov.za",
  "canada.ca", "europa.eu", "unesco.org", "nato.int", "un.org", "who.int",
  // Museums, national/war/heritage archives & PD photo repositories
  "si.edu", "getty.edu", "britishmuseum.org", "npg.org.uk",
  "rijksmuseum.nl", "louvre.fr", "museodelprado.es", "europeana.eu",
  "archive.org", "gallica.bnf.fr", "nypl.org", "nla.gov.au",
  "iwm.org.uk", "bundesarchiv.de", "dp.la", "calisphere.org",
  "filipinaslibrary.org.ph", "picryl.com", "openverse.org", "pixabay.com",
  "unsplash.com", "pexels.com", "flickr.com",
  // Encyclopedias, broadcasters & credible global/Philippine news
  "britannica.com", "nobelprize.org", "worldhistory.org",
  "history.com", "biography.com", "olympics.com",
  "bbc.com", "bbc.co.uk", "reuters.com", "apnews.com", "npr.org", "pbs.org",
  "dw.com", "france24.com", "aljazeera.com", "nhk.or.jp", "abc.net.au", "cbc.ca",
  "theguardian.com", "nytimes.com", "time.com", "nationalgeographic.com", "smithsonianmag.com",
  "abs-cbn.com", "gmanetwork.com", "inquirer.net", "philstar.com", "rappler.com", "mb.com.ph",
  // Science, space & academia
  "esa.int", "cern.ch", "nature.com", "scientificamerican.com",
  "mit.edu", "harvard.edu", "stanford.edu", "ox.ac.uk", "cam.ac.uk",
  "up.edu.ph", "ateneo.edu", "dlsu.edu.ph",
  // Sports & cultural bodies
  "fifa.com", "nba.com", "fiba.basketball", "worldathletics.org", "oscars.org", "grammy.com",
];

const OPEN_LICENSE_HOSTS = [
  "commons.wikimedia.org", "upload.wikimedia.org", "wikipedia.org", "wikidata.org",
  "loc.gov", "metmuseum.org", "artic.edu", "clevelandart.org",
  "picryl.com", "openverse.org", "pixabay.com", "unsplash.com", "pexels.com", "flickr.com",
];
const ARCHIVE_HOSTS = [
  "si.edu", "getty.edu", "britishmuseum.org", "npg.org.uk",
  "rijksmuseum.nl", "louvre.fr", "museodelprado.es", "europeana.eu",
  "archive.org", "gallica.bnf.fr", "nypl.org", "nla.gov.au",
  "iwm.org.uk", "bundesarchiv.de", "dp.la", "calisphere.org", "filipinaslibrary.org.ph",
];

export function classifySourceTier(link: string): SourceTier {
  try {
    const h = new URL(link).hostname.toLowerCase();
    if (OPEN_LICENSE_HOSTS.some(s => h === s || h.endsWith(`.${s}`)) || /\.(gov|mil)(\.[a-z]{2})?$/i.test(h)) return "open-license";
    if (ARCHIVE_HOSTS.some(s => h === s || h.endsWith(`.${s}`))) return "archive";
    if (isReliablePageHost(h)) return "institutional";
  } catch { /* fall through */ }
  return "direct";
}

/** How the picture was made: never a photograph, wherever the word appears. */
const NON_PHOTO_MEDIUM_RE = /\b(paintings?|oil\s+on\s+canvas|oil\s+paintings?|drawings?|sketches?|illustrations?|engravings?|etchings?|lithographs?|woodcuts?|caricatures?|cartoons?|ai[- ]generated|midjourney|stable\s+diffusion|dall[-·]?e|vector\s+graphics?|svg)\b/i;
/** Things that are not the person when they are the subject, but often just stand beside someone in a real photo. */
const NON_PHOTO_SUBJECT_RE = /\b(sculptures?|busts?|statues?|monuments?|bas[- ]reliefs?|reliefs|coat\s+of\s+arms|emblems?|flags?(?!\s+(?:officers?|day|bearers?|ceremon))|maps?|coins?|stamps?|banknotes?)\b/i;
/** Where a title or category stops naming its subject and starts naming the surroundings. */
const SURROUNDINGS_RE = /\b(?:with|holding|waving|carrying|in\s+front\s+of|next\s+to|beside|near|at)\b.*$/i;

/** The word showing a Commons title or category is not a photo of a person ("Flags of X"), or null ("Politicians with flags"). */
function nonPhotoWord(label: string): string | null {
  const medium = NON_PHOTO_MEDIUM_RE.exec(label);
  if (medium) return medium[0];
  if (/\bin\s+(?:the\s+)?background\b/i.test(label)) return null;
  return NON_PHOTO_SUBJECT_RE.exec(label.replace(SURROUNDINGS_RE, ""))?.[0] ?? null;
}

function stripHtml(s: string | undefined): string | undefined {
  if (!s) return undefined;
  const clean = s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  return clean || undefined;
}

/** Extracts the Commons File: name from a Special:FilePath resolved URL, if applicable. */
export function commonsFileNameFromResolvedUrl(resolvedUrl: string): string | null {
  try {
    const u = new URL(resolvedUrl);
    if (u.hostname.toLowerCase() !== "commons.wikimedia.org") return null;
    const m = u.pathname.match(/^\/wiki\/Special:FilePath\/(.+)$/i);
    return m ? decodeURIComponent(m[1]!) : null;
  } catch {
    return null;
  }
}

export type CommonsMeta = { license?: string; credit?: string; mime?: string; categories: string[]; description?: string };

/** Queries Wikimedia Commons `imageinfo` API for license, MIME, credit, and categories. */
export async function fetchCommonsMetadata(
  fileName: string,
  fetchJson: (url: string) => Promise<unknown>,
): Promise<CommonsMeta | null> {
  const title = fileName.startsWith("File:") ? fileName : `File:${fileName}`;
  const apiUrl =
    `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(title)}` +
    `&prop=imageinfo|categories&iiprop=mime|extmetadata&cllimit=50&format=json&origin=*`;
  const data = (await fetchJson(apiUrl)) as {
    query?: {
      pages?: Record<string, {
        imageinfo?: Array<{
          mime?: string;
          extmetadata?: Record<string, { value?: string }>;
        }>;
        categories?: Array<{ title?: string }>;
      }>;
    };
  };
  const pages = data?.query?.pages;
  if (!pages) return null;
  const page = Object.values(pages)[0];
  const info = page?.imageinfo?.[0];
  if (!info) return null;
  const meta = info.extmetadata ?? {};
  return {
    license: stripHtml(meta.LicenseShortName?.value ?? meta.UsageTerms?.value),
    credit: stripHtml(meta.Artist?.value ?? meta.Credit?.value),
    description: stripHtml(meta.ImageDescription?.value ?? meta.ObjectName?.value),
    mime: info.mime?.toLowerCase(),
    categories: (page?.categories ?? []).map(c => (c.title ?? "").replace(/^Category:/i, "")).filter(Boolean),
  };
}

/** Rejects non-photographic Wikimedia Commons entries when photo-head mode is active. */
export function assertCommonsRealPhoto(fileName: string, meta: CommonsMeta): void {
  if (meta.mime && !PHOTO_EXT[meta.mime]) {
    throw new Error(`rejected non-photo MIME (${meta.mime}) for ${fileName}`);
  }
  const hit = [fileName.replace(/[_-]+/g, " "), ...meta.categories].map(nonPhotoWord).find(Boolean);
  if (hit) {
    throw new Error(`rejected non-photograph (${hit}) for ${fileName}; provide a real photograph or mark none`);
  }
}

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
  const briefPath = join(dir, "brief.md");
  const briefPhotoMode = existsSync(briefPath) && /^PhotoHeads:\s*on\s*$/im.test(readFileSync(briefPath, "utf8"));
  const photoMode = argv.includes("--photo-mode") || briefPhotoMode;
  const researchPath = join(dir, "research.md");
  if (!existsSync(researchPath)) { deps.err(`${researchPath} not found`); return 3; }
  const entries = parseReferenceImages(readFileSync(researchPath, "utf8"));
  if (!entries.length) { deps.log("no ## Reference images in research.md: nothing to fetch"); return 0; }

  const fetchJson = deps.fetchJson ?? realFetchJson;
  const fetchHtml = deps.fetchHtml ?? realFetchHtml;
  const fetchImage = deps.fetchImage ?? realFetchImage;
  const refsDir = join(dir, "refs");
  mkdirSync(refsDir, { recursive: true });
  const allowedExt = photoMode ? PHOTO_EXT : EXT;
  const index = ["# Reference photos", "", "For likeness only (or cropped photo-head cutouts when PhotoHeads: on). Never commit them.", ""];
  const manifest: RefManifestEntry[] = [];
  let failed = 0;
  const listedIds = new Set(entries.map(e => e.id));
  const variantOf = new Map(entries.map(e => [e.id, parsePhotoVariantId(e.id, listedIds)]));
  // Main photos claim their URL first, so a variant repeating it is the duplicate whatever the listing order.
  const usedUrls = new Set(entries.filter(e => e.url && !variantOf.get(e.id)).map(e => `${e.id} ${e.url}`));
  for (const e of entries) {
    const v = variantOf.get(e.id) ?? null;
    if (!e.url) {
      index.push(v
        ? `- ${e.id}: no ${v.variant} photo (the main photo of ${v.person} is used)`
        : `- ${e.id}: no reference image (research.md says none: draw from the period sources in ## Visual cues)`);
      manifest.push({ id: e.id, ...v, status: "none", sourceUrl: null });
      deps.log(`${e.id}: none listed`);
      continue;
    }
    const tier = classifySourceTier(e.url);
    if (v) {
      const key = `${v.person} ${e.url}`;
      if (usedUrls.has(key)) {
        const msg = `duplicate: same link as another photo of ${v.person}`;
        index.push(`- ${e.id}: skipped (${msg})`);
        manifest.push({ id: e.id, ...v, status: "failed", sourceUrl: e.url, sourceTier: tier, error: msg });
        deps.log(`${e.id}: skipped variant (${msg})`);
        continue;
      }
      usedUrls.add(key);
    }
    const existing = Object.values(allowedExt).map(x => join(refsDir, `${e.id}.${x}`)).find(p => existsSync(p));
    if (existing && !force) {
      const file = `refs/${existing.split("/").pop()}`;
      index.push(`- ${e.id}: ${file} (from ${e.url})`);
      manifest.push({ id: e.id, ...v, status: "ok", file, sourceUrl: e.url, sourceTier: tier });
      deps.log(`${e.id}: already saved (${existing})`);
      continue;
    }
    try {
      const imageUrl = await resolveImageUrl(e.url, fetchJson, fetchHtml);
      let license: string | undefined;
      let credit: string | undefined;
      const commonsFile = commonsFileNameFromResolvedUrl(imageUrl);
      if (commonsFile && (photoMode || !deps.fetchJson)) {
        try {
          const meta = await fetchCommonsMetadata(commonsFile, fetchJson);
          if (meta) {
            license = meta.license;
            credit = meta.credit;
            if (photoMode) assertCommonsRealPhoto(commonsFile, meta);
          }
        } catch (metaErr) {
          if (photoMode && (metaErr as Error).message.startsWith("rejected non-photo")) throw metaErr;
        }
      }
      const img = await fetchImage(imageUrl);
      const ext = allowedExt[img.contentType];
      if (!ext) {
        if (photoMode && EXT[img.contentType]) {
          throw new Error(`rejected non-photo format (${img.contentType}) in photo-heads mode`);
        }
        throw new Error(`not an image (${img.contentType || "no content-type"}) at ${imageUrl}`);
      }
      const out = join(refsDir, `${e.id}.${ext}`);
      writeFileSync(out, img.bytes);
      const file = `refs/${e.id}.${ext}`;
      index.push(`- ${e.id}: ${file} (from ${e.url}${license ? ` · ${license}` : ""})`);
      manifest.push({
        id: e.id,
        ...v,
        status: "ok",
        file,
        sourceUrl: e.url,
        resolvedUrl: imageUrl,
        sourceTier: tier,
        contentType: img.contentType,
        ...(license ? { license } : {}),
        ...(credit ? { credit } : {}),
      });
      deps.log(`${e.id}: saved ${out}`);
    } catch (err) {
      const msg = (err as Error).message;
      if (v) {
        index.push(`- ${e.id}: skipped (${msg}); the main photo of ${v.person} is used`);
        manifest.push({ id: e.id, ...v, status: "failed", sourceUrl: e.url, sourceTier: tier, error: msg });
        deps.log(`${e.id}: skipped variant (${msg})`);
        continue;
      }
      failed++;
      index.push(`- ${e.id}: FAILED (${msg}); link another photo in research.md and run fetch-refs again`);
      manifest.push({ id: e.id, status: "failed", sourceUrl: e.url, sourceTier: tier, error: msg });
      deps.err(`${e.id}: ${msg}`);
    }
  }
  writeFileSync(join(refsDir, "index.md"), index.join("\n") + "\n");
  writeFileSync(join(refsDir, "manifest.json"), JSON.stringify({ photoMode, entries: manifest }, null, 2) + "\n");
  return failed ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main(process.argv.slice(2), { log: console.log, err: console.error }).then(code => { process.exitCode = code; });
}
