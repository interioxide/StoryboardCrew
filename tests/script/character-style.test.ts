import { mkdtempSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { main as newVideo } from "../../src/cli/new-video.js";
import { changingPlaceErrors, characterStyleErrors } from "../../src/cli/validate.js";
import { loadChannelBundle, readBriefCharacters } from "../../src/config/channels.js";
import { loadStyleBible } from "../../src/config/styleBible.js";
import { StyleBibleSchema } from "../../src/config/styleBibleTypes.js";
import { buildPlan } from "../../src/render/plan.js";
import { ScriptJsonSchema } from "../../src/script/scriptJson.js";
import { DEFAULT_PEOPLE_3D } from "../../remotion/lib/people/settings.js";
import { peopleOf } from "../../remotion/lib/styleBible.js";

const base = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));

describe("a video's character style", () => {
  it("is optional in the script, like a character's gender, and must be a known one", () => {
    expect(ScriptJsonSchema.parse(base).characterStyle).toBeUndefined();
    expect(ScriptJsonSchema.parse({ ...base, characterStyle: "3d" }).characterStyle).toBe("3d");
    expect(ScriptJsonSchema.safeParse({ ...base, characterStyle: "clay" }).success).toBe(false);
    const people = JSON.parse(readFileSync("tests/fixtures/people-2d/script.json", "utf8"));
    people.scenes[0].characters[0].gender = "female";
    expect(ScriptJsonSchema.parse(people).scenes[0]!.characters![0]!.gender).toBe("female");
    people.scenes[0].characters[0].gender = "robot";
    expect(ScriptJsonSchema.safeParse(people).success).toBe(false);
  });
  it("is documented with an example that validates", () => {
    const example = JSON.parse(readFileSync("docs/SCRIPT_SYNTAX.md", "utf8").match(/\{ "look": "realistic", "characterStyle": "3d".*\}/)![0]);
    const scenes = structuredClone(base.scenes); scenes[0].characters = example.scenes[0].characters;
    const made = ScriptJsonSchema.parse({ ...base, look: example.look, characterStyle: example.characterStyle, scenes });
    expect([made.characterStyle, made.scenes[0]!.characters![0]!.gender]).toEqual(["3d", "female"]);
  });
  it("reaches the plan, and a missing one draws 2D people", () => {
    const ch = loadChannelBundle("wizzy-en");
    const plan = (more: object) => { const s = ScriptJsonSchema.parse({ ...base, ...more }); return buildPlan({ ...s, ending: "payoff" } as Parameters<typeof buildPlan>[0], ch.channel.style, s.scenes.map(x => ({ id: x.id, audioSeconds: 3, words: [] })), null, {}); };
    expect(plan({})).not.toHaveProperty("characterStyle");
    expect(peopleOf(plan({ look: "realistic" }))).toEqual({});
    expect(peopleOf(plan({ look: "realistic", characterStyle: "2d" }))).toEqual({});
    expect(peopleOf(plan({ look: "realistic", characterStyle: "3d" })).people).toEqual(DEFAULT_PEOPLE_3D);
  });
  it("must match the brief, needs the realistic look, and rules out photo heads", () => {
    expect(characterStyleErrors({}, undefined)).toEqual([]);
    expect(characterStyleErrors({ characterStyle: "3d", look: "realistic" }, "3d")).toEqual([]);
    expect(characterStyleErrors({}, "3d").join()).toContain('missing "characterStyle": "3d"');
    expect(characterStyleErrors({ characterStyle: "2d" }, "3d").join()).toMatch(/"2d".*3d/);
    expect(characterStyleErrors({ characterStyle: "3d", look: "illustrated" }).join()).toMatch(/need the realistic look/);
    const scenes = [{ id: "s2", characters: [{ id: "rizal", appearance: { photoHead: { src: "refs/rizal.png" } } }] }];
    expect(characterStyleErrors({ characterStyle: "3d", look: "realistic", scenes }).join()).toMatch(/scene s2 character rizal.*photo head/);
    expect(characterStyleErrors({ characterStyle: "2d", look: "realistic", scenes })).toEqual([]);
    expect(() => readBriefCharacters("Characters: clay")).toThrow(/not a character style/);
    expect(readBriefCharacters("Look: realistic")).toBeUndefined();
  });
});

