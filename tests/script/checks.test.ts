import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parseScriptMd, type ParsedScript } from "../../src/script/scriptMd.js";
import { ScriptJsonSchema } from "../../src/script/scriptJson.js";
import { EMOTIONAL_TRANSITIONS, checkScriptMd, checkScriptJson, isQuestion, checkHookText, countWords, parseBriefDuration, scriptClarityWarnings, sceneWarnings } from "../../src/script/checks.js";
import { loadChannel } from "../../src/config/channel.js";
import { loadTemplates } from "../../src/config/templates.js";
import { loadStyleBible } from "../../src/config/styleBible.js";

const dir = "tests/fixtures/video-ok";
const channel = loadChannel("channels/wizzy-en/channel.json");
const templates = loadTemplates();
const researchMd = readFileSync(`${dir}/research.md`, "utf8");
const draftMd = () => parseScriptMd(readFileSync(`${dir}/script.md`, "utf8"));
const approvedMd = (): ParsedScript => ({ ...draftMd(), status: "approved" });
const okJson = () => JSON.parse(readFileSync(`${dir}/script.json`, "utf8"));

const jsonErrs = (mut: (j: any, md: ParsedScript) => void = () => {}) => {
  const j = okJson(), md = approvedMd();
  mut(j, md);
  return checkScriptJson(j, { channel, templates, scriptMd: md, researchMd });
};
const mdErrs = (mut: (md: ParsedScript) => void = () => {}) => {
  const md = draftMd();
  mut(md);
  return checkScriptMd(md, { channel, researchMd });
};
const has = (errs: string[], re: RegExp) => expect(errs).toContainEqual(expect.stringMatching(re));

// --- helpers
test("isQuestion tolerates quotes and spaces", () => {
  expect(isQuestion('Why so few boats?"  ')).toBe(true);
  expect(isQuestion("Why so few boats?’)")).toBe(true);
  expect(isQuestion("Did you know the ship sank.")).toBe(false);
});
test("countWords counts across parts", () => expect(countWords(["One two", "three-four five"])).toBe(4));

// --- script.md (pre-approval)
test("fixture script.md passes", () => expect(mdErrs()).toEqual([]));
test("statement hooks from the 10 hook formulas pass (md)", () => {
  expect(checkHookText("Black Friday isn't named after profits.")).toEqual([]);
  expect(checkHookText("Macy's used to let parade balloons fly away on purpose.")).toEqual([]);
  expect(checkHookText("If you stood on Venus, the Sun would rise west.")).toEqual([]);
  expect(checkHookText("Which is older: sharks or trees?")).toEqual([]);
});
test("banned hook-killer opener fails (md)", () => {
  has(mdErrs(m => { m.hook = "Did you know the ship sank."; }), /banned intro|weak opener/i);
  has(mdErrs(m => { m.hook = "Hi, today we'll learn about London."; }), /banned intro|weak opener/i);
});
test("hook over 12 words fails (md)", () => {
  has(mdErrs(m => { m.hook = "One two three four five six seven eight nine ten eleven twelve thirteen."; }), /13 words; limit 12/i);
});
test("74 words fails", () => {
  has(mdErrs(m => { m.beats = [{ ...m.beats[0], text: Array(74 - 8 - 6).fill("word").join(" ") }]; }), /74 words/);
});
test("151 words fails", () => {
  has(mdErrs(m => { m.beats = [{ ...m.beats[0], text: Array(151 - 8 - 6).fill("word").join(" ") }]; }), /151 words/);
});
test("beat without sources fails", () => has(mdErrs(m => { m.beats[1].sources = []; }), /b2.*source/));
test("source not in research.md fails (md)", () => has(mdErrs(m => { m.beats[0].sources = ["https://made-up.example/x"]; }), /made-up\.example.*research\.md/));
test("hook seconds out of range fails (md)", () => has(mdErrs(m => { m.checks.hookSeconds = 3.4; }), /hook.*3\.4/));
test("narration over limit fails (md)", () => has(mdErrs(m => { m.checks.narrationSeconds = 59; }), /58/));
test("missing checks tell you to measure", () => has(mdErrs(m => { m.checks = {}; }), /measure-hook -- --full/));

// --- script.json (post-approval)
test("fixture script.json passes", () => expect(jsonErrs()).toEqual([]));
test("draft script.md fails json validation", () => has(jsonErrs((_, md) => { md.status = "draft"; }), /approved/));
test("banned hook-killer opener fails (json)", () => has(jsonErrs(j => { j.hook.text = "Did you know the ship sank."; }), /banned intro|weak opener/i));
test("hook 3.4 s fails (json)", () => has(jsonErrs((j, md) => { j.hook.measuredSeconds = 3.4; md.checks.hookSeconds = 3.4; }), /hook.*3\.4/));
test("hook seconds not copied from script.md fails", () => has(jsonErrs(j => { j.hook.measuredSeconds = 2.0; }), /measuredSeconds.*2\.64/));
test("narration 59 s fails (json)", () => has(jsonErrs((j, md) => { j.narrationSeconds = 59; md.checks.narrationSeconds = 59; }), /58/));
test("first scene must be the hook", () => has(jsonErrs(j => { j.scenes.reverse(); }), /scene 1.*hook/i));
test("two hooks fail", () => has(jsonErrs(j => { j.scenes[1].role = "hook"; }), /exactly one hook/));
test("outro not last fails", () => has(jsonErrs(j => { j.scenes[2].role = "outro"; }), /outro.*last/));
test("body scene without sources fails", () => has(jsonErrs(j => { delete j.scenes[2].sources; }), /s3.*source/));
test("source not in research.md fails (json)", () => has(jsonErrs(j => { j.scenes[1].sources = ["https://made-up.example/x"]; }), /made-up\.example.*research\.md/));
test("source with trailing slash still matches research.md", () => {
  expect(jsonErrs(j => { j.scenes[2].sources = ["http://www.britannica.com/event/Great-Fire-of-London/#top"]; })).toEqual([]);
});
test("hand-edited script.md after approval fails", () => {
  has(jsonErrs((_, md) => { md.beats[1].text = "A dry summer and a strong west wind spread it."; }), /differs from approved script\.md/);
});
test("merging two beats into one scene is fine", () => {
  expect(jsonErrs(j => {
    j.scenes[2].narration = `${j.scenes[2].narration} ${j.scenes[3].narration}`;
    j.scenes[2].sources = [...j.scenes[2].sources, ...j.scenes[3].sources];
    j.scenes.splice(3, 1);
  })).toEqual([]);
});

