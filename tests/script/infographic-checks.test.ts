import { describe, expect, test } from "vitest";
import { loadStyleBible } from "../../src/config/styleBible.js";
import { checkTemplateProps } from "../../src/render/templateProps.js";
import { infographicWarnings } from "../../src/script/infographicChecks.js";
import type { ScriptJson } from "../../src/script/scriptJson.js";

const bible = loadStyleBible("channels/wizzy-en/style_bible.yaml", true);

describe("template props", () => {
  test("pre-existing prop shapes still pass", () => {
    expect(checkTemplateProps("data-chart", { title: "GDP", chartType: "bar", labels: ["A", "B"], series: [{ name: "x", values: [1, 2] }] })).toEqual([]);
    expect(checkTemplateProps("size_comparison", { label: "L", value: 8, count: 8, total: 10 })).toEqual([]);
    expect(checkTemplateProps("size_comparison", { label: "L", value: 8 })).toEqual([]);
    expect(checkTemplateProps("timeline", { events: [{ date: "1990", label: "a" }, { date: "2000", label: "b" }] })).toEqual([]);
    expect(checkTemplateProps("myth_vs_fact", { myth: "m", fact: "f" })).toEqual([]);
    expect(checkTemplateProps("stat-pop", { value: "$5T", label: "x" })).toEqual([]);
    expect(checkTemplateProps("comparison-split", { left: "a", right: "b" })).toEqual([]);
  });
  test("new chart types and props", () => {
    expect(checkTemplateProps("data-chart", { title: "t", chartType: "area", labels: ["A", "B", "C"], series: [{ name: "x", values: [1, 2, 3], atWord: 2 }], highlight: { index: 2, note: "Peak" } })).toEqual([]);
    expect(checkTemplateProps("data-chart", { title: "t", chartType: "stacked-bar", labels: ["A", "B"], series: [{ name: "x", values: [1, 2] }], highlight: { index: 5, note: "x" } })).not.toEqual([]);
  });
  test("new templates validate", () => {
    expect(checkTemplateProps("pictogram", { label: "Adults", total: 100, count: 1, icon: "person" })).toEqual([]);
    expect(checkTemplateProps("pictogram", { label: "Adults", total: 10, count: 8, highlightCount: 5 })).not.toEqual([]);
    expect(checkTemplateProps("gauge", { label: "Full", value: 72, max: 100, style: "ring" })).toEqual([]);
    expect(checkTemplateProps("gauge", { label: "Full", value: 120 })).not.toEqual([]);
    expect(checkTemplateProps("ranking-race", { title: "t", steps: ["1990", "2020"], items: [{ name: "a", values: [1, 2] }, { name: "b", values: [2, 1] }, { name: "c", values: [3, 3] }] })).toEqual([]);
    expect(checkTemplateProps("ranking-race", { title: "t", steps: ["1990", "2020"], items: [{ name: "a", values: [1] }, { name: "b", values: [2, 1] }, { name: "c", values: [3, 3] }] })).not.toEqual([]);
    expect(checkTemplateProps("process-flow", { steps: [{ label: "Plant", icon: "plant" }, { label: "Harvest" }] })).toEqual([]);
  });
  test("unknown icon names fail", () => {
    const errs = checkTemplateProps("pictogram", { label: "x", total: 10, count: 2, icon: "unicorn" });
    expect(errs.join(" ")).toMatch(/unknown icon/);
  });
});

const scene = (o: Partial<ScriptJson["scenes"][number]>): ScriptJson["scenes"][number] => ({
  id: "s2", role: "body", narration: "one two three four five six", template: "data-chart", pose: "neutral", onScreenText: [],
  templateProps: { title: "t", chartType: "bar", labels: ["A", "B"], series: [{ name: "x", values: [1, 2] }] }, ...o,
}) as ScriptJson["scenes"][number];

describe("warnings", () => {
  const json = (scenes: ScriptJson["scenes"]) => ({ channel: "wizzy-en", title: "t", hook: { text: "h" }, scenes });
  test("out-of-range element atWord", () => {
    const w = infographicWarnings(json([scene({ templateProps: { title: "t", chartType: "bar", labels: ["A", "B"], series: [{ name: "x", values: [1, 2] }], labelAtWords: [0, 40] } })]), bible);
    expect(w.join(" ")).toMatch(/item:1 atWord 40/);
  });
  test("tiny pictogram icons warn", () => {
    const tight = { ...bible, infographics: { ...bible.infographics, min_icon_px: 70 } };
    const w = infographicWarnings(json([scene({ template: "pictogram", templateProps: { label: "x", total: 100, count: 1 } })]), tight);
    expect(w.join(" ")).toMatch(/pictogram icons fit/);
  });
  test("long data-chart highlight.note warns at > 26 chars", () => {
    const longNote = "x".repeat(30);
    const shortNote = "x".repeat(20);
    const warn = infographicWarnings(json([scene({ templateProps: { title: "t", chartType: "line", labels: ["A", "B"], series: [{ name: "x", values: [1, 2] }], highlight: { index: 1, note: longNote } } })]), bible);
    const ok = infographicWarnings(json([scene({ templateProps: { title: "t", chartType: "line", labels: ["A", "B"], series: [{ name: "x", values: [1, 2] }], highlight: { index: 1, note: shortNote } } })]), bible);
    expect(warn.join(" ")).toMatch(/highlight\.note is 30 chars/);
    expect(ok).toEqual([]);
  });
});

test("the old per-scene \"infographic\" flag is ignored, not an error", async () => {
  const { SceneSchema } = await import("../../src/script/scriptJson.js");
  const p = SceneSchema.safeParse({ ...scene({}), infographic: true });
  expect(p.success).toBe(true);
  expect(p.success && "infographic" in p.data).toBe(false);
});