describe("new-video --characters", () => {
  const root = mkdtempSync(join(tmpdir(), "characters-"));
  const make = (topic: string, ...args: string[]) => {
    const err: string[] = [], code = newVideo([topic, ...args, "--channel", "wizzy-en"], { root, today: "2027-01-01", log: () => {}, err: s => err.push(s) });
    const brief = join(root, "videos/wizzy-en", topic.toLowerCase(), "brief.md");
    return { code, err: err.join(), brief: existsSync(brief) ? readFileSync(brief, "utf8") : undefined, style: existsSync(brief) ? readBriefCharacters(readFileSync(brief, "utf8")) : undefined };
  };
  it("records the channel's default, or what is named", () => {
    expect(make("Plain").style).toBe(loadChannelBundle("wizzy-en").styleBible.render_flags.characters);
    expect(make("Solid", "--characters", "3d").style).toBe("3d");
    expect(make("Flat", "--characters=2d").style).toBe("2d");
    expect(make("Clay", "--characters", "clay")).toMatchObject({ code: 1, brief: undefined });
  });
  it("records 3D for a one-take and 2D in the illustrated look", () => {
    expect(make("Dam", "--camera", "one-take").style).toBe("3d");
    expect(make("Drawn", "--look", "illustrated").style).toBe("2d");
    expect(make("Mixed", "--look", "illustrated", "--characters", "3d")).toMatchObject({ code: 1, brief: undefined, err: expect.stringContaining("realistic look") });
  });
  it("records 2D with photo heads alone, and refuses them with 3D without making a folder", () => {
    const heads = make("Rizal", "--photo-heads");
    expect(heads.style).toBe("2d");
    expect(heads.brief).toContain("PhotoHeads: on");
    expect(make("Luna", "--photo-heads", "--characters", "3d")).toMatchObject({ code: 1, brief: undefined, err: expect.stringContaining("photo heads") });
  });
  it("takes 2D people in a one-take, with or without photo heads", () => {
    for (const camera of ["one-take", "one-take-cuts"]) {
      const flat = make(`Flat ${camera}`.replace(/ /g, "-"), "--camera", camera, "--characters", "2d");
      expect(flat).toMatchObject({ code: 0, style: "2d" });
      expect(flat.brief).toContain(`Camera: ${camera}`);
      expect(flat.brief).not.toContain("PhotoHeads");
      for (const more of [[], ["--characters", "2d"]]) {
        const heads = make(`Heads-${camera}-${more.length}`, "--camera", camera, "--photo-heads", ...more);
        expect(heads).toMatchObject({ code: 0, style: "2d" });
        expect(heads.brief).toContain("PhotoHeads: on");
      }
      expect(make(`Solid-${camera}`, "--camera", camera, "--photo-heads", "--characters", "3d")).toMatchObject({ code: 1, brief: undefined });
    }
  });
});

describe("a place that changes", () => {
  const brief = (...lines: string[]) => ["# Brief", "", ...lines].join("\n");
  it("has no 2D people in the realistic look, and no photo heads in any look", () => {
    expect(changingPlaceErrors(brief("Look: realistic", "Characters: 2d", "Shot: world")).join()).toMatch(/Characters: 2d.*Characters: 3d/);
    expect(changingPlaceErrors(brief("Look: realistic", "Characters: 2d", "Shot: world", "PhotoHeads: on"))).toHaveLength(2);
    expect(changingPlaceErrors(brief("Look: illustrated", "Characters: 2d", "Shot: world", "PhotoHeads: on"))).toEqual([expect.stringContaining("PhotoHeads: on")]);
  });
  it("leaves every other brief alone", () => {
    for (const lines of [["Look: realistic", "Characters: 3d", "Shot: world"], ["Look: realistic", "Shot: world"], ["Look: illustrated", "Characters: 2d", "Shot: world"], ["Look: realistic", "Characters: 2d", "PhotoHeads: on", "Shot: places"], ["Look: realistic", "Characters: 2d", "Camera: one-take"]])
      expect(changingPlaceErrors(brief(...lines)), lines.join()).toEqual([]);
    expect(changingPlaceErrors(undefined)).toEqual([]);
  });
});

describe("people_3d in the style bible", () => {
  const raw = loadStyleBible("channels/wizzy-en/style_bible.yaml", true);
  const load = (more: object) => { const p = join(mkdtempSync(join(tmpdir(), "sb-")), "b.yaml"); writeFileSync(p, JSON.stringify({ ...raw, ...more })); return loadStyleBible(p, true); };
  it("fills in what a channel leaves out", () => {
    expect(load({ people_3d: undefined }).people_3d).toEqual(DEFAULT_PEOPLE_3D);
    expect(load({ people_3d: { expression_strength: 0.8 } }).people_3d).toEqual({ ...DEFAULT_PEOPLE_3D, expression_strength: 0.8 });
    const bible = structuredClone(raw) as { render_flags: { characters?: string } };
    delete bible.render_flags.characters;
    expect(StyleBibleSchema.parse(bible).render_flags.characters).toBe("3d");
  });
  it("names a wrong value", () => {
    expect(() => load({ people_3d: { expression_strength: 9 } })).toThrow(/people_3d.*expression_strength/s);
    expect(() => load({ render_flags: { ...raw.render_flags, characters: "clay" } })).toThrow(/render_flags.*characters/s);
  });
});
