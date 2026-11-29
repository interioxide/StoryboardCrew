import { test, expect } from "vitest";
import { moodFor } from "../../remotion/lib/lighting.js";

const LIGHTINGS = ["day", "golden", "night", "dramatic", "noir"] as const;

test("every lighting mood has an image-based light intensity in (0, 1] and a tone-mapping exposure in [0.9, 1.3]", () => {
  for (const l of LIGHTINGS) {
    const m = moodFor(l);
    expect(m.envIntensity).toBeGreaterThan(0);
    expect(m.envIntensity).toBeLessThanOrEqual(1);
    expect(m.exposure).toBeGreaterThanOrEqual(0.9);
    expect(m.exposure).toBeLessThanOrEqual(1.3);
  }
});

test("night gets less environment light than day", () => {
  expect(moodFor("night").envIntensity).toBeLessThan(moodFor("day").envIntensity);
});

test("each mood has a colour grade; night multiplies and grades harder than day", () => {
  expect(moodFor("night").grade.blend).toBe("multiply");
  expect(moodFor("night").grade.opacity).toBeGreaterThan(moodFor("day").grade.opacity);
  expect(moodFor("day").grade).toEqual({ color: "#FFF4D6", opacity: 0.1, blend: "soft-light" });
});
