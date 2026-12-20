/**
 * Pure math behind the infographic templates (no React, no DOM), unit-tested in Node:
 * gauge sweep, ranking-race values and ranks, process-flow arrow windows, timeline reach, pictogram fill order.
 */
import type { InfographicsStyle } from "../../src/config/styleBibleTypes.js";
import { easeInOut } from "../lib/easing.ts";

/** Series / category color: the prop's own color, else the style bible's palette in order. */
export const seriesColor = (ig: InfographicsStyle, i: number, override?: unknown) =>
  typeof override === "string" && /^#[0-9A-Fa-f]{6}$/.test(override) ? override : ig.series_palette[i % ig.series_palette.length]!;

export type GaugeStyle = "ring" | "semicircle";
export type RaceItem = { name: string; color?: string; icon?: string; values: number[] };
export type GridSpec = {
  total: number;
  count: number;
  icon?: string;
  highlightCount?: number;
  highlightIcon?: string;
  gridAt: number;
  highlightAt: number;
};

/** Start / end angles (radians, clockwise from 12 o'clock) of the gauge track. */
export const gaugeTrack = (style: GaugeStyle): [number, number] => (style === "ring" ? [0, 2 * Math.PI] : [-Math.PI / 2, Math.PI / 2]);

/** End angle of the value arc at entrance progress `p` (0..1). */
export function gaugeAngle(p: number, value: number, max: number, style: GaugeStyle): number {
  const [a0, a1] = gaugeTrack(style);
  const frac = Math.max(0, Math.min(1, value / Math.max(1e-9, max)));
  return a0 + (a1 - a0) * frac * Math.max(0, Math.min(1, p));
}

/** Each item's value at `frame`: grows in before step 0, then eases to each step's value over `T` frames from its start. */
export function raceValues(frame: number, stepFrames: number[], items: RaceItem[], T: number, enterFrames: number): number[] {
  return items.map(it => {
    if (frame < stepFrames[0]!) return 0;
    let k = 0;
    for (let i = 0; i < stepFrames.length; i++) if (frame >= stepFrames[i]!) k = i;
    if (k === 0) return it.values[0]! * easeInOut((frame - stepFrames[0]!) / Math.max(1, enterFrames));
    const t = (frame - stepFrames[k]!) / Math.max(1, T);
    return t >= 1 ? it.values[k]! : it.values[k - 1]! + (it.values[k]! - it.values[k - 1]!) * easeInOut(t);
  });
}

/** Rank of each item (0 = top) by value, ties by input order. */
export function ranks(values: number[]): number[] {
  const order = values.map((v, i) => ({ v, i })).sort((a, b) => b.v - a.v || a.i - b.i);
  const r: number[] = new Array(values.length);
  order.forEach((o, k) => (r[o.i] = k));
  return r;
}

/** Rank smoothed over the last `win` frames, so bars slide past each other instead of jumping. */
export function smoothRanks(frame: number, stepFrames: number[], items: RaceItem[], T: number, enterFrames: number, win = 8): number[] {
  const acc = new Array(items.length).fill(0);
  for (let k = 0; k < win; k++) {
    const r = ranks(raceValues(Math.max(0, frame - k), stepFrames, items, T, enterFrames));
    r.forEach((v, i) => (acc[i] += v));
  }
  return acc.map(v => v / win);
}

/** Arrow `i` (into step i, i ≥ 1) draws from just after step i-1 lands until step i enters. */
export function arrowWindows(stepFrames: number[], enterFrames: number): { start: number; end: number }[] {
  return stepFrames.slice(1).map((f, k) => {
    const prev = stepFrames[k]! + Math.round(enterFrames * 0.6);
    const end = Math.max(prev + 1, f);
    return { start: Math.min(prev, end - 1), end };
  });
}

/** Fraction (0..1) of the axis drawn at `frame`: it reaches event i's position exactly on event i's frame. */
export function timelineReach(frame: number, reveal: number, eventFrames: number[], drawFrames: number): number {
  const n = eventFrames.length;
  const posOf = (i: number) => (i + 0.5) / n;
  let fromF = reveal, fromP = 0;
  for (let i = 0; i < n; i++) {
    const f = eventFrames[i]!;
    const to = posOf(i);
    const segStart = Math.max(fromF, f - drawFrames);
    if (frame < f) {
      if (frame <= segStart) return fromP;
      return fromP + (to - fromP) * easeInOut((frame - segStart) / Math.max(1, f - segStart));
    }
    fromF = f;
    fromP = to;
  }
  const tail = (frame - eventFrames[n - 1]!) / Math.max(1, drawFrames);
  return fromP + (1 - fromP) * easeInOut(Math.min(1, tail));
}

