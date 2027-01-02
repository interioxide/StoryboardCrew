import { describe, expect, it } from "vitest";
import { ITEMS, itemOf, REGIONS, SLOTS, type Slot } from "../../remotion/lib/people/wardrobe/items.js";
import { readFileSync } from "node:fs";
import { armsFor, BOTH, heldBy, heldIn, WAY, type HeldName } from "../../remotion/lib/people/held.js";
import { MADE } from "../../remotion/lib/people/wardrobe/dress.js";
import { dressed } from "../../remotion/lib/people/wardrobe/missing.js";
import { dressCast } from "../../src/people/dressCast.js";
import { dice } from "../../remotion/lib/people/looks.js";
import { foreignWarnings, itemTable, only3dErrors, periodErrors } from "../../src/script/wardrobeRules.js";
import type { CharacterSpec, SceneEra } from "../../src/script/scriptJson.js";
import { CharacterAccessorySchema, CharacterAppearanceSchema } from "../../src/script/scriptJson.js";

type Styled = { unwrap: () => { shape: { style: { options: string[] } } } };
const a = CharacterAppearanceSchema.shape as unknown as Record<string, Styled> & { facialFeatures: { unwrap: () => { shape: { eyewear: { unwrap: () => { options: string[] } } } } } };
/** Every name that a script accepts, by slot. */
const named = (slot: Slot): string[] => (slot === "accessories" ? [...CharacterAccessorySchema.shape.style.options] : slot === "eyewear" ? a.facialFeatures.unwrap().shape.eyewear.unwrap().options : a[slot]!.unwrap().shape.style.options);
const missing = (items: typeof ITEMS) => SLOTS.flatMap(slot => named(slot).filter(n => !(slot === "headwear" && n === "none") && !items.some(i => i.slot === slot && i.name === n)).map(n => `${slot} ${n}`));

describe("the item list", () => {
  it("has every name that a script accepts, and no other", () => {
    expect(missing(ITEMS)).toEqual([]);
    for (const i of ITEMS) expect(named(i.slot), `${i.slot} ${i.name}`).toContain(i.name);
    expect(new Set(ITEMS.map(i => `${i.slot}/${i.name}`)).size).toBe(ITEMS.length);
  });
  it("names whatever is taken away", () => expect(missing(ITEMS.filter(i => i.name !== "toga"))).toEqual(["upperClothing toga"]));
  it("gives each item words, years and places that make sense", () => {
    for (const i of ITEMS) { expect(i.what.length, i.name).toBeGreaterThan(2); expect(i.to ?? 9999, i.name).toBeGreaterThan(i.from); expect(i.regions.length).toBeGreaterThan(0); for (const r of i.regions) expect(REGIONS).toContain(r); if (i.slot === "headwear") expect(i.hair, i.name).toBeDefined(); }
  });
  it("points every 3D-only item to one that 2D people have", () => { for (const i of ITEMS) if (i.only3d) expect(itemOf(i.slot, i.only3d)?.only3d, i.name).toBeUndefined(), expect(itemOf(i.slot, i.only3d), i.name).toBeDefined(); });
});

describe("every item", () => {
  it("has a form of its own", () => {
    for (const slot of ["upperClothing", "lowerClothing", "footwear", "outerwear", "accessories"] as const) expect([...MADE[slot]].sort(), slot).toEqual(ITEMS.filter(i => i.slot === slot).map(i => i.name).sort());
    for (const slot of ["weaponOrProp", "offhand"] as const) for (const n of named(slot)) if (n !== "none") expect(WAY, n).toHaveProperty(n); // `Held.ts` has a maker for each of these, or it does not compile.
  });
});

describe("what hands hold", () => {
  const who = (appearance: object, more: object = {}) => ({ id: "ana", role: "citizen", gender: "female", appearance, ...more }) as unknown as CharacterSpec;
  it("goes in the hand that the script names, the other thing in the other", () => {
    expect(heldBy(who({ weaponOrProp: { style: "spear" }, offhand: { style: "kalasag" }, weaponHand: "left" })).map(h => [h.name, h.hand])).toEqual([["spear", 1], ["kalasag", 0]]);
    expect(heldBy(who({}, { prop: "briefcase" })).map(h => h.name)).toEqual(["briefcase"]);
    expect(heldBy(who({ weaponOrProp: { style: "none" } }))).toEqual([]);
  });
  it("leaves no hand over for a second thing when it needs both", () => {
    for (const [n, way] of Object.entries(WAY)) expect(!!armsFor({ name: n as HeldName, way }, 0.3).other, n).toBe(BOTH.has(way));
    expect(heldBy(who({ weaponOrProp: { style: "violin" }, offhand: { style: "torch" } }))).toHaveLength(1);
  });
  it("makes way for what an action brings to that hand", () => {
    const [h] = heldBy(who({ weaponOrProp: { style: "book" } }));
    expect(heldIn(h!, "standing", false, [], "standing")).toEqual({ there: 1, own: 1 }); expect(heldIn(h!, "sleeping", false, [], "resting").there).toBe(0);
    expect(heldIn(h!, "work_tool", false, [{ kind: "hammer", by: "hand" }], "gesture").there).toBe(0);
  });
});

