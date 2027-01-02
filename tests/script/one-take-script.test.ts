import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEFAULT_STYLE_BIBLE } from "../../remotion/lib/styleBible.js";
import { readBriefShot } from "../../src/config/channels.js";
import { oneTakeWarnings, scriptMarkupErrors } from "../../src/script/checks.js";
import { computeNarrationHash, parseScriptMd } from "../../src/script/scriptMd.js";
import { parseTaggedNarration } from "../../src/script/tags.js";

const md = (beats: string[], hook = "Kapag naglatag ka ng troso sa ilog, may tulay ka na.", end = "") =>
  parseScriptMd(`# Script: X\n\nStatus: draft\n\n## Hook\n${hook}\n\n## Beats\n${beats.map((b, i) => `### b${i + 1}\n${b}\n`).join("\n")}${end}`);
const warn = (s: ReturnType<typeof md>, maxWords = 125) => oneTakeWarnings(s, { maxWords, styleBible: DEFAULT_STYLE_BIBLE }).join("\n");
const chain = ["Turn: problem\nDumaan ang kariton, at nabali ang troso.", "Turn: fix\nNaglagay sila ng bato.", "Turn: problem\nBumaha at gumuho ito.", "Turn: fix\nHinukay nila hanggang bato.", "Turn: problem\nLumundo ang sahig.", "Turn: result\nBumagsak ang trak."];

describe("Turn lines", () => {
  it("are not spoken and leave the measured narration alone", () => {
    const [a, b] = [md(["Turn: fix, problem\nIsa dalawa."]), md(["Isa dalawa."])];
    expect(a.beats[0]).toMatchObject({ text: "Isa dalawa.", turns: ["fix", "problem"] });
    expect(computeNarrationHash(a)).toBe(computeNarrationHash(b));
    expect(b.beats[0]).not.toHaveProperty("turns");
  });
  it("must use a known word", () => { expect(scriptMarkupErrors(md(["Turn: twist\nIsa."])).join()).toMatch(/b1: Turn "twist" must be one of problem, fix, result/); });
});

describe("caption meanings", () => {
  it("belong to the marked word that follows and are never spoken", () => {
    const p = parseTaggedNarration("Lumundo at [danger]*nabali* ang [water] *ilog*, *sabi* niya.");
    expect(p.spokenText).toBe("Lumundo at nabali ang ilog, sabi niya.");
    expect(p.meanings).toEqual({ 2: "danger", 4: "water" });
    expect(p.emphasisWordIndices).toEqual([2, 4, 5]);
    expect(p.strayMeanings).toEqual([]);
    expect(p.cues).toEqual([]);
  });
  it("without a marked word are reported", () => {
    expect(parseTaggedNarration("[danger] nabali [water]").strayMeanings).toEqual(["danger", "water"]);
    expect(warn(md(["[danger] nabali ito."]))).toMatch(/b1: \[danger\] needs a marked word/);
  });
});

describe("a one-take script", () => {
  it("passes with three links", () => { expect(warn(md(chain))).toBe(""); });
  it("counts only problems that are answered", () => {
    expect(warn(md(chain.slice(0, 5)))).toMatch(/2 links/);
    expect(warn(md(["Isa."]))).toMatch(/0 links/);
  });
  it("must not run long without a turn", () => { expect(warn(md([...chain, "salita ".repeat(45)]))).toMatch(/s pass between beat b6 and the end with no new turn; at most 12 s/); });
  it("has a word limit and no outro", () => {
    expect(warn(md(chain), 20)).toMatch(/words; a one-take video has at most 20/);
    expect(warn(md(chain, undefined, "\n## Outro\nSundan mo kami.\n"))).toMatch(/remove ## Outro/);
  });
  it("shows one coloured group at a time", () => {
    expect(warn(md([...chain, "[danger]*bakal* [danger]*pader* ito."]))).toBe("");
    expect(warn(md([...chain, "[danger]*baha* [water]*tubig* ito."]))).toMatch(/b7: "baha tubig ito\." shows 2 coloured groups/);
  });
  it("holds for the approved bridge story", () => {
    const s = parseScriptMd(readFileSync("tests/fixtures/living-world/script.md", "utf8"));
    expect(warn(s)).toBe("");
  });
});

describe("a one-take through places", () => {
  const places = (s: ReturnType<typeof md>, maxWords = 125) => oneTakeWarnings(s, { maxWords, styleBible: DEFAULT_STYLE_BIBLE, shot: "places" }).join("\n");
  it("needs no chain of problems, but keeps the length and ends on its last picture", () => {
    const s = md(["Umuwi si Ana.", "Nakita niya si Ben."]);
    expect(warn(s)).toMatch(/the chain has 0 links/);
    expect(places(s)).toBe("");
    expect(places(s, 3)).toMatch(/at most 3/);
    expect(places(md(["Umuwi si Ana."], undefined, "\n## Outro\nSundan kami.\n"))).toMatch(/remove ## Outro/);
  });
  it("is named by the brief, and a one-take without the line is a changing place", () => {
    expect(readBriefShot("Camera: one-take\nShot: places")).toBe("places");
    expect(readBriefShot("Camera: one-take")).toBe("world");
    expect(() => readBriefShot("Shot: sky")).toThrow(/not a kind of one-take/);
  });
});
