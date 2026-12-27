import { describe, expect, it } from "vitest";
import { sway, type SwayInput } from "../../remotion/lib/model/sway.js";

/** The largest movement of a level over the second half, once the start has died away. */
const peak = (input: SwayInput, level: number, seconds = 200) => {
  const out = sway(input, seconds, 1 / 100);
  return Math.max(...out.floors.slice(Math.floor(out.floors.length / 2)).map(f => Math.abs(f[level]!)));
};

const one: SwayInput = { storeys: 1, period: 2, damping: 0.05, floorMass: 1000, ground: { period: 3, movement: 0.1 } };
const tall: SwayInput = { storeys: 20, period: 2, damping: 0.02, floorMass: 500_000, ground: { period: 2, movement: 0.05 } };

describe("sway", () => {
  it("matches the exact answer for one floor", () => {
    const r = one.period / one.ground.period;
    const exact = (one.ground.movement * r * r) / Math.hypot(1 - r * r, 2 * one.damping * r);
    expect(peak(one, 1) / exact).toBeCloseTo(1, 2);
  });

  it("grows much larger at the building's own rhythm", () => {
    const off = peak({ ...tall, ground: { ...tall.ground, period: 0.7 } }, 20);
    expect(peak(tall, 20)).toBeGreaterThan(5 * off);
  });

  it("is calmed by a tuned mass damper under identical shaking", () => {
    const without = sway(tall, 60);
    const damped = sway({ ...tall, damperMass: 200_000 }, 60);
    expect(damped.ground).toEqual(without.ground);
    expect(damped.damper).toBeDefined();
    expect(peak({ ...tall, damperMass: 200_000 }, 20)).toBeLessThan(0.6 * peak(tall, 20));
  });

  it("bends far less above base isolators", () => {
    const drift = (input: SwayInput) => {
      const out = sway(input, 100);
      return Math.max(...out.floors.map(f => Math.abs(f.at(-1)! - f[0]!)));
    };
    expect(drift({ ...tall, isolatorPeriod: 6 })).toBeLessThan(0.3 * drift(tall));
  });

  it("starts at rest", () => {
    const out = sway(tall, 1);
    expect(out.ground[0]).toBe(0);
    expect(out.floors[0]!.every(v => v === 0)).toBe(true);
  });
});
