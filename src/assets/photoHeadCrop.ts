import sharp from "sharp";

/** Semantic labels produced by `Xenova/face-parsing` (CelebAMask-HQ / SegFormer). */
export const KEEP_FACE_HAIR_LABELS = new Set([
  "skin",
  "l_brow", "r_brow",
  "l_eye", "r_eye",
  "eye_g",
  "l_ear", "r_ear",
  "nose",
  "mouth", "u_lip", "l_lip",
  "hair",
]);

export const FACE_CORE_LABELS = new Set([
  "skin", "l_eye", "r_eye", "nose", "mouth", "u_lip", "l_lip",
]);

export const MIN_PHOTO_DIMENSION = 200;
export const MAX_CUTOUT_EDGE = 512;
export const MIN_FACE_CORE_RATIO = 0.01;
export const WIDE_PORTRAIT_FACE_RATIO = 0.12;
export const MIN_PHOTOVARIANCE = 2.0;

export type SegmentMask = {
  label: string;
  width: number;
  height: number;
  /** Row-major mask bytes (0..255). */
  data: Uint8Array;
};

export type CropBox = { left: number; top: number; width: number; height: number };

export type CutoutResult = {
  png: Buffer;
  width: number;
  height: number;
  /** Normalized Y (0 = bottom edge, 1 = top edge) of the lowest chin/skin pixel for neck seating. */
  anchorY: number;
  faceAreaRatio: number;
  textureVariance: number;
  /** Share of the cutout's box covered by the head. */
  headFill: number;
};

/** Checks whether the raw image meets the minimum photographic resolution requirement. */
export function assertMinimumResolution(width: number, height: number): void {
  if (width < MIN_PHOTO_DIMENSION || height < MIN_PHOTO_DIMENSION) {
    throw new Error(`image too small (${width}x${height}; minimum ${MIN_PHOTO_DIMENSION}x${MIN_PHOTO_DIMENSION})`);
  }
}

/**
 * Computes mean local horizontal gradient variance on grayscale luminance.
 * Rejects flat-fill vector graphics / solid cartoons while accepting real photographs
 * (even clean studio headshots and archival B&W portraits).
 */
export function computeTextureVariance(rgb: Uint8Array, width: number, height: number, channels: number): number {
  let sum = 0;
  let sumSq = 0;
  let count = 0;
  const step = Math.max(1, Math.floor(Math.min(width, height) / 160));
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x + step < width; x += step) {
      const i1 = (y * width + x) * channels;
      const i2 = (y * width + x + step) * channels;
      const l1 = 0.299 * (rgb[i1] ?? 0) + 0.587 * (rgb[i1 + 1] ?? 0) + 0.114 * (rgb[i1 + 2] ?? 0);
      const l2 = 0.299 * (rgb[i2] ?? 0) + 0.587 * (rgb[i2 + 1] ?? 0) + 0.114 * (rgb[i2 + 2] ?? 0);
      const d = Math.abs(l2 - l1);
      sum += d;
      sumSq += d * d;
      count++;
    }
  }
  if (count === 0) return 0;
  const mean = sum / count;
  return Math.max(0, sumSq / count - mean * mean);
}

/** Builds a binary head+hair mask and a binary face-core mask from face-parsing segments. */
export function combineSegmentMasks(segments: SegmentMask[], width: number, height: number): {
  headMask: Uint8Array;
  faceCoreMask: Uint8Array;
  skinMask: Uint8Array;
  faceAreaRatio: number;
  hasEyes: boolean;
  hasNoseOrMouth: boolean;
} {
  const n = width * height;
  const headMask = new Uint8Array(n);
  const faceCoreMask = new Uint8Array(n);
  const skinMask = new Uint8Array(n);
  let hasEyes = false;
  let hasNoseOrMouth = false;

  for (const seg of segments) {
    if (seg.width !== width || seg.height !== height) continue;
    const label = seg.label.toLowerCase();
    const keepHead = KEEP_FACE_HAIR_LABELS.has(label);
    const keepCore = FACE_CORE_LABELS.has(label);
    if (!keepHead && !keepCore) continue;
    for (let i = 0; i < n; i++) {
      if ((seg.data[i] ?? 0) >= 128) {
        if (keepHead) headMask[i] = 255;
        if (keepCore) faceCoreMask[i] = 255;
        if (label === "skin") skinMask[i] = 255;
        if (label === "l_eye" || label === "r_eye" || label === "eye_g") hasEyes = true;
        if (label === "nose" || label === "mouth" || label === "u_lip" || label === "l_lip") hasNoseOrMouth = true;
      }
    }
  }

  let coreCount = 0;
  for (let i = 0; i < n; i++) if (faceCoreMask[i]) coreCount++;
  return {
    headMask,
    faceCoreMask,
    skinMask,
    faceAreaRatio: n > 0 ? coreCount / n : 0,
    hasEyes,
    hasNoseOrMouth,
  };
}

