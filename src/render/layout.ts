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
  const contentH = H - top - Math.round(H * safe.bottom);
  const capTop = Math.round(H * fs.captions.position_y_pct);
  return {
    orientation: "landscape",
    headline: { top: band[0], left, width: contentW, height: band[1] - band[0] },
    stage: fs.stage,
    content: fs.content ?? { top, left, width: contentW, height: contentH },
    mascot: fs.mascot ?? LANDSCAPE_DEFAULTS.mascot!,
    captions: { top: capTop, left, right: left, height: H - capTop - Math.round(H * safe.bottom) },
    scrim: true,
  };
}
