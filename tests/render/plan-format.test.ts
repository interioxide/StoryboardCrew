import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { buildPlan } from "../../src/render/plan.js";
import { alignWords } from "../../src/render/align.js";
import { DEFAULT_STYLE } from "../../src/config/style.js";
import { ScriptJsonSchema } from "../../src/script/scriptJson.js";
import type { SceneAudio } from "../../src/render/types.js";
import { LAYOUT_9x16 } from "../../src/render/layout.js";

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
