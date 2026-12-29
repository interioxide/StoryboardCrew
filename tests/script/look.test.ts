import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { main as newVideo } from "../../src/cli/new-video.js";
import { lookConsistencyErrors } from "../../src/cli/validate.js";
import { loadChannelBundle, readBriefLook } from "../../src/config/channels.js";
import { expandModelFile, realisticViewWarnings } from "../../src/script/modelChecks.js";
import { REALISTIC_VIEWS, readReadyMade, readyMadeNames } from "../../src/script/modelLibrary.js";
import { ScriptJsonSchema, type Scene } from "../../src/script/scriptJson.js";

const base = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));

describe("a video's look", () => {
  it("is optional in the script, and must be a known one", () => {
    expect(ScriptJsonSchema.parse(base).look).toBeUndefined();
    expect(ScriptJsonSchema.parse({ ...base, look: "realistic" }).look).toBe("realistic");
    expect(ScriptJsonSchema.safeParse({ ...base, look: "photo" }).success).toBe(false);
  });
  it("comes from the channel, unless --look names another", () => {
    const root = mkdtempSync(join(tmpdir(), "look-"));
    const make = (args: string[]) => { const err: string[] = []; return [newVideo(args, { root, today: "2026-12-29", log: () => {}, err: s => err.push(s) }), err.join()] as const; };
    const brief = (slug: string) => readBriefLook(readFileSync(join(root, "videos/wizzy-en", slug, "brief.md"), "utf8"));
    make(["Tides", "--channel", "wizzy-en"]);
    expect(brief("tides")).toBe(loadChannelBundle("wizzy-en").styleBible.render_flags.look);
    for (const look of ["realistic", "illustrated"]) { make([look, "--channel", "wizzy-en", "--look", look]); expect(brief(look)).toBe(look); }
    expect(make(["Bad", "--look", "photo"])).toEqual([1, expect.stringContaining("--look illustrated|realistic")]);
  });
  it("must match the brief, and may be missing only when the brief names none", () => {
    expect(lookConsistencyErrors(undefined, undefined)).toEqual([]);
    expect(lookConsistencyErrors("realistic", "realistic")).toEqual([]);
    expect(lookConsistencyErrors(undefined, "realistic").join()).toContain('missing "look": "realistic"');
    expect(lookConsistencyErrors("illustrated", "realistic").join()).toMatch(/illustrated.*realistic/);
    expect(() => readBriefLook("Look: photo")).toThrow(/not a look/);
  });
});

describe("full realistic views", () => {
  it("are named in the library by the block that shows them", () => {
    const views = Object.fromEntries(readyMadeNames().flatMap(n => { const v = readReadyMade(n).realisticView; return v ? [[n, v]] : []; }));
    expect(views).toMatchObject({ "aerial-shell": "fireworks", "gravity-dam": "section", "river-pier": "works", stratovolcano: "volcano" });
    expect(new Set(Object.values(views))).toEqual(new Set(REALISTIC_VIEWS));
  });
  it("are asked for when a scene shows the subject on the plain stage", () => {
    const read = expandModelFile({ version: 1, models: { hill: { use: "stratovolcano" }, jet: { use: "jet-turbofan" } } });
    expect(read.error).toBeUndefined();
    const at = (id: string, model: object) => ({ id, scene3d: { model } }) as unknown as Scene;
    const out = realisticViewWarnings([at("s1", { name: "hill" }), at("s2", { name: "hill", volcano: {} }), at("s3", { name: "jet" })], read);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatch(/s1.*"hill".*`volcano`/);
  });
});
