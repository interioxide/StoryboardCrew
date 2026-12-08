import { describe, expect, test } from "vitest";
import { CHAIR_SEAT_TOP, seatedLegLayout } from "../../remotion/lib/actor3d.js";

describe("seated legs", () => {
  for (const h of [0.96, 1.0, 1.1]) {
    test(`thighs rest on the chair seat for body height ${h}`, () => {
      const L = seatedLegLayout(h);
      expect(L.thighY * h).toBeGreaterThan(CHAIR_SEAT_TOP);
      expect(L.thighY * h).toBeLessThan(CHAIR_SEAT_TOP + 0.05);
    });
  }

  test("knees and shins hang in front of the seat edge of a chair the sitter is placed on", () => {
    // Sitter 0.21 in front of the chair centre; the 0.8-deep seat's front edge is 0.19 in front of them.
    const L = seatedLegLayout(1);
    expect(L.kneeZ).toBeGreaterThan(0.4 - 0.21 + 0.1);
    expect(L.shoeZ).toBeGreaterThanOrEqual(L.kneeZ);
  });

  test("the knee is a leg, not a ball: the shin is far taller than wide and the thigh reaches the knee", () => {
    const L = seatedLegLayout(1);
    expect((L.shinTop - L.shinBottom) / L.shinW).toBeGreaterThan(3);
    expect(L.shinTop).toBeGreaterThanOrEqual(L.thighY);
    expect(seatedLegLayout(1, "sit_shocked").thighY).toBeGreaterThan(L.thighY);
  });
});