/** Retains only the largest 4-connected component in a binary mask (removes stray background islands). */
export function keepLargestComponent(mask: Uint8Array, width: number, height: number): Uint8Array {
  const n = width * height;
  const visited = new Uint8Array(n);
  let bestCount = 0;
  let bestLabel = 0;
  const labels = new Int32Array(n);
  const queue = new Int32Array(n);
  let nextLabel = 0;

  for (let i = 0; i < n; i++) {
    if (!mask[i] || visited[i]) continue;
    nextLabel++;
    let head = 0;
    let tail = 0;
    queue[tail++] = i;
    visited[i] = 1;
    labels[i] = nextLabel;
    while (head < tail) {
      const idx = queue[head++]!;
      const x = idx % width;
      const y = (idx - x) / width;
      if (x > 0) {
        const nb = idx - 1;
        if (mask[nb] && !visited[nb]) { visited[nb] = 1; labels[nb] = nextLabel; queue[tail++] = nb; }
      }
      if (x + 1 < width) {
        const nb = idx + 1;
        if (mask[nb] && !visited[nb]) { visited[nb] = 1; labels[nb] = nextLabel; queue[tail++] = nb; }
      }
      if (y > 0) {
        const nb = idx - width;
        if (mask[nb] && !visited[nb]) { visited[nb] = 1; labels[nb] = nextLabel; queue[tail++] = nb; }
      }
      if (y + 1 < height) {
        const nb = idx + width;
        if (mask[nb] && !visited[nb]) { visited[nb] = 1; labels[nb] = nextLabel; queue[tail++] = nb; }
      }
    }
    if (tail > bestCount) {
      bestCount = tail;
      bestLabel = nextLabel;
    }
  }

  const out = new Uint8Array(n);
  if (bestLabel === 0) return out;
  for (let i = 0; i < n; i++) {
    if (labels[i] === bestLabel) out[i] = 255;
  }
  return out;
}

/** 3x3 binary dilation or erosion (used for morphological close to heal tiny mask pinholes). */
function morphStep(mask: Uint8Array, width: number, height: number, dilate: boolean): Uint8Array {
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let hit = dilate ? false : true;
      for (let dy = -1; dy <= 1 && hit === !dilate; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) { if (!dilate) hit = false; continue; }
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= width) { if (!dilate) hit = false; continue; }
          const v = (mask[ny * width + nx] ?? 0) > 0;
          if (dilate && v) { hit = true; break; }
          if (!dilate && !v) { hit = false; break; }
        }
      }
      out[y * width + x] = hit ? 255 : 0;
    }
  }
  return out;
}

export function morphologicalClose(mask: Uint8Array, width: number, height: number, radius = 1): Uint8Array {
  let cur = mask;
  for (let i = 0; i < radius; i++) cur = morphStep(cur, width, height, true);
  for (let i = 0; i < radius; i++) cur = morphStep(cur, width, height, false);
  return cur;
}

/**
 * Whether a cutout has the outline of a head: upright and solid. Real cutouts measured 0.66-0.83 wide per unit of
 * height and at least 0.63 full; clothing misread as skin came out wide (1.45) and ragged (0.46).
 */
export function isHeadShaped(c: Pick<CutoutResult, "width" | "height" | "headFill">): boolean {
  return c.width / c.height <= 1.1 && c.headFill >= 0.55;
}

/** Whether a parsed photo shows a face clear enough to cut out. */
export function hasUsableFace(m: Pick<ReturnType<typeof combineSegmentMasks>, "faceAreaRatio" | "hasEyes" | "hasNoseOrMouth">): boolean {
  return m.faceAreaRatio >= MIN_FACE_CORE_RATIO && m.hasEyes && m.hasNoseOrMouth;
}

