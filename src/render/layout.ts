import type { StyleBible } from "../config/styleBibleTypes.js";
import type { VideoFormat } from "../script/scriptJson.js";
import type { PlanLayout } from "./types.js";
import { formatStyle, LANDSCAPE_DEFAULTS } from "../config/styleBible.js";

/** Layout of the 1080×1920 frame (same values as remotion/theme.ts LAYOUT). */
export const LAYOUT_9x16: PlanLayout = {
  orientation: "portrait",
  headline: { top: 220, left: 60, width: 960, height: 220 },
  stage: { top: 280, left: 0, width: 1080, height: 1060 },
  content: { top: 260, left: 80, width: 920, height: 660 },
  mascot: { left: 690, top: 840, size: 330 },
  captions: { top: 1330, left: 60, right: 140, height: 260 },
  scrim: false,
};

export function layoutFor(format: VideoFormat, styleBible?: StyleBible): PlanLayout {
  if (format === "short-9x16") return LAYOUT_9x16;
  const fs = styleBible ? formatStyle(styleBible, format) : LANDSCAPE_DEFAULTS;
  const { width: W, height: H } = fs.canvas;
  const { safe_zones: safe, headline_band: { y: band } } = fs;
  const left = Math.round(W * safe.left);
  const top = Math.round(H * safe.top);
  const contentW = W - left - Math.round(W * safe.right);
  const safeBottom = H - Math.round(H * safe.bottom);
  // Caption band: centred on position_y_pct, kept inside the title-safe bottom.
  const capH = fs.captions.band_height_px ?? LANDSCAPE_DEFAULTS.captions.band_height_px!;
  const capTop = Math.min(Math.round(H * fs.captions.position_y_pct - capH / 2), safeBottom - capH);
  // The caption scrim starts half a band above the band (same as remotion/templates/boxes.ts scrimTop);
  // content (default or a channel's) ends there, so template text never sits under the captions.
  const scrimTop = capTop - Math.ceil(capH / 2);
  const c = fs.content ?? { top, left, width: contentW, height: safeBottom - top };
  return {
    orientation: "landscape",
    headline: { top: band[0], left, width: contentW, height: band[1] - band[0] },
    stage: fs.stage,
    content: { ...c, height: Math.max(0, Math.min(c.top + c.height, scrimTop) - c.top) },
    mascot: fs.mascot ?? LANDSCAPE_DEFAULTS.mascot!,
    captions: { top: capTop, left, right: left, height: capH },
    scrim: true,
  };
}
