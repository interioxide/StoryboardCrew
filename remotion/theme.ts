import type { PlanLayout, RenderPlan } from "../src/render/types.js";
import "@fontsource/nunito/800.css";
import "@fontsource/nunito/900.css";
import "@fontsource/poppins/400.css";
import "@fontsource/poppins/700.css";
import "@fontsource/poppins/800.css";
import "@fontsource/poppins/900.css";
import "@fontsource/oswald/700.css";
import { loadDocFonts } from "./lib/docTexture";

export const FONT = "Nunito, 'Arial Rounded MT Bold', sans-serif";
export const FONT_FAMILY = "Nunito";
export const CAPTION_FONT = "'Poppins', 'Nunito', 'Arial Black', sans-serif";
export const CAPTION_FONT_FAMILY = "Poppins";
export const THUMBNAIL_FONT = "'Oswald', 'Poppins', 'Arial Narrow', sans-serif";
export const THUMBNAIL_FONT_FAMILY = "Oswald";

/** Loads the bundled fonts once; components wait for them before measuring text. */
export const fontsReady: Promise<void> = Promise.all([
  document.fonts.load(`900 80px ${FONT_FAMILY}`),
  document.fonts.load(`800 80px ${FONT_FAMILY}`),
  document.fonts.load(`900 60px ${CAPTION_FONT_FAMILY}`),
  document.fonts.load(`800 60px ${CAPTION_FONT_FAMILY}`),
  document.fonts.load(`700 24px ${CAPTION_FONT_FAMILY}`),
  document.fonts.load(`400 24px ${CAPTION_FONT_FAMILY}`),
  document.fonts.load(`700 80px ${THUMBNAIL_FONT_FAMILY}`),
  // Document-reveal fonts load up front: a 3D canvas frame is drawn before a late font could arrive.
  loadDocFonts(),
]).then(() => undefined, () => undefined);

/** A lighter tint of a hex color, for soft shapes. */
export function tint(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * amount);
  const r = mix((n >> 16) & 255), g = mix((n >> 8) & 255), b = mix(n & 255);
  return `rgb(${r}, ${g}, ${b})`;
}

/** 9:16 fallback layout of the 1080×1920 frame, for plans saved without `layout` (safe-zoned for Shorts/Reels/TikTok top UI, bottom 20 %, and right edge). */
export const LAYOUT = {
  headline: { top: 220, left: 60, width: 960, height: 220 },
  stage: { top: 280, left: 0, width: 1080, height: 1060 },
  content: { top: 260, left: 80, width: 920, height: 660 },
  captions: { top: 1330, left: 60, right: 140, height: 260 },
} as const;

/** The plan's frame regions; old plans without `layout` fall back to the 9:16 `LAYOUT`. */
export function layoutOf(plan: { layout?: RenderPlan["layout"] }): PlanLayout {
  return plan.layout ?? { orientation: "portrait", ...LAYOUT, scrim: false };
}

/** `rgba()` of a `#rrggbb` color at the given alpha. */
export function rgba(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