function maskBounds(mask: Uint8Array, width: number, height: number): { minX: number; minY: number; maxX: number; maxY: number } | null {
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((mask[y * width + x] ?? 0) > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return maxX < minX || maxY < minY ? null : { minX, minY, maxX, maxY };
}

/**
 * Tighter square crop around a detected face. The face parser squashes its input to a square, so in a tall crop
 * narrow (smiling) eyes can vanish; a square one keeps them.
 */
export function computeSquareFaceCrop(mask: Uint8Array, width: number, height: number): CropBox | null {
  const b = maskBounds(mask, width, height);
  if (!b) return null;
  const fw = b.maxX - b.minX + 1;
  const fh = b.maxY - b.minY + 1;
  const side = Math.min(width, height, Math.max(MIN_PHOTO_DIMENSION, Math.round(Math.max(fw, fh) * 1.8)));
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2 - fh * 0.1; // room for the hair crown
  return {
    left: Math.max(0, Math.min(width - side, Math.round(cx - side / 2))),
    top: Math.max(0, Math.min(height - side, Math.round(cy - side / 2))),
    width: side,
    height: side,
  };
}

/** Computes a generous crop box around a detected face mask for a high-resolution second pass. */
export function computePaddedFaceCrop(mask: Uint8Array, width: number, height: number): CropBox | null {
  const b = maskBounds(mask, width, height);
  if (!b) return null;
  const { minX, minY, maxX, maxY } = b;
  const fw = maxX - minX + 1;
  const fh = maxY - minY + 1;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2 - fh * 0.14; // shift up slightly to include full hair crown
  const cw = Math.min(width, Math.max(MIN_PHOTO_DIMENSION, Math.round(fw * 2.2)));
  const ch = Math.min(height, Math.max(MIN_PHOTO_DIMENSION, Math.round(fh * 2.6)));
  const left = Math.max(0, Math.min(width - cw, Math.round(cx - cw / 2)));
  const top = Math.max(0, Math.min(height - ch, Math.round(cy - ch / 2)));
  return { left, top, width: cw, height: ch };
}

/** Computes the normalized bottom-up chin/neck anchor ratio from the lowest skin pixel inside the cropped bounds. */
export function computeAnchorY(skinMask: Uint8Array, width: number, height: number): number {
  let maxY = -1;
  for (let y = height - 1; y >= 0; y--) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      if ((skinMask[row + x] ?? 0) > 0) {
        maxY = y;
        break;
      }
    }
    if (maxY >= 0) break;
  }
  if (maxY < 0) return 0.08;
  // Convert top-down pixel coordinate to bottom-up normalized ratio (clamped to reasonable neck range).
  const bottomUp = (height - 1 - maxY) / Math.max(1, height);
  return Number(Math.max(0.02, Math.min(0.4, bottomUp)).toFixed(3));
}

/** Adds an optional dark ink cutout rim (#1D1D1F) around an RGBA cutout buffer. */
export function applyInkOutline(rgba: Uint8Array, width: number, height: number, radius = 2): Uint8Array {
  const out = new Uint8Array(rgba);
  const inkR = 0x1d, inkG = 0x1d, inkB = 0x1f;
  const r2 = radius * radius;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const a = rgba[idx + 3] ?? 0;
      if (a >= 200) continue;
      let maxNbrA = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -radius; dx <= radius; dx++) {
          if (dx * dx + dy * dy > r2) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          const na = rgba[(ny * width + nx) * 4 + 3] ?? 0;
          if (na > maxNbrA) maxNbrA = na;
        }
      }
      if (maxNbrA >= 160) {
        // Blend original edge pixel over the dark ink rim.
        const fg = a / 255;
        const rimA = maxNbrA / 255;
        out[idx] = Math.round((rgba[idx] ?? 0) * fg + inkR * (1 - fg));
        out[idx + 1] = Math.round((rgba[idx + 1] ?? 0) * fg + inkG * (1 - fg));
        out[idx + 2] = Math.round((rgba[idx + 2] ?? 0) * fg + inkB * (1 - fg));
        out[idx + 3] = Math.round(Math.max(fg, rimA) * 255);
      }
    }
  }
  return out;
}

