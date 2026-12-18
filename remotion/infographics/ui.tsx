/** Small shared pieces for infographic templates: colors, text fitting, callout bubble, rounded bars. */
import React from "react";
import type { InfographicsStyle } from "../../src/config/styleBibleTypes.js";
import { FONT } from "../theme";

export { seriesColor } from "./templateMath";

/** Approximate rendered width of bold Nunito text (no DOM). */
export const textWidth = (text: string, size: number) => text.length * size * 0.56;

/** Largest font size (≤ max, ≥ min) at which `text` fits `width` on one line. */
export const fitFont = (text: string, width: number, max: number, min: number) =>
  Math.max(min, Math.min(max, width / Math.max(1, text.length * 0.56)));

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
export const CalloutBubble: React.FC<{ x: number; y: number; text: string; ig: InfographicsStyle; s: number; progress: number; color: string; above?: boolean }> = ({ x, y, text, ig, s, progress, color, above = true }) => {
  if (progress <= 0) return null;
  const size = 28 * s;
  const w = textWidth(text, size) + 36 * s;
  const h = 56 * s;
  const gap = 18 * s;
  const by = above ? y - gap - h : y + gap;
  const sc = 0.6 + 0.4 * progress;
  return (
    <g transform={`translate(${x} ${y}) scale(${sc}) translate(${-x} ${-y})`} opacity={Math.min(1, progress * 1.6)}>
      <rect x={x - w / 2} y={by} width={w} height={h} rx={h / 2} fill={color} />
      <path d={above ? `M${x - 12 * s},${by + h - 1} L${x},${y - 4 * s} L${x + 12 * s},${by + h - 1} Z` : `M${x - 12 * s},${by + 1} L${x},${y + 4 * s} L${x + 12 * s},${by + 1} Z`} fill={color} />
      <text x={x} y={by + h / 2} dominantBaseline="central" textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={size} fill={ig.card.fill}>
        {text}
      </text>
    </g>
  );
};
