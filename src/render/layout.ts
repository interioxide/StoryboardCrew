import type { StyleBible } from "../config/styleBibleTypes.js";
import type { VideoFormat } from "../script/scriptJson.js";
import type { PlanLayout } from "./types.js";
import { FORMATS } from "./format.js";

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

// Defaults for the 16:9 frame until the style bible carries a landscape block.
const LANDSCAPE = {
  captionsYPct: 0.86,
  headlineBand: [60, 220] as const,
  safe: { top: 0.05, bottom: 0.08, left: 0.04, right: 0.04 },
};

export function layoutFor(format: VideoFormat, _styleBible?: StyleBible): PlanLayout {
  if (format === "short-9x16") return LAYOUT_9x16;
  const { width: W, height: H } = FORMATS["landscape-16x9"];
  const { captionsYPct, headlineBand, safe } = LANDSCAPE;
  const left = Math.round(W * safe.left);
  const top = Math.round(H * safe.top);
  const contentW = W - left - Math.round(W * safe.right);
  const contentH = H - top - Math.round(H * safe.bottom);
  const capTop = Math.round(H * captionsYPct);
  const mascotSize = 300;
  return {
    orientation: "landscape",
    headline: { top: headlineBand[0], left, width: contentW, height: headlineBand[1] - headlineBand[0] },
    stage: { top: 0, left: 0, width: W, height: H },
    content: { top, left, width: contentW, height: contentH },
    mascot: { left: Math.round(W * (2 / 3)) + Math.round((W / 3 - mascotSize) / 2), top: capTop - mascotSize - 20, size: mascotSize },
    captions: { top: capTop, left, right: left, height: H - capTop - Math.round(H * safe.bottom) },
    scrim: true,
  };
}
