import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { buildPlan } from "../../src/render/plan.js";
import { chaptersBlock, uploadText } from "../../src/render/finish.js";
import { alignWords } from "../../src/render/align.js";
import { DEFAULT_STYLE } from "../../src/config/style.js";
import { ScriptJsonSchema } from "../../src/script/scriptJson.js";
import type { SceneAudio } from "../../src/render/types.js";

const raw = () => JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
const audioFor = (j: ReturnType<typeof raw>): SceneAudio[] =>
  ScriptJsonSchema.parse(j).scenes.map(s => ({ id: s.id, audioSeconds: 3, words: alignWords(s.narration, [], 3000).words }));

test("plan carries onScreen items timed to their word, plus cta, chapter and the comment label", () => {
  const j = raw();
  j.scenes[3].onScreen = [{ kind: "pop", text: "13,200", atWord: 5 }, { kind: "label", text: "Illustration" }];
  j.scenes[2].cta = "comment";
  j.scenes[1].chapter = "The spark";
  const script = ScriptJsonSchema.parse(j);
  const audio = audioFor(j);
  const p = buildPlan(script, DEFAULT_STYLE, audio, null, {}, null, undefined, {}, undefined, { commentLabel: "Tell us" });
  const s4 = p.scenes[3]!;
  const w5 = audio[3]!.words[5]!;
  expect(s4.onScreen).toEqual([
    { kind: "pop", text: "13,200", frame: Math.round((w5.startMs / 1000) * 30) },
    { kind: "label", text: "Illustration", frame: 0 },
  ]);
  expect(p.scenes[2]!.cta).toBe("comment");
  expect(p.scenes[1]!.chapter).toBe("The spark");
  expect(p.commentLabel).toBe("Tell us");
  // Untouched scenes stay lean (plan snapshots unchanged).
  expect(p.scenes[0]).not.toHaveProperty("onScreen");
  expect(p.scenes[0]).not.toHaveProperty("cta");
});

test("no comment card → no comment label in the plan", () => {
  const j = raw();
  const p = buildPlan(ScriptJsonSchema.parse(j), DEFAULT_STYLE, audioFor(j), null, {}, null, undefined, {}, undefined, { commentLabel: "Tell us" });
  expect(p).not.toHaveProperty("commentLabel");
});

test("chaptersBlock: YouTube-valid timestamps, else nothing", () => {
  const fps = 30;
  const scenes = [{ startFrame: 0 }, { startFrame: 65 * fps, chapter: "Where the money goes" }, { startFrame: 3725 * fps, chapter: "The verdict" }];
  expect(chaptersBlock(scenes, fps, "Why is rice so expensive?", 3800 * fps)).toBe(
    "0:00 Why is rice so expensive?\n1:05 Where the money goes\n1:02:05 The verdict",
  );
  expect(chaptersBlock(scenes.slice(0, 2), fps, "Intro", 200 * fps)).toBe(""); // only 2 timestamps
  expect(chaptersBlock([{ startFrame: 0 }, { startFrame: 5 * fps, chapter: "A" }, { startFrame: 60 * fps, chapter: "B" }], fps, "Intro", 120 * fps)).toBe(""); // first chapter < 10 s
});

test("uploadText puts chapters before attributions, once", () => {
  const m = { title: "T", description: "About this.", hashtags: ["#a"], thumbnailText: "x" } as Parameters<typeof uploadText>[0];
  const out = uploadText(m, "Attributions:\n- music", undefined, "0:00 Intro\n1:00 Two\n2:00 Three");
  expect(out).toContain("About this.\n\n0:00 Intro\n1:00 Two\n2:00 Three\n\nAttributions:");
  const already = uploadText({ ...m, description: "About.\n0:00 Intro" }, "", undefined, "0:00 Intro\n1:00 Two\n2:00 Three");
  expect(already.match(/0:00/g)).toHaveLength(1);
});
