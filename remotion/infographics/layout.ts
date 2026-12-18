/**
 * Infographic geometry: the safe region a template draws into, the stage drift / parallax transform,
 * and auto-fit grids. Pure (no React, no DOM) so containment can be unit-tested at maximum drift.
 */
import type { StyleBible } from "../../src/config/styleBibleTypes.js";
import type { PlanLayout, Region } from "../../src/render/types.js";

export type Box = Region;

/** Sway amplitude in px at depth 1 (a slow figure-eight on top of the forward creep). */
export const SWAY_PX = 10;

/**
 * The region infographic content may occupy, before drift: inside the platform UI safe zones and above
 * the caption band, in both orientations.
 */
export function safeRegion(layout: PlanLayout, width: number, height: number, bible: StyleBible): Box {
  if (layout.orientation === "landscape") {
    const top = layout.headline.top;
    const bottom = layout.content.top + layout.content.height;
    return { top, left: layout.content.left, width: layout.content.width, height: bottom - top };
  }
  const sz = bible.safe_zones;
  const top = Math.max(Math.round(height * sz.top) + 26, layout.headline.top - 40);
  const left = Math.max(Math.round(width * (sz.left ?? 0)), Math.round(width * 0.065));
  const right = Math.round(width * (1 - sz.right));
  const bottom = layout.captions.top - 40;
  return { top, left, width: right - left, height: bottom - top };
}

/**
 * Bottom edge of the portrait channel watermark (Short.tsx draws it at top 80px, 30% of the width wide; logos are
 * about twice as wide as tall), plus a small gap.
 */
export const watermarkBottom = (width: number) => Math.round(80 + width * 0.3 * 0.5 + 24);

/** A portrait body with no title band starts below the channel watermark, so the card never slides under it. */
export function clearWatermark(body: Box, width: number, watermark: boolean, wide: boolean): Box {
  if (wide || !watermark) return body;
  const top = Math.max(body.top, watermarkBottom(width));
  return { ...body, top, height: body.height - (top - body.top) };
}

/** Largest stage scale a scene of `durationFrames` reaches (creep at `drift_pct_per_s`). */
export function maxDriftScale(durationFrames: number, fps: number, bible: StyleBible): number {
  return 1 + (bible.infographics.drift_pct_per_s / 100) * (durationFrames / Math.max(1, fps));
}

/**
 * The content box: the safe region shrunk toward its centre so that, scaled by the scene's largest drift
 * and shifted by the largest sway, it still lies inside the safe region.
 */
export function contentRegion(safe: Box, maxScale: number, depth: number): Box {
  const cx = safe.left + safe.width / 2;
  const cy = safe.top + safe.height / 2;
  const sway = SWAY_PX * depth;
  const w = Math.max(0, safe.width / maxScale - 2 * sway);
  const h = Math.max(0, safe.height / maxScale - 2 * sway);
  return { left: cx - w / 2, top: cy - h / 2, width: w, height: h };
}

export type StageMotion = {
  /** Stage scale about the content centre (forward creep). */
  scale: number;
  /** Foreground sway in px. */
  tx: number;
  ty: number;
  /** Background / mid layer parallax offsets in px (move against the foreground). */
  bg: { x: number; y: number };
  mid: { x: number; y: number };
};

/** Stage drift and parallax at a scene-local frame: never still while the scene runs. */
export function stageMotion(frame: number, fps: number, bible: StyleBible): StageMotion {
  const ig = bible.infographics;
  const t = frame / Math.max(1, fps);
  const scale = 1 + (ig.drift_pct_per_s / 100) * t;
  const a = SWAY_PX * ig.depth;
  const tx = a * Math.sin((2 * Math.PI * t) / 7);
  const ty = a * 0.6 * Math.sin((2 * Math.PI * t) / 9 + 1);
  return {
    scale,
    tx,
    ty,
    bg: { x: -tx * 1.6 * ig.depth, y: -ty * 1.6 * ig.depth - t * 6 * ig.depth },
    mid: { x: -tx * 0.8 * ig.depth, y: -ty * 0.8 * ig.depth - t * 3 * ig.depth },
  };
}

/** Where a box inside the content lands on screen after the stage transform (for containment checks). */
export function transformBox(box: Box, content: Box, m: Pick<StageMotion, "scale" | "tx" | "ty">): Box {
  const cx = content.left + content.width / 2;
  const cy = content.top + content.height / 2;
  return {
    left: cx + (box.left - cx) * m.scale + m.tx,
    top: cy + (box.top - cy) * m.scale + m.ty,
    width: box.width * m.scale,
    height: box.height * m.scale,
  };
}

export const inside = (b: Box, r: Box, eps = 0.5) =>
  b.left >= r.left - eps && b.top >= r.top - eps && b.left + b.width <= r.left + r.width + eps && b.top + b.height <= r.top + r.height + eps;

/** Auto-fit grid for `total` cells in `w`×`h`: the column count that gives the largest square cells. */
export function fitGrid(total: number, w: number, h: number): { cols: number; rows: number; cell: number } {
  const options = Array.from({ length: Math.max(1, total) }, (_, k) => {
    const cols = k + 1;
    const rows = Math.ceil(total / cols);
    return { cols, rows, cell: Math.min(w / cols, h / rows), empty: cols * rows - total };
  });
  const biggest = Math.max(...options.map(o => o.cell));
  // Among layouts within 10% of the largest cell, prefer the one with the fewest empty slots (5×2 over 4+4+2).
  const near = options.filter(o => o.cell >= biggest * 0.9);
  const pick = near.reduce((a, b) => (b.empty < a.empty || (b.empty === a.empty && b.cell > a.cell) ? b : a));
  return { cols: pick.cols, rows: pick.rows, cell: pick.cell };
}

/** Splits a content box into a title band (top) and a body below it. */
export function titleAndBody(content: Box, wide: boolean): { title: Box; body: Box } {
  const th = Math.round(Math.min(wide ? 150 : 190, content.height * 0.22));
  return {
    title: { left: content.left, top: content.top, width: content.width, height: th },
    body: { left: content.left, top: content.top + th + 16, width: content.width, height: content.height - th - 16 },
  };
}
