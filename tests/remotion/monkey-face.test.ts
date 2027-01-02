import { describe, expect, test } from "vitest";
import type { CharacterProfileView } from "../../remotion/lib/actor3d.js";
import { resolveMonkeyHead16Way, VIEW_YAW_DEG_16 } from "../../remotion/lib/monkeyFace.js";

const ALL_16_VIEWS = Object.keys(VIEW_YAW_DEG_16) as CharacterProfileView[];

describe("16-way monkey face anatomy", () => {
  test("covers all 16 directions cleanly with symmetric left/right mirroring", () => {
    expect(ALL_16_VIEWS).toHaveLength(16);
    const pairs: [CharacterProfileView, CharacterProfileView][] = [
      ["front-front-right", "front-front-left"],
      ["front-right", "front-left"],
      ["right-front-right", "left-front-left"],
      ["right", "left"],
      ["right-back-right", "left-back-left"],
      ["back-right", "back-left"],
      ["back-back-right", "back-back-left"],
    ];
    for (const [r, l] of pairs) {
      const rr = resolveMonkeyHead16Way(r);
      const ll = resolveMonkeyHead16Way(l);
      expect(rr.absDeg).toBe(ll.absDeg);
      expect(rr.dir).toBe(1);
      expect(ll.dir).toBe(-1);
      expect(rr.maskScaleX).toBe(ll.maskScaleX);
      expect(rr.maskOffsetX).toBe(0);
      expect(ll.maskOffsetX).toBe(0);
      expect(rr.noseMode).toBe(ll.noseMode);
      expect(rr.nearEar).toEqual(ll.nearEar);
      expect(rr.farEar).toEqual(ll.farEar);
    }
  });

  test("keeps face mask centered (no double shift) and keeps near ear on outer head edge in 3/4 views", () => {
    for (const v of ["front", "front-front-right", "front-right", "right-front-right"] as const) {
      const m = resolveMonkeyHead16Way(v);
      expect(m.maskOffsetX).toBe(0);
      expect(m.maskScaleX).toBeGreaterThanOrEqual(0.86);
      expect(m.nearEar.x).toBeLessThanOrEqual(-0.35);
    }
    const side = resolveMonkeyHead16Way("right");
    expect(side.maskScaleX).toBeLessThan(0.7);
    expect(side.noseMode).toBe("side");
  });

  test("hides face mask and nose on back directions (112.5°..180°) while keeping ears visible", () => {
    for (const v of ["right-back-right", "back-right", "back-back-right", "back"] as const) {
      const m = resolveMonkeyHead16Way(v);
      expect(m.showFaceMask).toBe(false);
      expect(m.noseMode).toBe("none");
      expect(m.nearEar.visible).toBe(true);
    }
    expect(resolveMonkeyHead16Way("back").farEar.visible).toBe(true);
  });
});
