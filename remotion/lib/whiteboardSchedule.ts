import { ease } from "./motionClip.ts";

export type WhiteboardStrokeItem = {
  id: string;
  weight?: number;
};

export type ScheduledStroke = {
  id: string;
  startFrame: number;
  endFrame: number;
};

/**
 * Allocates strictly sequential, non-overlapping frame windows for whiteboard strokes so
 * at most one stroke is actively drawing at any frame (single-pen rule).
 */
export function scheduleWhiteboardStrokes(
  items: readonly WhiteboardStrokeItem[],
  durationFrames: number,
  startMarginFrames = 4,
  endHoldFrames = 10,
): ScheduledStroke[] {
  if (items.length === 0) return [];
  const totalAvail = Math.max(items.length, durationFrames - startMarginFrames - endHoldFrames);
  const weights = items.map(it => Math.max(0.2, it.weight ?? 1));
  const sumW = weights.reduce((a, b) => a + b, 0);
  const out: ScheduledStroke[] = [];
  let cursor = startMarginFrames;
  for (let i = 0; i < items.length; i++) {
    const isLast = i === items.length - 1;
    const span = isLast
      ? Math.max(1, startMarginFrames + totalAvail - cursor)
      : Math.max(1, Math.floor((weights[i]! / sumW) * totalAvail));
    const end = cursor + span;
    out.push({ id: items[i]!.id, startFrame: cursor, endFrame: end });
    cursor = end;
  }
  return out;
}

/** Deterministic 0..1 eased draw progress for one scheduled stroke at `frame`. */
export function strokeProgressAt(stroke: ScheduledStroke, frame: number): number {
  if (frame <= stroke.startFrame) return 0;
  if (frame >= stroke.endFrame) return 1;
  const u = (frame - stroke.startFrame) / Math.max(1, stroke.endFrame - stroke.startFrame);
  return ease("smooth", u);
}

/** Counts peak simultaneous actively drawing strokes (0 < progress < 1) across all frames. */
export function peakSimultaneousStrokes(strokes: readonly ScheduledStroke[], durationFrames: number): number {
  let peak = 0;
  for (let f = 0; f < durationFrames; f++) {
    let active = 0;
    for (const s of strokes) {
      const p = strokeProgressAt(s, f);
      if (p > 0 && p < 1) active++;
    }
    if (active > peak) peak = active;
  }
  return peak;
}
