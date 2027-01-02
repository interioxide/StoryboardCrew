/**
 * Pure frame-math and prop helpers for the manual-only `shoutout` template.
 * Browser-safe and Node-safe (no React/Remotion imports).
 */

export interface ShoutoutSlideState {
  /** Zero-based index of the currently visible screenshot. */
  index: number;
  /** Frames elapsed since this screenshot entered. */
  localFrame: number;
  /** Duration in frames allocated to each screenshot. */
  slideDuration: number;
  /** Total number of screenshots in the scene. */
  total: number;
}

/** Collects shoutout screenshot paths from `templateProps` (`images[]` and/or `image`), preserving order. */
export function resolveShoutoutImages(props: Record<string, unknown> | undefined): string[] {
  if (!props) return [];
  const out: string[] = [];
  const push = (v: unknown) => {
    if (typeof v !== "string") return;
    const trimmed = v.trim();
    if (trimmed && !out.includes(trimmed)) out.push(trimmed);
  };
  if (Array.isArray(props.images)) {
    for (const item of props.images) push(item);
  }
  push(props.image);
  return out;
}

/**
 * Deterministic sequential slide timing for 1 or more shoutout screenshots.
 * Divides the active scene span evenly so each screenshot stays large and readable.
 */
export function shoutoutSlideState(
  frame: number,
  durationFrames: number,
  count: number,
  revealAt = 0,
): ShoutoutSlideState {
  const total = Math.max(0, count);
  const start = Math.max(0, revealAt);
  const activeSpan = Math.max(1, durationFrames - start);
  if (total <= 1) {
    return {
      index: 0,
      localFrame: Math.max(0, frame - start),
      slideDuration: activeSpan,
      total,
    };
  }
  const slideDuration = Math.max(1, activeSpan / total);
  const elapsed = Math.max(0, frame - start);
  const index = Math.min(total - 1, Math.floor(elapsed / slideDuration));
  const slideStart = Math.floor(index * slideDuration);
  return {
    index,
    localFrame: Math.max(0, elapsed - slideStart),
    slideDuration,
    total,
  };
}
