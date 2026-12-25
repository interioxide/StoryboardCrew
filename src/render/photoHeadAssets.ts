import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { basename, isAbsolute, join, resolve } from "node:path";
import { PHOTO_HEAD_VARIANTS } from "../script/photoHeadVariants.js";
import type { PhotoHeadMeta, PhotoHeadPhotoMeta, RenderPlan } from "./types.js";

/** Reads PNG width/height directly from the IHDR header (bytes 16..23) without external decoding. */
export function readPngSize(filePath: string): { width: number; height: number } | null {
  try {
    const buf = readFileSync(filePath);
    if (buf.length < 24) return null;
    // PNG magic signature
    if (buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47) return null;
    return {
      width: buf.readUInt32BE(16),
      height: buf.readUInt32BE(20),
    };
  } catch {
    return null;
  }
}

/** Resolves a `photoHead.src` path relative to the video dir, repo root (`assets/images/...`), or absolute path. */
export function resolvePhotoHeadPath(videoDir: string, raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || /^https?:\/\//i.test(trimmed)) return null;
  if (isAbsolute(trimmed)) return existsSync(trimmed) ? trimmed : null;
  const norm = trimmed.replace(/\\/g, "/");
  if (norm.startsWith("assets/images/")) {
    const p = resolve(norm);
    return existsSync(p) ? p : null;
  }
  const inVideo = join(videoDir, norm);
  if (existsSync(inVideo)) return inVideo;
  const fromCwd = resolve(norm);
  if (existsSync(fromCwd)) return fromCwd;
  return null;
}

/**
 * Copies every PNG referenced by `character.appearance.photoHead` (main photo and `variants`) into `<publicDir>/heads/`,
 * hydrates `scene.photoHeadMeta[charId]` from `heads/manifest.json` (or PNG header dimensions),
 * and rewrites `photoHead.src` to the staged `staticFile(...)` relative path.
 */
export function stagePhotoHeads(plan: RenderPlan, videoDir: string, publicDir: string): void {
  const manifestPath = join(videoDir, "heads", "manifest.json");
  const manifestByFile = new Map<string, PhotoHeadPhotoMeta>();
  if (existsSync(manifestPath)) {
    try {
      const parsed = JSON.parse(readFileSync(manifestPath, "utf8")) as {
        heads?: Array<{ file?: string; width?: number; height?: number; anchorY?: number }>;
      };
      for (const h of parsed.heads ?? []) {
        if (h.file && typeof h.width === "number" && typeof h.height === "number") {
          manifestByFile.set(h.file.replace(/\\/g, "/"), {
            width: h.width,
            height: h.height,
            anchorY: typeof h.anchorY === "number" ? h.anchorY : 0.08,
          });
        }
      }
    } catch { /* ignore malformed manifest; fall back to PNG header */ }
  }

  const stagedMap = new Map<string, { rel: string; meta: PhotoHeadPhotoMeta }>();
  const stage = (photo: { src: string; anchorY?: number }): { rel: string; meta: PhotoHeadPhotoMeta } | null => {
    const srcKey = photo.src.trim().replace(/\\/g, "/");
    let entry = stagedMap.get(srcKey);
    if (!entry) {
      const abs = resolvePhotoHeadPath(videoDir, srcKey);
      if (!abs) return null;
      const safeName = basename(abs).replace(/[^a-zA-Z0-9._-]/g, "_");
      const rel = `heads/${safeName}`;
      mkdirSync(join(publicDir, "heads"), { recursive: true });
      copyFileSync(abs, join(publicDir, rel));
      const fromManifest = manifestByFile.get(srcKey);
      const size = fromManifest ?? readPngSize(abs) ?? { width: 256, height: 256 };
      entry = { rel, meta: { width: size.width, height: size.height, anchorY: fromManifest?.anchorY ?? 0.08 } };
      stagedMap.set(srcKey, entry);
    }
    return { rel: entry.rel, meta: { ...entry.meta, ...(typeof photo.anchorY === "number" ? { anchorY: photo.anchorY } : {}) } };
  };

  for (const scene of plan.scenes) {
    let sceneMeta: Record<string, PhotoHeadMeta> | undefined;
    for (const ch of scene.characters ?? []) {
      const ph = ch.appearance?.photoHead;
      if (!ph?.src) continue;
      const main = stage(ph);
      if (!main) continue;
      const variants: NonNullable<typeof ph.variants> = {};
      const variantMeta: NonNullable<PhotoHeadMeta["variants"]> = {};
      for (const name of PHOTO_HEAD_VARIANTS) {
        const photo = ph.variants?.[name];
        const staged = photo && stage(photo);
        if (!photo || !staged) continue; // unresolvable variant: the main photo is shown instead
        variants[name] = { ...photo, src: staged.rel };
        variantMeta[name] = staged.meta;
      }
      const hasVariants = Object.keys(variants).length > 0;
      const { variants: _authored, ...mainPhoto } = ph;
      ch.appearance = {
        ...ch.appearance,
        photoHead: { ...mainPhoto, src: main.rel, ...(hasVariants ? { variants } : {}) },
      };
      if (ch.id) {
        if (!sceneMeta) sceneMeta = {};
        sceneMeta[ch.id] = { ...main.meta, ...(hasVariants ? { variants: variantMeta } : {}) };
      }
    }
    if (sceneMeta) scene.photoHeadMeta = sceneMeta;
  }
}
