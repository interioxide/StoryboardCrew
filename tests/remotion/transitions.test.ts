import { test, expect } from "vitest";
import { DISSOLVE_FRAMES, sequenceSpans } from "../../remotion/lib/transitions.js";

const scenes = [
  { startFrame: 0, durationFrames: 90 },
  { startFrame: 90, durationFrames: 60, transition: "dissolve" as const },
  { startFrame: 150, durationFrames: 60, transition: "iris" as const },
];

test("a dissolve keeps the outgoing scene playing under the incoming one, which fades in", () => {
  expect(DISSOLVE_FRAMES).toBe(12);
  const spans = sequenceSpans(scenes);
  expect(spans[0]).toEqual({ from: 0, duration: 90 + 12, fadeIn: 0 });
  expect(spans[1]).toEqual({ from: 90, duration: 60, fadeIn: 12 });
  expect(spans[2]).toEqual({ from: 150, duration: 60, fadeIn: 0 });
});

test("the opening scene never dissolves in", () => {
  expect(sequenceSpans([{ startFrame: 0, durationFrames: 30, transition: "dissolve" }])[0]!.fadeIn).toBe(0);
});

test("frame overlays (logo, scrim) are drawn only in a scene's own span, not in its dissolve tail", async () => {
  const { inOwnSpan } = await import("../../remotion/lib/transitions.js");
  expect(inOwnSpan(0, 90)).toBe(true);
  expect(inOwnSpan(89, 90)).toBe(true);
  expect(inOwnSpan(90, 90)).toBe(false);
  expect(inOwnSpan(101, 90)).toBe(false);
});