test("scriptClarityWarnings flags run-on sentences, multi-date cramming, dense beats, and meta-filler", () => {
  const clean = draftMd();
  expect(scriptClarityWarnings(clean)).toEqual([]);

  const noisy: ParsedScript = {
    ...clean,
    beats: [
      {
        id: "b1",
        text: "Here's the crazy part: in 221 AD, after March 25 and before 274 AD, Emperor Aurelian created a huge solar festival in Rome that nobody really expected to collide with early Christian calendar math so quickly across the entire Mediterranean world.",
        sources: ["https://example.com"],
      },
    ],
  };
  const warns = scriptClarityWarnings(noisy);
  expect(warns.some(w => /word sentence/i.test(w))).toBe(true);
  expect(warns.some(w => /dates\/years/i.test(w))).toBe(true);
  expect(warns.some(w => /meta-filler/i.test(w))).toBe(true);
});
test("scriptClarityWarnings flags hype filler and vague summary lines in English and Tagalog", () => {
  const clean = draftMd();
  const filler: ParsedScript = {
    ...clean,
    beats: [
      { id: "b1", text: "This is where it gets wild. He sold the farm.", sources: ["https://example.com"] },
      { id: "b2", text: "And that changed everything.", sources: ["https://example.com"] },
      { id: "b3", text: "Nagbago ang lahat sa bayan.", sources: ["https://example.com"] },
      { id: "b4", text: "He hid the gold in rice bags, so the guards missed it.", sources: ["https://example.com"] },
    ],
  };
  const warns = scriptClarityWarnings(filler);
  expect(warns.some(w => /b1 uses meta-filler "This is where it gets wild"/.test(w))).toBe(true);
  expect(warns.some(w => /b2 uses vague filler/.test(w))).toBe(true);
  expect(warns.some(w => /b3 uses vague filler/.test(w))).toBe(true);
  expect(warns.some(w => /beat b4/.test(w))).toBe(false);
});
test("scriptClarityWarnings flags technical jargon and acronym cramming", () => {
  const clean = draftMd();
  const jargony: ParsedScript = {
    ...clean,
    hook: "How quantitative easing changed the world.",
    beats: [
      {
        id: "b1",
        text: "The central bank shifted monetary policy overnight. Meanwhile the IMF, WTO, and ECB argued over rules.",
        sources: ["https://example.com"],
      },
    ],
  };
  const warns = scriptClarityWarnings(jargony);
  expect(warns.some(w => /hook uses technical\/academic jargon.*quantitative easing/i.test(w))).toBe(true);
  expect(warns.some(w => /beat b1 uses technical\/academic jargon.*monetary policy/i.test(w))).toBe(true);
  expect(warns.some(w => /packs 3 acronyms/i.test(w))).toBe(true);
});
test("scriptClarityWarnings flags awkward or overly formal phrasing in English and Tagalog", () => {
  const clean = draftMd();
  expect(scriptClarityWarnings({
    ...clean,
    hook: "Why don't Filipinos speak Spanish today?",
    beats: [{ id: "b1", text: "The friars blocked the schools because they feared people would fight back.", sources: ["https://example.com"] }],
  })).toEqual([]);

  const awkward = scriptClarityWarnings({
    ...clean,
    hook: "Bakit hindi tayo nag-e-Espanyol?",
    beats: [
      { id: "b1", text: "They blocked the schools due to the fact that they feared revolt.", sources: ["https://example.com"] },
      { id: "b2", text: "Leaders chose to utilize old rules.", sources: ["https://example.com"] },
      { id: "b3", text: "Iba ang balarila ng wikang iyan.", sources: ["https://example.com"] },
    ],
  });
  expect(awkward.some(w => /hook uses awkward or overly formal phrasing "nag-e-Espanyol"/.test(w))).toBe(true);
  expect(awkward.some(w => /beat b1 uses awkward or overly formal phrasing "due to the fact that"/.test(w))).toBe(true);
  expect(awkward.some(w => /beat b2 uses awkward or overly formal phrasing "utilize"/.test(w))).toBe(true);
  expect(awkward.some(w => /beat b3 uses awkward or overly formal phrasing "balarila"/.test(w))).toBe(true);
});
test("scriptClarityWarnings flags number pile-ups, several acronyms and sentences over 20 words", () => {
  const warn = (...texts: string[]) =>
    scriptClarityWarnings({ ...draftMd(), hook: "He moved a whole city.", beats: texts.map((text, i) => ({ id: `b${i + 1}`, text, sources: [] })) });
  expect(warn("Bills rose from ₱15.44 to 15,550.")).toEqual([]);
  expect(warn("It rose 12% to 21%, then hit 3,110.")).toEqual([expect.stringMatching(/b1 has 3 numbers \(12, 21, 3,110\)/)]);
  expect(warn("The energy office, or DOE, said so.")).toEqual([]);
  expect(warn("The office, or DOE, said so.", "A law, or EPIRA, did it.")).toEqual([expect.stringMatching(/2 acronyms \(DOE, EPIRA\)/)]);
  expect(warn(Array(20).fill("word").join(" ") + ".")).toEqual([]);
  expect(warn(Array(21).fill("word").join(" ") + ".")).toEqual([expect.stringMatching(/21-word sentence/)]);
});
test("unknown template fails", () => has(jsonErrs(j => { j.scenes[1].template = "spinning-globe"; }), /spinning-globe/));
test("unknown pose fails", () => has(jsonErrs(j => { j.scenes[1].pose = "dancing"; }), /dancing/));
test("missing #shorts hashtag fails", () => has(jsonErrs(j => { j.metadata.hashtags = ["#history", "#london", "#fire"]; }), /#shorts/));
test("too many hashtags fails", () => has(jsonErrs(j => { j.metadata.hashtags.push("#a", "#b", "#c"); }), /hashtags/));
test("off-topic hashtag fails", () => has(jsonErrs(j => { j.metadata.hashtags = ["#shorts", "#history", "#london", "#cooking"]; }), /not related to the video topic\/story/i));
test("banned generic filler hashtag fails", () => has(jsonErrs(j => { j.metadata.hashtags = ["#shorts", "#history", "#london", "#fyp"]; }), /banned generic filler/i));
test("duplicate hashtag fails", () => has(jsonErrs(j => { j.metadata.hashtags = ["#shorts", "#history", "#london", "#London"]; }), /duplicate tag/i));
test("compound topic-grounded hashtag passes", () => expect(jsonErrs(j => { j.metadata.hashtags = ["#shorts", "#history", "#GreatFireOfLondon", "#PuddingLane"]; })).toEqual([]));
test("long title fails", () => has(jsonErrs(j => { j.metadata.title = "x".repeat(71); }), /title/));
test("long thumbnail text fails (>10 words)", () =>
  has(jsonErrs(j => { j.metadata.thumbnailText = "one two three four five six seven eight nine ten eleven"; }), /thumbnail.*limit 10/i));
test("5–10 word story thumbnail text passes", () => {
  const errs = jsonErrs(j => { j.metadata.thumbnailText = "Why London Burned for Four Straight Days in 1666"; });
  expect(errs.filter(e => /thumbnail/i.test(e))).toEqual([]);
});
test("thumbnail text repeating title verbatim fails", () => {
  has(jsonErrs(j => { j.metadata.title = "Four Days Burning"; j.metadata.thumbnailText = "Four days burning"; }), /repeat metadata\.title/i);
});
test("description without Sources fails", () => has(jsonErrs(j => { j.metadata.description = "No list."; }), /Sources:/));
test("missing metadata doesn't hide the scene errors", () => {
  const errs = jsonErrs(j => { delete j.metadata; j.scenes[1].role = "hook"; });
  has(errs, /metadata: not written yet/);
  has(errs, /exactly one hook/);
  expect(errs.filter(e => e.startsWith("metadata."))).toEqual([]);
});
test("missing metadata doesn't hide the scene warnings", () => {
  const j = okJson();
  const full = sceneWarnings(j, {});
  delete j.metadata;
  expect(full.length).toBeGreaterThan(0);
  expect(sceneWarnings(j, {})).toEqual(full);
});
test("missing metadata is a shape error naming the field", () => has(jsonErrs(j => { delete j.metadata; }), /metadata/));
test("not an object is a shape error", () => {
  has(checkScriptJson("nope", { channel, templates, scriptMd: approvedMd(), researchMd }), /script\.json/);
});

// --- stale measurements (final review #4)
test("narration edited after measuring is caught as stale (md)", () => {
  has(mdErrs(m => { m.beats[1].text = m.beats[1].text.replace("dry", "very dry"); }), /stale.*measure-hook -- --full/);
});
test("missing narrationHash is caught (md)", () => has(mdErrs(m => { m.narrationHash = null; }), /measure-hook -- --full/));
test("wrong words count is caught as stale (md)", () => has(mdErrs(m => { m.checks.words = 99; }), /stale/));
test("approved script.md edited before scenes is caught by json validation", () => {
  has(jsonErrs((j, md) => {
    md.beats[1].text = "Wind.";
    j.scenes[2].narration = "Wind.";
  }), /stale/);
});

// --- templateProps (render pipeline)
test("bad templateProps are reported per scene", () => {
  has(jsonErrs(j => { j.scenes[2].templateProps = { bullets: ["only one"] }; }), /^scene s3: templateProps\.bullets: /);
});
test("the fixture script.json passes the templateProps check", () => {
  expect(jsonErrs().filter(e => e.includes("templateProps"))).toEqual([]);
});

// --- Three.js scene3d, GLB model & character validation
test("model prop checks missing or unlicensed .glb via checkModel", () => {
  const j = okJson(), md = approvedMd();
  j.scenes[0].scene3d.props = [{ type: "model", model: "missing-car", x: 0, z: -2, scale: 1 }];
  const errs = checkScriptJson(j, {
    channel, templates, scriptMd: md, researchMd,
    checkModel: id => `missing 3D model file assets/models/${id}.glb`,
  });
  has(errs, /scene s1: missing 3D model file assets\/models\/missing-car\.glb/);
});

test("duplicate character positions in a scene are reported", () => {
  has(
    jsonErrs(j => {
      j.scenes[1].characters = [
        { role: "founder", position: "left" },
        { role: "executive", position: "left" },
      ];
    }),
    /scene s2:.*duplicate character position "left"/i,
  );
});

test("duplicate character ids in a scene are reported", () => {
  has(
    jsonErrs(j => {
      j.scenes[1].characters = [
        { id: "hero", role: "founder", x: -2, z: 2 },
        { id: "hero", role: "executive", x: 2, z: 2 },
      ];
    }),
    /scene s2:.*duplicate character id "hero"/i,
  );
});

test("custom targetDurationSeconds scales narration and word limits cleanly", () => {
  expect(parseBriefDuration("# Brief\n\nTopic: Test\nDuration: 180s\n")).toBe(180);
  expect(parseBriefDuration("# Brief\n\nTopic: Test\n")).toBeUndefined();
  const md = approvedMd();
  md.beats = [{ ...md.beats[0], text: Array(250).fill("word").join(" ") }];
  md.checks = { hookSeconds: 2.5, narrationSeconds: 115, words: countWords([md.hook, ...md.beats.map(b => b.text), md.outro ?? ""]) };
  const errs = checkScriptMd(md, { channel, researchMd, targetDurationSeconds: 180 });
  expect(errs.filter(e => /words; limit|narration is .* s; limit/i.test(e))).toEqual([]);
});

// --- 16:9 rules
const wideErrs = (mut: (j: any) => void) => {
  const j = okJson(), md = approvedMd();
  j.format = "landscape-16x9";
  j.targetDurationSeconds = 120;
  mut(j);
  return checkScriptJson(j, { channel, templates, scriptMd: md, researchMd });
};
test("16:9 needs an outro scene", () => {
  has(wideErrs(j => { j.scenes.pop(); }), /^16:9 videos need an outro scene \(no looping ending\)$/);
  expect(wideErrs(() => {}).filter(e => /outro scene \(no looping/.test(e))).toEqual([]);
});
test("16:9 needs targetDurationSeconds", () => {
  has(wideErrs(j => { delete j.targetDurationSeconds; }), /^16:9 videos need targetDurationSeconds \(no 60 s default\)$/);
});
test("9:16 gets none of the 16:9 rules", () => {
  const e = jsonErrs(j => { j.scenes.pop(); });
  expect(e.filter(m => /16:9/.test(m))).toEqual([]);
});
test("16:9 hook limit is the style bible's hook_max_seconds (5 s)", () => {
  const hookErr = (s: number) => wideErrs(j => { j.hook.measuredSeconds = s; }).filter(e => /hook is .* s; limit/.test(e));
  // the md Checks value must match measuredSeconds, so set both
  const wide = (s: number) => {
    const j = okJson(), md = approvedMd();
    j.format = "landscape-16x9"; j.targetDurationSeconds = 120; j.hook.measuredSeconds = s; md.checks.hookSeconds = s;
    return checkScriptJson(j, { channel, templates, scriptMd: md, researchMd }).filter(e => /hook is .* s; limit/.test(e));
  };
  expect(wide(4.5)).toEqual([]);
  expect(wide(5.5)).toEqual(["script.md: hook is 5.50 s; limit 1.0–5.0 s", "hook is 5.50 s; limit 1.0–5.0 s"]);
  expect(hookErr(2.64)).toEqual([]);
  // a channel's formats.landscape-16x9.hook_max_seconds overrides the default
  const sb = loadStyleBible("channels/wizzy-en/style_bible.yaml", true);
  const j = okJson(), md = approvedMd();
  j.format = "landscape-16x9"; j.targetDurationSeconds = 120; j.hook.measuredSeconds = 4.5; md.checks.hookSeconds = 4.5;
  const strict = { ...sb, formats: { "landscape-16x9": { hook_max_seconds: 4 } } };
  has(checkScriptJson(j, { channel, templates, scriptMd: md, researchMd, styleBible: strict }), /^hook is 4\.50 s; limit 1\.0–4\.0 s$/);
});
test("16:9 script.md hook limit (validate on script.md with Format: 16:9)", () => {
  const md = draftMd();
  md.checks.hookSeconds = 4.5;
  expect(checkScriptMd(md, { channel, researchMd, format: "landscape-16x9" }).filter(e => /hook is/.test(e))).toEqual([]);
  has(checkScriptMd(md, { channel, researchMd }), /hook is 4\.50 s; limit 1\.0–3\.0 s/);
});

test("geoMap highlight that matches no country fails", () => has(jsonErrs(j => {
  const s = j.scenes.find((x: any) => x.role === "body");
  s.geoMap = { to: { lat: 1.35, lon: 103.8, zoom: 3 }, highlightCountries: ["Singapore", "Atlantis"] };
}), /geoMap highlight "Atlantis" not found/));

test("sceneWarnings flags a character standing inside a tall set-piece part, and only that one", async () => {
  const { sceneWarnings } = await import("../../src/script/checks.js");
  const j = okJson();
  const s = j.scenes.find((x: any) => x.role === "body");
  s.scene3d = {
    ground: { kind: "cobble" }, lighting: "day", camera: "static",
    setPieces: [{ name: "bench", pos: [0, 0, 0], parts: [{ shape: "box", size: [4, 0.9, 1], pos: [0, 0.45, 0], color: "#AAAAAA" }] }],
  };
  s.characters = [
    { id: "inside", role: "citizen", x: -1.6, z: 0 },
    { id: "front", role: "citizen", x: 0, z: 2.2 },
  ];
  const w = sceneWarnings(j);
  expect(w.filter(m => /stands inside/.test(m))).toEqual([`scene ${s.id}: character "inside" stands inside set piece "bench"`]);
});

test("sceneWarnings allows lying/sleeping characters on a bed while flagging standing characters on it", async () => {
  const { sceneWarnings } = await import("../../src/script/checks.js");
  const j = okJson();
  const s = j.scenes.find((x: any) => x.role === "body");
  s.scene3d = {
    ground: { kind: "cobble" }, lighting: "day", camera: "static",
    dressing: [{ kind: "bed", pos: [0, 0, -1] }],
  };
  s.characters = [
    { id: "sleeper", role: "citizen", action: "lying", x: 0, z: -1 },
    { id: "intruder", role: "citizen", x: 0, z: -1 },
  ];
  const w = sceneWarnings(j);
  expect(w.filter(m => /stands inside/.test(m))).toEqual([`scene ${s.id}: character "intruder" stands inside set piece "bed"`]);
});

test("prop-ecu needs focusDressing pointing at a dressing item", () => {
  const set = (j: any, extra: object) => {
    const s = j.scenes.find((x: any) => x.role === "body");
    s.scene3d = { enclosure: { type: "room" }, lighting: "day", camera: "prop-ecu", dressing: [{ kind: "clock", pos: [0, 3, -8], text: "3:00" }], ...extra };
  };
  has(jsonErrs(j => set(j, {})), /prop-ecu needs focusDressing/);
  has(jsonErrs(j => set(j, { focusDressing: 3 })), /focusDressing 3 is not a dressing item/);
  expect(jsonErrs(j => set(j, { focusDressing: 0 })).filter(e => /focusDressing/.test(e))).toEqual([]);
});

test("a prop-ecu cut can frame a prop with focusProp, which must name a real prop", () => {
  const set = (j: any, focusProp: number) => {
    const s = j.scenes.find((x: any) => x.role === "body");
    s.scene3d = { enclosure: { type: "room" }, lighting: "day", camera: "dolly-in", props: [{ type: "trophy", x: 0, z: 0 }], shots: [{ atPct: 0.5, camera: "prop-ecu", focusProp }] };
  };
  expect(jsonErrs(j => set(j, 0)).filter(e => /prop-ecu|focusProp/.test(e))).toEqual([]);
  has(jsonErrs(j => set(j, 4)), /focusProp 4 is not a prop/);
});

test("sceneWarnings: a long shot is fine while the camera moves; a static one over 3 s and one past shot_max_s are flagged", async () => {
  const { sceneWarnings } = await import("../../src/script/checks.js");
  const j = okJson();
  const s = j.scenes.find((x: any) => x.role === "body");
  const mine = (w: string[]) => w.filter(m => m.startsWith(`scene ${s.id}:`) && /shot \d/.test(m));
  s.scene3d = { enclosure: { type: "open" }, lighting: "day", camera: "dolly-in" };
  s.narration = Array.from({ length: 18 }, (_, i) => `word${i}`).join(" "); // 18 words / 3 wps = 6 s
  expect(mine(sceneWarnings(j, { wordsPerSecond: 3 }))).toEqual([]);
  s.scene3d.camera = "static";
  expect(mine(sceneWarnings(j, { wordsPerSecond: 3 }))).toEqual([
    `scene ${s.id}: shot 0 holds a static camera for 6.0s; a shot over 3s needs a moving camera (dolly-in, orbit, follow-actor)`,
  ]);
  s.scene3d.camera = "dolly-in";
  s.narration = Array.from({ length: 45 }, (_, i) => `w${i}`).join(" "); // 15 s
  expect(mine(sceneWarnings(j, { wordsPerSecond: 3 }))).toEqual([`scene ${s.id}: shot 0 runs 15.0s (max 13s); add a cut`]);
});

test("sceneWarnings: average shot length, camera move kinds, impact moves and soft transitions", async () => {
  const { sceneWarnings } = await import("../../src/script/checks.js");
  const j = okJson();
  const bodies = j.scenes.filter((x: any) => x.role === "body");
  const video = (w: string[]) => w.filter(m => m.startsWith("video:"));
  for (const b of bodies) {
    b.narration = Array.from({ length: 9 }, (_, i) => `w${i}`).join(" "); // 3 s each
    b.scene3d = { enclosure: { type: "open" }, lighting: "day", camera: "dolly-in" };
    delete b.transition;
  }
  const pacing = { shot_avg_s: [2.5, 3.5] as [number, number], shot_max_s: 13, max_soft_transitions: 1 };
  const camera = { max_move_kinds_per_video: 2, impact_moves: ["crash-zoom"] };
  bodies[0].scene3d.shots = [{ atWord: 1, camera: "orbit-left" }, { atWord: 2, camera: "crash-zoom" }, { atWord: 3, camera: "two-shot" }, { atWord: 4, camera: "follow-actor" }];
  bodies[0].transition = "light_leak";
  bodies[1].transition = "iris";
  const w = sceneWarnings(j, { wordsPerSecond: 3, pacing, camera });
  expect(w).toContainEqual(`scene ${bodies[0].id}: camera crash-zoom is kept for real impacts (a crash, blast or hit); use a steady push, orbit or follow otherwise`);
  expect(video(w).some(m => /different camera moves .*keep to 2 or fewer/.test(m))).toBe(true);
  expect(video(sceneWarnings(j, { wordsPerSecond: 3, pacing, camera, transitions: { max_showy: 1 } })).some(m => /2 showy transitions .*keep at most 1/.test(m))).toBe(true);
  bodies[1].transition = "quick_dissolve";
  expect(video(sceneWarnings(j, { wordsPerSecond: 3, pacing, camera, transitions: { max_showy: 1 } })).some(m => /showy transitions/.test(m))).toBe(false);
  // Many tiny shots: the average drops below the range.
  for (const b of bodies) b.scene3d.shots = [{ atWord: 2, camera: "dolly-in" }, { atWord: 4, camera: "dolly-in" }, { atWord: 6, camera: "dolly-in" }];
  expect(video(sceneWarnings(j, { wordsPerSecond: 3, pacing, camera })).some(m => /shots average \d\.\ds \(target 2\.5–3\.5s\); use fewer cuts/.test(m))).toBe(true);
});

test("emotional transitions need a reason, a body scene, one use each, and stay within the limit", () => {
  const warn = (mut: (body: any[], all: any[]) => void, max_emotional = 3) => {
    const j = okJson();
    for (const s of j.scenes) delete s.transition;
    mut(j.scenes.filter((s: any) => s.role === "body"), j.scenes);
    return sceneWarnings(j, { wordsPerSecond: 3, transitions: { max_showy: 2, max_emotional } }).filter(w => /emotional|transition/.test(w));
  };
  const set = (s: any, transition: string, transitionReason?: string) => Object.assign(s, { transition, ...(transitionReason ? { transitionReason } : {}) });
  expect(warn(b => set(b[0], "color_drain", "the city learns what it lost"))).toEqual([]);
  expect(warn(b => set(b[0], "color_drain"))).toEqual([expect.stringMatching(/color_drain is for grief or loss; name that story moment in transitionReason/)]);
  expect(warn(b => { set(b[0], "heartbeat", "fire nears"); set(b[1], "heartbeat", "fire nears"); })).toEqual([expect.stringMatching(/heartbeat is already used/)]);
  expect(warn((_, all) => set(all.at(-1), "dawn_rise", "hope"))).toEqual([expect.stringMatching(/not the outro/)]);
  expect(warn(b => { set(b[0], "heartbeat", "fire nears"); set(b[1], "color_drain", "homes lost"); }, 1)).toEqual([expect.stringMatching(/2 emotional transitions \(heartbeat, color_drain\); keep the 1 /)]);
});

test("every emotional transition is in the schema and taught to the scene-director", () => {
  const sd = readFileSync(".claude/agents/scene-director.md", "utf8");
  for (const kind of EMOTIONAL_TRANSITIONS.keys()) {
    const j = okJson();
    j.scenes[1].transition = kind;
    expect(ScriptJsonSchema.safeParse(j).success, kind).toBe(true);
    expect(sd).toContain(`| \`${kind}\``);
  }
});

test("sceneWarnings flags wide orbits in single-wall indoor sets", async () => {
  const { sceneWarnings } = await import("../../src/script/checks.js");
  const j = okJson();
  const s = j.scenes.find((x: any) => x.role === "body");
  s.narration = "one two three";
  s.scene3d = { enclosure: { type: "room" }, lighting: "day", camera: "orbit-reveal" };
  expect(sceneWarnings(j)).toContainEqual(`scene ${s.id}: camera orbit-reveal shows the open sides of the indoor room enclosure; use it outdoors or pick orbit-left/orbit-right/arc-push`);
  s.scene3d.enclosure = { type: "open" };
  expect(sceneWarnings(j).filter(w => w.includes("open sides"))).toEqual([]);
});

test("sceneWarnings flags aerial drone cameras inside indoor room enclosures", async () => {
  const { sceneWarnings } = await import("../../src/script/checks.js");
  const j = okJson();
  const s = j.scenes.find((x: any) => x.role === "body");
  s.narration = "one two three";
  s.scene3d = { enclosure: { type: "room" }, lighting: "day", camera: "drone-orbit" };
  expect(sceneWarnings(j)).toContainEqual(`scene ${s.id}: aerial camera drone-orbit rises above the indoor room enclosure; use it outdoors or pick high-angle/dolly-out/orbit-left`);
  s.scene3d.enclosure = { type: "open" };
  expect(sceneWarnings(j).filter(w => w.includes("rises above the indoor room"))).toEqual([]);
});

test("sceneWarnings flags cramped character spacing in orbit camera scenes", async () => {
  const { sceneWarnings } = await import("../../src/script/checks.js");
  const j = okJson();
  const s = j.scenes.find((x: any) => x.role === "body");
  s.narration = "one two three";
  s.scene3d = { enclosure: { type: "open" }, lighting: "day", camera: "orbit-left" };
  s.characters = [
    { id: "a", role: "citizen", expression: "neutral", action: "pointing", prop: "none", position: "left", x: -0.8, z: 0 },
    { id: "b", role: "leader", expression: "neutral", action: "shrug", prop: "none", position: "right", x: 0.8, z: 0 },
  ];
  expect(sceneWarnings(j).some(w => w.includes("orbit camera with a and b only 1.6u apart"))).toBe(true);
  s.characters[0].x = -1.4;
  s.characters[1].x = 1.4;
  expect(sceneWarnings(j).filter(w => w.includes("orbit camera with"))).toEqual([]);
});

test("the shot-length rules measure each shot once a scene has cuts", async () => {
  const { sceneWarnings } = await import("../../src/script/checks.js");
  const j = okJson();
  const s = j.scenes.find((x: any) => x.role === "body");
  s.narration = Array.from({ length: 18 }, (_, i) => `w${i}`).join(" "); // 6 s at 3 wps
  const shotWarn = () => sceneWarnings(j, { wordsPerSecond: 3 }).filter(m => m.startsWith(`scene ${s.id}:`) && /shot \d/.test(m));
  s.scene3d = { enclosure: { type: "room" }, lighting: "day", camera: "dolly-in", shots: [{ atPct: 0.5, camera: "static" }] };
  expect(shotWarn()).toEqual([]);
  s.scene3d.shots = [{ atWord: 3, camera: "static" }]; // cut at 1 s → static second shot runs 5 s
  expect(shotWarn()).toEqual([`scene ${s.id}: shot 1 holds a static camera for 5.0s; a shot over 3s needs a moving camera (dolly-in, orbit, follow-actor)`]);
});

test("a shot's followTarget must name a character in the scene", () => {
  has(jsonErrs(j => {
    const s = j.scenes.find((x: any) => x.role === "body");
    s.scene3d = { enclosure: { type: "room" }, lighting: "day", camera: "dolly-in", shots: [{ atPct: 0.5, camera: "close-up-push", followTarget: "ghost" }] };
    s.characters = [{ id: "hero", role: "citizen" }];
  }), /shot 1 followTarget "ghost" is not a character/);
});

test("a prop-ecu cut also needs focusDressing", () => {
  has(jsonErrs(j => {
    const s = j.scenes.find((x: any) => x.role === "body");
    s.scene3d = { enclosure: { type: "room" }, lighting: "day", camera: "dolly-in", shots: [{ atPct: 0.5, camera: "prop-ecu" }] };
  }), /prop-ecu needs focusDressing/);
});

test("the indoor wide-orbit warning also covers cuts", async () => {
  const { sceneWarnings } = await import("../../src/script/checks.js");
  const j = okJson();
  const s = j.scenes.find((x: any) => x.role === "body");
  s.narration = "one two three";
  s.scene3d = { enclosure: { type: "room" }, lighting: "day", camera: "dolly-in", shots: [{ atPct: 0.5, camera: "spiral-crane" }] };
  expect(sceneWarnings(j).some(w => w.includes("camera spiral-crane shows the open sides"))).toBe(true);
});

test("warns when a line says someone shouts but no character in the scene is shouting", async () => {
  const { shoutWarnings } = await import("../../src/script/checks.js");
  const scene = (narration: string, expr: string, reactExpr?: string) => ({
    id: "s5", narration,
    characters: [{ id: "stephen", expression: expr, ...(reactExpr ? { reactions: [{ atWord: 1, expression: reactExpr }] } : {}) }],
  });
  expect(shoutWarnings([scene("Stephen shouted the charges.", "angry")] as never)).toEqual([
    "scene s5: the line says someone shouts/yells but no character has expression \"shouting\"",
  ]);
  expect(shoutWarnings([scene("Stephen shouted the charges.", "angry", "shouting")] as never)).toEqual([]);
  expect(shoutWarnings([scene("He signed it quietly.", "angry")] as never)).toEqual([]);
  expect(shoutWarnings([scene("They yelled *Guilty!*", "shouting")] as never)).toEqual([]);
});

test("fiction mode allows script.md and script.json without web sources or research.md", async () => {
  const { parseBriefMode } = await import("../../src/script/checks.js");
  expect(parseBriefMode("Mode: fiction\n")).toBe("fiction");
  expect(parseBriefMode("Mode: documentary\n")).toBe("documentary");
  expect(parseBriefMode("Topic: Test\n")).toBeUndefined();

  const md = approvedMd();
  md.beats.forEach(b => { b.sources = []; });
  expect(checkScriptMd(md, { channel, researchMd: "", mode: "fiction" })).toEqual([]);
  expect(checkScriptMd(md, { channel, researchMd: "", mode: "documentary" })).not.toEqual([]);

  const j = okJson();
  j.mode = "fiction";
  j.scenes.forEach((s: any) => { delete s.sources; });
  j.metadata.description = "An original story about octopuses.\n\nFollow for more!";
  expect(checkScriptJson(j, { channel, templates, scriptMd: md, researchMd: "", mode: "fiction" })).toEqual([]);
});

test("modular scene3d accepts ground, water, enclosure, backdrop, weather, envPalette, and up to 14 setPieces", () => {
  expect(jsonErrs(j => {
    const s = j.scenes.find((x: any) => x.role === "body");
    s.scene3d = {
      ground: { kind: "dirt", color: "#7A5C3E", accent: "#4A3525" },
      water: { layout: "river-bank", shallowColor: "#3A5F5E", deepColor: "#1D3236", waveAmp: 0.05 },
      enclosure: { type: "open" },
      backdrop: "palms",
      weather: "mist",
      era: "renaissance",
      lighting: "golden",
      camera: "dolly-in",
      envPalette: {
        skyTop: "#1E3A5F",
        skyBottom: "#F4B942",
        groundColor: "#7A5C3E",
        groundAccent: "#4A3525",
        flora: "tropical",
      },
      setPieces: Array.from({ length: 12 }, (_, i) => ({
        name: `pillar_${i}`,
        pos: [i - 6, 0, -4],
        parts: [{ shape: "cylinder", size: [0.3, 2, 0.3], pos: [0, 1, 0], color: "#8C7D6B", material: "stone" }],
      })),
    };
  })).toEqual([]);
});

test("scriptClarityWarnings flags run-on sentences, multi-date cramming, dense beats, and meta-filler", () => {
  const clean = draftMd();
  expect(scriptClarityWarnings(clean)).toEqual([]);

  const noisy: ParsedScript = {
    ...clean,
    beats: [
      {
        id: "b1",
        text: "Here's the crazy part: in 221 AD, after March 25 and before 274 AD, Emperor Aurelian created a huge solar festival in Rome that nobody really expected to collide with early Christian calendar math so quickly across the entire Mediterranean world.",
        sources: ["https://example.com"],
      },
    ],
  };
  const warns = scriptClarityWarnings(noisy);
  expect(warns.some(w => /word sentence/i.test(w))).toBe(true);
  expect(warns.some(w => /dates\/years/i.test(w))).toBe(true);
  expect(warns.some(w => /meta-filler/i.test(w))).toBe(true);
});

test("sceneWarnings flags WIDE shots inside indoor rooms and allows WIDE outdoors", () => {
  const indoorWide = okJson();
  indoorWide.scenes[1].scene3d = {
    ...(indoorWide.scenes[1].scene3d ?? { lighting: "day", era: "modern", camera: "dolly-in", shot: "MS", setPieces: [], props: [] }),
    enclosure: { type: "room", archStyle: "none", windows: "none", ceiling: "flat" },
    shot: "WIDE",
  };
  const indoorWarns = sceneWarnings(indoorWide);
  expect(indoorWarns.some((w: string) => /WIDE inside an indoor room/i.test(w))).toBe(true);

  const outdoorWide = okJson();
  outdoorWide.scenes[1].scene3d = {
    ...(outdoorWide.scenes[1].scene3d ?? { lighting: "day", era: "modern", camera: "dolly-in", shot: "MS", setPieces: [], props: [] }),
    enclosure: { type: "open", archStyle: "none", windows: "none", ceiling: "none" },
    shot: "WIDE",
  };
  const outdoorWarns = sceneWarnings(outdoorWide);
  expect(outdoorWarns.some((w: string) => /WIDE inside an indoor room/i.test(w))).toBe(false);
});

test("sceneWarnings flags ground animals clipping vertical cage bars/posts in setPieces", () => {
  const clipped = okJson();
  clipped.scenes[1].scene3d = {
    ...(clipped.scenes[1].scene3d ?? { lighting: "day", era: "medieval", camera: "dolly-in", shot: "MS", setPieces: [], props: [] }),
    setPieces: [
      {
        name: "prison_cage",
        pos: [0, 0, 0],
        parts: [
          { shape: "cylinder", size: [0.04, 1.4, 0.04], pos: [0, 0.7, 0.6], color: "#3A3D42", material: "metal" },
        ],
      },
    ],
    animals: [
      { id: "sow", species: "pig", pos: [0, 0, 0.15], rotY: 0, scale: 1.0, color: "#7A6A5E" },
    ],
  };
  expect(sceneWarnings(clipped).some((w: string) => /clips vertical bar\/post/i.test(w))).toBe(true);

  const clear = okJson();
  clear.scenes[1].scene3d = {
    ...(clear.scenes[1].scene3d ?? { lighting: "day", era: "medieval", camera: "dolly-in", shot: "MS", setPieces: [], props: [] }),
    setPieces: [
      {
        name: "prison_cage",
        pos: [0, 0, 0],
        parts: [
          { shape: "cylinder", size: [0.04, 1.4, 0.04], pos: [-0.65, 0.7, 0.75], color: "#3A3D42", material: "metal" },
          { shape: "cylinder", size: [0.04, 1.4, 0.04], pos: [0.65, 0.7, 0.75], color: "#3A3D42", material: "metal" },
        ],
      },
    ],
    animals: [
      { id: "sow", species: "pig", pos: [0, 0, -0.05], rotY: 0, scale: 0.95, color: "#7A6A5E" },
    ],
  };
  expect(sceneWarnings(clear).some((w: string) => /clips vertical bar\/post/i.test(w))).toBe(false);
});

test("sceneWarnings flags floating floor furniture and 9:16 CU cropping nearby animals", () => {
  const bad = okJson();
  bad.scenes[1].scene3d = {
    ...(bad.scenes[1].scene3d ?? { lighting: "day", era: "medieval", camera: "dolly-in", shot: "CU", setPieces: [], props: [] }),
    shot: "CU",
    focusSetPiece: "oak_cradle",
    setPieces: [
      {
        name: "oak_cradle",
        pos: [-0.25, 0.2, 0.45],
        parts: [{ shape: "rounded-box", size: [0.7, 0.4, 0.8], pos: [0, 0.2, 0], color: "#5C4332", material: "wood" }],
      },
    ],
    animals: [
      { id: "sow", species: "pig", pos: [0.95, 0, 0.45], rotY: -1.5, scale: 1.0, color: "#7A6A5E" },
    ],
  };
  const warns = sceneWarnings(bad);
  expect(warns.some((w: string) => /floats at y=/i.test(w))).toBe(true);
  expect(warns.some((w: string) => /crops nearby animal/i.test(w))).toBe(true);
});

test("sceneWarnings flags ground animal snout/body colliding with solid 3D setPiece", () => {
  const colliding = okJson();
  colliding.scenes[1].scene3d = {
    ...(colliding.scenes[1].scene3d ?? { lighting: "day", era: "medieval", camera: "dolly-in", shot: "MS", setPieces: [], props: [] }),
    shot: "MS",
    setPieces: [
      {
        name: "oak_cradle",
        pos: [-0.34, 0, -0.35],
        parts: [{ shape: "rounded-box", size: [0.84, 0.45, 0.84], pos: [0, 0.22, 0], color: "#5C4332", material: "wood" }],
      },
    ],
    animals: [
      { id: "sow", species: "pig", pos: [0.34, 0, -0.15], rotY: -1.35, scale: 0.96, color: "#7A6A5E" },
    ],
  };
  expect(sceneWarnings(colliding).some((w: string) => /collides with solid setPiece "oak_cradle"/i.test(w))).toBe(true);

  const clear = okJson();
  clear.scenes[1].scene3d = {
    ...(clear.scenes[1].scene3d ?? { lighting: "day", era: "medieval", camera: "dolly-in", shot: "MS", setPieces: [], props: [] }),
    shot: "MS",
    setPieces: [
      {
        name: "oak_cradle",
        pos: [-0.62, 0, -0.35],
        parts: [{ shape: "rounded-box", size: [0.84, 0.45, 0.84], pos: [0, 0.22, 0], color: "#5C4332", material: "wood" }],
      },
    ],
    animals: [
      { id: "sow", species: "pig", pos: [0.76, 0, -0.22], rotY: -1.45, scale: 0.88, color: "#7A6A5E" },
    ],
  };
  expect(sceneWarnings(clear).some((w: string) => /collides with solid setPiece/i.test(w))).toBe(false);
});

test("checkScriptJson rejects overlapping 3D flag cloths and accepts spaced flags", () => {
  const crowded = okJson();
  crowded.scenes[1].scene3d = {
    ...(crowded.scenes[1].scene3d ?? { lighting: "day", era: "modern", camera: "dolly-in", shot: "MS", setPieces: [], props: [] }),
    props: [
      { type: "flag", flag: "philippines", x: 0, z: -2, scale: 0.8 },
      { type: "flag", flag: "singapore", x: 0.7, z: -2, scale: 0.8 },
    ],
  };
  const flagCtx = { channel, templates, scriptMd: approvedMd(), researchMd };
  expect(checkScriptJson(crowded, flagCtx).some((e: string) => /flag props 0 and 1 overlap/i.test(e))).toBe(true);

  const spaced = okJson();
  spaced.scenes[1].scene3d = {
    ...(spaced.scenes[1].scene3d ?? { lighting: "day", era: "modern", camera: "dolly-in", shot: "MS", setPieces: [], props: [] }),
    props: [
      { type: "flag", flag: "philippines", x: -1.4, z: -2, rotY: 0.25, scale: 0.72 },
      { type: "flag", flag: "singapore", x: 0.0, z: -2, rotY: 0.25, scale: 0.72 },
    ],
  };
  expect(checkScriptJson(spaced, flagCtx).some((e: string) => /flag props .* overlap/i.test(e))).toBe(false);
});

test("an action on someone warns when no one can react", () => {
  const warn = (other: object) => {
    const j = okJson();
    j.scenes[1].scene3d = { props: [] };
    delete j.scenes[1].geoMap;
    j.scenes[1].characters = [{ id: "a", role: "citizen", x: 0, action: "punch" }, { id: "b", role: "citizen", x: 1.4, ...other }];
    return sceneWarnings(j).filter(w => /no one reacts/.test(w));
  };
  expect(warn({ action: "sit_idle" })).toHaveLength(1);
  expect(warn({ x: 6 })).toHaveLength(1);
  expect(warn({})).toEqual([]);
  expect(warn({ action: "dodge" })).toEqual([]);
  expect(warn({ action: "sit_idle", react: false })).toEqual([]);
});

test("checkScriptJson enforces real-world habitat placement with ship-deck support and placement: 'free' override", () => {
  const ctx = { channel, templates, scriptMd: approvedMd(), researchMd };

  const beached = okJson();
  delete beached.scenes[1].geoMap;
  beached.scenes[1].scene3d = {
    ground: { kind: "grass" },
    lighting: "day",
    props: [{ type: "ship", x: 0, z: 0, scale: 1 }],
  };
  expect(checkScriptJson(beached, ctx).some((e: string) => /watercraft "ship".*has no water/i.test(e))).toBe(true);

  const surreal = okJson();
  delete surreal.scenes[1].geoMap;
  surreal.scenes[1].scene3d = {
    ground: { kind: "sand" },
    lighting: "day",
    props: [{ type: "ship", x: 0, z: 0, scale: 1, placement: "free" }],
  };
  expect(checkScriptJson(surreal, ctx).some((e: string) => /watercraft/i.test(e))).toBe(false);

  const openSeaSailor = okJson();
  delete openSeaSailor.scenes[1].geoMap;
  openSeaSailor.scenes[1].scene3d = {
    water: { layout: "full" },
    ground: { kind: "none" },
    lighting: "day",
    props: [{ type: "ship", x: 0, z: 0, scale: 1 }],
  };
  openSeaSailor.scenes[1].characters = [{ id: "sailor", role: "soldier", x: 0, z: 0, action: "binoculars" }];
  expect(checkScriptJson(openSeaSailor, ctx).some((e: string) => /standing on water/i.test(e))).toBe(false);
});

test("sceneWarnings flags centered tabletop vessels dipping below a table and stays clean for grounded small objects", () => {
  const dipped = okJson();
  delete dipped.scenes[1].geoMap;
  dipped.scenes[1].scene3d = {
    enclosure: { type: "room" },
    lighting: "day",
    setPieces: [
      { name: "dining_table", pos: [0, 0, 0.5], parts: [{ shape: "rounded-box", size: [2.2, 0.1, 1.0], pos: [0, 0.85, 0], color: "#7A5638" }] },
      { name: "submerged_bottle", pos: [0, 0.9, 0.5], parts: [{ shape: "lathe", lathePreset: "bottle", size: [0.16, 0.44, 0.16], pos: [0, 0, 0], color: "#D62828" }] },
    ],
  };
  expect(sceneWarnings(dipped).some((w: string) => /submerged_bottle.*below its supporting tabletop/i.test(w))).toBe(true);

  const grounded = okJson();
  delete grounded.scenes[1].geoMap;
  grounded.scenes[1].scene3d = {
    enclosure: { type: "room" },
    lighting: "day",
    setPieces: [
      { name: "dining_table", pos: [0, 0, 0.5], parts: [{ shape: "rounded-box", size: [2.2, 0.1, 1.0], pos: [0, 0.85, 0], color: "#7A5638" }] },
      { name: "grounded_bottle", pos: [0, 0.9, 0.5], parts: [{ shape: "bottle-labeled", size: [0.16, 0.44, 0.16], pos: [0, 0, 0], color: "#D62828" }] },
    ],
  };
  expect(sceneWarnings(grounded).some((w: string) => /grounded_bottle.*below its supporting tabletop/i.test(w))).toBe(false);
});

test("sceneWarnings flags square box-built watercraft platforms and stays clean for curved boat-hull setPieces", () => {
  const boxDeck = okJson();
  delete boxDeck.scenes[1].geoMap;
  boxDeck.scenes[1].scene3d = {
    water: { layout: "full" },
    lighting: "day",
    setPieces: [
      {
        name: "trinidad_deck_hull",
        pos: [0, 0, 0],
        parts: [
          { shape: "rounded-box", size: [4.6, 0.28, 3.6], pos: [0, -0.14, 0], color: "#8A6140" },
          { shape: "rounded-box", size: [4.7, 0.95, 3.7], pos: [0, -0.68, 0], color: "#5C3D28" },
        ],
      },
    ],
  };
  expect(sceneWarnings(boxDeck).some((w: string) => /trinidad_deck_hull.*flat box primitives/i.test(w))).toBe(true);

  const curvedHull = okJson();
  delete curvedHull.scenes[1].geoMap;
  curvedHull.scenes[1].scene3d = {
    water: { layout: "full" },
    lighting: "day",
    setPieces: [
      {
        name: "trinidad_deck_hull",
        pos: [0, 0, 0],
        parts: [{ shape: "boat-hull", hullStyle: "galleon", size: [16.5, 3.8, 5.2], pos: [0, 0, 0], color: "#6B4226" }],
      },
    ],
  };
  expect(sceneWarnings(curvedHull).some((w: string) => /flat box primitives/i.test(w))).toBe(false);
});

test("sceneWarnings flags an authored arm move that snaps, and passes a calm one", async () => {
  const { sceneWarnings } = await import("../../src/script/checks.js");
  const make = (ease: string, end: number) => {
    const j = okJson();
    const s = j.scenes.find((x: any) => x.role === "body");
    s.scene3d = { ground: { kind: "cobble" }, lighting: "day", camera: "static", setPieces: [] };
    s.characters = [{ id: "ana", role: "citizen", motionSegments: [{ arm: "left", pose: "offer", start: 0.2, end, ease }] }];
    return { w: sceneWarnings(j), id: s.id };
  };
  const snappy = make("outElastic", 0.25);
  expect(snappy.w.filter(m => m.includes("snaps"))).toEqual([expect.stringMatching(new RegExp(`^scene ${snappy.id}: "ana" (elbow|wrist)L snaps`))]);
  expect(make("inOutCubic", 0.6).w.filter(m => m.includes("snaps"))).toEqual([]);
});

test("geoMap globe3d with projection mercator fails", () => has(jsonErrs(j => {
  const s = j.scenes.find((x: any) => x.role === "body");
  s.geoMap = { renderer: "globe3d", projection: "mercator", to: { lat: 26.6, lon: 56.4, zoom: 6 } };
}), /renderer "globe3d" draws a globe, so it can't use projection "mercator"/));

test("geoMap globe3d with labels or lakes fails", () => has(jsonErrs(j => {
  const s = j.scenes.find((x: any) => x.role === "body");
  s.geoMap = { renderer: "globe3d", to: { lat: 26.6, lon: 56.4, zoom: 6 }, showLakes: true };
}), /labels and showLakes work on the flat map only/));

test("city-scale geoMap zoom passes on the flat map and fails on a globe", () => {
  const errs = (projection: string) => jsonErrs(j => {
    const s = j.scenes.find((x: any) => x.role === "body");
    s.geoMap = { projection, to: { lat: 14.5, lon: 121.05, zoom: 180 } };
  }).filter((e: string) => /zoom/.test(e));
  expect(errs("mercator")).toEqual([]);
  expect(errs("globe")).toEqual([expect.stringMatching(/too close for a globe/)]);
});

test("continuesShot across geoMap renderers fails; two globe3d scenes join (globe3d counts as a globe)", async () => {
  const { shotJoinErrors } = await import("../../src/script/carryOver.js");
  const map = (id: string, geoMap: object, continuesShot?: boolean) => ({ id, geoMap, ...(continuesShot ? { continuesShot } : {}) });
  const svgToGlobe = shotJoinErrors([
    map("s1", { projection: "globe", to: { lat: 20, lon: 40, zoom: 1 } }),
    map("s2", { renderer: "globe3d", to: { lat: 26.6, lon: 56.4, zoom: 6 } }, true),
  ] as any);
  expect(svgToGlobe).toEqual([expect.stringMatching(/^scene s2: continuesShot geoMap must use s1's renderer \(svg\), not globe3d/)]);
  const globeToGlobe = shotJoinErrors([
    map("s1", { renderer: "globe3d", to: { lat: 20, lon: 40, zoom: 1 } }),
    map("s2", { renderer: "globe3d", projection: "globe", to: { lat: 26.6, lon: 56.4, zoom: 6 } }, true),
  ] as any);
  expect(globeToGlobe).toEqual([]);
});

test("sceneWarnings flags an archer holding a bow next to an arrow volley without shooting", async () => {
  const { sceneWarnings } = await import("../../src/script/checks.js");
  const j = okJson();
  const s = j.scenes.find((x: any) => x.role === "body");
  s.scene3d = {
    ground: { kind: "dirt" }, lighting: "day", camera: "static",
    projectiles: [{ id: "volley", kind: "arrow", from: [-2, 1.7, 0], to: [4, 0.2, 0], atPct: 0.5, count: 6 }],
  };
  const bow = { weaponOrProp: { style: "bow" } };
  s.characters = [
    { id: "idle_archer", role: "soldier", x: -2, z: 0, appearance: bow },
    { id: "shooting_archer", role: "soldier", action: "draw_bow", x: -2.6, z: 0.4, appearance: bow },
    { id: "far_archer", role: "soldier", x: 9, z: 0, appearance: bow },
  ];
  const w = sceneWarnings(j).filter(m => /not shooting/.test(m));
  expect(w).toHaveLength(1);
  expect(w[0]).toMatch(/"idle_archer"/);
});

test("sceneWarnings lets people stand on a pier deck", async () => {
  const { sceneWarnings } = await import("../../src/script/checks.js");
  const j = okJson();
  const s = j.scenes.find((x: any) => x.role === "body");
  s.scene3d = {
    ground: { kind: "wood" }, lighting: "day", camera: "static",
    setPieces: [{ name: "stone_jetty_pier", pos: [0, 0, 0], parts: [{ shape: "box", size: [2.2, 0.24, 2.4], pos: [0, 0.12, 0], color: "#8A7A66" }] }],
  };
  s.characters = [{ id: "on_pier", role: "citizen", x: 0, z: 0.3 }];
  expect(sceneWarnings(j).filter(m => /stands inside/.test(m))).toEqual([]);
});

test("checkScriptJson rejects unknown geoMap.regions and warns on rectangular territories", async () => {
  const j = okJson();
  const s = j.scenes.find((x: any) => x.role === "body");
  delete s.scene3d;
  s.geoMap = {
    renderer: "globe3d",
    projection: "globe",
    to: { lat: 12, lon: 122, zoom: 6 },
    regions: [{ country: "Philippines", name: "NotARealRegion", color: "#2A9D8F" }],
    territories: [{ points: [[119, 4], [127, 4], [127, 10], [119, 10], [119, 4]], color: "#2A9D8F" }],
  };
  const errs = checkScriptJson(j, { channel, templates, scriptMd: approvedMd(), researchMd });
  expect(errs.some((e: string) => /NotARealRegion/.test(e))).toBe(true);
  const warns = sceneWarnings(j);
  expect(warns.some((w: string) => /axis-aligned rectangle/.test(w))).toBe(true);
});

test("checkScriptJson rejects characters penetrating GLB model or dressing obstacles and warns on overlaps", () => {
  const catalog = { "sedan-car": { targetHeightM: 1.55, footprint: [1.9, 4.4] as const } };
  const bad = okJson();
  const sb = bad.scenes.find((x: any) => x.role === "body");
  delete sb.geoMap;
  sb.scene3d = {
    ground: { kind: "asphalt", road: true },
    lighting: "day",
    era: "modern",
    camera: "dolly-in",
    shot: "MS",
    props: [{ type: "model", model: "sedan-car", x: -2.3, z: -2.8, rotY: 0.4, scale: 1 }],
    dressing: [{ kind: "streetlight", pos: [-3, 0, -3.5] }],
    setPieces: [],
  };
  sb.characters = [
    { id: "worker_1", role: "citizen", action: "work_tool", x: -2.35, z: -1.65 },
  ];
  const errs = checkScriptJson(bad, { channel, templates, scriptMd: approvedMd(), researchMd, modelCatalog: catalog });
  expect(errs.some((e: string) => /worker_1.*collides with solid object "model:sedan-car"/i.test(e))).toBe(true);

  const warns = sceneWarnings(bad, { modelCatalog: catalog });
  expect(warns.some((w: string) => /dressing 0 "streetlight" overlapped model:sedan-car/i.test(w))).toBe(true);

  // Moving both streetlight and worker clear resolves all collision errors and warnings
  sb.scene3d.dressing = [{ kind: "streetlight", pos: [3.2, 0, -4.45] }];
  sb.characters = [{ id: "worker_1", role: "citizen", action: "work_tool", x: 0.5, z: 0.5 }];
  const errsClean = checkScriptJson(bad, { channel, templates, scriptMd: approvedMd(), researchMd, modelCatalog: catalog });
  expect(errsClean.some((e: string) => /collides with solid object/i.test(e))).toBe(false);
  const warnsClean = sceneWarnings(bad, { modelCatalog: catalog }).filter((w: string) => w.startsWith(`scene ${sb.id}:`));
  expect(warnsClean.filter((w: string) => /overlapped|nudged/i.test(w))).toEqual([]);
});

test("checkScriptJson rejects zoomed-out whole-globe geoMap views and accepts close surface framing", () => {
  const j = okJson();
  const sb = j.scenes.find((x: any) => x.role === "body");
  delete sb.scene3d;
  sb.geoMap = {
    renderer: "globe3d",
    from: { lat: 32, lon: 115, zoom: 1.6, pitch: 15 },
    to: { lat: 32.06, lon: 118.8, zoom: 6.2, pitch: 28 },
    highlightCountries: ["China"],
  };
  const errs = checkScriptJson(j, { channel, templates, scriptMd: approvedMd(), researchMd });
  expect(errs.some((e: string) => /geoMap from\.zoom.*shows the entire globe/i.test(e))).toBe(true);

  sb.geoMap = {
    renderer: "globe3d",
    from: { lat: 31.8, lon: 115.5, zoom: 6.8, pitch: 8 },
    to: { lat: 32.06, lon: 118.8, zoom: 11.5, pitch: 18 },
    highlightCountries: ["China"],
  };
  const errsClose = checkScriptJson(j, { channel, templates, scriptMd: approvedMd(), researchMd });
  expect(errsClose.some((e: string) => /shows the entire globe/i.test(e))).toBe(false);
  const warnsClose = sceneWarnings(j).filter((w: string) => w.startsWith(`scene ${sb.id}:`) && /will be clamped/.test(w));
  expect(warnsClose).toEqual([]);
});

test("sceneWarnings flags character sightline blockers, close macro-prop-orbit, flipped side-facing, and intimate drone-reveal/WIDE", () => {
  const base = okJson();
  const sb = base.scenes.find((x: any) => x.role === "body");
  sb.characters = [
    { id: "yang", role: "executive", action: "beg_plead", x: 0, z: -2.4 },
    { id: "judge", role: "leader", action: "sit_idle", x: 0, z: -5.15 },
  ];
  sb.scene3d = {
    ...sb.scene3d,
    enclosure: { type: "room" },
    camera: "dolly-in",
    shot: "CU",
    followTarget: "judge",
    props: [],
    setPieces: [],
    shots: [],
  };
  const charBlockWarns = sceneWarnings(base).filter((w: string) => w.startsWith(`scene ${sb.id}:`));
  expect(charBlockWarns.some((w: string) => /character "yang" blocks camera sightline to followTarget "judge"/i.test(w))).toBe(true);

  // macro-prop-orbit clipping through clerk's torso
  const orb = okJson();
  const sOrb = orb.scenes.find((x: any) => x.role === "body");
  sOrb.characters = [{ id: "clerk", role: "citizen", action: "standing", x: 0.85, z: 0.95 }];
  sOrb.scene3d = {
    ...sOrb.scene3d,
    enclosure: { type: "room" },
    camera: "macro-prop-orbit",
    focusSetPiece: "safe_box",
    props: [],
    setPieces: [
      {
        name: "safe_box",
        pos: [1.55, 0, -2.0],
        parts: [{ shape: "box", size: [1.0, 1.3, 0.9], pos: [0, 0.65, 0], color: "#333333" }],
      },
    ],
    shots: [],
  };
  const orbWarns = sceneWarnings(orb).filter((w: string) => w.startsWith(`scene ${sOrb.id}:`));
  expect(orbWarns.some((w: string) => /macro-prop-orbit.*orbits within 1\.15u of character "clerk"/i.test(w))).toBe(true);

  // over-the-shoulder from the right flipping a left-facing character into rear view
  const sideFlip = okJson();
  const sFlip = sideFlip.scenes.find((x: any) => x.role === "body");
  sFlip.characters = [
    { id: "yang", role: "executive", action: "sit_talk", x: -0.65, z: -0.91, facing: "front-right" },
    { id: "family", role: "citizen", action: "sit_weep", x: 0.7, z: 1.1, facing: "left" },
  ];
  sFlip.scene3d = {
    ...sFlip.scene3d,
    enclosure: { type: "room" },
    camera: "over-the-shoulder",
    shot: "MS",
    followTarget: "family",
    focusTo: "yang",
    props: [],
    setPieces: [],
    shots: [],
  };
  const flipWarns = sceneWarnings(sideFlip).filter((w: string) => w.startsWith(`scene ${sFlip.id}:`));
  expect(flipWarns.some((w: string) => /turns side-facing character "family" into rear view/i.test(w))).toBe(true);

  // Intimate grouped characters opening with drone-reveal WIDE triggers warning, unless scale element is present
  const wideInt = okJson();
  const sWide = wideInt.scenes.find((x: any) => x.role === "body");
  sWide.characters = [
    { id: "c1", role: "citizen", action: "nod", x: -0.8, z: 0.5 },
    { id: "c2", role: "citizen", action: "wave", x: 0.8, z: 0.5 },
  ];
  sWide.scene3d = {
    ...sWide.scene3d,
    enclosure: { type: "open" },
    camera: "drone-reveal",
    shot: "WIDE",
    props: [],
    setPieces: [],
    shots: [],
  };
  delete sWide.scene3d.followTarget;
  const wideWarns = sceneWarnings(wideInt).filter((w: string) => w.startsWith(`scene ${sWide.id}:`));
  expect(wideWarns.some((w: string) => /frames closely grouped characters too far away/i.test(w))).toBe(true);

  // Adding a ship makes WIDE/drone-reveal valid without warning
  sWide.scene3d.water = { layout: "ocean-front" };
  sWide.scene3d.props = [{ type: "ship", x: 0, z: -4, rotY: 0.4 }];
  const shipWarns = sceneWarnings(wideInt).filter((w: string) => w.startsWith(`scene ${sWide.id}:`));
  expect(shipWarns.some((w: string) => /frames closely grouped characters too far away/i.test(w))).toBe(false);
});

test("sceneWarnings flags technical jargon screen titles and accepts plain story titles", () => {
  const j = okJson();
  const s = j.scenes.find((x: any) => x.role === "body");
  s.scene3d = {
    ...s.scene3d,
    setPieces: [
      {
        name: "bad_terminal",
        pos: [0, 1, -1],
        parts: [{ shape: "screen", size: [0.8, 0.4, 0.04], pos: [0, 0, 0], color: "#1E2E3B", text: "TERMINAL", screenLines: ["A", "B"] }],
      },
      {
        name: "bad_alert",
        pos: [1, 1, -1],
        parts: [{ shape: "screen", size: [0.8, 0.4, 0.04], pos: [0, 0, 0], color: "#1E2E3B", text: "SYSTEM ALERT", screenLines: ["A", "B"] }],
      },
      {
        name: "good_screen",
        pos: [-1, 1, -1],
        parts: [{ shape: "screen", size: [0.8, 0.4, 0.04], pos: [0, 0, 0], color: "#1E2E3B", text: "WEALTH TAX RULE", screenLines: ["NO WEALTH TAX", "UNTOUCHED SAVINGS"] }],
      },
    ],
  };
  const warns = sceneWarnings(j).filter((w: string) => w.startsWith(`scene ${s.id}:`));
  expect(warns.some((w: string) => /bad_terminal.*jargon screen title "TERMINAL"/i.test(w))).toBe(true);
  expect(warns.some((w: string) => /bad_alert.*jargon screen title "SYSTEM ALERT"/i.test(w))).toBe(true);
  expect(warns.some((w: string) => /good_screen/i.test(w))).toBe(false);
});
