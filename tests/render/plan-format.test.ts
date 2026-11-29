import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { buildPlan } from "../../src/render/plan.js";
import { alignWords } from "../../src/render/align.js";
import { DEFAULT_STYLE } from "../../src/config/style.js";
import { ScriptJsonSchema } from "../../src/script/scriptJson.js";
import type { SceneAudio } from "../../src/render/types.js";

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