/**
 * Turns a raw photograph buffer and its face-parsing segments into a tightly cropped,
 * feathered, transparent RGBA PNG with chin/neck anchor metadata.
 */
export async function buildPhotoHeadCutout(
  imageBytes: Buffer,
  segments: SegmentMask[],
  opts: { outline?: boolean; maxEdge?: number } = {},
): Promise<CutoutResult> {
  const { data: rgb, info } = await sharp(imageBytes).rotate().ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  assertMinimumResolution(width, height);

  const textureVariance = computeTextureVariance(rgb, width, height, channels);
  if (textureVariance < MIN_PHOTOVARIANCE) {
    throw new Error(`image appears flat/non-photographic (texture variance ${textureVariance.toFixed(2)})`);
  }

  const combined = combineSegmentMasks(segments, width, height);
  if (!hasUsableFace(combined)) {
    throw new Error("no usable human face detected (missing eyes, nose/mouth, or insufficient face area)");
  }

  const cleaned = keepLargestComponent(morphologicalClose(combined.headMask, width, height, 1), width, height);
  let activeCount = 0;
  for (let i = 0; i < cleaned.length; i++) if (cleaned[i]) activeCount++;
  if (activeCount < 25) {
    throw new Error("empty or corrupt head mask");
  }

  // Feather alpha channel by ~1.5 px for smooth anti-aliased cutout edges.
  const { data: featheredAlpha, info: alphaInfo } = await sharp(Buffer.from(cleaned), { raw: { width, height, channels: 1 } })
    .blur(1.5)
    .raw()
    .toBuffer({ resolveWithObject: true });

  const rgba = new Uint8Array(width * height * 4);
  const alphaStride = alphaInfo.channels;
  for (let i = 0; i < width * height; i++) {
    const src = i * channels;
    const dst = i * 4;
    rgba[dst] = rgb[src] ?? 0;
    rgba[dst + 1] = rgb[src + 1] ?? 0;
    rgba[dst + 2] = rgb[src + 2] ?? 0;
    rgba[dst + 3] = featheredAlpha[i * alphaStride] ?? 0;
  }

  // Find tight bounding box around non-transparent pixels.
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((rgba[(y * width + x) * 4 + 3] ?? 0) > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) throw new Error("empty cutout after alpha thresholding");

  const pad = opts.outline === false ? 2 : 5;
  const cropLeft = Math.max(0, minX - pad);
  const cropTop = Math.max(0, minY - pad);
  const cropW = Math.min(width - cropLeft, maxX - minX + 1 + pad * 2);
  const cropH = Math.min(height - cropTop, maxY - minY + 1 + pad * 2);

  // Extract cropped RGBA and skin mask for accurate anchorY.
  const croppedRgba = new Uint8Array(cropW * cropH * 4);
  const croppedSkin = new Uint8Array(cropW * cropH);
  for (let y = 0; y < cropH; y++) {
    for (let x = 0; x < cropW; x++) {
      const si = (cropTop + y) * width + (cropLeft + x);
      const di = y * cropW + x;
      croppedRgba.set(rgba.subarray(si * 4, si * 4 + 4), di * 4);
      croppedSkin[di] = combined.skinMask[si] ?? 0;
    }
  }

  let filled = 0;
  for (let i = 3; i < croppedRgba.length; i += 4) if (croppedRgba[i]! > 127) filled++;

  const anchorY = computeAnchorY(croppedSkin, cropW, cropH);
  const outlined = opts.outline === false ? croppedRgba : applyInkOutline(croppedRgba, cropW, cropH, 2);

  const maxEdge = opts.maxEdge ?? MAX_CUTOUT_EDGE;
  const scale = Math.min(1, maxEdge / Math.max(cropW, cropH));
  const outW = Math.max(1, Math.round(cropW * scale));
  const outH = Math.max(1, Math.round(cropH * scale));

  const png = await sharp(Buffer.from(outlined), { raw: { width: cropW, height: cropH, channels: 4 } })
    .resize(outW, outH, { fit: "fill" })
    .png()
    .toBuffer();

  return {
    png,
    width: outW,
    height: outH,
    anchorY,
    faceAreaRatio: combined.faceAreaRatio,
    textureVariance,
    headFill: filled / (cropW * cropH),
  };
}
