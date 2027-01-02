import type { DocRevealSpec } from "../../src/script/scriptJson.js";
import type { StyleBible } from "../../src/config/styleBibleTypes.js";

/**
 * Zoom-to-read document beat (reference Short jpFJ8Z_F-qU): pure timing and placement math.
 * The document is a real 3D object placed relative to the camera so it always fills the same
 * readable part of the frame (above the captions), whatever the set looks like.
 */

type V3 = [number, number, number];

export type DocRevealConfig = StyleBible["document_reveal"] & {
  /** Top of the caption band, fraction of frame height. */
  captionTopPct: number;
  /** Platform UI band at the top, fraction of frame height. */
  safeTopPct: number;
};

/** Width / height of the paper sheet per document kind. */
export const DOC_ASPECT: Record<DocRevealSpec["kind"], number> = {
  scroll: 0.78,
  paper: 0.74,
  letter: 0.74,
  contract: 0.72,
  ledger: 0.8,
  newspaper: 0.72,
  telegram: 1.3,
  /** The phone's screen (the body adds a bezel, see DOC_FRAME_EXTRA). */
  phone: 0.62,
  "id-card": 1.586,
  receipt: 0.6,
};

/** Height the object adds past its sheet, as a fraction of its width (scroll rollers, the phone's bezel). */
export const DOC_FRAME_EXTRA: Record<DocRevealSpec["kind"], number> = {
  scroll: 0.1, paper: 0, letter: 0, contract: 0, ledger: 0, newspaper: 0, telegram: 0,
  phone: 0.16, "id-card": 0, receipt: 0,
};

/** Phone body margin around the screen, as fractions of the screen width (sides, top/bottom). */
export const PHONE_BEZEL = { side: 0.05, end: 0.08 } as const;

/** Kinds that are not paper: no quill shot, no handwriting by default. */
export const DEVICE_KINDS: ReadonlySet<DocRevealSpec["kind"]> = new Set(["phone", "id-card"]);

/** Width the holder's hand shows the object at before it lifts to the read pose. */
export function heldWidth(kind: DocRevealSpec["kind"]): number {
  return kind === "phone" ? 0.17 : kind === "id-card" ? 0.26 : kind === "receipt" ? 0.22 : 0.42;
}

/** What a held document needs to know about its holder. */
type Holder = { prop?: string; appearance?: { weaponOrProp?: { style: string }; offhand?: { style: string } } };
const empty = (item: { style: string } | undefined) => !item || item.style === "none";

/** Whether the holder shows this document to us in both hands, in front of the chest, until it lifts to the lens. */
export function sheetInBothHands(spec: Pick<DocRevealSpec, "kind" | "style">, holder: Holder, facing: string): boolean {
  return spec.style === "push-read" && !DEVICE_KINDS.has(spec.kind) && spec.kind !== "receipt"
    && (holder.prop === "document" || holder.prop === "scroll")
    && empty(holder.appearance?.weaponOrProp) && empty(holder.appearance?.offhand)
    && (facing === "front" || facing === "front-left" || facing === "front-right");
}

/** Seconds a handwritten line takes to write (by length); printed lines wipe in quickly. */
export function lineWriteSeconds(text: string, hand: boolean | undefined): number {
  if (!hand) return 0.16;
  return Math.max(0.3, Math.min(0.8, text.length * 0.045));
}

/** Words a viewer reads on the paper (title, key lines, stamp, correction). */
export function docWordCount(spec: Pick<DocRevealSpec, "title" | "lines" | "stamp" | "strike">): number {
  const words = (s: string | undefined) => (s ? s.trim().split(/\s+/).filter(Boolean).length : 0);
  return words(spec.title) + spec.lines.reduce((n, l) => n + words(l.text), 0) + words(spec.stamp?.text) + words(spec.strike?.replace ?? spec.strike?.text);
}

