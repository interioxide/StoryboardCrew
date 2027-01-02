import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parseScriptMd, type ParsedScript } from "../../src/script/scriptMd.js";
import { checkScriptJson, checkScriptMd, researchAngleWarnings, scriptMarkupErrors, scriptMarkupWarnings } from "../../src/script/checks.js";
import { loadChannel } from "../../src/config/channel.js";
import { loadTemplates } from "../../src/config/templates.js";
import { loadStyleBible } from "../../src/config/styleBible.js";

const dir = "tests/fixtures/video-ok";
const channel = loadChannel("channels/wizzy-en/channel.json");
const styleBible = loadStyleBible("channels/wizzy-en/style_bible.yaml");
const templates = loadTemplates();
const researchMd = readFileSync(`${dir}/research.md`, "utf8");
const rawMd = readFileSync(`${dir}/script.md`, "utf8");
const okJson = () => JSON.parse(readFileSync(`${dir}/script.json`, "utf8"));
const has = (errs: string[], re: RegExp) => expect(errs).toContainEqual(expect.stringMatching(re));
const lacks = (errs: string[], re: RegExp) => expect(errs).not.toContainEqual(expect.stringMatching(re));

/** The fixture with a TitleCard, OnScreen lines on b3 and b2 turned into a CTA beat (no sources). */
const markedMd = rawMd
  .replace("TitleCard: Why did London's great fire spread so fast?", "TitleCard: London's Fire Spread Fast?")
  .replace("### b2\n", "### b2\nCta: comment\n")
  .replace("A dry summer and a strong east wind pushed the flames from roof to roof across the narrow streets.\nSources: https://www.britannica.com/event/Great-Fire-of-London\n",
    "A dry summer and a strong east wind pushed the flames from roof to roof across the narrow streets.\n")
  .replace("### b3\n", "### b3\nOnScreen: pop: four days\nOnScreen: label: Source: Wikipedia\n");

const approved = (): ParsedScript => ({ ...parseScriptMd(markedMd), status: "approved" });

test("parses TitleCard, OnScreen and Cta without touching the narration", () => {
  const s = parseScriptMd(markedMd);
  const plain = parseScriptMd(rawMd);
  expect(s.titleCard).toBe("London's Fire Spread Fast?");
  expect(s.hook).toBe(plain.hook);
  expect(s.beats[1]).toMatchObject({ cta: "comment" });
  expect(s.beats[2]!.onScreen).toEqual([{ kind: "pop", text: "four days" }, { kind: "label", text: "Source: Wikipedia" }]);
  expect(s.beats.map(b => b.text)).toEqual(plain.beats.map(b => b.text));
});

test("a CTA beat needs no sources, and the fixture Checks stay valid", () => {
  const errs = checkScriptMd(parseScriptMd(markedMd), { channel, researchMd });
  lacks(errs, /beat b2 has no sources/);
  expect(errs).toEqual([]);
});

test("markup errors: long TitleCard, OnScreen without kind or too long, unknown Cta", () => {
  const s = parseScriptMd(
    markedMd
      .replace("TitleCard: London's Fire Spread Fast?", "TitleCard: Why did the great fire of London spread so very fast")
      .replace("OnScreen: pop: four days", "OnScreen: four days\nOnScreen: pop: a very long pop line of seven words")
      .replace("Cta: comment", "Cta: like"),
  );
  const errs = scriptMarkupErrors(s);
  has(errs, /^TitleCard is 11 words; limit 8$/);
  has(errs, /OnScreen "four days" needs a kind/);
  has(errs, /OnScreen pop "a very long pop line of seven words" is 8 words; limit 6/);
  has(errs, /Cta "like" must be one of comment/);
});

test("warns on a missing TitleCard and on a number pop the beat never says", () => {
  const s = parseScriptMd(rawMd.replace(/^TitleCard:.*\n/m, "").replace("### b3\n", "### b3\nOnScreen: pop: 13,200 homes\n"));
  const w = scriptMarkupWarnings(s, { channel, styleBible });
  has(w, /hook has no "TitleCard:" line/);
  has(w, /beat b3: OnScreen pop shows "13,200" but the beat never says it/);
});

