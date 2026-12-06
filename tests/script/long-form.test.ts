import { test, expect } from "vitest";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { parseScriptMd, type ParsedScript } from "../../src/script/scriptMd.js";
import { briefStructureWarnings, isLongForm, longFormWarnings, parseBriefStructure } from "../../src/script/checks.js";
import { loadStyleBible } from "../../src/config/styleBible.js";
import { loadChannel } from "../../src/config/channel.js";
import { main as newVideo } from "../../src/cli/new-video.js";

const styleBible = loadStyleBible("channels/wizzy-en/style_bible.yaml");
const sentence = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ") + ".";

/** A script whose beats have the given word counts; `chapters` maps beat index → chapter title. */
function script(beatWords: number[], chapters: Record<number, string> = {}): ParsedScript {
  return {
    topic: "t",
    status: "draft",
    hook: "Why is this thing so expensive?",
    beats: beatWords.map((n, i) => ({ id: `b${i + 1}`, text: sentence(n), sources: [], ...(chapters[i] ? { chapter: chapters[i] } : {}) })),
    outro: null,
    checks: {},
    narrationHash: null,
  };
}

test("parses a Chapter: line out of the beat text", () => {
  const md = readFileSync("tests/fixtures/video-ok/script.md", "utf8").replace(
    "### b2\n",
    "### b2\nChapter: The wind\n",
  );
  const s = parseScriptMd(md);
  expect(s.beats[1]).toMatchObject({ id: "b2", chapter: "The wind" });
  expect(s.beats[1]!.text).not.toMatch(/Chapter/);
  expect(s.beats[0]!.chapter).toBeUndefined();
});

test("style bible defaults long-form pacing", () => {
  expect(styleBible.pacing.long_form_from_s).toBe(120);
  expect(styleBible.pacing.rehook_every_s).toEqual([45, 60]);
  expect(isLongForm(60, styleBible)).toBe(false);
  expect(isLongForm(undefined, styleBible)).toBe(false);
  expect(isLongForm(120, styleBible)).toBe(true);
});

test("short videos get no long-form warnings", () => {
  expect(longFormWarnings(script([40, 40]), { targetDurationSeconds: 60, styleBible })).toEqual([]);
  expect(longFormWarnings(script([40, 40]), { styleBible })).toEqual([]);
});

test("long-form without chapters is flagged", () => {
  const w = longFormWarnings(script([100, 100, 100]), { targetDurationSeconds: 180, styleBible });
  expect(w).toEqual([expect.stringMatching(/no chapters/)]);
});

test("long-form with evenly spaced chapters passes", () => {
  // ~2.75 words/s → 140 words ≈ 51 s per chapter
  const s = script([140, 140, 140, 140], { 0: "One", 1: "Two", 2: "Three", 3: "Four" });
  expect(longFormWarnings(s, { targetDurationSeconds: 240, styleBible })).toEqual([]);
});

test("a chapter that runs too long is flagged with the beats it spans", () => {
  // chapter Two: 150 + 150 words ≈ 109 s, over 60 s × 1.25
  const s = script([140, 150, 150, 140], { 0: "One", 1: "Two", 3: "Four" });
  const w = longFormWarnings(s, { targetDurationSeconds: 240, styleBible });
  expect(w).toEqual([expect.stringMatching(/between chapter "Two" \(b2\) and chapter "Four" \(b4\)/)]);
});

test("parses Structure: and warns on unknown values", () => {
  expect(parseBriefStructure("# Brief\nStructure: top-n\n")).toBe("top-n");
  expect(parseBriefStructure("# Brief\nStructure: Versus\n")).toBe("versus");
  expect(parseBriefStructure("# Brief\nStructure: story\n")).toBe("story");
  expect(parseBriefStructure("# Brief\n")).toBeUndefined();
  expect(briefStructureWarnings("# Brief\nStructure: listicle\n")).toEqual([expect.stringMatching(/"listicle" is not one of/)]);
  expect(briefStructureWarnings("# Brief\nStructure: mystery\n")).toEqual([]);
  expect(briefStructureWarnings("# Brief\nStructure: story\n")).toEqual([]);
  expect(briefStructureWarnings("# Brief\n")).toEqual([]);
});

test("new-video writes Structure: and rejects unknown structures", () => {
  const root = mkdtempSync(join(tmpdir(), "nv-"));
  const logs: string[] = [], errs: string[] = [];
  const deps = { root, today: "2026-12-05", log: (s: string) => logs.push(s), err: (s: string) => errs.push(s), channelsRoot: "channels" };
  expect(newVideo(["--channel", "wizzy-en", "--structure", "then-vs-now", "Price of rice"], deps)).toBe(0);
  const brief = readFileSync(join(root, "videos", "wizzy-en", logs[0]!, "brief.md"), "utf8");
  expect(brief).toMatch(/^Structure: then-vs-now$/m);
  expect(newVideo(["--structure", "listicle", "x"], deps)).toBe(1);
  expect(errs.at(-1)).toMatch(/--structure explainer\|top-n/);
});

test("channels carry an audience lens; a bad currency code is rejected", () => {
  const c = loadChannel("channels/wizzy-en/channel.json");
  expect(c.audienceLens?.currency).toEqual({ code: "USD", symbol: "$" });
  const raw = JSON.parse(readFileSync("channels/wizzy-en/channel.json", "utf8"));
  raw.audienceLens.currency.code = "peso";
  const tmp = join(mkdtempSync(join(tmpdir(), "ch-")), "channel.json");
  writeFileSync(tmp, JSON.stringify(raw));
  expect(() => loadChannel(tmp)).toThrow(/audienceLens\.currency\.code/);
  delete raw.audienceLens;
  writeFileSync(tmp, JSON.stringify(raw));
  expect(loadChannel(tmp).audienceLens).toBeUndefined();
});
