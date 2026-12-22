import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import {
  buildPhotoHeadCutout,
  combineSegmentMasks,
  computePaddedFaceCrop,
  computeSquareFaceCrop,
  hasUsableFace,
  isHeadShaped,
  type CropBox,
  type SegmentMask,
  WIDE_PORTRAIT_FACE_RATIO,
} from "../assets/photoHeadCrop.js";
import type { PhotoHeadVariant } from "../script/photoHeadVariants.js";

/**
 * `npm run cut-heads -- videos/<channel>/<slug> [--force] [--no-outline]`
 *
 * Segments every downloaded reference photo in `refs/` into a tightly cropped,
 * transparent RGBA PNG of the real person's face + hair silhouette in `heads/<id>.png`,
 * using local CPU-only ONNX face parsing (`Xenova/face-parsing`, cached in `.cache/hf/`).
 * Reaction variants (`<id>_<variant>`) that cannot be cut are reported and skipped, never fatal.
 * Writes `heads/manifest.json` with dimensions, chin/neck `anchorY`, source URL, and license.
 */

const USAGE = "Usage: npm run cut-heads -- videos/<channel>/<slug> [--force] [--no-outline]";
const EXT_CANDIDATES = ["jpg", "jpeg", "png", "webp"];

export type HeadManifestEntry = {
  id: string;
  /** Set on reaction variants: the main photo's id and which variant this is. */
  person?: string;
  variant?: PhotoHeadVariant;
  file: string;
  width: number;
  height: number;
  anchorY: number;
  sourceUrl?: string;
  license?: string;
};

export type SegmentFn = (imageBytes: Buffer) => Promise<SegmentMask[]>;

export type CutHeadsDeps = {
  log: (s: string) => void;
  err: (s: string) => void;
  segment?: SegmentFn;
  cacheDir?: string;
};

type RefManifest = {
  photoMode?: boolean;
  entries?: Array<{ id: string; person?: string; variant?: PhotoHeadVariant; status: string; file?: string; sourceUrl?: string | null; license?: string }>;
};

let cachedSegmenter: SegmentFn | null = null;

async function createDefaultSegmenter(cacheDir: string, log: (s: string) => void): Promise<SegmentFn> {
  if (cachedSegmenter) return cachedSegmenter;
  log("Loading local face-parsing model (Xenova/face-parsing; cached in .cache/hf/)...");
  const { env, pipeline, RawImage } = await import("@huggingface/transformers");
  env.cacheDir = cacheDir;
  env.allowLocalModels = true;
  const pipe = await pipeline("image-segmentation", "Xenova/face-parsing", {
    device: "cpu",
  });

  cachedSegmenter = async (imageBytes: Buffer): Promise<SegmentMask[]> => {
    const { data, info } = await sharp(imageBytes).rotate().ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const rawImg = new RawImage(new Uint8ClampedArray(data), info.width, info.height, info.channels as 4);
    const out = (await pipe(rawImg)) as Array<{ label: string; mask: { width: number; height: number; data: Uint8Array | Uint8ClampedArray } }>;
    const masks: SegmentMask[] = [];
    for (const seg of out) {
      // Ensure mask matches input pixel dimensions exactly.
      let maskBytes = new Uint8Array(seg.mask.data);
      if (seg.mask.width !== info.width || seg.mask.height !== info.height) {
        const resized = await sharp(Buffer.from(maskBytes), {
          raw: { width: seg.mask.width, height: seg.mask.height, channels: 1 },
        })
          .resize(info.width, info.height, { kernel: "nearest" })
          .raw()
          .toBuffer();
        maskBytes = new Uint8Array(resized);
      }
      masks.push({ label: seg.label, width: info.width, height: info.height, data: maskBytes });
    }
    return masks;
  };
  return cachedSegmenter;
}

function findRefFile(refsDir: string, id: string, manifestFile?: string): string | null {
  if (manifestFile) {
    const p = join(refsDir, "..", manifestFile);
    if (existsSync(p)) return p;
  }
  for (const ext of EXT_CANDIDATES) {
    const p = join(refsDir, `${id}.${ext}`);
    if (existsSync(p)) return p;
  }
  return null;
}

