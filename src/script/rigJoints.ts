import { Resvg } from "@resvg/resvg-js";
import { frameFor } from "../render/format.js";

/**
 * Joint check for rigged 2D actors (`char-N-body` with torso / head / arm-l / arm-r).
 * Each part is rendered on its own (with its ancestors' transforms) and tested at its `data-pivot`:
 *  - the part must have a `data-pivot` (head: neck base, arms: shoulder socket);
 *  - the part itself must be drawn at its pivot (no head floating above a neck gap, no arm starting away from the shoulder);
 *  - the torso must be drawn at that pivot too (the socket is on the body);
 *  - the part must be one connected piece (no detached hand, fist or forearm).
 * Pure function of the SVG text; rendering is CPU-only (resvg).
 */

const SCALE = 0.5; // render at half size: plenty for joint checks
const ALPHA = 40; // pixel counts as drawn above this alpha
const JOINT_R = 16; // viewBox px: how close drawn pixels must be to a pivot
const LOOSE_MIN = 0.03; // a loose piece this share of the part (or more) is a detached limb

type Tag = { start: number; end: number; open: string; close?: { start: number; end: number } };

/** Start/end offsets of every <g> element, with its matching close tag. */
function gElements(svg: string): { tags: Tag[]; ancestorsOf: Map<Tag, Tag[]> } {
  const re = /<\/?g\b[^>]*>/gi;
  const stack: Tag[] = [];
  const tags: Tag[] = [];
  const ancestorsOf = new Map<Tag, Tag[]>();
  let m: RegExpExecArray | null;
  while ((m = re.exec(svg)) !== null) {
    const t = m[0];
    if (t.startsWith("</")) {
      const open = stack.pop();
      if (open) open.close = { start: m.index, end: m.index + t.length };
    } else {
      const tag: Tag = { start: m.index, end: m.index + t.length, open: t };
      ancestorsOf.set(tag, [...stack]);
      tags.push(tag);
      if (!t.endsWith("/>")) stack.push(tag);
    }
  }
  return { tags, ancestorsOf };
}

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, "i"))?.[1];

type Frame = { width: number; height: number };

function svgShell(svg: string, frame: Frame): { open: string; defs: string } {
  const open = svg.match(/<svg\b[^>]*>/i)?.[0] ?? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${frame.width} ${frame.height}">`;
  const defs = [...svg.matchAll(/<(defs|style)\b[\s\S]*?<\/\1>/gi)].map(m => m[0]).join("\n");
  return { open, defs };
}

/** The markup of one part (without nested ids in `drop`), wrapped in its ancestors' transforms. */
function isolate(svg: string, id: string, drop: string[] = []): { markup: string; pivot?: { x: number; y: number } } | null {
  const { tags, ancestorsOf } = gElements(svg);
  const tag = tags.find(t => attr(t.open, "id") === id);
  if (!tag) return null;
  let inner = tag.close ? svg.slice(tag.start, tag.close.end) : tag.open;
  for (const d of drop) {
    const sub = isolate(inner, d);
    if (sub) {
      const { tags: innerTags } = gElements(inner);
      const dt = innerTags.find(t => attr(t.open, "id") === d);
      if (dt?.close) inner = inner.slice(0, dt.start) + inner.slice(dt.close.end);
    }
  }
  let markup = inner;
  for (const a of [...(ancestorsOf.get(tag) ?? [])].reverse()) {
    const tf = attr(a.open, "transform");
    if (tf) markup = `<g transform="${tf}">${markup}</g>`;
  }
  const pv = attr(tag.open, "data-pivot")?.trim().split(/[\s,]+/).map(Number);
  return { markup, ...(pv && pv.length === 2 && pv.every(Number.isFinite) ? { pivot: { x: pv[0]!, y: pv[1]! } } : {}) };
}

type Mask = { w: number; h: number; on: Uint8Array; count: number };

