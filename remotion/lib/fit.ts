// No imports.
/** Largest font size (step 1) whose measured width fits; below minSize, use minSize and wrap. */
export function fitFontSize(
  measure: (size: number) => number, maxWidth: number, maxSize: number, minSize: number,
): { size: number; wrap: boolean } {
  for (let s = maxSize; s >= minSize; s--) if (measure(s) <= maxWidth) return { size: s, wrap: false };
  return { size: minSize, wrap: true };
}

export type StackOpts = { width: number; maxHeight: number; maxSize: number; minSize: number; lineHeight: number; itemExtra: number; gap: number };

/** One font size for a stack of wrapping items (e.g. bullets) so the whole stack fits `maxHeight`. */
export function fitStack(measures: ((size: number) => number)[], o: StackOpts): number {
  for (let s = o.maxSize; s > o.minSize; s--) {
    const h = measures.reduce((sum, m) => sum + Math.ceil(m(s) / o.width) * s * o.lineHeight + o.itemExtra, 0)
      + o.gap * Math.max(0, measures.length - 1);
    if (h <= o.maxHeight) return s;
  }
  return o.minSize;
}
