import { test, expect } from "vitest";
import { EMOTIONAL_TRANSITIONS } from "../../src/script/checks.js";
import {
  closure,
  crackEdges,
  DISSOLVE_FRAMES,
  inkBlotPoints,
  inOwnSpan,
  isOverlappingTransition,
  sceneTransitionStyle,
  sequenceSpans,
  tearBands,
  transitionFrames,
} from "../../remotion/lib/transitions.js";

const scenes = [
  { startFrame: 0, durationFrames: 90 },
  { startFrame: 90, durationFrames: 60, transition: "dissolve" as const },
  { startFrame: 150, durationFrames: 60, transition: "iris" as const },
  { startFrame: 210, durationFrames: 60, transition: "smash_cut" as const },
];

test("overlapping moving transitions extend the outgoing scene while hard cuts do not", () => {
  expect(DISSOLVE_FRAMES).toBe(12);
  expect(transitionFrames("whip_pan", 30)).toBe(9);
  expect(transitionFrames("slide_left", 30)).toBe(9);
  expect(transitionFrames("zoom_through", 30)).toBe(10);
  expect(transitionFrames("smash_cut", 30)).toBe(0);
  expect(isOverlappingTransition("slide_up")).toBe(true);
  expect(isOverlappingTransition("match_cut")).toBe(false);

  const spans = sequenceSpans(scenes);
  // Scene 0 extends by 12 frames for Scene 1's dissolve
  expect(spans[0]).toMatchObject({ from: 0, duration: 90 + 12, fadeIn: 0, enter: null, exit: { kind: "dissolve", frames: 12, startAt: 90 } });
  // Scene 1 enters with dissolve (12) and extends by 12 for Scene 2's iris
  expect(spans[1]).toMatchObject({ from: 90, duration: 60 + 12, fadeIn: 12, enter: { kind: "dissolve", frames: 12 }, exit: { kind: "iris", frames: 12, startAt: 60 } });
  // Scene 2 enters with iris (12) and does NOT extend for Scene 3's hard smash_cut
  expect(spans[2]).toMatchObject({ from: 150, duration: 60, fadeIn: 0, enter: { kind: "iris", frames: 12 }, exit: null });
  // Scene 3 is a hard cut and the final scene
  expect(spans[3]).toMatchObject({ from: 210, duration: 60, fadeIn: 0, enter: null, exit: null });
});

test("the opening scene never transitions in and short scenes clamp overlap safely", () => {
  expect(sequenceSpans([{ startFrame: 0, durationFrames: 30, transition: "dissolve" }])[0]!.fadeIn).toBe(0);
  expect(sequenceSpans([{ startFrame: 0, durationFrames: 30, transition: "whip_pan" }])[0]!.enter).toBeNull();

  const shortSpans = sequenceSpans([
    { startFrame: 0, durationFrames: 18 },
    { startFrame: 18, durationFrames: 18, transition: "dissolve" },
  ]);
  // Clamped to floor(18 / 3) = 6 frames so adjacent transitions never collide
  expect(shortSpans[0]!.exit?.frames).toBe(6);
  expect(shortSpans[1]!.enter?.frames).toBe(6);
});

test("frame overlays (logo, scrim, captions) are drawn only in a scene's own span, not in its overlap tail", () => {
  expect(inOwnSpan(0, 90)).toBe(true);
  expect(inOwnSpan(89, 90)).toBe(true);
  expect(inOwnSpan(90, 90)).toBe(false);
  expect(inOwnSpan(101, 90)).toBe(false);
});

test("sceneTransitionStyle enforces zero alpha bleed, scale >= 1 on zoom_through, 2px slide overlap, and smooth clip-path reveals", () => {
  const w = 1080, h = 1920;

  // Slide / whip_pan: 2 px seam overlap prevents sub-pixel black hairline
  const whipOut0 = sceneTransitionStyle("whip_pan", "out", 0, w, h);
  const whipIn0 = sceneTransitionStyle("whip_pan", "in", 0, w, h);
  const whipMid = sceneTransitionStyle("whip_pan", "in", 0.5, w, h);
  expect(whipOut0.transform).toBe("translate3d(0.00px, 0, 0)");
  expect(whipIn0.transform).toBe(`translate3d(${(w - 2).toFixed(2)}px, 0, 0)`);
  expect(whipMid.filter).toContain("blur(");

  // Slide vertical
  expect(sceneTransitionStyle("slide_up", "in", 0, w, h).transform).toBe(`translate3d(0, ${(h - 2).toFixed(2)}px, 0)`);
  expect(sceneTransitionStyle("slide_down", "in", 0, w, h).transform).toBe(`translate3d(0, -${(h - 2).toFixed(2)}px, 0)`);

  // zoom_through: outgoing stays opacity 1 (no black bleed), both scales >= 1.0 (no black borders)
  for (const p of [0, 0.25, 0.5, 0.75, 1]) {
    const zOut = sceneTransitionStyle("zoom_through", "out", p, w, h);
    const zIn = sceneTransitionStyle("zoom_through", "in", p, w, h);
    expect(zOut.opacity).toBe(1);
    const sOut = Number(String(zOut.transform).match(/scale\(([\d.]+)\)/)?.[1]);
    const sIn = Number(String(zIn.transform).match(/scale\(([\d.]+)\)/)?.[1]);
    expect(sOut).toBeGreaterThanOrEqual(1);
    expect(sIn).toBeGreaterThanOrEqual(1);
  }

  // Iris & wipes: outgoing stays live at opacity 1, incoming opens 0% -> 100%
  expect(sceneTransitionStyle("iris", "out", 0.5, w, h).opacity).toBe(1);
  expect(sceneTransitionStyle("iris", "in", 0, w, h).clipPath).toBe("circle(0.00% at 50% 50%)");
  expect(sceneTransitionStyle("iris", "in", 1, w, h).clipPath).toBe("circle(125.00% at 50% 50%)");
  expect(sceneTransitionStyle("character_wipe", "in", 0, w, h).clipPath).toBe("inset(0 100.00% 0 0)");
  expect(sceneTransitionStyle("character_wipe", "in", 1, w, h).clipPath).toBe("inset(0 0.00% 0 0)");
  expect(sceneTransitionStyle("object_wipe", "in", 0, w, h).clipPath).toBe("inset(0 0 0 100.00%)");
  expect(sceneTransitionStyle("object_wipe", "in", 1, w, h).clipPath).toBe("inset(0 0 0 0.00%)");
});

