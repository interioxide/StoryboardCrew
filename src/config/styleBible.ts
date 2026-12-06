import { readFileSync } from "node:fs";
import { load } from "js-yaml";
import { ConfigError } from "./errors.js";
import { StyleBibleSchema, type StyleBible } from "./styleBibleTypes.js";
import type { VideoFormat } from "../script/scriptJson.js";
import type { Region } from "../render/types.js";

export { StyleBibleSchema, type StyleBible } from "./styleBibleTypes.js";

let cachedPath: string | null = null;
let cachedValue: StyleBible | null = null;

/** Parse and validate a channel's style_bible.yaml (channels/<id>/style_bible.yaml). */
export function loadStyleBible(path: string, bypassCache = false): StyleBible {
  if (!bypassCache && cachedValue && cachedPath === path) return cachedValue;
  let raw: string;
  try {
    raw = readFileSync(path, "utf8");
  } catch (e) {
    throw new ConfigError(`${path} could not be read: ${(e as Error).message}`);
  }
  let parsedYaml: unknown;
  try {
    parsedYaml = load(raw);
  } catch (e) {
    throw new ConfigError(`${path} is not valid YAML: ${(e as Error).message}`);
  }
  const r = StyleBibleSchema.safeParse(parsedYaml);
  if (!r.success) {
    const msgs = r.error.issues.map(i => `${i.path.join(".") || "(root)"}: ${i.message}`).join("; ");
    throw new ConfigError(`${path} is invalid: ${msgs}`);
  }
  cachedPath = path;
  cachedValue = r.data;
  return r.data;
}

/** Convert a style-bible frame count (written at `baseFps`, the bible's canvas.fps) to any target fps. */
export function framesAtFps(frames: number, targetFps: number, baseFps = 30): number {
  return Math.max(1, Math.round((frames * targetFps) / baseFps));
}

/** Pixel boundaries of the UI-free safe content box derived from style_bible.yaml. */
export function safeZonePixels(bible: StyleBible) {
  const { width, height } = bible.canvas;
  const top = Math.round(height * bible.safe_zones.top);
  const bottom = Math.round(height * (1 - bible.safe_zones.bottom));
  const right = Math.round(width * (1 - bible.safe_zones.right));
  const left = 48;
  return { left, top, right, bottom, width: right - left, height: bottom - top };
}

export type FormatStyle = {
  canvas: { width: number; height: number };
  safe_zones: { top: number; bottom: number; left: number; right: number };
  /** `position_y_pct`: 16:9 caption line centre; `band_height_px`: 16:9 caption band height (one caption line plus padding). */
  captions: { position_y_pct: number; band_height_px?: number };
  headline_band: { y: [number, number] };
  stage: Region;
  content?: Region;
  mascot?: { left: number; top: number; size: number };
  hook_max_seconds: number;
};

/** Built-in 16:9 values; a channel's `formats.landscape-16x9` block overrides them field by field. */
export const LANDSCAPE_DEFAULTS: FormatStyle = {
  canvas: { width: 1920, height: 1080 },
  safe_zones: { top: 0.05, bottom: 0.08, left: 0.04, right: 0.04 },
  // 130 px: one line of the largest caption type (92 px × 1.15 + 4 px, see remotion/templates/boxes.ts CAPTION_TYPE) plus ~10 px each side.
  captions: { position_y_pct: 0.86, band_height_px: 130 },
  headline_band: { y: [60, 220] },
  stage: { top: 0, left: 0, width: 1920, height: 1080 },
  // 300 px mascot, 20 px above the caption band
  mascot: { left: 1450, top: 544, size: 300 },
  hook_max_seconds: 5,
};

/** Frame, safe zones and caption/headline placement for one format, from the style bible. */
export function formatStyle(sb: StyleBible, f: VideoFormat): FormatStyle {
  if (f === "short-9x16") {
    const { width, height } = sb.canvas;
    return {
      canvas: { width, height },
      safe_zones: { top: sb.safe_zones.top, bottom: sb.safe_zones.bottom, left: sb.safe_zones.left ?? 0.04, right: sb.safe_zones.right },
      captions: { position_y_pct: sb.captions.position_y_pct },
      headline_band: { y: [220, 440] },
      stage: { top: 280, left: 0, width, height: 1060 },
      hook_max_seconds: sb.pacing.hook_s,
    };
  }
  const d = LANDSCAPE_DEFAULTS;
  const o = sb.formats?.["landscape-16x9"] ?? {};
  return {
    canvas: { ...d.canvas, ...o.canvas },
    safe_zones: { ...d.safe_zones, ...o.safe_zones },
    captions: { ...d.captions, ...o.captions },
    headline_band: { y: o.headline_band?.y ?? d.headline_band.y },
    stage: { ...d.stage, ...o.stage },
    ...(o.content ? { content: { top: 0, left: 0, width: 0, height: 0, ...o.content } } : {}),
    mascot: { ...d.mascot!, ...o.mascot },
    hook_max_seconds: o.hook_max_seconds ?? d.hook_max_seconds,
  };
}
