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
