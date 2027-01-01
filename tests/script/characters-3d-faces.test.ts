import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { characterStyleErrors, characterStyleWarnings } from "../../src/cli/validate.js";
import { CharacterAppearanceSchema, CharacterSpecSchema } from "../../src/script/scriptJson.js";

const script = (character: object, characterStyle = "3d") => ({ characterStyle, look: "realistic", scenes: [{ id: "s1", characters: [character] }] });

describe("faces of 3D people in a script", () => {
  it("accepts the five new words, and refuses unknown ones by name", () => {
    expect(CharacterAppearanceSchema.safeParse({ facialFeatures: { faceShape: "heart", jaw: "strong", lips: "full", cheeks: "high", heritage: "southeast-asian" } }).success).toBe(true);
    for (const wrong of [{ faceShape: "triangle" }, { jaw: "big" }, { lips: "red" }, { cheeks: "rosy" }, { heritage: "martian" }]) {
      const r = CharacterAppearanceSchema.safeParse({ facialFeatures: wrong });
      expect(r.success).toBe(false); expect(r.error!.issues[0]!.path).toEqual(["facialFeatures", Object.keys(wrong)[0]]);
    }
  });
  it("keeps older characters valid", () => { expect(CharacterSpecSchema.safeParse({ id: "ana", role: "citizen", appearance: { facialFeatures: { skinTone: "#B78A68", eyeShape: "almond" } } }).success).toBe(true); });
  it("a named person without a gender fails and is named", () => {
    const errors = characterStyleErrors(script({ id: "ana", role: "citizen" }));
    expect(errors).toHaveLength(1); expect(errors[0]).toContain("scene s1 character ana"); expect(errors[0]).toContain('"gender"');
    expect(characterStyleErrors(script({ id: "ana", role: "citizen", gender: "female" }))).toEqual([]);
  });
  it("lets unnamed people and 2D videos go without one", () => {
    expect(characterStyleErrors(script({ role: "citizen" }))).toEqual([]);
    expect(characterStyleErrors(script({ id: "ana", role: "citizen" }, "2d"))).toEqual([]);
  });
  it("refuses a monkey's face with a way out, and warns that inkPath does nothing", () => {
    const monkey = { id: "unggoy", role: "citizen", gender: "male", appearance: { facialFeatures: { species: "monkey" } } }, inked = { id: "ana", role: "citizen", gender: "female", inkPath: { mode: "continuous" } };
    const [error] = characterStyleErrors(script(monkey)); expect(error).toContain("scene s1 character unggoy"); expect(error).toMatch(/animal.*2d/);
    expect(characterStyleErrors(script(monkey, "2d"))).toEqual([]);
    expect(characterStyleErrors(script(inked))).toEqual([]); expect(characterStyleWarnings(script(inked)).join()).toMatch(/scene s1 character ana.*inkPath has no effect/); expect(characterStyleWarnings(script(inked, "2d"))).toEqual([]);
  });
});

it("the 3D people in the docs are valid", () => {
  let found = 0;
  for (const file of ["docs/SCRIPT_SYNTAX.md", "docs/CHARACTER_BIBLE.md"]) for (const [, text] of readFileSync(file, "utf8").matchAll(/```json\n\s*(\{[\s\S]*?)```/g)) {
    if (!text!.includes('"gender"') || text!.includes('"world"')) continue;
    const json = JSON.parse(text!) as { scenes?: { characters: object[] }[] };
    for (const c of json.scenes?.flatMap(s => s.characters) ?? [json]) { found++; const r = CharacterSpecSchema.safeParse(c); expect(r.error?.issues ?? []).toEqual([]); expect(characterStyleErrors(script(c))).toEqual([]); }
  }
  expect(found).toBeGreaterThanOrEqual(3);
});
