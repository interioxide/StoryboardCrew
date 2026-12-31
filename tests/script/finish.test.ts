import { StyleBibleSchema } from "../../src/config/styleBibleTypes.js";
import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { main as newVideo } from "../../src/cli/new-video.js";
import { finishConsistencyErrors } from "../../src/cli/validate.js";
import { loadChannelBundle, readBriefFinish } from "../../src/config/channels.js";
import { loadStyleBible } from "../../src/config/styleBible.js";
import { ScriptJsonSchema } from "../../src/script/scriptJson.js";
import { DEFAULT_STYLE_BIBLE, finishOf } from "../../remotion/lib/styleBible.js";

const base = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));

describe("a video's finish", () => {
  it("is cinematic for every channel, and for a new one whose style bible does not say", () => {
    for (const id of ["kahit-ano-tl", "wizzy-en"]) expect(loadChannelBundle(id).styleBible.render_flags.finish, id).toBe("cinematic");
    const bible = structuredClone(loadChannelBundle("wizzy-en").styleBible) as { render_flags?: { finish?: string } };
    delete bible.render_flags!.finish;
    expect(StyleBibleSchema.parse(bible).render_flags.finish).toBe("cinematic");
    delete bible.render_flags;
    expect(StyleBibleSchema.parse(bible).render_flags.finish).toBe("cinematic");
  });
  it("is optional in the script, and must be a known one", () => {
    expect(ScriptJsonSchema.parse(base).finish).toBeUndefined();
    expect(ScriptJsonSchema.parse({ ...base, finish: "cinematic" }).finish).toBe("cinematic");
    expect(ScriptJsonSchema.safeParse({ ...base, finish: "glossy" }).success).toBe(false);
  });
  it("comes from the channel for realistic videos, unless --finish names another", () => {
    const root = mkdtempSync(join(tmpdir(), "finish-"));
    const make = (args: string[]) => { const err: string[] = []; return [newVideo([...args, "--channel", "wizzy-en"], { root, today: "2026-12-31", log: () => {}, err: s => err.push(s) }), err.join()] as const; };
    const brief = (slug: string) => readBriefFinish(readFileSync(join(root, "videos/wizzy-en", slug, "brief.md"), "utf8"));
    make(["Tides", "--look", "realistic"]);
    expect(brief("tides")).toBe(loadChannelBundle("wizzy-en").styleBible.render_flags.finish);
    for (const finish of ["cinematic", "standard"]) { make([finish, "--look", "realistic", "--finish", finish]); expect(brief(finish)).toBe(finish); }
    make(["Drawn", "--look", "illustrated"]);
    expect(brief("drawn")).toBeUndefined();
    expect(make(["Bad", "--finish", "glossy"])).toEqual([1, expect.stringContaining("--finish cinematic|standard")]);
    expect(make(["Mixed", "--look", "illustrated", "--finish", "cinematic"])).toEqual([1, expect.stringContaining("realistic look")]);
  });
  it("must match the brief, and needs the realistic look", () => {
    expect(finishConsistencyErrors(undefined, "realistic", undefined)).toEqual([]);
    expect(finishConsistencyErrors("cinematic", "realistic", "cinematic")).toEqual([]);
    expect(finishConsistencyErrors(undefined, "realistic", "cinematic").join()).toContain('missing "finish": "cinematic"');
    expect(finishConsistencyErrors("standard", "realistic", "cinematic").join()).toMatch(/standard.*cinematic/);
    expect(finishConsistencyErrors("cinematic", undefined).join()).toMatch(/needs "look": "realistic"/);
    expect(() => readBriefFinish("Finish: glossy")).toThrow(/not a finish/);
  });
  it("is standard for the drawing unless the video says otherwise", () => {
    expect(finishOf({ look: "realistic" })).toEqual({});
    expect(finishOf({ look: "illustrated", finish: "cinematic" })).toEqual({});
    expect(finishOf({ look: "realistic", finish: "cinematic" }).finish).toEqual(DEFAULT_STYLE_BIBLE.finish_3d);
    const off = { ...DEFAULT_STYLE_BIBLE, render_flags: { ...DEFAULT_STYLE_BIBLE.render_flags, bloom: false } };
    expect(finishOf({ look: "realistic", finish: "cinematic", styleBible: off }).finish!.glow_strength).toBe(0);
  });
});

describe("finish_3d in the style bible", () => {
  const raw = loadStyleBible("channels/wizzy-en/style_bible.yaml", true);
  const load = (finish_3d: unknown) => {
    const p = join(mkdtempSync(join(tmpdir(), "sb-")), "b.yaml");
    writeFileSync(p, JSON.stringify({ ...raw, finish_3d }));
    return loadStyleBible(p, true);
  };
  it("fills in whatever a channel leaves out", () => {
    expect(load(undefined).finish_3d).toEqual(DEFAULT_STYLE_BIBLE.finish_3d);
    const own = load({ glow_strength: 0.2, grades: { night: { contrast: 0.1 } } }).finish_3d;
    expect(own.glow_strength).toBe(0.2);
    expect(own.grades.night).toEqual({ ...DEFAULT_STYLE_BIBLE.finish_3d.grades.night, contrast: 0.1 });
  });
  it("names a wrong value", () => {
    expect(() => load({ glow_strength: 9 })).toThrow(/finish_3d.*glow_strength/s);
    expect(() => load({ grades: { sunset: { shadows: "blue" } } })).toThrow(/sunset.*shadows/s);
    expect(() => load({ grades: { dawn: {} } })).toThrow(/dawn/);
  });
});
