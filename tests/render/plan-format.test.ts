import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { buildPlan, LOOP_TAIL } from "../../src/render/plan.js";
import { alignWords } from "../../src/render/align.js";
import { DEFAULT_STYLE } from "../../src/config/style.js";
import { ScriptJsonSchema } from "../../src/script/scriptJson.js";
import type { SceneAudio } from "../../src/render/types.js";
import { LAYOUT_9x16, layoutFor } from "../../src/render/layout.js";

const raw = () => JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
const audioFor = (script: ReturnType<typeof ScriptJsonSchema.parse>): SceneAudio[] =>
  script.scenes.map(s => ({ id: s.id, audioSeconds: 3, words: alignWords(s.narration, [], 3000).words }));
const planFor = (format?: string) => {
  const script = ScriptJsonSchema.parse(format ? { ...raw(), format } : raw());
  return buildPlan(script, DEFAULT_STYLE, audioFor(script), null);
};
const omit = (o: Record<string, unknown>, keys: string[]) =>
  Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));

test("9:16 plan is unchanged apart from format and layout", () => {
  expect(omit(planFor() as unknown as Record<string, unknown>, ["format", "layout"])).toMatchSnapshot();
});

test("landscape plan has 1920x1080 frame and landscape layout with scrim", () => {
  const p = planFor("landscape-16x9");
  expect(p.format).toBe("landscape-16x9");
  expect(p.width).toBe(1920);
  expect(p.height).toBe(1080);
  expect(p.layout.orientation).toBe("landscape");
  expect(p.layout.stage).toEqual({ top: 0, left: 0, width: 1920, height: 1080 });
  expect(p.layout.scrim).toBe(true);
});
test("9:16 plan layout equals LAYOUT_9x16", () => {
  const p = planFor();
  expect(p.format).toBe("short-9x16");
  expect(p.layout).toEqual(LAYOUT_9x16);
});

test("landscape layout is pinned", () => {
  expect(layoutFor("landscape-16x9")).toEqual({
    orientation: "landscape",
    headline: { top: 60, left: 77, width: 1766, height: 160 },
    stage: { top: 0, left: 0, width: 1920, height: 1080 },
    content: { top: 54, left: 77, width: 1766, height: 745 },
    mascot: { left: 1450, top: 544, size: 300 },
    captions: { top: 864, left: 77, right: 77, height: 130 },
    scrim: true,
  });
});

// --- Shorts-only behaviour is off for 16:9 (no loop tail, no follow badge)
const planWith = (format: string, mut: (j: any) => void) => {
  const j = { ...raw(), format };
  mut(j);
  const script = ScriptJsonSchema.parse(j);
  return buildPlan(script, DEFAULT_STYLE, audioFor(script), null, {}, "Wizzy");
};
const lastTailFrames = (p: ReturnType<typeof planWith>) => p.scenes.at(-1)!.durationFrames - p.scenes.at(-1)!.audioFrames;

test("16:9 plan with an outro has no follow badge and a normal last tail", () => {
  const p = planWith("landscape-16x9", j => { j.targetDurationSeconds = 120; });
  expect(p.followBadge).toBeUndefined();
  expect(lastTailFrames(p)).toBeGreaterThan(Math.ceil(LOOP_TAIL * 30));
});

test("16:9 plan never loops, even without an outro scene", () => {
  const p = planWith("landscape-16x9", j => { j.scenes.pop(); j.targetDurationSeconds = 120; });
  expect(p.followBadge).toBeUndefined();
  expect(lastTailFrames(p)).toBeGreaterThan(Math.ceil(LOOP_TAIL * 30));
  // 9:16 without an outro still loops with the follow badge
  const q = planWith("short-9x16", j => { j.scenes.pop(); });
  expect(q.followBadge?.text).toBe("Wizzy");
  expect(lastTailFrames(q)).toBeLessThanOrEqual(Math.ceil(LOOP_TAIL * 30));
});
