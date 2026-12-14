export const SEAL_MOTIFS = [
  "bsp",
  "eagle",
  "scales",
  "globe",
  "star-wreath",
  "bank",
  "crown",
  "cross-keys",
  "shield",
  "sun-rays",
  "torch",
  "anchor",
  "wax",
] as const;

export type SealMotif = (typeof SEAL_MOTIFS)[number];

export const BADGE_SHAPES = [
  "round",
  "shield",
  "star",
  "ribbon-medal",
  "id-card",
  "lapel-pin",
] as const;

export type BadgeShape = (typeof BADGE_SHAPES)[number];

export const BADGE_MOTIFS = [
  "star",
  "eagle",
  "scales",
  "cross",
  "sun",
  "crown",
  "stripes",
  "press",
  "medical",
] as const;

export type BadgeMotif = (typeof BADGE_MOTIFS)[number];

export type CurvedLegendMetrics = {
  fontPx: number;
  maxArc: number;
  trackingPx: number;
};

/**
 * Pure typography auto-fitter for curved seal legends so long institution titles
 * (up to 40 chars) scale smoothly and never collide with flanking star dividers.
 */
export function fitCurvedLegendMetrics(
  text: string,
  radius: number,
  top: boolean,
  baseFontPx: number,
): CurvedLegendMetrics {
  const len = Math.max(1, text.trim().length);
  // Keep clear angular margin from the left/right flanking stars at ±pi/2 from top/bottom
  const maxArc = top ? Math.PI * 0.84 : Math.PI * 0.54;
  const maxLinearW = radius * maxArc;
  // Approximate uppercase bold glyph width (~0.66 * fontPx) + tracking
  const estAtBase = len * (baseFontPx * 0.66 + 2.5);
  const scale = estAtBase > maxLinearW ? maxLinearW / estAtBase : 1;
  const fontPx = Math.max(13, Math.round(baseFontPx * scale));
  const trackingPx = scale < 0.8 ? 1.2 : 2.6;
  return { fontPx, maxArc, trackingPx };
}

/** World-space `[width, height]` of the chest badge plane for each silhouette shape. */
export function badgePlaneSize(shape: BadgeShape = "round"): readonly [number, number] {
  switch (shape) {
    case "ribbon-medal":
      return [0.135, 0.2];
    case "id-card":
      return [0.145, 0.195];
    case "lapel-pin":
      return [0.105, 0.105];
    case "shield":
      return [0.155, 0.175];
    case "star":
      return [0.165, 0.165];
    case "round":
    default:
      return [0.155, 0.155];
  }
}
