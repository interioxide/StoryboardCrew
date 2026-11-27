import "@fontsource/nunito/800.css";
import "@fontsource/nunito/900.css";
import "@fontsource/montserrat/800.css";
import "@fontsource/montserrat/900.css";

export const FONT = "Nunito, 'Arial Rounded MT Bold', sans-serif";
export const FONT_FAMILY = "Nunito";
export const CAPTION_FONT = "'Montserrat', 'Nunito', 'Arial Black', sans-serif";
export const CAPTION_FONT_FAMILY = "Montserrat";

/** Loads the bundled fonts once; components wait for them before measuring text. */
export const fontsReady: Promise<void> = Promise.all([
  document.fonts.load(`900 80px ${FONT_FAMILY}`),
  document.fonts.load(`800 80px ${FONT_FAMILY}`),
  document.fonts.load(`900 60px ${CAPTION_FONT_FAMILY}`),
  document.fonts.load(`800 60px ${CAPTION_FONT_FAMILY}`),
]).then(() => undefined, () => undefined);

/** A lighter tint of a hex color, for soft shapes. */
export function tint(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * amount);
  const r = mix((n >> 16) & 255), g = mix((n >> 8) & 255), b = mix(n & 255);
  return `rgb(${r}, ${g}, ${b})`;
}

/** Layout of the 1080×1920 frame (safe-zoned for Shorts/Reels/TikTok top UI, bottom 20 %, and right edge). */
export const LAYOUT = {
  headline: { top: 220, left: 60, width: 960, height: 220 },
  stage: { top: 280, left: 0, width: 1080, height: 1060 },
  content: { top: 260, left: 80, width: 920, height: 660 },
  mascot: { left: 690, top: 840, size: 330 },
  captions: { top: 1330, left: 60, right: 140, height: 260 },
} as const;
