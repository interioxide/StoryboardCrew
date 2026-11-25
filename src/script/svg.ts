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
export function validateSvg(svg: string): string[] {
  const errs: string[] = [];
  const s = svg.trim();
  if (!/<svg\b[^>]*>/i.test(s) || !/<\/svg>\s*$/i.test(s)) {
    errs.push("must contain a root <svg>...</svg> element");
  }
  const openTag = s.match(/<svg\b[^>]*>/i)?.[0] ?? "";
  if (openTag && !/\bviewBox\s*=\s*["'][^"']+["']/i.test(openTag)) {
    errs.push('root <svg> must define a viewBox (e.g. viewBox="0 0 1080 1200")');
  }
  if (/<script\b/i.test(s)) errs.push("forbidden <script> element");
  if (/<foreignObject\b/i.test(s)) errs.push("forbidden <foreignObject> element");
  if (/\son[a-z]+\s*=/i.test(s)) errs.push("forbidden inline event handler attribute");
  if (/javascript:/i.test(s)) errs.push("forbidden javascript: URI");
  if (/\b(?:xlink:href|href|src)\s*=\s*["']\s*https?:\/\//i.test(s)) {
    errs.push("forbidden external URL reference (SVGs must be self-contained)");
  }
  return errs;
}

/** Prefixes SVG `id` attributes and local `#id` references so multiple scenes never collide. */
export function scopeSvgIds(svg: string, prefix: string): string {
  const safe = prefix.replace(/[^a-zA-Z0-9_-]/g, "_");
  return svg
    .replace(/\bid=(["'])([^"']+)\1/g, (_, q: string, id: string) => `id=${q}${safe}-${id}${q}`)
    .replace(/url\(#([^)\s"']+)\)/g, (_, id: string) => `url(#${safe}-${id})`)
    .replace(/\b(xlink:href|href)=(["'])#([^"']+)\2/g, (_, attr: string, q: string, id: string) => `${attr}=${q}#${safe}-${id}${q}`);
}