/** Frame icon `i` fills on (null = stays empty). */
export function fillFrame(i: number, g: GridSpec, countUpFrames: number): number | null {
  if (i < g.count) return g.gridAt + Math.round((i * countUpFrames) / Math.max(1, g.count));
  const k = i - g.count;
  if (g.highlightCount && k < g.highlightCount) return g.highlightAt + Math.round((k * countUpFrames * 0.6) / Math.max(1, g.highlightCount));
  return null;
}

const NARROW_PUNCT = new Set([" ", ".", ",", ":", ";", "!", "'", "|"]);
const NARROW_LETTERS = new Set(["i", "l", "I", "j"]);
const SLIM_LETTERS = new Set(["t", "f", "r"]);
const WIDE_GLYPHS = new Set(["W", "M", "m", "w", "%", "₱", "€", "£", "¥", "→", "←", "≈", "@", "&", "#", "—"]);
const MATH_CAPS = new Set(["$", "+", "=", ">", "<"]);

/** Character-aware width estimate (no DOM) for bold Nunito text. */
export function estimateTextWidth(text: string, size: number, weight: 700 | 800 | 900 = 800): number {
  let units = 0;
  for (const ch of text) {
    if (NARROW_PUNCT.has(ch)) units += 0.32;
    else if (NARROW_LETTERS.has(ch)) units += 0.38;
    else if (SLIM_LETTERS.has(ch)) units += 0.42;
    else if (ch === "-") units += 0.45;
    else if (ch === "1") units += 0.55;
    else if (WIDE_GLYPHS.has(ch)) units += 0.84;
    else if ((ch >= "A" && ch <= "Z") || (ch >= "0" && ch <= "9") || MATH_CAPS.has(ch)) units += 0.66;
    else units += 0.58;
  }
  const weightMul = weight === 900 ? 1.06 : weight === 800 ? 1.02 : 1.0;
  return units * size * weightMul;
}

/** Largest font size (≤ max, ≥ min) at which `text` fits `width` on one line. */
export function fitTextSize(text: string, width: number, max: number, min: number, weight: 700 | 800 | 900 = 800): number {
  const unitW = estimateTextWidth(text, 1, weight);
  return Math.max(min, Math.min(max, Math.max(0, width) / Math.max(0.5, unitW)));
}

export type RectBounds = { left: number; top: number; right: number; bottom: number };

export type CalloutLayoutInput = {
  x: number;
  y: number;
  text: string;
  s: number;
  bounds: RectBounds;
  above?: boolean;
  inset?: number;
  flipOffsetY?: number;
};

export type CalloutLayout = {
  above: boolean;
  boxX: number;
  boxY: number;
  width: number;
  height: number;
  rx: number;
  fontSize: number;
  textX: number;
  textY: number;
  pointer: { baseLeftX: number; baseRightX: number; baseY: number; tipX: number; tipY: number };
};

/** Clamps, auto-fits, and optionally flips a CalloutBubble strictly inside `bounds`. */
export function layoutCalloutBubble(input: CalloutLayoutInput): CalloutLayout {
  const { x, y, text, s, bounds } = input;
  const preferredAbove = input.above ?? true;
  const inset = input.inset ?? 4 * s;
  const innerLeft = bounds.left + inset;
  const innerRight = bounds.right - inset;
  const innerTop = bounds.top + inset;
  const innerBottom = bounds.bottom - inset;
  const maxW = Math.max(40 * s, innerRight - innerLeft);
  const padX = Math.min(40 * s, maxW * 0.22);
  const availTextW = Math.max(10 * s, maxW - padX);
  const unitW = Math.max(0.5, estimateTextWidth(text, 1, 900));
  let fontSize = fitTextSize(text, availTextW, 28 * s, 14 * s, 900);
  if (unitW * fontSize > availTextW) {
    fontSize = Math.max(10 * s, availTextW / unitW);
  }
  const width = Math.min(maxW, Math.max(64 * s, estimateTextWidth(text, fontSize, 900) + padX));
  const height = Math.max(44 * s, Math.round(fontSize * 1.95));
  const rx = height / 2;
  const gap = 16 * s;

  const boxX = Math.max(innerLeft, Math.min(innerRight - width, x - width / 2));

  const anchorYAbove = y;
  const boxYAbove = anchorYAbove - gap - height;
  const fitsAbove = boxYAbove >= innerTop;

  const anchorYBelow = input.flipOffsetY ?? y;
  const boxYBelow = anchorYBelow + gap;
  const fitsBelow = boxYBelow + height <= innerBottom;

  let resolvedAbove: boolean;
  if (preferredAbove) {
    resolvedAbove = fitsAbove ? true : fitsBelow ? false : anchorYAbove - innerTop >= innerBottom - anchorYBelow;
  } else {
    resolvedAbove = fitsBelow ? false : fitsAbove ? true : anchorYAbove - innerTop > innerBottom - anchorYBelow;
  }

  const rawBoxY = resolvedAbove ? boxYAbove : boxYBelow;
  const boxY = Math.max(innerTop, Math.min(Math.max(innerTop, innerBottom - height), rawBoxY));

  const tipX = Math.max(innerLeft + 4 * s, Math.min(innerRight - 4 * s, x));
  const cornerPad = Math.min(rx * 0.85, Math.max(8 * s, width * 0.28));
  const halfBase = Math.max(4 * s, Math.min(11 * s, (width - 2 * cornerPad) / 2));
  const baseCx = Math.max(boxX + cornerPad + halfBase, Math.min(boxX + width - cornerPad - halfBase, tipX));
  const baseLeftX = baseCx - halfBase;
  const baseRightX = baseCx + halfBase;
  const baseY = resolvedAbove ? boxY + height - 1 : boxY + 1;
  const tipY = resolvedAbove
    ? Math.min(innerBottom, Math.max(boxY + height + 4 * s, anchorYAbove - 4 * s))
    : Math.max(innerTop, Math.min(boxY - 4 * s, anchorYBelow + 4 * s));

  return {
    above: resolvedAbove,
    boxX,
    boxY,
    width,
    height,
    rx,
    fontSize,
    textX: boxX + width / 2,
    textY: boxY + height / 2,
    pointer: { baseLeftX, baseRightX, baseY, tipX, tipY },
  };
}

