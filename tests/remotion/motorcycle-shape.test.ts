import { describe, expect, it } from "vitest";
import { body, FRONT_AXLE, GROUND, legShield, REAR_AXLE, WHEEL_R } from "../../remotion/lib/engineering/motorcycleShape.js";

describe("motorcycle proportions", () => {
  it("stands both wheels on the floor, a real wheelbase apart", () => {
    expect(FRONT_AXLE[1] - WHEEL_R).toBe(GROUND);
    expect(REAR_AXLE[1] - WHEEL_R).toBe(GROUND);
    expect(FRONT_AXLE[0] - REAR_AXLE[0]).toBe(1227);
  });

  it("keeps the leg shield clear of the front wheel", () => {
    const p = legShield(1).getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      if (Math.abs(p.getZ(i)) > 45) continue;
      expect(Math.hypot(p.getX(i) - FRONT_AXLE[0], p.getY(i) - FRONT_AXLE[1])).toBeGreaterThan(WHEEL_R);
    }
  });

  it("makes bodies of finite points", () => {
    const g = body([{ at: [0, 0], h: 10, w: 5 }, { at: [50, 5], h: 20, w: 9 }, { at: [90, 0], h: 5, w: 4 }]);
    expect(Array.from(g.getAttribute("position").array).every(Number.isFinite)).toBe(true);
    expect(Array.from(g.getAttribute("normal").array).every(Number.isFinite)).toBe(true);
  });
});