export type DocTimeline = {
  /** Scene frame the beat starts (camera starts pushing / scroll starts rising). */
  startF: number;
  /** Push-read: frame the camera push ends and the paper starts lifting. */
  pushEndF: number;
  /** Frame the paper reaches the read pose. */
  landF: number;
  /** Frame the paper is fully open and readable (after the unroll for scrolls). */
  readyF: number;
  /** Per line: frame its ink starts and frame it is complete. */
  lines: { startF: number; endF: number }[];
  /** Per line: frames the red stroke is drawn through it (undefined = not crossed out). */
  crossOuts: ({ startF: number; endF: number } | undefined)[];
  /** Frame the stamp slams (undefined = no stamp). */
  stampF?: number;
  /** Last readable frame; the paper leaves after it. */
  holdEndF: number;
  /** Frame the paper is gone (or the scene end when it holds to the cut). */
  endF: number;
};

const OUT_S = 0.3;
const STAMP_SLAM_S = 0.12;
const CROSS_OUT_S = 0.25;

/** Frame timeline of one resolved (atPct) document reveal inside its scene. */
export function docTimeline(spec: DocRevealSpec, durationFrames: number, fps: number, cfg: DocRevealConfig): DocTimeline {
  const last = Math.max(1, durationFrames - 1);
  const at = (pct: number | undefined) => (pct === undefined ? undefined : Math.round(Math.max(0, Math.min(1, pct)) * last));
  const startF = at(spec.atPct) ?? 0;
  const sec = (s: number) => Math.round(s * fps);
  let pushEndF = startF;
  let landF = startF;
  let readyF = startF;
  if (spec.style === "push-read") {
    pushEndF = startF + sec(cfg.push_s);
    landF = pushEndF + sec(cfg.lift_s);
    readyF = landF;
  } else if (spec.style === "raise-unroll") {
    pushEndF = startF;
    landF = startF + sec(cfg.lift_s);
    readyF = spec.kind === "scroll" ? landF + sec(cfg.unroll_s) : landF;
  }
  // Lines: timed lines ink on their word (never before the paper is open); untimed lines are
  // already printed when the paper lands, except in a quill shot where they are written in order.
  let cursor = readyF;
  const lines = spec.lines.map(l => {
    const dur = sec(lineWriteSeconds(l.text, l.hand ?? spec.style === "quill-macro"));
    const timed = at(l.atPct);
    if (timed === undefined && spec.style !== "quill-macro") return { startF, endF: startF };
    const s = timed !== undefined ? Math.max(timed, spec.style === "quill-macro" ? cursor : readyF) : cursor;
    cursor = Math.max(cursor, s + dur + sec(0.08));
    return { startF: s, endF: s + dur };
  });
  const crossOuts = spec.lines.map((l, i) => {
    if (!l.crossOut) return undefined;
    // Never before the line itself is written.
    const s = Math.max(readyF, lines[i]!.endF, at(l.crossOut.atPct) ?? readyF + sec(0.35));
    return { startF: s, endF: s + sec(CROSS_OUT_S) };
  });
  const stampAt = spec.stamp ? at(spec.stamp.atPct) : undefined;
  const stampF = spec.stamp ? Math.max(readyF, stampAt ?? readyF + sec(0.35)) : undefined;
  const lastEvent = Math.max(readyF, ...lines.map(l => l.endF), ...crossOuts.map(c => c?.endF ?? 0), stampF !== undefined ? stampF + sec(STAMP_SLAM_S) : 0);
  const readS = docWordCount(spec) / cfg.read_wps + 0.4;
  const holdEndF = Math.max(readyF + sec(Math.max(spec.holdS ?? 0, cfg.min_hold_s, readS)), lastEvent + sec(0.6));
  const endF = Math.min(durationFrames, holdEndF + sec(OUT_S));
  return { startF, pushEndF, landF, readyF, lines, crossOuts, stampF, holdEndF: Math.min(holdEndF, durationFrames), endF };
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const easeOutCubic = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const easeInOut = (x: number) => {
  const t = clamp01(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

export type DocState = {
  active: boolean;
  /** 0..1 camera push toward the holder (push-read), held through the read. */
  push: number;
  /** 0 = in the hand / off-frame, 1 = at the read pose. */
  lift: number;
  /** 0..1 how far a scroll has unrolled (1 for flat paper). */
  unroll: number;
  /** 0..1 ink progress per line. */
  lines: number[];
  /** 0..1 progress of the red stroke through each line. */
  crossed: number[];
  /** 0 = no stamp yet; 0..1 slam progress; 1 = stamped. */
  stamp: number;
  /** 0..1 progress through the readable hold (slow push / drift). */
  hold: number;
  /** 0..1 leaving the frame after the hold. */
  out: number;
  /** 0..1 paper bounce right after the stamp lands (1 at impact). */
  bounce: number;
  /** Quill shot: the line being written and its progress. */
  quill?: { line: number; progress: number };
};

/** The document's state at a scene frame. */
export function docStateAt(tl: DocTimeline, spec: DocRevealSpec, frame: number, fps: number): DocState {
  const idle: DocState = { active: false, push: 0, lift: 0, unroll: spec.kind === "scroll" ? 0 : 1, lines: spec.lines.map(() => 0), crossed: spec.lines.map(() => 0), stamp: 0, hold: 0, out: 0, bounce: 0 };
  if (frame < tl.startF || frame >= tl.endF) return idle;
  const span = (a: number, b: number) => (b <= a ? (frame >= b ? 1 : 0) : clamp01((frame - a) / (b - a)));
  const push = spec.style === "push-read" ? easeInOut(span(tl.startF, tl.pushEndF)) : 0;
  const lift = spec.style === "quill-macro" ? 1 : easeOutCubic(span(tl.pushEndF, tl.landF));
  const unroll = spec.kind === "scroll" && spec.style !== "quill-macro" ? (spec.style === "raise-unroll" ? easeOutCubic(span(tl.landF, tl.readyF)) : 1) : 1;
  const lines = tl.lines.map(l => span(l.startF, l.endF));
  const crossed = tl.crossOuts.map(c => (c ? span(c.startF, c.endF) : 0));
  const stampSlam = Math.max(2, Math.round(STAMP_SLAM_S * fps));
  const stamp = tl.stampF === undefined ? 0 : frame < tl.stampF ? 0 : clamp01((frame - tl.stampF + 1) / stampSlam);
  const bounce = tl.stampF === undefined || frame < tl.stampF + stampSlam - 1 ? 0 : Math.max(0, 1 - (frame - (tl.stampF + stampSlam - 1)) / 5);
  const hold = span(tl.readyF, tl.holdEndF);
  const out = tl.endF > tl.holdEndF ? easeInOut(span(tl.holdEndF, tl.endF)) : 0;
  let quill: DocState["quill"];
  if (spec.style === "quill-macro") {
    let li = tl.lines.findIndex(l => frame < l.endF);
    if (li < 0) li = tl.lines.length - 1;
    const l = tl.lines[li]!;
    quill = { line: li, progress: span(l.startF, l.endF) };
  }
  return { active: true, push, lift, unroll, lines, crossed, stamp, hold, out, bounce, ...(quill ? { quill } : {}) };
}

/** How firmly the holder's hands are on the sheet: 1 until it lifts, easing to 0 as it flies; it does not come back. */
export function sheetHold(tl: DocTimeline, state: DocState, frame: number): number {
  return frame < tl.startF ? 1 : state.active ? 1 - state.lift : 0;
}

// ---------------------------------------------------------------- placement

export type CameraPoseLike = { pos: V3; lookAt: V3; up: V3; fov: number; roll: number };

export type CameraBasis = { pos: V3; forward: V3; right: V3; up: V3 };

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Camera axes as Three.js builds them (lookAt, then roll about the view axis). */
export function cameraBasis(pose: CameraPoseLike): CameraBasis {
  const forward = norm(sub(pose.lookAt, pose.pos));
  let right = norm(cross(forward, pose.up));
  if (!Number.isFinite(right[0]) || Math.hypot(...right) < 0.5) right = [1, 0, 0];
  let up = norm(cross(right, forward));
  if (pose.roll) {
    const c = Math.cos(pose.roll), s = Math.sin(pose.roll);
    const r2 = add(mul(right, c), mul(up, s));
    up = add(mul(up, c), mul(right, -s));
    right = r2;
  }
  return { pos: pose.pos, forward, right, up };
}

/** World-space rectangle of the document: centre, its in-plane axes, normal (toward the camera) and size. */
export type DocPlacement = { center: V3; right: V3; up: V3; normal: V3; width: number; height: number };

/** Distance in front of the lens the read pose sits at (close enough that nothing in the set comes between). */
export const READ_DISTANCE = 0.9;

/**
 * The read pose: the document faces the lens, fills `fill_width` of the frame and sits centred at `center_y`,
 * shrunk and nudged as needed so it stays between the top UI band and the caption band.
 */
export function readPlacement(
  pose: CameraPoseLike,
  aspect: number,
  cfg: DocRevealConfig,
  paperAspect: number,
  distance = READ_DISTANCE,
  /** Height past the sheet as a fraction of its width (DOC_FRAME_EXTRA); defaults to the scroll rollers for the scroll aspect. */
  extraH = paperAspect === DOC_ASPECT.scroll ? DOC_FRAME_EXTRA.scroll : 0,
): DocPlacement {
  const b = cameraBasis(pose);
  const visH = 2 * distance * Math.tan(((pose.fov * Math.PI) / 180) / 2);
  const visW = visH * aspect;
  const top = cfg.safeTopPct + 0.015;
  const bottom = cfg.captionTopPct - 0.04;
  let width = cfg.fill_width * visW;
  let height = width / paperAspect;
  // Scroll rollers / the phone bezel stick out past the sheet's top and bottom edges.
  const room = Math.max(0.1, bottom - top) * visH;
  if (height + width * extraH > room) {
    width = room / (1 / paperAspect + extraH);
    height = width / paperAspect;
  }
  const hFrac = (height + width * extraH) / visH;
  const cy = Math.max(top + hFrac / 2, Math.min(bottom - hFrac / 2, cfg.center_y));
  const center = add(add(b.pos, mul(b.forward, distance)), mul(b.up, (0.5 - cy) * visH));
  return { center, right: b.right, up: b.up, normal: mul(b.forward, -1), width, height };
}

/** Fraction of frame height a key line occupies at the read pose (font size as a fraction of paper width). */
export function lineHeightOnScreen(placement: DocPlacement, pose: CameraPoseLike, fontFracOfPaperWidth: number, distance = READ_DISTANCE): number {
  const visH = 2 * distance * Math.tan(((pose.fov * Math.PI) / 180) / 2);
  return (fontFracOfPaperWidth * placement.width) / visH;
}

/** Where the paper starts: in the holder's hand (small, a little turned) or just below the frame. */
export function startPlacement(read: DocPlacement, hand: V3 | undefined, pose: CameraPoseLike, heldWidth = 0.42): DocPlacement {
  const b = cameraBasis(pose);
  const scale = heldWidth / read.width;
  if (hand) return { ...read, center: hand, width: heldWidth, height: read.height * scale };
  const dist = Math.hypot(...sub(read.center, b.pos));
  const visH = 2 * dist * Math.tan(((pose.fov * Math.PI) / 180) / 2);
  return { ...read, center: add(read.center, mul(b.up, -(visH * 0.5 + read.height * 0.6))) };
}

/** Rotate vector `v` about unit axis `k` by `a` radians (Rodrigues). */
function rotateAbout(v: V3, k: V3, a: number): V3 {
  const c = Math.cos(a), s = Math.sin(a);
  const kv = cross(k, v);
  const kd = k[0] * v[0] + k[1] * v[1] + k[2] * v[2];
  return add(add(mul(v, c), mul(kv, s)), mul(k, kd * (1 - c)));
}

/**
 * Placement between the start and read poses: position and size ease together, and the paper
 * turns in from a slight angle (it is lifted and presented, not slid).
 */
export function blendPlacement(from: DocPlacement, to: DocPlacement, t: number, turn = 0.55, lean = 0.18): DocPlacement {
  const k = clamp01(t);
  const yaw = (1 - k) * turn;
  const roll = (1 - k) * -lean;
  let right = rotateAbout(to.right, to.up, yaw);
  let normal = rotateAbout(to.normal, to.up, yaw);
  let up = to.up;
  right = rotateAbout(right, normal, roll);
  up = rotateAbout(up, normal, roll);
  normal = norm(normal);
  return {
    center: lerp3(from.center, to.center, k),
    right: norm(right),
    up: norm(up),
    normal,
    width: from.width + (to.width - from.width) * k,
    height: from.height + (to.height - from.height) * k,
  };
}

/** Paper lifted out of frame after the hold (it drops away below the frame). */
export function outPlacement(read: DocPlacement, pose: CameraPoseLike, t: number): DocPlacement {
  if (t <= 0) return read;
  const b = cameraBasis(pose);
  const dist = Math.hypot(...sub(read.center, b.pos));
  const visH = 2 * dist * Math.tan(((pose.fov * Math.PI) / 180) / 2);
  const drop = (visH * 0.5 + read.height * 0.7) * t;
  return { ...read, center: add(read.center, mul(b.up, -drop)) };
}

/** Quill macro: the paper lies back at a grazing angle with the point being written centred low in frame. */
export const MACRO_TILT = 1.08; // radians the top of the paper leans away from the lens (~62°)

export function macroPlacement(
  pose: CameraPoseLike,
  aspect: number,
  paperAspect: number,
  /** Point on the paper to centre, in paper units (-0.5..0.5 across, -0.5..0.5 up). */
  focus: [number, number],
  distance = 0.75,
): DocPlacement {
  const b = cameraBasis(pose);
  const visH = 2 * distance * Math.tan(((pose.fov * Math.PI) / 180) / 2);
  const width = visH * aspect * 1.35;
  const height = width / paperAspect;
  const up = norm(add(mul(b.up, Math.cos(MACRO_TILT)), mul(b.forward, Math.sin(MACRO_TILT))));
  const normal = norm(cross(b.right, up));
  const target = add(add(b.pos, mul(b.forward, distance)), mul(b.up, -0.06 * visH));
  const center = sub(target, add(mul(b.right, focus[0] * width), mul(up, focus[1] * height)));
  return { center, right: b.right, up, normal, width, height };
}

/** Holder's hand in world space (a held document sits at chest height on the reaching side). */
export function holderHandPoint(state: { x: number; y: number; z: number }, specY: number | undefined, reachDir: -1 | 1, raised: boolean): V3 {
  const base = (specY ?? 0) + state.y;
  return [state.x + reachDir * 0.34, base + (raised ? 2.95 : 1.45), state.z + 0.18];
}

/** Middle of a sheet held in both hands, in upper-body units above the hips: over the chest, clear of the chin and a desk. */
export const HELD_SHEET_Y = 0.44;

/** Height of the hands on that sheet: near its foot, below the key lines. */
export const HELD_SHEET_GRIP_Y = 0.26;

/** World middle of a sheet held in both hands (where its flight to the lens starts). */
export function heldSheetPoint(state: { x: number; y: number; z: number }, specY: number | undefined, heightScale: number, seated: boolean): V3 {
  return [state.x, (specY ?? 0) + state.y + ((seated ? 0.74 : 0.92) + HELD_SHEET_Y) * heightScale, state.z + 0.18];
}

/** Camera pose eased toward the holder's hand (push-read): closer and aimed at the paper. */
export function pushedPose<P extends CameraPoseLike>(pose: P, hand: V3, push: number): P {
  if (push <= 0) return pose;
  const toCam = sub(pose.pos, hand);
  const dist = Math.hypot(...toCam) || 1;
  const goal = add(hand, mul(norm(toCam), Math.max(1.6, dist * 0.45)));
  return { ...pose, pos: lerp3(pose.pos, goal, push), lookAt: lerp3(pose.lookAt, hand, push) };
}

/** Layout of the paper's content in paper units (0..1 from the top-left). */
export type DocLayout = {
  title: { y: number; size: number };
  smallPrint?: { y: number; size: number };
  lines: { y: number; size: number; height: number }[];
  /** Left edge the key lines start at (absent = centred). */
  linesLeft?: number;
  stamp?: { x: number; y: number; w: number; h: number; rot: number };
  strike?: { y: number; size: number };
};

/**
 * Per kind: the width the key lines may use (fraction of the sheet), the average glyph width of their font
 * (in ems) and the largest size (fraction of the sheet width).
 */
const LINE_FIT: Partial<Record<DocRevealSpec["kind"], { avail: number; charW: number; cap: number }>> = {
  phone: { avail: 0.8, charW: 0.56, cap: 0.13 },
  "id-card": { avail: 0.56, charW: 0.56, cap: 0.075 },
  receipt: { avail: 0.86, charW: 0.6, cap: 0.11 },
};

/** Key-line font size as a fraction of the paper width (fits the longest line into the width the kind allows). */
export function lineFontFrac(spec: Pick<DocRevealSpec, "lines"> & { kind?: DocRevealSpec["kind"] }, paperAspect: number): number {
  const longest = Math.max(1, ...spec.lines.map(l => l.text.length));
  const k = spec.kind ? LINE_FIT[spec.kind] : undefined;
  if (k) return Math.min(k.cap, k.avail / (longest * k.charW));
  const fit = 0.84 / (longest * 0.5);
  const tall = paperAspect > 1 ? 0.07 : 0.1;
  return Math.min(tall, fit);
}

export function docLayout(spec: DocRevealSpec, paperAspect: number): DocLayout {
  const layout = kindLayout(spec, paperAspect);
  const line = spec.stamp?.onLine ? layout.lines[spec.stamp.onLine - 1] : undefined;
  // The key lines move to the left margin, so the stamp shares its row without printing over the words.
  return line && layout.stamp ? { ...layout, linesLeft: 0.08, stamp: { ...layout.stamp, x: 0.785, y: line.y, w: 0.33, h: layout.stamp.h * (0.33 / layout.stamp.w) } } : layout;
}

function kindLayout(spec: DocRevealSpec, paperAspect: number): DocLayout {
  if (spec.kind === "phone") return phoneLayout(spec, paperAspect);
  if (spec.kind === "id-card") return cardLayout(spec, paperAspect);
  if (spec.kind === "receipt") return receiptLayout(spec, paperAspect);
  const wide = paperAspect > 1;
  const h = 1 / paperAspect; // paper height in paper-width units
  const lineSize = lineFontFrac(spec, paperAspect);
  const titleY = wide ? 0.13 : 0.11;
  const smallY = wide ? 0.27 : 0.21;
  const firstLineY = spec.smallPrint ? (wide ? 0.42 : 0.31) : (wide ? 0.34 : 0.27);
  // Key lines share the middle of the sheet (two lines sit spaced out, not bunched under the title).
  const slot = wide ? 0.15 : Math.min(0.16, (0.72 - firstLineY) / Math.max(2.5, spec.lines.length));
  const lines = spec.lines.map((_, i) => ({ y: firstLineY + slot * i + slot / 2, size: lineSize, height: Math.min(slot, (lineSize * 1.5) / h) }));
  const lastLineY = lines.length ? lines[lines.length - 1]!.y : firstLineY;
  return {
    title: { y: titleY, size: wide ? 0.085 : 0.11 },
    ...(spec.smallPrint ? { smallPrint: { y: smallY, size: 0.036 } } : {}),
    lines,
    ...(spec.stamp ? { stamp: { x: 0.6, y: Math.min(0.84, lastLineY + (wide ? 0.2 : 0.17)), w: 0.5, h: 0.5 * 0.36 * paperAspect, rot: -0.14 } } : {}),
    ...(spec.strike ? { strike: { y: wide ? 0.9 : 0.93, size: 0.04 } } : {}),
  };
}

/** Chat screen: status bar, contact header (title + small print), bubbles down the middle, input bar. */
function phoneLayout(spec: DocRevealSpec, paperAspect: number): DocLayout {
  const size = lineFontFrac(spec, paperAspect);
  const first = 0.21;
  const slot = Math.min(0.17, 0.66 / Math.max(3, spec.lines.length));
  const height = Math.min(slot * 0.96, size * 2.1 * paperAspect);
  return {
    title: { y: 0.09, size: 0.07 },
    ...(spec.smallPrint ? { smallPrint: { y: 0.125, size: 0.034 } } : {}),
    lines: spec.lines.map((_, i) => ({ y: first + slot * i + slot / 2, size, height })),
  };
}

/** ID card: coloured header band with the title, photo on the left, key lines to its right. */
function cardLayout(spec: DocRevealSpec, paperAspect: number): DocLayout {
  const size = lineFontFrac(spec, paperAspect);
  const first = spec.smallPrint ? 0.36 : 0.3;
  const slot = Math.min(0.17, (0.92 - first) / Math.max(2.5, spec.lines.length));
  const lines = spec.lines.map((_, i) => ({ y: first + slot * i + slot / 2, size, height: Math.min(slot, size * 1.6 * paperAspect) }));
  const last = lines[lines.length - 1]?.y ?? first;
  return {
    title: { y: 0.1, size: 0.06 },
    ...(spec.smallPrint ? { smallPrint: { y: 0.27, size: 0.034 } } : {}),
    lines,
    // Stamp in the free space under the key lines (clear of the name and the chip).
    ...(spec.stamp ? { stamp: { x: 0.6, y: Math.min(0.83, last + 0.2), w: 0.42, h: 0.42 * 0.36 * paperAspect, rot: -0.12 } } : {}),
  };
}

/** Till receipt: shop name, date line, dashed rules around the key lines, item rows, barcode, torn edge. */
function receiptLayout(spec: DocRevealSpec, paperAspect: number): DocLayout {
  const size = lineFontFrac(spec, paperAspect);
  const first = spec.smallPrint ? 0.2 : 0.16;
  const slot = Math.min(0.1, 0.42 / Math.max(2.5, spec.lines.length));
  const lines = spec.lines.map((_, i) => ({ y: first + slot * i + slot / 2, size, height: Math.min(slot, size * 1.5 * paperAspect) }));
  const lastLine = lines[lines.length - 1];
  // Below the closing dashed rule: the struck figure, then the stamp.
  const after = lastLine ? lastLine.y + lastLine.height / 2 + 0.012 : first;
  const strikeY = Math.min(0.7, after + 0.05);
  const stampY = Math.min(0.74, (spec.strike ? strikeY : after) + 0.13);
  return {
    title: { y: 0.07, size: 0.09 },
    ...(spec.smallPrint ? { smallPrint: { y: 0.13, size: 0.042 } } : {}),
    lines,
    ...(spec.stamp ? { stamp: { x: 0.56, y: stampY, w: 0.6, h: 0.6 * 0.36 * paperAspect, rot: -0.16 } } : {}),
    ...(spec.strike ? { strike: { y: strikeY, size: 0.06 } } : {}),
  };
}