/** Clamps a centered SVG text label horizontally inside `[inset, width - inset]`. */
export function clampLabelX(cx: number, text: string, fontSize: number, width: number, weight: 700 | 800 | 900 = 900, inset = 4): number {
  const halfW = estimateTextWidth(text, fontSize, weight) / 2;
  if (2 * (halfW + inset) >= width) return width / 2;
  return Math.max(halfW + inset, Math.min(width - halfW - inset, cx));
}

/** Plot dimensions and dynamic axis/headroom margins for bar, stacked-bar, line, and area charts. */
export function axisChartLayout(args: {
  w: number;
  h: number;
  s: number;
  seriesCount: number;
  tickLabels: string[];
  hasHighlight: boolean;
  lineChart: boolean;
}) {
  const { w, h, s, seriesCount, tickLabels, hasHighlight, lineChart } = args;
  const legendH = seriesCount > 1 ? 50 * s : 0;
  const labelH = 64 * s;
  const maxTickW = Math.max(0, ...tickLabels.map(t => estimateTextWidth(t, 24 * s, 800)));
  const axisW = Math.min(w * 0.28, Math.max(84 * s, Math.ceil(maxTickW + 22 * s)));
  const rightPad = 16 * s;
  const headroom = hasHighlight ? Math.min(h * 0.28, 134 * s) : (lineChart ? 54 : 46) * s;
  return {
    legendH,
    labelH,
    axisW,
    headroom,
    plot: {
      x: axisW,
      y: legendH + headroom,
      w: Math.max(40 * s, w - axisW - rightPad),
      h: Math.max(40 * s, h - legendH - headroom - labelH),
    },
  };
}

/** Vertical anchor offsets for a chart highlight callout so it clears top value labels. */
export function axisHighlightAnchor(args: {
  pointY: number;
  s: number;
  lineChart: boolean;
  stacked: boolean;
  isLastPoint: boolean;
}) {
  const { pointY, s, lineChart, stacked, isLastPoint } = args;
  const hasTopLabel = (!lineChart && !stacked) || (lineChart && isLastPoint);
  const tipY = pointY - (hasTopLabel ? 58 * s : 18 * s);
  const flipOffsetY = pointY + (lineChart ? 20 * s : 16 * s);
  return { tipY, flipOffsetY };
}

/** Dynamic column widths and value font size for ranking-race bars so right-side labels never clip. */
export function rankingRaceColumns(args: {
  w: number;
  s: number;
  barH: number;
  formattedValues: string[];
}) {
  const { w, s, barH, formattedValues } = args;
  const nameW = Math.min(w * 0.3, 260 * s);
  const baseValFs = Math.min(30 * s, barH * 0.55);
  const maxValW = Math.max(0, ...formattedValues.map(t => estimateTextWidth(t, baseValFs, 900)));
  const valueColW = Math.min(w * 0.32, Math.max(120 * s, Math.ceil(maxValW + 24 * s)));
  const trackW = Math.max(80 * s, w - nameW - valueColW);
  const valueFontSize = maxValW > valueColW - 20 * s ? Math.max(14 * s, baseValFs * ((valueColW - 20 * s) / maxValW)) : baseValFs;
  return { nameW, valueColW, trackW, valueFontSize };
}