describe("people without clothes in the script", () => {
  const bare = (more: object = {}) => ({ id: "x", role: "citizen", ...more }) as unknown as CharacterSpec, eras: SceneEra[] = ["ancient", "medieval", "renaissance", "early-modern", "vintage", "modern", "futuristic"];
  it("are dressed in every slot, for every time, place and gender, in things of that time", () => {
    for (const age of eras) for (const place of REGIONS) for (const gender of ["female", "male"] as const) for (const build of ["average", "child"] as const) {
      const c = dressed(bare({ build }), { age, places: place === "any" ? [] : [place], gender, pick: dice("x") }), a = c.appearance!, name = `${age} ${place} ${gender} ${build}`;
      expect(a.upperClothing, name).toBeDefined(); expect(a.footwear, name).toBeDefined();
      if (!a.lowerClothing) expect(["kimono", "hanfu", "robe", "toga", "dress", "tunic"], name).toContain(a.upperClothing!.style);
      expect(periodErrors({ id: "s", era: age, text: "", characters: [c] }), name).toEqual([]);
    }
  });
  it("keep whatever the script does give", () => {
    for (const part of [{ upperClothing: { style: "toga" } }, { lowerClothing: { style: "sarong" } }, { footwear: { style: "barefoot" } }, { headwear: { style: "salakot" } }, { outerwear: { style: "cape" } }]) expect(dressed(bare({ appearance: part }), { age: "renaissance", places: ["philippines"], gender: "male", pick: dice("x") }).appearance).toMatchObject(part);
  });
  it("wear the same in every scene of one time, and change with the time", () => {
    const cast = [bare()], [a, b, c] = dressCast([cast, cast, cast], [{ era: "renaissance", narration: "In Tondo." }, { era: "renaissance", narration: "The next day." }, { era: "modern", narration: "Today." }], "A story", "varied").map(x => x[0]!.appearance);
    expect(a).toEqual(b); expect(a!.upperClothing!.style).toBe("baro"); expect(itemOf("upperClothing", c!.upperClothing!.style)!.from).toBeGreaterThan(1800);
  });
});

describe("periods and places", () => {
  const scene = (era: SceneEra, text: string, ...appearance: object[]) => ({ id: "s1", era, text, characters: appearance.map((a, i) => ({ id: `p${i}`, role: "citizen", appearance: a }) as unknown as CharacterSpec) });
  it("rejects a thing of another time, names it, and suggests what fits", () => {
    const [e, ...rest] = periodErrors(scene("renaissance", "Lapulapu in the Philippines", { upperClothing: { style: "t-shirt" } })); expect(rest).toEqual([]);
    expect(e).toContain('"t-shirt"'); expect(e).toContain("from 1913"); expect(e).toContain('"renaissance"'); expect(e).toMatch(/use .*"baro"/);
    expect(periodErrors(scene("modern", "", { upperClothing: { style: "toga" } }))[0]).toContain("700 BC to 500");
  });
  it("warns about a foreign thing without rejecting it", () => {
    const s = scene("renaissance", "Samurai of Japan", { headwear: { style: "salakot" } }); expect(periodErrors(s)).toEqual([]); expect(foreignWarnings(s)).toHaveLength(1); expect(foreignWarnings(s)[0]).toContain("philippines");
    expect(foreignWarnings({ ...s, text: "A quiet day" })).toEqual([]);
  });
  it("accepts both peoples where two meet", () => { const s = scene("renaissance", "Spanish soldiers land in the Philippines", { headwear: { style: "morion" }, upperClothing: { style: "doublet" } }, { headwear: { style: "putong" }, lowerClothing: { style: "bahag" } }); expect([...periodErrors(s), ...foreignWarnings(s)]).toEqual([]); });
  it("holds each scene to its own time", () => { const jeans = { lowerClothing: { style: "jeans" } }; expect(periodErrors(scene("modern", "", jeans))).toEqual([]); expect(periodErrors(scene("medieval", "", jeans))).toHaveLength(1); });
  it("keeps 3D-only things out of 2D videos, and names the nearest", () => {
    for (const i of ITEMS.filter(x => x.only3d)) { const e = only3dErrors({ id: "s1", characters: scene("modern", "", i.slot === "accessories" ? { accessories: [{ style: i.name }] } : { [i.slot]: { style: i.name } }).characters }); expect(e, i.name).toHaveLength(1); expect(e[0]).toContain(`"${i.only3d}"`); }
  });
  it("has its table in the docs", () => expect(readFileSync("docs/SCRIPT_SYNTAX.md", "utf8"), "run: npm run item-table").toContain(itemTable()));
});
