import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkEraAndTime } from "../../src/script/era.js";
import { withCarriedState } from "../../src/script/carryOver.js";
import { peopleWarnings } from "../../src/script/peopleChecks.js";
import { CharacterSpecSchema, ScriptJsonSchema } from "../../src/script/scriptJson.js";

const full = { hairStyle: { style: "bun", color: "#2A1D18" }, upperClothing: { style: "filipiniana", color: "#E4D8BC" }, lowerClothing: { style: "skirt", color: "#6E2833" }, footwear: { style: "shoes", color: "#5A2430" }, accessories: [{ style: "rosary" }] };
const who = (id: string | undefined, more: object = {}) => ({ id, role: "citizen", gender: "female", appearance: full, ...more });
const story = (...casts: object[][]) => ({ topic: "A family in Manila in 1890", scenes: casts.map((c, i) => ({ id: `s${i + 1}`, narration: "They talk.", scene3d: { era: "early-modern" }, characters: c.map(x => CharacterSpecSchema.parse(x)) })) }) as unknown as Parameters<typeof peopleWarnings>[0];
const warn = (...casts: object[][]) => peopleWarnings(withCarriedState(story(...casts) as never), "varied");

describe("plain people", () => {
  it("passes someone with hair, clothes, shoes and a detail", () => expect(warn([who("ana")])).toEqual([]));
  it("names what is missing, once for the whole video", () => {
    const bare = who("ana", { appearance: { upperClothing: full.upperClothing } }), out = warn([bare], [bare]);
    expect(out).toHaveLength(1); expect(out[0]).toMatch(/scene s1: "ana" is too plain.*hair or headwear, lower clothing, footwear and a detail/); expect(out[0]).not.toContain("upper clothing");
  });
  it("counts a hat as hair and as a detail, and a robe as all clothes", () => {
    expect(warn([who("ana", { appearance: { headwear: { style: "turban" }, upperClothing: { style: "robe", color: "#335577" }, footwear: full.footwear } })])).toEqual([]);
    expect(warn([who("ana", { appearance: { ...full, accessories: undefined, headwear: { style: "none" } } })]).join()).toMatch(/give them a detail that shows who they are/);
  });
  it("passes over extras without an id and dark outlines", () => {
    expect(warn([who(undefined, { appearance: undefined }), who("x", { appearance: { silhouette: true } })])).toEqual([]);
  });
});

describe("people who look alike", () => {
  it("names both, once", () => {
    const out = warn([who("ana"), who("bea")], [who("ana"), who("bea")]);
    expect(out).toHaveLength(1); expect(out[0]).toMatch(/scene s1: "ana" and "bea" look alike/);
  });
  it("sees two shades of one colour as the same", () => {
    expect(warn([who("ana"), who("bea", { appearance: { ...full, upperClothing: { style: "filipiniana", color: "#E0D5BA" } } })]).join()).toMatch(/look alike/);
  });
  it.each([["gender", { gender: "male" }], ["age", { age: "elder" }], ["hair", { appearance: { ...full, hairStyle: { style: "bob", color: "#2A1D18" } } }], ["headwear", { appearance: { ...full, headwear: { style: "salakot" } } }], ["clothing colours", { appearance: { ...full, lowerClothing: { style: "skirt", color: "#2F5A78" } } }]])("is satisfied by another %s", (_, more) => {
    expect(warn([who("ana"), who("bea", more)])).toEqual([]);
  });
  it("accepts a shared uniform, but not two different ones", () => {
    expect(warn([who("ana", { uniform: "choir" }), who("bea", { uniform: "choir" })])).toEqual([]);
    expect(warn([who("ana", { uniform: "choir" }), who("bea", { uniform: "guards" })]).join()).toMatch(/look alike/);
  });
});

describe("the same person in a later scene", () => {
  const red = { ...full, upperClothing: { style: "filipiniana", color: "#B03A3A" } };
  it("must look the same", () => {
    expect(warn([who("ana")], [who("ana", { appearance: { ...red, hairStyle: { style: "bob", color: "#2A1D18" } } })])).toEqual([expect.stringMatching(/scene s2: "ana" looks different from scene s1 \(hair and upper clothing\)/)]);
    expect(warn([who("ana")], [who("ana", { age: "elder" })]).join()).toMatch(/\((age|.*age.*)\)/);
  });
  it("is compared with the scene they were last in", () => expect(warn([who("ana")], [], [who("ana", { appearance: red })]).join()).toMatch(/scene s3: "ana" looks different from scene s1/));
  it("notices clothes that a later scene leaves out", () => expect(warn([who("ana", { appearance: red })], [who("ana", { appearance: undefined })]).join()).toMatch(/looks different from scene s1 \(.*upper clothing/));
  it("may change for a reason, and is then compared with the new look", () => {
    const later = who("ana", { appearance: red, newLook: "dressed for the wedding" });
    expect(warn([who("ana")], [later], [who("ana", { appearance: red })])).toEqual([]);
    expect(warn([who("ana")], [later], [who("ana")]).join()).toMatch(/scene s3: "ana" looks different from scene s2/);
  });
  it("keeps the look with `continues`", () => expect(warn([who("ana")], [who("ana", { appearance: undefined, continues: true })])).toEqual([]));
  it("may hold something else", () => expect(warn([who("ana")], [who("ana", { prop: "document" })])).toEqual([]));
});

it("finds the hat that one person of the sample video takes off", () => {
  const s = ScriptJsonSchema.parse(JSON.parse(readFileSync("tests/fixtures/people-3d/script.json", "utf8")));
  expect(peopleWarnings(withCarriedState(s as never), "varied").filter(w => !w.includes("too plain"))).toEqual([expect.stringMatching(/scene home: "ben" looks different from scene road \(headwear\)/)]);
});

it("lets 3D people wear what the item table says was in use, whatever the older 2D list thinks", () => {
  const s = JSON.parse(readFileSync("tests/fixtures/people-3d/script.json", "utf8")); s.scenes[0].characters[1].appearance.upperClothing = { style: "blazer", color: "#33343A" };
  const wrong = (style: string) => checkEraAndTime(ScriptJsonSchema.parse({ ...s, characterStyle: style }) as never).filter(e => e.includes("blazer"));
  expect(wrong("3d")).toEqual([]); expect(wrong("2d")).toHaveLength(1);
});
