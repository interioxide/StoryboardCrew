import { describe, expect, it } from "vitest";
import { SCULPTED_STYLES, sculptedHair } from "../../remotion/lib/hairShapes.js";
import type { Pt } from "../../remotion/lib/profileShapes.js";

/** True when two edges of the closed outline cross each other. */
function crosses(pts: Pt[]): boolean {
  const turn = (a: Pt, b: Pt, c: Pt) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  const n = pts.length;
  return pts.some((a, i) => pts.some((c, j) => {
    if (j <= i + 1 || (i === 0 && j === n - 1)) return false;
    const b = pts[(i + 1) % n]!;
    const d = pts[(j + 1) % n]!;
    return turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;
  }));
}

describe("sculpted hair", () => {
  for (const style of SCULPTED_STYLES) {
    for (const view of ["front", "three-quarter", "rear", "side"] as const) {
      it(`${style} ${view} outlines never cross themselves`, () => {
        const h = sculptedHair(style, view);
        for (const pts of [h.cap, ...(h.back ?? []), ...(h.over ?? [])]) expect(crosses(pts)).toBe(false);
      });
    }
  }

  it("stays under a hat's crown line", () => {
    expect(Math.max(...sculptedHair("curly", "front", 1, true).cap.map(p => p[1]))).toBeLessThanOrEqual(0.23);
  });
});