function render(svg: string, markup: string, frame: Frame): Mask {
  const { open, defs } = svgShell(svg, frame);
  const vb = (attr(open, "viewBox") ?? `0 0 ${frame.width} ${frame.height}`).split(/[\s,]+/).map(Number);
  const width = Math.round((vb[2] ?? frame.width) * SCALE);
  const doc = `${open}${defs}${markup}</svg>`;
  const img = new Resvg(doc, { fitTo: { mode: "width", value: width }, background: "rgba(0,0,0,0)", font: { loadSystemFonts: false } }).render();
  const px = img.pixels;
  const on = new Uint8Array(img.width * img.height);
  let count = 0;
  for (let i = 0; i < on.length; i++) if (px[i * 4 + 3]! > ALPHA) { on[i] = 1; count++; }
  return { w: img.width, h: img.height, on, count };
}

function nearPivot(m: Mask, p: { x: number; y: number }): boolean {
  const cx = Math.round(p.x * SCALE), cy = Math.round(p.y * SCALE), r = Math.round(JOINT_R * SCALE);
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = cx - r; x <= cx + r; x++)
      if (x >= 0 && y >= 0 && x < m.w && y < m.h && (x - cx) ** 2 + (y - cy) ** 2 <= r * r && m.on[y * m.w + x]) return true;
  return false;
}

/** Sizes of the drawn pieces (8-connected), largest first. */
function pieces(m: Mask): number[] {
  const seen = new Uint8Array(m.on.length);
  const sizes: number[] = [];
  const stack: number[] = [];
  for (let i = 0; i < m.on.length; i++) {
    if (!m.on[i] || seen[i]) continue;
    let n = 0;
    seen[i] = 1; stack.push(i);
    while (stack.length) {
      const j = stack.pop()!; n++;
      const x = j % m.w, y = (j - x) / m.w;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h) continue;
        const k = ny * m.w + nx;
        if (m.on[k] && !seen[k]) { seen[k] = 1; stack.push(k); }
      }
    }
    sizes.push(n);
  }
  return sizes.sort((a, b) => b - a);
}

const JOINTS = [
  { part: "head", what: "neck base", drop: ["fx"] },
  { part: "arm-l", what: "shoulder socket", drop: [] },
  { part: "arm-r", what: "shoulder socket", drop: [] },
] as const;

/** Joint problems for one actor id (e.g. "char-1"), as human-readable lines. */
export function actorJointErrors(svg: string, actorId: string, frame: Frame = frameFor("short-9x16")): string[] {
  const errs: string[] = [];
  const torso = isolate(svg, `${actorId}-torso`);
  if (!torso) return errs; // nesting/presence is checked elsewhere
  const torsoMask = render(svg, torso.markup, frame);
  for (const j of JOINTS) {
    const id = `${actorId}-${j.part}`;
    const part = isolate(svg, id, j.drop.map(d => `${actorId}-${d}`));
    if (!part) continue;
    if (!part.pivot) {
      errs.push(`${id} has no data-pivot: put data-pivot="X Y" at its ${j.what} (SVG viewBox coordinates)`);
      continue;
    }
    const at = `${part.pivot.x} ${part.pivot.y}`;
    const mask = render(svg, part.markup, frame);
    if (mask.count === 0) continue;
    if (!nearPivot(mask, part.pivot))
      errs.push(`${id} is not drawn at its ${j.what} (data-pivot ${at}): it floats away from the body; extend it to the joint or move data-pivot onto it`);
    if (!nearPivot(torsoMask, part.pivot))
      errs.push(`${id}'s ${j.what} (data-pivot ${at}) is not on ${actorId}-torso: the joint sits in empty space; overlap the torso by at least ${JOINT_R}px there`);
    const p = pieces(mask);
    const loose = p.slice(1).filter(n => n >= mask.count * LOOSE_MIN);
    if (loose.length)
      errs.push(`${id} has ${loose.length} detached piece(s) (e.g. a hand, fist or forearm not touching the rest): draw the ${j.part.startsWith("arm") ? "arm" : "head"} as one connected shape from the joint outward`);
  }
  return errs;
}
