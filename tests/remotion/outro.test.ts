import { describe, expect, test } from "vitest";
import {
  OUTRO_BACKDROP_TARGET_OPACITY,
  followLabel,
  outroBackdropOpacity,
  outroTapState,
  outroVfxParticles,
  resolveOutroStyle,
} from "../../remotion/lib/outro.js";

test("resolveOutroStyle falls back to pill when the chosen style can't be drawn", () => {
  expect(resolveOutroStyle({})).toBe("pill");
  expect(resolveOutroStyle({ outro: { style: "pill", followLabel: "Follow" } })).toBe("pill");
  expect(resolveOutroStyle({ outro: { style: "logo", followLabel: "Follow" } })).toBe("pill");
  expect(resolveOutroStyle({ outro: { style: "logo", followLabel: "Follow" }, channelLogo: "logo.png" })).toBe("logo");
  expect(resolveOutroStyle({ outro: { style: "logo", followLabel: "Follow" }, channelLogo: "logo.png", hideOutroLogo: true })).toBe("pill");
});

test("followLabel uses the channel's label, defaulting to Follow", () => {
  expect(followLabel({})).toBe("Follow");
  expect(followLabel({ outro: { style: "pill", followLabel: "I-follow" } })).toBe("I-follow");
});

describe("outroBackdropOpacity", () => {
  test("ramps smoothly from 0 to OUTRO_BACKDROP_TARGET_OPACITY (0.72)", () => {
    const start = outroBackdropOpacity(0, 3);
    const mid = outroBackdropOpacity(4, 3);
    const settled = outroBackdropOpacity(12, 3);
    expect(start).toBe(0);
    expect(mid).toBeGreaterThan(0.2);
    expect(mid).toBeLessThan(OUTRO_BACKDROP_TARGET_OPACITY);
    expect(settled).toBeCloseTo(OUTRO_BACKDROP_TARGET_OPACITY, 5);
  });
});

describe("outroTapState", () => {
  test("glides pointer onto pill, squashes pill on tap, and triggers click burst", () => {
    const before = outroTapState(10, 3);
    expect(before.pointerVisible).toBe(false);
    expect(before.tapped).toBe(false);
    expect(before.burstOpacity).toBe(0);

    const gliding = outroTapState(18, 3);
    expect(gliding.pointerVisible).toBe(true);
    expect(gliding.pointerX).toBeGreaterThan(0);
    expect(gliding.tapped).toBe(false);

    const pressed = outroTapState(29, 3);
    expect(pressed.tapped).toBe(true);
    expect(pressed.pillScale).toBeLessThan(1);
    expect(pressed.burstOpacity).toBeGreaterThan(0);

    const rebound = outroTapState(34, 3);
    expect(rebound.pillScale).toBeGreaterThan(1);
    expect(rebound.burstProgress).toBeGreaterThan(0);
    expect(rebound.burstProgress).toBeLessThanOrEqual(1);
  });
});

describe("outroVfxParticles", () => {
  test("is deterministic across calls and keeps all coordinates and opacities in valid bounds", () => {
    const a = outroVfxParticles(30, 3, false);
    const b = outroVfxParticles(30, 3, false);
    expect(a).toEqual(b);

    expect(a.sparkles.length).toBe(8);
    expect(a.motes.length).toBe(14);
    expect(a.rayOpacity).toBeGreaterThan(0);
    expect(a.rayOpacity).toBeLessThan(0.3);

    for (const sp of a.sparkles) {
      expect(sp.xPct).toBeGreaterThanOrEqual(0);
      expect(sp.xPct).toBeLessThanOrEqual(100);
      expect(sp.yPct).toBeGreaterThanOrEqual(0);
      expect(sp.yPct).toBeLessThanOrEqual(100);
      expect(sp.opacity).toBeGreaterThanOrEqual(0);
      expect(sp.opacity).toBeLessThanOrEqual(1);
    }
    for (const m of a.motes) {
      expect(m.xPct).toBeGreaterThanOrEqual(0);
      expect(m.xPct).toBeLessThanOrEqual(100);
      expect(m.yPct).toBeGreaterThanOrEqual(0);
      expect(m.yPct).toBeLessThanOrEqual(100);
      expect(m.opacity).toBeGreaterThanOrEqual(0);
      expect(m.opacity).toBeLessThanOrEqual(1);
    }
  });
});

test("a calm outro draws no rays, sparkles or motes", () => {
  for (const wide of [false, true]) {
    const vfx = outroVfxParticles(40, 3, wide, true);
    expect(vfx.rayOpacity).toBe(0);
    expect(vfx.sparkles).toEqual([]);
    expect(vfx.motes).toEqual([]);
  }
  expect(outroVfxParticles(40, 3, false).motes.length).toBeGreaterThan(0);
});
