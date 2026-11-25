// No imports.
/** Largest font size (step 1) whose measured width fits; below minSize, use minSize and wrap. */
export function fitFontSize(
  measure: (size: number) => number, maxWidth: number, maxSize: number, minSize: number,
): { size: number; wrap: boolean } {
  for (let s = maxSize; s >= minSize; s--) if (measure(s) <= maxWidth) return { size: s, wrap: false };
  return { size: minSize, wrap: true };
}
