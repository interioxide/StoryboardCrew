import { frameFor } from "../render/format.js";
import type { VideoFormat } from "./scriptJson.js";
const ASSET_PATH_RE = /^assets\/[a-z0-9._-]+\.svg$/i;

/** Returns an error message if `relPath` is not a clean `assets/<file>.svg` path, else null. */
export function validateIllustrationPath(relPath: string): string | null {
  const trimmed = relPath.trim();
  if (!ASSET_PATH_RE.test(trimmed) || trimmed.includes("..")) {
    return `invalid path "${relPath}" (must be "assets/<name>.svg" with no subdirectories or "..")`;
  }
  return null;
}

/** Validates that `svg` is a safe, self-contained static SVG with a viewBox. */
export function validateSvg(svg: string, format: VideoFormat = "short-9x16"): string[] {
  const frame = frameFor(format);
  const wantVb = `0 0 ${frame.width} ${frame.height}`;
  const errs: string[] = [];
  const s = svg.trim().replace(/^(?:<\?xml[\s\S]*?\?>\s*|<!--[\s\S]*?-->\s*)*/i, "");
  if (!/^<svg\b[^>]*>/i.test(s) || !/<\/svg>\s*$/i.test(s)) {
    errs.push("must contain a single root <svg>...</svg> element with no leading markup");
  }
  const openTag = s.match(/^<svg\b[^>]*>/i)?.[0] ?? "";
  if (openTag && !/\bviewBox\s*=\s*["'][^"']+["']/i.test(openTag)) {
    errs.push(format === "landscape-16x9"
      ? `root <svg> must define a viewBox (viewBox="${wantVb}" for a 16:9 video)`
      : 'root <svg> must define a viewBox (e.g. viewBox="0 0 1080 1200")');
  } else if (openTag && format === "landscape-16x9") {
    const vb = openTag.match(/\bviewBox\s*=\s*["']([^"']+)["']/i)?.[1]?.trim().split(/[\s,]+/).join(" ");
    if (vb !== wantVb) errs.push(`viewBox must be "${wantVb}" for a 16:9 video (got "${vb}")`);
  }
  if (/<script\b/i.test(s)) errs.push("forbidden <script> element");
  if (/<foreignObject\b/i.test(s)) errs.push("forbidden <foreignObject> element");
  if (/(?:[\s/"'`])on[a-z]+\s*=/i.test(s)) errs.push("forbidden inline event handler attribute");
  if (/javascript\s*:/i.test(s)) errs.push("forbidden javascript: URI");
  if (/\b(?:xlink:href|href|src)\s*=\s*["']?\s*(?:https?:|\/\/|file:)/i.test(s)) {
    errs.push("forbidden external URL reference (SVGs must be self-contained)");
  }
  if (/\b(?:xlink:href|href|src)\s*=\s*["']?\s*data:/i.test(s)) {
    errs.push("forbidden data: URI (SVGs must be pure vector markup)");
  }
  if (/@import\b/i.test(s) || /url\(\s*["']?\s*(?:https?:|\/\/|file:|data:)/i.test(s)) {
    errs.push("forbidden external URL or @import in CSS");
  }
  if (/<(?:animate|set)\b[^>]*\battributeName\s*=\s*["']?(?:xlink:)?href\b/i.test(s)) {
    errs.push("forbidden SMIL animation targeting href");
  }
  return errs;
}

/** Prefixes SVG `id` attributes and local `#id` references so multiple scenes never collide. */
export function scopeSvgIds(svg: string, prefix: string): string {
  const safe = prefix.replace(/[^a-zA-Z0-9_-]/g, "_");
  return svg
    .replace(/\bid\s*=\s*(["'])([^"']+)\1/g, (_, q: string, id: string) => `id=${q}${safe}-${id}${q}`)
    .replace(/url\(\s*(["']?)#([^)\s"']+)\1\s*\)/g, (_, q: string, id: string) => `url(${q}#${safe}-${id}${q})`)
    .replace(/\b(xlink:href|href)\s*=\s*(["'])#([^"']+)\2/g, (_, attr: string, q: string, id: string) => `${attr}=${q}#${safe}-${id}${q}`);
}
