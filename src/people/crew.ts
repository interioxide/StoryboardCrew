/** Who the people of a one-take world are when 3D people play them: what the script says, and for the rest a mixed crew in work clothes of the story's time. */
import { dice } from "../../remotion/lib/people/looks.js";
import { FACE_SHAPES } from "../../remotion/lib/people/settings.js";
import { itemOf } from "../../remotion/lib/people/wardrobe/items.js";
import { dressed, labourer, placesWorn, type When } from "../../remotion/lib/people/wardrobe/missing.js";
import { placesIn } from "../../remotion/lib/people/wardrobe/places.js";
import type { WorldStyle } from "../../remotion/lib/world/types.js";
import type { CharacterSpec } from "../script/scriptJson.js";
import type { WorldSpec } from "../script/worldSchema.js";
import { extractYears, yearToEra } from "../script/era.js";

type Told = { topic: string; narration: string };
type Person = WorldSpec["things"][number];
const TODAY = 2020;
/** The year people dress for. */
export const storyYear = (w: Pick<WorldSpec, "year">, topic: string): number => w.year ?? extractYears(topic).sort((a, b) => a - b)[0] ?? TODAY;

const CLOTHES = ["headwear", "upperClothing", "lowerClothing", "footwear", "outerwear"] as const;
const BUILDS = ["average", "slim", "stocky"] as const;
const HAIR = { female: ["ponytail", "bun", "bob", "braid"], male: ["short", "side-part", "buzz"] } as const;
const BEARD = ["none", "stubble", "mustache", "none"] as const;
const from = (name: string) => itemOf(name === "hard-hat" ? "headwear" : "outerwear", name)!.from;
const mixed = (a: string, b: string, k: number) => { const n = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); return `#${[0, 1, 2].map(i => Math.round(n(a, i) * (1 - k) + n(b, i) * k).toString(16).padStart(2, "0")).join("")}`; };
/** The choice that the crew has least of so far; the person's name settles a tie. */
function least<T>(of: readonly T[], had: readonly unknown[], roll: number): T {
  const count = of.map(x => had.filter(h => h === x).length), few = Math.min(...count), open = of.filter((_, i) => count[i] === few);
  return open[Math.floor(roll * open.length)]!;
}

/** Everyone in the world, by id. The same script always gives the same crew. */
export function crewOf(world: WorldSpec, told: Told, colours: WorldStyle["worker"]["colours"]): Map<string, CharacterSpec> {
  const people = world.things.filter(t => t.kind === "person"), year = storyYear(world, told.topic), age = yearToEra(year);
  const genders = people.map(p => p.gender), builds = people.map(p => p.build), faces = people.map(p => p.appearance?.facialFeatures?.faceShape), hairs: string[] = [], beards: string[] = [];
  const bare = (p: Person): CharacterSpec => ({ id: p.id, role: "worker", expression: "neutral", action: "standing", ...(p.appearance ? { appearance: p.appearance } : {}) }) as CharacterSpec;
  const places = [...new Set([...placesIn(told.topic), ...placesIn(told.narration), ...placesWorn(people.map(bare))])];
  return new Map(people.map((p, i) => {
    const roll = dice(p.id), wear = { ...colours, ...p.wear }, own = p.appearance, f = own?.facialFeatures;
    const gender = (genders[i] ??= least(["female", "male"] as const, genders, roll("gender"))), build = (builds[i] ??= least(BUILDS, builds, roll("build"))), face = (faces[i] ??= least(FACE_SHAPES, faces, roll("face")));
    const grown = build !== "child" && p.age !== "elder", beard = f?.facialHair ?? (gender === "male" && grown ? least(BEARD, beards, roll("beard")) : undefined), hair = own?.hairStyle?.style ?? (grown && year >= 1900 ? least(HAIR[gender], hairs, roll("hair")) : undefined);
    if (beard) beards.push(beard);
    if (hair) hairs.push(hair);
    const spec = {
      ...bare(p), gender, build, ...(p.age ? { age: p.age } : i % 3 === 1 && build !== "child" ? { age: "middle" as const } : {}),
      palette: { ...(p.wear?.skin ? { skin: p.wear.skin } : {}), ...(p.wear?.hair ? { hair: p.wear.hair } : {}), ...(p.wear?.clothes ? { outfit: p.wear.clothes } : {}) },
      appearance: { ...own, facialFeatures: { ...f, faceShape: face, ...(beard ? { facialHair: beard } : {}) }, ...(hair ? { hairStyle: { ...own?.hairStyle, style: hair } } : {}) },
    } as CharacterSpec;
    const when: When = { age, places, gender, pick: roll };
    // Another trade: the script's own clothes, and what they leave out.
    if (CLOTHES.some(k => own?.[k])) return [p.id, dressed(spec, when)];
    if (year < from("hard-hat")) return [p.id, labourer(spec, year, when)];
    const vest = year >= from("safety-vest"), work: NonNullable<CharacterSpec["appearance"]> = {
      // A shirt that goes with the trousers, under a vest in the crew's colour; before there were vests the shirt has it.
      upperClothing: { style: "shirt", color: vest ? mixed(wear.trousers, wear.band, 0.45) : wear.clothes, sleeves: "full" }, lowerClothing: { style: "jeans", color: wear.trousers }, footwear: { style: "boots", color: wear.boots },
      headwear: { style: "hard-hat", color: wear.hat }, ...(vest ? { outerwear: { style: "safety-vest", color: wear.clothes, trimColor: wear.band } } : {}),
    };
    return [p.id, { ...spec, appearance: { ...spec.appearance, ...work } }];
  }));
}
