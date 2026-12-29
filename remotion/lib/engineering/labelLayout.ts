/** Places label boxes near their parts without covering one another, the notes, the captions or the safe zones (pixels). */
export type Box = { x: number; y: number; w: number; h: number };
export type LabelRequest = { anchor: [number, number]; w: number; h: number; from: number; to: number;
  /** What this label stands clear of when it can, in place of the machine. */
  keep?: Box | undefined };

export const overlaps = (a: Box, b: Box, gap = 0) =>
  a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;

const STEP = 24;
const GAP = 12;

/**
 * Boxes never cover a labelled point. Labels are placed in order of appearance. Each takes the free spot nearest its part, preferring spots off the
 * machine; only labels on screen at the same time, and the reserved boxes, must be avoided. When that leaves one
 * with nowhere to go, all are placed again in two side columns, which pack tighter.
 */
export function layoutLabels(requests: LabelRequest[], area: Box, reserved: Box[], machine?: Box): Box[] {
  return place(requests, area, reserved, machine, false) ?? place(requests, area, reserved, machine, true)!;
}

function place(requests: LabelRequest[], area: Box, reserved: Box[], machine: Box | undefined, columns: boolean): Box[] | null {
  const placed: Box[] = [];
  const order = requests.map((_, i) => i).sort((a, b) => requests[a]!.from - requests[b]!.from);
  for (const i of order) {
    const q = requests[i]!;
    const others = order
      .slice(0, order.indexOf(i))
      .filter(j => requests[j]!.from < q.to && q.from < requests[j]!.to)
      .map(j => placed[j]!);
    const [ax, ay] = q.anchor;
    // No box may sit on a point that a label on screen at the same time is pointing at, its own included.
    const points = requests
      .filter(r => r.from < q.to && q.from < r.to)
      .map((r): Box => ({ x: r.anchor[0], y: r.anchor[1], w: 0, h: 0 }));
    const w = Math.min(q.w, area.w);
    const xs = columns
      ? [area.x, area.x + area.w - w]
      : Array.from({ length: Math.floor((area.w - w) / STEP) + 1 }, (_, k) => area.x + k * STEP);
    let best: { box: Box; score: number } | undefined;
    for (let y = area.y; y <= area.y + area.h - q.h; y += columns ? GAP : STEP) {
      for (const x of xs) {
        const box = { x, y, w, h: q.h };
        if ([...reserved, ...others, ...points].some(o => overlaps(box, o, GAP))) continue;
        const score = Math.hypot(x + w / 2 - ax, y + q.h / 2 - ay) + ((q.keep ?? machine) && overlaps(box, (q.keep ?? machine)!) ? area.h : 0);
        if (!best || score < best.score) best = { box, score };
      }
    }
    if (!best && !columns) return null;
    placed[i] = best?.box ?? { x: area.x, y: area.y, w, h: q.h };
  }
  return placed;
}