test("match_dissolve and speed_zoom transitions overlap cleanly without alpha bleed or scale < 1", () => {
  const w = 1080, h = 1920;
  expect(transitionFrames("match_dissolve", 30)).toBe(11);
  expect(transitionFrames("speed_zoom", 30)).toBe(8);
  expect(isOverlappingTransition("match_dissolve")).toBe(true);
  expect(isOverlappingTransition("speed_zoom")).toBe(true);

  for (const p of [0, 0.3, 0.5, 0.8, 1]) {
    const mdOut = sceneTransitionStyle("match_dissolve", "out", p, w, h);
    const mdIn = sceneTransitionStyle("match_dissolve", "in", p, w, h);
    expect(mdOut.opacity).toBe(1);
    const mdScale = Number(String(mdIn.transform).match(/scale\(([\d.]+)\)/)?.[1]);
    expect(mdScale).toBeGreaterThanOrEqual(1);

    const szOut = sceneTransitionStyle("speed_zoom", "out", p, w, h);
    const szIn = sceneTransitionStyle("speed_zoom", "in", p, w, h);
    expect(szOut.opacity).toBe(1);
    const szOutScale = Number(String(szOut.transform).match(/scale\(([\d.]+)\)/)?.[1]);
    const szInScale = Number(String(szIn.transform).match(/scale\(([\d.]+)\)/)?.[1]);
    expect(szOutScale).toBeGreaterThanOrEqual(1);
    expect(szInScale).toBeGreaterThanOrEqual(1);
  }
});

test("every emotional transition overlaps, styles the incoming scene, and never shows black through the outgoing one", () => {
  for (const kind of EMOTIONAL_TRANSITIONS.keys()) {
    expect(isOverlappingTransition(kind), kind).toBe(true);
    for (const p of [0, 0.25, 0.5, 0.75, 1]) {
      expect(sceneTransitionStyle(kind, "out", p, 1080, 1920).opacity, kind).toBe(1);
      const scale = Number(/scale\(([\d.]+)\)/.exec(String(sceneTransitionStyle(kind, "in", p, 1080, 1920).transform ?? "scale(1)"))![1]);
      expect(scale, kind).toBeGreaterThanOrEqual(1);
    }
    expect(Object.keys(sceneTransitionStyle(kind, "in", 0.5, 1080, 1920)).length, kind).toBeGreaterThan(0);
  }
});

test("emotional reveals cover the whole frame at the end, and lids meet at the midpoint", () => {
  for (const [w, h] of [[1080, 1920], [1920, 1080]] as const) {
    const corner = Math.hypot(w, h) / 2;
    for (const [x, y] of inkBlotPoints(1, w, h)) expect(Math.hypot(x - w / 2, y - h / 2)).toBeGreaterThan(corner);
    const { left, right } = crackEdges(1, w, h);
    expect(Math.max(...left.map(p => p[0]))).toBeLessThanOrEqual(0);
    expect(Math.min(...right.map(p => p[0]))).toBeGreaterThanOrEqual(w);
    expect(tearBands(1, w, h).every(b => b.w === w)).toBe(true);
  }
  expect(closure(0)).toBeCloseTo(0);
  expect(closure(0.5)).toBeCloseTo(1);
  expect(closure(1)).toBeCloseTo(0);
  // Torn strips only grow, so the picture never flickers.
  const widths = [0, 0.2, 0.4, 0.6, 0.8, 1].map(p => tearBands(p, 1080, 1920).map(b => b.w));
  for (let i = 1; i < widths.length; i++) widths[i]!.forEach((w, b) => expect(w).toBeGreaterThanOrEqual(widths[i - 1]![b]!));
});