test("CTA placement: subscribe rejected, comment required in long-form", () => {
  const sub = (md: string) => md.replace("### b1\n", "### b1\nCta: subscribe\n");
  has(scriptMarkupErrors(parseScriptMd(sub(markedMd))), /beat b1: Cta "subscribe" must be one of comment/);

  const longDefault = scriptMarkupWarnings(parseScriptMd(markedMd), { channel, styleBible, targetDurationSeconds: 180 });
  lacks(longDefault, /no "Cta: comment" beat/);

  const noComment = scriptMarkupWarnings(parseScriptMd(rawMd), { channel, styleBible, targetDurationSeconds: 180 });
  has(noComment, /no "Cta: comment" beat/);
});

test("script.json must show the TitleCard on the hook and carry every OnScreen line", () => {
  const j = okJson();
  j.scenes[2].sources = []; // the comment CTA scene
  const errs = checkScriptJson(j, { channel, templates, scriptMd: approved(), researchMd });
  has(errs, /scene s1 \(hook\): templateProps\.title must show the script\.md TitleCard "London's Fire Spread Fast\?"/);
  has(errs, /scenes: script\.md OnScreen pop "four days" \(beat b3\) is missing/);
  has(errs, /OnScreen label "Source: Wikipedia" \(beat b3\) is missing/);
  lacks(errs, /scene s3 \(body\) has no sources/);

  j.scenes[0].templateProps.text = "london's fire spread fast?";
  j.scenes[3].onScreen = [{ kind: "pop", text: "Four days", atWord: 20 }, { kind: "label", text: "Source: Wikipedia" }];
  const fixed = checkScriptJson(j, { channel, templates, scriptMd: approved(), researchMd });
  lacks(fixed, /TitleCard|OnScreen|has no sources/);
});

test("channels default their CTA settings", () => {
  expect(channel.cta).toEqual({ commentPrompt: true, commentLabel: "Comment below" });
});

test("script.json: CTA scenes carry their cta, and chapters land on a scene", () => {
  const md = approved();
  md.beats[0]!.chapter = "The spark";
  const j = okJson();
  j.scenes[2].sources = [];
  const errs = checkScriptJson(j, { channel, templates, scriptMd: md, researchMd });
  has(errs, /scene s3 speaks a "Cta: comment" beat; set "cta": "comment"/);
  has(errs, /Chapter "The spark" \(beat b1\) is not set as "chapter"/);

  j.scenes[2].cta = "comment";
  j.scenes[1].chapter = "the spark";
  j.scenes[3].cta = "comment";
  const next = checkScriptJson(j, { channel, templates, scriptMd: md, researchMd });
  lacks(next, /speaks a "Cta|Chapter "The spark"/);
  has(next, /scene s4 has "cta": "comment" but its narration is not a "Cta: comment" beat/);
});

test("research angle warnings: candidates, covered angle, questions and scores", () => {
  expect(researchAngleWarnings(researchMd)).toEqual([]);
  has(researchAngleWarnings("# Research: x\n\n## Angle\nSomething.\n"), /no "## Angle candidates" section/);
  const thin = researchMd
    .replace(/^Covered angle:.*\n/m, "")
    .replace(/### A5:[\s\S]*?(?=## Angle\n)/, "")
    .replace("- Why didn't anyone stop it early?\n- How much of the city did it destroy?\n", "")
    .replace("Scores: Curiosity 4, Audience 3, Information 2, Freshness 5 = 14\n", "");
  const w = researchAngleWarnings(thin);
  has(w, /no "Covered angle:" line/);
  has(w, /compares 4 angle candidate\(s\); compare 5/);
  has(w, /angle A1 lists 1 viewer question\(s\)/);
  has(w, /angle A2 has no "Scores:" line/);
});

test("research angle warnings: long sentences, missing title or surprise, and repeated lenses", () => {
  const weak = researchMd
    .replace(/^### A2:.*$/m, `### A2: ${"word ".repeat(26).trim()}`)
    .replace(/^Short: .*\n/m, "")
    .replace(/^Surprise: .*\n/m, "")
    .replace(/^Lens: .*$/gm, "Lens: root cause");
  const w = researchAngleWarnings(weak);
  has(w, /angle A2 is 26 words long/);
  has(w, /angle A1 has no "Short:" line/);
  has(w, /angle A1 has no "Surprise:" line/);
  has(w, /angles use 1 lens\(es\); use at least 4/);
});
