import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parseScriptMd, type ParsedScript } from "../../src/script/scriptMd.js";
import { checkScriptMd, checkScriptJson, isQuestion, checkHookText, countWords, parseBriefDuration } from "../../src/script/checks.js";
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
test("unknown template fails", () => has(jsonErrs(j => { j.scenes[1].template = "spinning-globe"; }), /spinning-globe/));
test("unknown pose fails", () => has(jsonErrs(j => { j.scenes[1].pose = "dancing"; }), /dancing/));
test("missing #shorts hashtag fails", () => has(jsonErrs(j => { j.metadata.hashtags = ["#history", "#london", "#fire"]; }), /#shorts/));
test("too many hashtags fails", () => has(jsonErrs(j => { j.metadata.hashtags.push("#a", "#b", "#c"); }), /hashtags/));
test("long title fails", () => has(jsonErrs(j => { j.metadata.title = "x".repeat(71); }), /title/));
test("long thumbnail text fails (>5 words)", () => has(jsonErrs(j => { j.metadata.thumbnailText = "one two three four five six"; }), /thumbnail.*limit 5/i));
test("thumbnail text repeating title verbatim fails", () => {
  has(jsonErrs(j => { j.metadata.title = "Four Days Burning"; j.metadata.thumbnailText = "Four days burning"; }), /repeat metadata\.title/i);
});
test("description without Sources fails", () => has(jsonErrs(j => { j.metadata.description = "No list."; }), /Sources:/));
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

// --- illustration SVG validation
const VALID_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1200"><g id="layer-main"><rect width="100" height="100"/></g></svg>`;
const jsonErrsWithAssets = (mut: (j: any) => void, assets: Record<string, string>) => {
  const j = okJson(), md = approvedMd();
  mut(j);
  return checkScriptJson(j, { channel, templates, scriptMd: md, researchMd, readAsset: rel => assets[rel] ?? null });
};

test("valid illustration SVG passes validation", () => {
  expect(jsonErrsWithAssets(j => { j.scenes[1].illustration = { file: "assets/s2.svg", alt: "London map" }; }, { "assets/s2.svg": VALID_SVG })).toEqual([]);
});
test("invalid illustration path is reported", () => {
  has(jsonErrsWithAssets(j => { j.scenes[1].illustration = { file: "../evil.svg", alt: "bad" }; }, {}), /^illustration \(scene s2\): /);
});
test("missing illustration file is reported", () => {
  has(jsonErrsWithAssets(j => { j.scenes[1].illustration = { file: "assets/s2.svg", alt: "missing" }; }, {}), /^illustration \(scene s2\): missing file assets\/s2\.svg/);
});
test("unsafe illustration SVG is reported", () => {
  has(
    jsonErrsWithAssets(j => { j.scenes[1].illustration = { file: "assets/s2.svg", alt: "unsafe" }; }, { "assets/s2.svg": `<svg viewBox="0 0 10 10"><script>alert(1)</script></svg>` }),
    /^illustration \(scene s2\): .*script/i,
  );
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

test("illustration actors pass when matching char-N SVG groups exist", () => {
  const riggedSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920"><g id="layer-main"><g id="char-1-body"><g id="char-1-head"><g id="char-1-eyes"/></g><g id="char-1-arm-l"/><g id="char-1-arm-r"/></g></g></svg>`;
  expect(
    jsonErrsWithAssets(
      j => {
        j.scenes[1].illustration = {
          file: "assets/s2.svg",
          alt: "Rigged scene",
          actors: [{ id: "char-1", action: "haul_pull", facing: "right" }],
        };
      },
      { "assets/s2.svg": riggedSvg },
    ),
  ).toEqual([]);
});

test("missing rigged SVG groups for declared illustration actor fails validation", () => {
  has(
    jsonErrsWithAssets(
      j => {
        j.scenes[1].illustration = {
          file: "assets/s2.svg",
          alt: "Unrigged scene",
          actors: [{ id: "char-1", action: "type_tap" }],
        };
      },
      { "assets/s2.svg": VALID_SVG },
    ),
    /missing rigged SVG groups for actor "char-1"/i,
  );
});

test("duplicate illustration actor IDs in a scene are reported", () => {
  has(
    jsonErrs(j => {
      j.scenes[1].illustration = {
        file: "assets/s2.svg",
        alt: "Duplicate actors",
        actors: [
          { id: "char-1", action: "cheer_pump" },
          { id: "char-1", action: "hype_stride" },
        ],
      };
    }),
    /duplicate illustration actor id "char-1"/i,
  );
});

test("orphaned actor arm outside char-N-body fails validation", () => {
  const orphanSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920"><g id="layer-main"><g id="char-1-body"><g id="char-1-head"/></g><g id="char-1-arm-r"/></g></svg>`;
  has(
    jsonErrsWithAssets(
      j => {
        j.scenes[1].illustration = {
          file: "assets/s2.svg",
          alt: "Orphan arm",
          actors: [{ id: "char-1", action: "polish_scrub" }],
        };
      },
      { "assets/s2.svg": orphanSvg },
    ),
    /"char-1-arm-r" must be nested inside "char-1-body"/i,
  );
});

test("invalid data-pivot format fails validation", () => {
  const badPivotSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920"><g id="layer-main"><g id="char-1-body"><g id="char-1-arm-l" data-pivot="center top"/></g></g></svg>`;
  has(
    jsonErrsWithAssets(
      j => {
        j.scenes[1].illustration = {
          file: "assets/s2.svg",
          alt: "Bad pivot",
          actors: [{ id: "char-1", action: "work_point" }],
        };
      },
      { "assets/s2.svg": badPivotSvg },
    ),
    /invalid data-pivot/i,
  );
});

test("custom targetDurationSeconds scales narration and word limits cleanly", () => {
  expect(parseBriefDuration("# Brief\n\nTopic: Test\nDuration: 180s\n")).toBe(180);
  expect(parseBriefDuration("# Brief\n\nTopic: Test\n")).toBeUndefined();
  const md = approvedMd();
  md.beats = [{ ...md.beats[0], text: Array(250).fill("word").join(" ") }];
  md.checks = { hookSeconds: 2.5, narrationSeconds: 115, words: countWords([md.hook, ...md.beats.map(b => b.text), md.outro ?? ""]) };
  // Recompute hash via valid check on 180s target (should NOT complain about 150-word or 58s default limits)
  const errs = checkScriptMd(md, { channel, researchMd, targetDurationSeconds: 180 });
  expect(errs.filter(e => /words; limit|narration is .* s; limit/i.test(e))).toEqual([]);
});

test("a declared actor whose hand floats off its arm fails validation (joint check)", () => {
  const S = 'stroke="#1D1D1F" stroke-width="7"';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920"><g id="layer-main"><g id="char-1-body">
    <g id="char-1-arm-l" data-pivot="420 730"><path d="M430 720 L380 740 L340 900 L360 980 L390 975 L400 900 L440 790 Z" fill="#EEE" ${S}/><circle cx="250" cy="1060" r="30" fill="#C88" ${S}/></g>
    <g id="char-1-arm-r" data-pivot="660 730"><path d="M650 720 L700 740 L740 900 L720 980 L690 975 L680 900 L640 790 Z" fill="#EEE" ${S}/></g>
    <g id="char-1-torso"><path d="M420 700 L660 700 L680 1100 L400 1100 Z" fill="#EEE" ${S}/></g>
    <g id="char-1-head" data-pivot="540 700"><rect x="515" y="640" width="50" height="80" fill="#C88" ${S}/><circle cx="540" cy="560" r="90" fill="#C88" ${S}/><g id="char-1-eyes"/></g>
  </g></g></svg>`;
  has(
    jsonErrsWithAssets(
      j => {
        j.scenes[1].illustration = { file: "assets/s2.svg", alt: "Detached hand", actors: [{ id: "char-1", action: "type_tap" }] };
      },
      { "assets/s2.svg": svg },
    ),
    /illustration \(scene s2\): char-1-arm-l has 1 detached piece/,
  );
});

// --- 16:9 rules
const WIDE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080"><g id="layer-main"><rect width="100" height="100"/></g></svg>`;
const TALL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920"><g id="layer-main"><rect width="100" height="100"/></g></svg>`;
const wideErrs = (mut: (j: any) => void, assets: Record<string, string> = {}) => {
  const j = okJson(), md = approvedMd();
  j.format = "landscape-16x9";
  j.targetDurationSeconds = 120;
  mut(j);
  return checkScriptJson(j, { channel, templates, scriptMd: md, researchMd, readAsset: rel => assets[rel] ?? null });
};
const withIllus = (j: any) => { j.scenes[1].illustration = { file: "assets/s2.svg", alt: "map" }; };
test("16:9 illustration viewBox must be 0 0 1920 1080", () => {
  has(wideErrs(withIllus, { "assets/s2.svg": TALL_SVG }), /viewBox must be "0 0 1920 1080" for a 16:9 video/);
  expect(wideErrs(withIllus, { "assets/s2.svg": WIDE_SVG }).filter(e => /viewBox/.test(e))).toEqual([]);
});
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
  const j = okJson(), md = approvedMd();
  withIllus(j);
  const errs = checkScriptJson(j, { channel, templates, scriptMd: md, researchMd, readAsset: () => TALL_SVG });
  expect(errs.filter(m => /16:9/.test(m))).toEqual([]);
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
