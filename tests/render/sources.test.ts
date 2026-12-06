import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { creditFor, publisherName, showsData } from "../../src/render/sources.js";
import { buildPlan } from "../../src/render/plan.js";
import { alignWords } from "../../src/render/align.js";
import { DEFAULT_STYLE } from "../../src/config/style.js";
import { ScriptJsonSchema } from "../../src/script/scriptJson.js";
import { sceneWarnings } from "../../src/script/checks.js";
import { loadChannel } from "../../src/config/channel.js";

test("publisherName: known publishers, subdomains, unknown domains, bad URLs", () => {
  expect(publisherName("https://en.wikipedia.org/wiki/Great_Fire_of_London")).toBe("Wikipedia");
  expect(publisherName("https://www.britannica.com/event/x")).toBe("Britannica");
  expect(publisherName("https://data.worldbank.org/indicator/x")).toBe("World Bank");
  expect(publisherName("https://psa.gov.ph/statistics")).toBe("PSA");
  expect(publisherName("https://www.example.org/a")).toBe("example.org");
  expect(publisherName("not a url")).toBeNull();
});

test("creditFor: distinct publishers, at most two", () => {
  expect(creditFor(["https://www.britannica.com/a", "https://www.britannica.com/b", "https://en.wikipedia.org/x", "https://reuters.com/y"]))
    .toBe("Britannica · Wikipedia");
  expect(creditFor([])).toBeNull();
});

test("showsData: data templates and number pops, not labels", () => {
  expect(showsData("stat-pop")).toBe(true);
  expect(showsData("map-pin", [{ kind: "pop", text: "₱4.2 billion" }])).toBe(true);
  expect(showsData("map-pin", [{ kind: "label", text: "Source: 2024 census" }, { kind: "pop", text: "Pudding Lane" }])).toBe(false);
});

const raw = () => JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
const plan = (j: ReturnType<typeof raw>, cfg?: { enabled: boolean; label: string }) => {
  const s = ScriptJsonSchema.parse(j);
  const audio = s.scenes.map(sc => ({ id: sc.id, audioSeconds: 3, words: alignWords(sc.narration, [], 3000).words }));
  return buildPlan(s, DEFAULT_STYLE, audio, null, {}, null, undefined, undefined, undefined, cfg);
};

test("plan credits data scenes from their sources; override, hide, disable and existing label", () => {
  const j = raw();
  j.scenes[2].onScreen = [{ kind: "pop", text: "4 days" }];
  j.scenes[2].sourceCredit = "Britannica, 2024";
  const on = { enabled: true, label: "Source" };
  const p = plan(j, on);
  expect(p.scenes.map(s => s.sourceCredit)).toEqual([undefined, undefined, "Source: Britannica, 2024", "Source: Wikipedia", undefined]);

  j.scenes[3].sourceCredit = "";
  expect(plan(j, on).scenes[3]).not.toHaveProperty("sourceCredit");
  j.scenes[3].sourceCredit = undefined;
  j.scenes[3].onScreen = [{ kind: "label", text: "Source: Museum of London" }];
  expect(plan(j, on).scenes[3]).not.toHaveProperty("sourceCredit");
  expect(plan(raw(), { enabled: false, label: "Source" }).scenes.every(s => !s.sourceCredit)).toBe(true);
  expect(plan(raw()).scenes.every(s => !s.sourceCredit)).toBe(true);
});

test("warns when a data scene has nothing to credit", () => {
  const j = raw();
  j.scenes[0].template = "stat-pop";
  j.scenes[0].templateProps = { value: "13,200", label: "homes lost" };
  expect(sceneWarnings(j)).toContainEqual(expect.stringMatching(/scene s1: shows data but has no sources to credit on screen/));
  j.scenes[0].sourceCredit = "Wikipedia";
  expect(sceneWarnings(j)).not.toContainEqual(expect.stringMatching(/scene s1: shows data/));
});

test("channels default sourceCredit off (hidden by default)", () => {
  expect(loadChannel("channels/wizzy-en/channel.json").sourceCredit).toEqual({ enabled: false, label: "Source" });
  expect(loadChannel("channels/kahit-ano-tl/channel.json").sourceCredit).toEqual({ enabled: false, label: "Source" });
});
