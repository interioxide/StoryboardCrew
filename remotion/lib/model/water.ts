/** How running and soaking water shapes land. Pure; lengths in any one unit. */

/** Where a river, given as heights from upstream to downstream, climbs: the first reach that does. */
export function climbs(heights: number[]): number | null {
  const at = heights.findIndex((h, i) => i > 0 && h > heights[i - 1]!);
  return at < 0 ? null : at;
}

/**
 * The river after cutting down: a steeper reach wears faster and a harder one slower, and no point drops below
 * the one downstream of it. `cut` is how far the steepest, softest reach wears. What is removed is returned as
 * an area, to be laid down where the river slows.
 */
export function eroded(heights: number[], hardness: number[], spacing: number, cut: number): { heights: number[]; removed: number } {
  const slopes = hardness.map((_, i) => (heights[i]! - heights[i + 1]!) / spacing);
  const steepest = Math.max(...slopes, 1e-12);
  const softest = Math.min(...hardness);
  const next = [...heights];
  // From the mouth upstream: the mouth and the source hold, and each point stays above the next.
  for (let i = heights.length - 2; i > 0; i--) {
    const wear = cut * (slopes[i]! / steepest) * (softest / hardness[i]!);
    next[i] = Math.max(next[i + 1]!, heights[i]! - wear);
  }
  return { heights: next, removed: next.reduce((sum, h, i) => sum + (heights[i]! - h) * spacing, 0) };
}

/** A wedge of sediment `long` across holding `area`: its thickness where the river meets still water. */
export const wedge = (area: number, long: number) => (2 * area) / long;

/** How far soft rock under a hard cap is scooped out, for a fall `height` tall. */
export const undercut = (height: number, cap: number, below: number) => (below < cap ? (height / 2) * (1 - below / cap) : 0);

/** A cave in a block: its middle, width and height. */
export type Cave = { x: number; y: number; width: number; height: number };

/**
 * Where a point goes as a cave's roof falls in, `done` 0 to 1. What lies over the cave drops by its height, so
 * the hole left at the top is the size of the space below.
 */
export function collapsed(cave: Cave, x: number, y: number, done: number): number {
  const over = Math.abs(x - cave.x) < cave.width / 2 && y > cave.y + cave.height / 2;
  return over ? y - cave.height * done : y;
}
