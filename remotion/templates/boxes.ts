import type { PlanLayout, Region } from "../../src/render/types.js";

/** Pure geometry for the templates (no React, no DOM), so it can be unit-tested. Re-exported by `common.tsx`. */

/** Text scale for a frame: 1 for both 1080×1920 and 1920×1080 (their short side is 1080). */
export const textScale = (frame: { width: number; height: number }) => Math.min(frame.width, frame.height) / 1080;

const SPLIT = new Set(["comparison-split", "then-vs-now"]);
const STUDIO = new Set(["host_plus_map", "host_plus_split", "host_plus_document", "host_plus_timeline", "full_cutaway", "size_comparison", "myth_vs_fact"]);

/** Caption type per presentation (`Captions.tsx`); the 16:9 caption band (`band_height_px`) is sized to fit one line of the largest. */
export const CAPTION_TYPE = {
  infographic: { fontSize: 92, lineHeight: 1.15, padY: 2 },
  cinematic: { fontSize: 56, lineHeight: 1.2, padY: 0 },
} as const;

/** Top of the 16:9 caption scrim (it starts half a caption band above the band; `layoutFor` ends `content` here). */
export const scrimTop = (captions: PlanLayout["captions"]) => captions.top - Math.ceil(captions.height / 2);

/** `n` equal columns across `r`, named `${prefix}${i}`. */
function columns(r: Region, n: number, prefix: string): Record<string, Region> {
  const slot = r.width / Math.max(1, n);
  return Object.fromEntries(Array.from({ length: n }, (_, i) => [`${prefix}${i}`, { top: r.top, left: r.left + i * slot, width: slot, height: r.height }]));
}

/** Left and right halves of `r` with a gutter (`divider`) between them. */
function halves(r: Region, gutter: number): { left: Region; right: Region; divider: Region } {
  const half = Math.floor((r.width - gutter) / 2);
  const g = r.width - 2 * half;
  return {
    left: { ...r, width: half },
    divider: { ...r, left: r.left + half, width: g },
    right: { ...r, left: r.left + half + g, width: half },
  };
}

/**
 * Named regions each template draws into. Portrait returns today's 9:16 numbers unchanged
 * (auto-height boxes report the room down to the caption band); landscape returns the wide layouts:
 * Timeline across one line, CharacterBullets character | bullets (1/3 | 2/3), Split side by side,
 * StatPop number | label. `band*` boxes are the over-the-art variants used when the scene has a visual.
 */
export function templateBoxes(template: string, layout: PlanLayout, count = 4): Record<string, Region> {
  const h = layout.headline;
  if (layout.orientation === "portrait") {
    const c = layout.content;
    const base = { headline: h, content: c };
    const toCaptions = layout.captions.top - h.top;
    if (template === "timeline") {
      const band = { top: h.top, left: h.left, width: h.width, height: 260 };
      const track = { top: c.top + (c.height - 520) / 2, left: c.left, width: c.width, height: 520 };
      return { ...base, band, ...columns(band, count, "bandEvent"), track, ...columns(track, count, "event") };
    }
    if (template === "character-bullets") {
      const s = layout.stage;
      return { ...base, list: { top: h.top, left: h.left, width: h.width, height: toCaptions }, character: { top: 760, left: s.left, width: s.width, height: 540 } };
    }
    if (SPLIT.has(template)) {
      const row = { top: h.top, left: 40, width: 1000, height: toCaptions };
      return { ...base, row, left: { ...row, width: 410 }, right: { ...row, left: row.left + row.width - 410, width: 410 } };
    }
    if (template === "stat-pop") return { ...base, band: { top: h.top, left: h.left, width: h.width, height: toCaptions } };
    return base;
  }

  const b = layout.content;
  const band: Region = { top: h.top, left: h.left, width: h.width, height: Math.round(h.height * 2.5) };
  const base = { headline: h, content: b };
  if (template === "timeline") return { ...base, band, ...columns(band, count, "bandEvent"), track: b, ...columns(b, count, "event") };
  if (template === "character-bullets") {
    const third = Math.round(b.width / 3);
    return { ...base, character: { ...b, width: third }, list: { ...b, left: b.left + third, width: b.width - third } };
  }
  if (SPLIT.has(template)) {
    const gutter = Math.round(b.width / 12);
    const main = halves(b, gutter), top = halves(band, gutter);
    return { ...base, ...main, band, bandLeft: top.left, bandDivider: top.divider, bandRight: top.right };
  }
  if (template === "stat-pop") {
    const gutter = Math.round(b.width / 24);
    const main = halves(b, gutter), top = halves(band, gutter);
    return { ...base, value: main.left, label: main.right, band, bandValue: top.left, bandLabel: top.right };
  }
  if (template === "call-to-action") {
    const third = Math.round(b.width / 3);
    return { ...base, text: { ...b, width: b.width - third }, host: { ...b, left: b.left + b.width - third, width: third } };
  }
  if (STUDIO.has(template)) {
    const top = h.top + h.height + Math.round(h.height / 8);
    return { ...base, panel: { top, left: b.left, width: b.width, height: b.top + b.height - top } };
  }
  return base;
}

/**
 * Where the pill/name/card outro (pill style) lays out its text: in 16:9 with a scene cast, the `text` box
 * (left two thirds, clear of the cast in `host`); otherwise the whole `content` box.
 */
export function ctaTextRegion(layout: PlanLayout, hasCast: boolean): Region {
  if (layout.orientation === "landscape" && hasCast) return templateBoxes("call-to-action", layout).text!;
  return layout.content;
}

/**
 * Where the character cast stands: the 9:16 strip above the captions, or in 16:9 the CharacterBullets third,
 * the outro's side box (clear of the outro text), or a strip across the lower part of `content`.
 * `null`: no cast — a 16:9 branded end card (`endCard`: logo or host outro style) fills the frame with its own layout.
 */
export function castRegion(template: string, layout: PlanLayout, endCard = false): Region | null {
  if (layout.orientation === "portrait") return { top: 760, left: layout.stage.left, width: layout.stage.width, height: 540 };
  const boxes = templateBoxes(template, layout);
  if (template === "call-to-action") return endCard ? null : boxes.host!;
  if (boxes.character) return boxes.character;
  const b = layout.content;
  const height = Math.round((b.height * 2) / 3);
  return { top: b.top + b.height - height, left: b.left, width: b.width, height };
}
