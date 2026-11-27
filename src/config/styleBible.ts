import { readFileSync } from "node:fs";
import { load } from "js-yaml";
import { ConfigError } from "./errors.js";
import { StyleBibleSchema, type StyleBible } from "./styleBibleTypes.js";

export { StyleBibleSchema, type StyleBible } from "./styleBibleTypes.js";

let cachedPath: string | null = null;
let cachedValue: StyleBible | null = null;

/** Parse and validate config/style_bible.yaml (single source of truth). */
export function loadStyleBible(path = "config/style_bible.yaml", bypassCache = false): StyleBible {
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

/** Convert a 24fps frame count from the style bible to any target export fps (e.g. 30fps). */
export function framesAtFps(framesAt24: number, targetFps: number, baseFps = 24): number {
  return Math.max(1, Math.round((framesAt24 * targetFps) / baseFps));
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
