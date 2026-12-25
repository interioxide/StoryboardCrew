/** Small shared pieces for infographic templates: colors, text fitting, callout bubble, rounded bars. */
import React from "react";
import type { InfographicsStyle } from "../../src/config/styleBibleTypes.js";
import { FONT } from "../theme";

import {
  estimateTextWidth,
  fitTextSize,
  layoutCalloutBubble,
  type RectBounds,
} from "./templateMath";

export { seriesColor } from "./templateMath";

/** Approximate rendered width of bold Nunito text (no DOM). */
export const textWidth = (text: string, size: number, weight: 700 | 800 | 900 = 800) =>
  estimateTextWidth(text, size, weight);

/** Largest font size (≤ max, ≥ min) at which `text` fits `width` on one line. */
export const fitFont = (text: string, width: number, max: number, min: number, weight: 700 | 800 | 900 = 800) =>
  fitTextSize(text, width, max, min, weight);

/** Path of a bar with rounded top corners from baseline `y0` up to `y` (y grows down). */
export function roundedTopBar(x: number, y: number, w: number, y0: number, r: number): string {
  const h = y0 - y;
  if (h <= 0.01 || w <= 0) return "";
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y0} L${x},${y + rr} Q${x},${y} ${x + rr},${y} L${x + w - rr},${y} Q${x + w},${y} ${x + w},${y + rr} L${x + w},${y0} Z`;
}

/** Text style for infographic copy on the card. */
export const cardText = (ig: InfographicsStyle, size: number, weight: 700 | 800 | 900 = 800): React.CSSProperties => ({
  fontFamily: FONT, fontWeight: weight, fontSize: size, color: ig.card.ink, lineHeight: 1.1,
});

/** A note bubble with a pointer, centred on (x, y) where the pointer tip touches (SVG). */
export const CalloutBubble: React.FC<{
  x: number;
  y: number;
  text: string;
  ig: InfographicsStyle;
  s: number;
  progress: number;
  color: string;
  above?: boolean;
  bounds?: RectBounds;
  flipOffsetY?: number;
}> = ({ x, y, text, ig, s, progress, color, above = true, bounds, flipOffsetY }) => {
  if (progress <= 0) return null;
  const resolvedBounds = bounds ?? { left: x - 2000 * s, top: y - 2000 * s, right: x + 2000 * s, bottom: y + 2000 * s };
  const l = layoutCalloutBubble({ x, y, text, s, bounds: resolvedBounds, above, flipOffsetY });
  const sc = 0.6 + 0.4 * Math.min(1, progress);
  const { baseLeftX, baseRightX, baseY, tipX, tipY } = l.pointer;
  return (
    <g transform={`translate(${tipX} ${tipY}) scale(${sc}) translate(${-tipX} ${-tipY})`} opacity={Math.min(1, progress * 1.6)}>
      <rect x={l.boxX} y={l.boxY} width={l.width} height={l.height} rx={l.rx} fill={color} />
      <path d={`M${baseLeftX},${baseY} L${tipX},${tipY} L${baseRightX},${baseY} Z`} fill={color} />
      <text x={l.textX} y={l.textY} dominantBaseline="central" textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={l.fontSize} fill={ig.card.fill}>
        {text}
      </text>
    </g>
  );
};