/** Exit codes: 0 all main cutouts succeeded (or no refs) · 1 one or more main cutouts failed · 3 usage. */
export async function main(argv: string[], deps: CutHeadsDeps): Promise<number> {
  const dir = argv.find(a => !a.startsWith("--"));
  if (!dir) { deps.err(USAGE); return 3; }
  const force = argv.includes("--force");
  const outline = !argv.includes("--no-outline");
  const refsDir = join(dir, "refs");
  if (!existsSync(refsDir)) {
    deps.log(`no refs/ folder in ${dir}: nothing to cut`);
    return 0;
  }

  const refManifestPath = join(refsDir, "manifest.json");
  let refEntries: NonNullable<RefManifest["entries"]> = [];
  if (existsSync(refManifestPath)) {
    const parsed = JSON.parse(readFileSync(refManifestPath, "utf8")) as RefManifest;
    refEntries = (parsed.entries ?? []).filter(e => e.status === "ok");
  }
  if (refEntries.length === 0) {
    deps.log("no verified reference photos in refs/manifest.json: nothing to cut");
    return 0;
  }

  const headsDir = join(dir, "heads");
  mkdirSync(headsDir, { recursive: true });
  const headManifestPath = join(headsDir, "manifest.json");
  const existingManifest = existsSync(headManifestPath)
    ? (JSON.parse(readFileSync(headManifestPath, "utf8")) as { heads?: HeadManifestEntry[] })
    : {};
  const existingById = new Map((existingManifest.heads ?? []).map(h => [h.id, h]));

  const segment = deps.segment ?? await createDefaultSegmenter(deps.cacheDir ?? join(process.cwd(), ".cache", "hf"), deps.log);
  const outHeads: HeadManifestEntry[] = [];
  let failed = 0;
  const fail = (entry: { id: string; variant?: string }, msg: string) => {
    if (entry.variant) { deps.log(`${entry.id}: skipped variant (${msg})`); return; }
    failed++;
    deps.err(`${entry.id}: ${msg}`);
  };

  // Main photos first: a variant is only useful when its person has a main photo to fall back to.
  const ordered = [...refEntries.filter(e => !e.variant), ...refEntries.filter(e => e.variant)];
  for (const entry of ordered) {
    const link = entry.person && entry.variant ? { person: entry.person, variant: entry.variant } : {};
    if (entry.variant && !outHeads.some(h => h.id === entry.person)) {
      fail(entry, `${entry.person} has no usable main photo`);
      continue;
    }
    const outPath = join(headsDir, `${entry.id}.png`);
    if (existsSync(outPath) && !force && existingById.has(entry.id)) {
      outHeads.push({ ...existingById.get(entry.id)!, ...link });
      deps.log(`${entry.id}: already cut (${outPath})`);
      continue;
    }
    const refFile = findRefFile(refsDir, entry.id, entry.file);
    if (!refFile) {
      fail(entry, "missing reference file in refs/");
      continue;
    }
    try {
      let bytes: Buffer = readFileSync(refFile);
      let segments = await segment(bytes);
      let retried = false;

      // Wide/full-body pre-pass: re-crop tightly around the detected face if it is small.
      const meta = await sharp(bytes).rotate().metadata();
      const w = meta.width ?? 0;
      const h = meta.height ?? 0;
      if (w > 0 && h > 0) {
        const original = bytes;
        const firstPass = combineSegmentMasks(segments, w, h);
        let usable = hasUsableFace(firstPass);
        const recrop = async (box: CropBox) => {
          bytes = await sharp(original).rotate().extract(box).toBuffer();
          segments = await segment(bytes);
          usable = hasUsableFace(combineSegmentMasks(segments, box.width, box.height));
        };
        if (firstPass.faceAreaRatio > 0 && firstPass.faceAreaRatio < WIDE_PORTRAIT_FACE_RATIO) {
          const box = computePaddedFaceCrop(firstPass.faceCoreMask, w, h);
          if (box) await recrop(box);
        }
        // Second chance for a face the parser half-read (no eyes, or no nose and mouth).
        const square = usable ? null : computeSquareFaceCrop(firstPass.faceCoreMask, w, h);
        if (square) { await recrop(square); retried = true; }
      }

      const result = await buildPhotoHeadCutout(bytes, segments, { outline });
      if (retried && !isHeadShaped(result)) throw new Error("no usable human face detected (the cutout is not head-shaped)");
      writeFileSync(outPath, result.png);
      const item: HeadManifestEntry = {
        id: entry.id,
        ...link,
        file: `heads/${entry.id}.png`,
        width: result.width,
        height: result.height,
        anchorY: result.anchorY,
        ...(entry.sourceUrl ? { sourceUrl: entry.sourceUrl } : {}),
        ...(entry.license ? { license: entry.license } : {}),
      };
      outHeads.push(item);
      deps.log(`${entry.id}: cut ${outPath} (${result.width}x${result.height}, anchorY=${result.anchorY})`);
    } catch (err) {
      fail(entry, (err as Error).message);
    }
  }

  writeFileSync(headManifestPath, JSON.stringify({ heads: outHeads }, null, 2) + "\n");
  return failed ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main(process.argv.slice(2), { log: console.log, err: console.error }).then(code => {
    process.exitCode = code;
  });
}
