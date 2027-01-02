/** Clothes for people whose script names none, or only some: what was worn then and there. Sources: `docs/HISTORICAL_ATTIRE_GUIDE.md`. Pure. */
import type { CharacterSpec } from "../../../../src/script/scriptJson.js";
import { itemOf, type Region, type Slot } from "./items.ts";
import type { Age } from "./pieces.ts";

type Look = NonNullable<CharacterSpec["appearance"]>;
type Set4 = Pick<Look, "upperClothing" | "lowerClothing" | "footwear" | "headwear" | "outerwear" | "accessories">;
export type When = { age?: Age | undefined; /** Parts of the world that the story or the others in the scene name, nearest first. */ places?: readonly Region[] | undefined; gender: "female" | "male"; /** A number from 0 to 1 for a choice that stays the same for one person. */ pick: (what: string) => number };
type Upper = NonNullable<Look["upperClothing"]>["style"]; type Lower = NonNullable<Look["lowerClothing"]>["style"]; type Foot = NonNullable<Look["footwear"]>["style"];
type Basic = readonly [Upper, string, Lower | undefined, string, Foot, string, Partial<NonNullable<Look["upperClothing"]>>?];

/** [man, woman] for each time; the first place that has an entry wins, else `any`. */
const WORN: Record<Age, Partial<Record<Region, readonly [Basic, Basic]>>> = {
  ancient: {
    any: [["tunic", "#A98E63", "trousers", "#5E4B38", "shoes", "#4A3322"], ["dress", "#9A6B4E", undefined, "", "shoes", "#4A3322", { sleeves: "full" }]],
    mediterranean: [["tunic", "#E6DAC0", undefined, "", "sandals", "#6B4428"], ["dress", "#DCC9A6", undefined, "", "sandals", "#6B4428", { sleeves: "short", beltColor: "#8C5A3A" }]],
    china: [["hanfu", "#5E6E5A", undefined, "", "shoes", "#26221F"], ["hanfu", "#A6584C", undefined, "", "shoes", "#3A2A26"]], philippines: [["tunic", "#8A3A30", "bahag", "#7A2A26", "barefoot", "#8A5A3A", { sleeves: "sleeveless" }], ["tunic", "#A3573C", "sarong", "#5A2E38", "barefoot", "#8A5A3A"]],
    "south-asia": [["tunic", "#EDE2CC", "sarong", "#F0E7D2", "sandals", "#6B4428"], ["tunic", "#B4492F", "sarong", "#C97B2E", "sandals", "#6B4428"]], americas: [["tunic", "#D8C29A", "bahag", "#A3432F", "sandals", "#8A6A44", { sleeves: "sleeveless" }], ["tunic", "#E6D6B4", "skirt", "#A3432F", "sandals", "#8A6A44"]], africa: [["robe", "#E6D9BE", undefined, "", "sandals", "#6B4428"], ["dress", "#B8632E", undefined, "", "sandals", "#6B4428"]], oceania: [["tunic", "#8C6B45", "sarong", "#B89A6A", "barefoot", "#8A5A3A", { sleeves: "sleeveless" }], ["tunic", "#9C7B50", "sarong", "#A3432F", "barefoot", "#8A5A3A", { sleeves: "sleeveless" }]],
  },
  medieval: {
    any: [["tunic", "#6E7B4E", "trousers", "#5A4633", "shoes", "#3F2A1C", { sleeves: "full" }], ["dress", "#7E4A4A", undefined, "", "shoes", "#3F2A1C", { sleeves: "full", beltColor: "#4A2F1E" }]],
    china: [["hanfu", "#4F6478", undefined, "", "shoes", "#26221F"], ["hanfu", "#B5695E", undefined, "", "shoes", "#3A2A26"]], japan: [["kimono", "#4B5568", "hakama", "#2F333C", "waraji", "#C9A95F"], ["kimono", "#A4505A", undefined, "", "waraji", "#C9A95F"]], korea: [["robe", "#E9E4D6", undefined, "", "shoes", "#26221F", { collar: "y-wrap" }], ["robe", "#9C5A78", undefined, "", "shoes", "#E6DFD0", { collar: "y-wrap" }]],
    mongolia: [["robe", "#3F5A78", undefined, "", "boots", "#4A2F1E", { collar: "y-wrap", beltColor: "#C98A2E" }], ["robe", "#8A3A4A", undefined, "", "boots", "#4A2F1E", { collar: "y-wrap", beltColor: "#3F7A6A" }]], "middle-east": [["robe", "#D9CBB0", "trousers", "#8A7A60", "shoes", "#5A3A24"], ["robe", "#6A4A6E", undefined, "", "shoes", "#5A3A24"]],
    philippines: [["tunic", "#8A3A30", "bahag", "#7A2A26", "barefoot", "#8A5A3A", { sleeves: "sleeveless" }], ["tunic", "#A3573C", "sarong", "#5A2E38", "barefoot", "#8A5A3A"]], "southeast-asia": [["tunic", "#7A4A30", "sarong", "#4A3A5A", "barefoot", "#8A5A3A"], ["tunic", "#A3634A", "sarong", "#3F5A5A", "barefoot", "#8A5A3A"]],
  },
  renaissance: {
    any: [["doublet", "#5A3A3A", "breeches", "#3F3430", "shoes", "#2F2119"], ["dress", "#6A3A4A", undefined, "", "shoes", "#2F2119", { sleeves: "full", collar: "high" }]],
    philippines: [["baro", "#D8C6A0", "trousers", "#5A4A3A", "barefoot", "#8A5A3A"], ["baro", "#E6D9BC", "sarong", "#7A2E3A", "barefoot", "#8A5A3A"]],
  },
  "early-modern": {
    any: [["coat", "#4A5568", "breeches", "#8A7A5E", "shoes", "#26201C"], ["dress", "#4F6A7A", undefined, "", "shoes", "#26201C", { sleeves: "full", collar: "high" }]],
    philippines: [["baro", "#CFC3A8", "trousers", "#46505E", "shoes", "#4A2F1E"], ["filipiniana", "#E4D8BC", "skirt", "#6E2833", "shoes", "#5A2430"]],
    americas: [["shirt", "#E6DCC6", "trousers", "#5A4633", "boots", "#3F2A1C"], ["dress", "#7A5A4A", undefined, "", "shoes", "#26201C", { sleeves: "full", collar: "high" }]],
  },
  vintage: {
    any: [["shirt", "#E9E2D2", "trousers", "#5E5344", "shoes", "#3A2618"], ["dress", "#5F7F94", undefined, "", "shoes", "#3A2618", { sleeves: "short", collar: "lapel", beltColor: "#33414C" }]],
    philippines: [["shirt", "#E9E2D2", "trousers", "#6A5D49", "shoes", "#3A2618", { sleeves: "short" }], ["dress", "#B5694E", undefined, "", "shoes", "#3A2618", { sleeves: "short", collar: "lapel" }]],
  },
  modern: { any: [["polo-shirt", "#3F6A8A", "jeans", "#34465E", "sneakers", "#E6E4DE"], ["blouse", "#C98A7A", "jeans", "#3A4C66", "sneakers", "#E6E4DE"]] },
  futuristic: { any: [["uniform-jacket", "#5A6672", "trousers", "#2F363E", "combat-boots", "#26292D", { collar: "high" }], ["uniform-jacket", "#7A8894", "trousers", "#2F363E", "combat-boots", "#26292D", { collar: "high" }]] },
};
/** East Asian and other dress of one time was worn long after it, and the same neighbours share it. */
const BEFORE: Partial<Record<Age, Age>> = { renaissance: "medieval", "early-modern": "medieval", medieval: "ancient" };
/** Second and third colours for tops, so that a group does not come in uniform. */
const MORE: Partial<Record<Age, readonly string[]>> = { ancient: ["#9C7B55", "#B8A27A", "#8A5A44"], medieval: ["#7A5A3C", "#56677A", "#8A4438"], renaissance: ["#3F4A3C", "#6A4A2E", "#3A3F54"], "early-modern": ["#5E4A3A", "#3F5048", "#6A3F3A"], vintage: ["#C9D2D6", "#D9C7A0", "#A9B89C"], modern: ["#7A8C5E", "#D9D4C7", "#9A4A44", "#54708A"] };

/** What people are dressed in by their work, in the present day. */
const WORK: Partial<Record<CharacterSpec["role"], readonly [Basic, Basic]>> = {
  executive: [["blazer", "#2C3A52", "trousers", "#2C3A52", "shoes", "#26201C", { tieColor: "#7A2A30" }], ["blazer", "#33415A", "trousers", "#33415A", "shoes", "#26201C"]], leader: [["blazer", "#2B2D36", "trousers", "#2B2D36", "shoes", "#1E1B1A", { tieColor: "#3A4A7A" }], ["blazer", "#4A3A52", "trousers", "#3A3040", "shoes", "#1E1B1A"]],
  scientist: [["lab-coat", "#F2F2EE", "trousers", "#4A5060", "shoes", "#2A2422"], ["lab-coat", "#F2F2EE", "trousers", "#4A5060", "shoes", "#2A2422"]], soldier: [["uniform-jacket", "#5E6B4A", "trousers", "#5E6B4A", "combat-boots", "#2E2A22", { collar: "high" }], ["uniform-jacket", "#5E6B4A", "trousers", "#5E6B4A", "combat-boots", "#2E2A22", { collar: "high" }]],
  worker: [["shirt", "#5B7A9A", "jeans", "#3A4A60", "boots", "#6A4A2E", { sleeves: "rolled" }], ["shirt", "#5B7A9A", "jeans", "#3A4A60", "boots", "#6A4A2E", { sleeves: "rolled" }]], founder: [["t-shirt", "#33373F", "jeans", "#3A4A60", "sneakers", "#E6E4DE"], ["blouse", "#E6E0D4", "jeans", "#33415A", "sneakers", "#E6E4DE"]],
};
/** [man, woman] at work with their hands in Western dress, before hard hats and safety vests. */
const LABOUR: readonly [Set4, Set4] = [
  { upperClothing: { style: "shirt", color: "#D9CCB0", sleeves: "rolled" }, lowerClothing: { style: "trousers", color: "#57483A" }, footwear: { style: "boots", color: "#3F2A1C" }, headwear: { style: "wide-brim", color: "#6B5844" } },
  { upperClothing: { style: "shirt", color: "#CFC6B4", sleeves: "rolled" }, lowerClothing: { style: "skirt", color: "#5A5348" }, footwear: { style: "boots", color: "#3F2A1C" }, outerwear: { style: "apron", color: "#B9AC92" }, headwear: { style: "headscarf", color: "#8A6A56" } },
];
const LABOUR_TOPS = ["#D9CCB0", "#8E9AA0", "#A58B68", "#7C8468"] as const;
/** Work clothes of a year from 1700 until hard hats, where Western dress was worn; elsewhere the clothes of that place. */
export function labourer(spec: CharacterSpec, year: number, w: When): CharacterSpec {
  const near = w.places?.[0];
  if (year < 1700 || (near && !["europe", "americas", "mediterranean"].includes(near))) return dressed(spec, w);
  const set = LABOUR[w.gender === "female" ? 1 : 0], hat = year >= 1860 && w.gender === "male" && w.pick("work cap") < 0.5 ? { style: "cap" as const, color: "#4F463C" } : set.headwear!;
  return { ...spec, appearance: { ...spec.appearance, ...set, headwear: hat, upperClothing: { ...set.upperClothing!, color: spec.palette?.outfit ?? LABOUR_TOPS[Math.floor(w.pick("clothes") * LABOUR_TOPS.length)]! } } };
}
/** The older one-word costumes. */
const COSTUME: Partial<Record<NonNullable<CharacterSpec["costume"]>, (c: string | undefined) => Set4>> = {
  tunic: c => ({ upperClothing: { style: "tunic", color: c ?? "#A98E63" } }), toga: c => ({ upperClothing: { style: "toga", color: c ?? "#EFE8D8", trimColor: "#7A2A3A" }, footwear: { style: "sandals", color: "#6B4428" } }),
  suit: c => ({ upperClothing: { style: "blazer", color: c ?? "#2C3A52", tieColor: "#7A2A30" }, lowerClothing: { style: "trousers", color: c ?? "#2C3A52" }, footwear: { style: "shoes", color: "#26201C" } }), labcoat: () => ({ upperClothing: { style: "lab-coat", color: "#F2F2EE" }, lowerClothing: { style: "trousers", color: "#4A5060" }, footwear: { style: "shoes", color: "#2A2422" } }),
  armor: c => ({ upperClothing: { style: "cuirass", color: c ?? "#A9AFB4" }, lowerClothing: { style: "armor-tassets", color: c ?? "#A9AFB4" }, footwear: { style: "greaves", color: c ?? "#A9AFB4" } }), uniform: c => ({ upperClothing: { style: "uniform-jacket", color: c ?? "#4B644A", collar: "high" }, lowerClothing: { style: "trousers", color: c ?? "#4B644A" }, footwear: { style: "boots", color: "#2A211C" } }),
  helmet: () => ({ headwear: { style: "helmet" } }), crown: () => ({ headwear: { style: "crown" } }), explorer_hat: () => ({ headwear: { style: "wide-brim", color: "#A3845A" }, upperClothing: { style: "shirt", color: "#C9B68E", sleeves: "rolled" }, lowerClothing: { style: "trousers", color: "#8A7650" }, footwear: { style: "boots", color: "#5A3A24" } }),
  pap_white: () => ({ upperClothing: { style: "uniform-jacket", color: "#EEF0F2", trimColor: "#1F2A44", collar: "high" }, lowerClothing: { style: "trousers", color: "#E2E8F0" }, footwear: { style: "shoes", color: "#17171A" }, headwear: { style: "police-cap", color: "#EEF0F2" } }), colonial_police: () => ({ upperClothing: { style: "uniform-jacket", color: "#B9A57A", collar: "high" }, lowerClothing: { style: "trousers", color: "#B9A57A" }, footwear: { style: "boots", color: "#3A2618" }, headwear: { style: "police-cap", color: "#A8946A" } }),
  trench: c => ({ upperClothing: { style: "coat", color: c ?? "#B59A6C", beltColor: "#6A5234" }, lowerClothing: { style: "trousers", color: "#3A3A40" }, footwear: { style: "shoes", color: "#26201C" } }), barong: c => ({ upperClothing: { style: "baro", color: c ?? "#EFE6D0", trimColor: "#C9B88E" }, lowerClothing: { style: "trousers", color: "#1F2024" }, footwear: { style: "shoes", color: "#17171A" } }),
  papal_vestments: () => ({ upperClothing: { style: "robe", color: "#F5EFE0", trimColor: "#E6B84C" }, outerwear: { style: "shoulder-mantle", color: "#B3262E", trimColor: "#E6B84C" }, footwear: { style: "shoes", color: "#9E1B24" }, headwear: { style: "mitre" }, accessories: [{ style: "medallion" }] }), clergy_robe: c => ({ upperClothing: { style: "robe", color: c ?? "#2B2623", collar: "mandarin", sleeves: "full" }, footwear: { style: "shoes", color: "#1E1B1A" }, accessories: [{ style: "rosary" }] }),
  royal_robe: c => ({ upperClothing: { style: "robe", color: c ?? "#6A1F3A", trimColor: "#D9A93C" }, outerwear: { style: "cape", color: "#8C1F2B", trimColor: "#F0E8D8" }, footwear: { style: "shoes", color: "#5C2A18" }, headwear: { style: "crown" } }),
};
/** Tops that reach the legs and need nothing below. */
export const WHOLE = new Set<string>(["kimono", "hanfu", "robe", "toga", "dress", "spacesuit", "exo-suit"]);
const HAT: Partial<Record<NonNullable<CharacterSpec["hair"]>, NonNullable<Look["headwear"]>["style"]>> = { cap: "cap", crown: "crown", helmet: "helmet", mitre: "mitre", papal_tiara: "mitre" };

/** Places that the clothes of some people belong to. */
export function placesWorn(cast: readonly CharacterSpec[]): Region[] {
  const count = new Map<Region, number>();
  for (const c of cast) for (const slot of ["headwear", "upperClothing", "lowerClothing", "footwear"] as const satisfies readonly Slot[]) { const r = c.appearance?.[slot] && itemOf(slot, c.appearance[slot]!.style)?.regions; if (r && r[0] !== "any") for (const k of r) count.set(k, (count.get(k) ?? 0) + 1 / r.length); }
  return [...count].sort((a, b) => b[1] - a[1]).map(([r]) => r);
}
function basicFor(w: When, role: CharacterSpec["role"]): Basic {
  const age = w.age ?? "modern", i = w.gender === "female" ? 1 : 0, job = age === "modern" ? WORK[role]?.[i] : undefined; if (job) return job;
  for (const r of w.places ?? []) for (let a: Age | undefined = age; a; a = BEFORE[a]) { const b = WORN[a][r]?.[i]; if (b && allowed(b, age)) return b; }
  return WORN[age].any![i];
}
/** No clothes of one time in another: everything in the set was still in use. */
const FIRST: Record<Age, number> = { ancient: -3000, medieval: 500, renaissance: 1400, "early-modern": 1650, vintage: 1900, modern: 1970, futuristic: 2030 };
const allowed = (b: Basic, age: Age) => [itemOf("upperClothing", b[0]), b[2] && itemOf("lowerClothing", b[2]), itemOf("footwear", b[4])].every(i => !i || (i.to ?? 9999) >= FIRST[age]);

/** The same person, with every slot that must not be empty filled. What the script says always stays. */
export function dressed(spec: CharacterSpec, w: When): CharacterSpec {
  const a = spec.appearance ?? {}, own = spec.costume && spec.costume !== "none" ? COSTUME[spec.costume]?.(spec.palette?.outfit) ?? {} : {}, got: Set4 = { ...own, ...Object.fromEntries((["upperClothing", "lowerClothing", "footwear", "headwear", "outerwear", "accessories"] as const).filter(k => a[k] !== undefined).map(k => [k, a[k]])) };
  const b = basicFor(w, spec.role), child = spec.build === "child" && (w.age ?? "modern") === "modern", hue = MORE[w.age ?? "modern"], roll = Math.floor(w.pick("clothes") * ((hue?.length ?? 0) + 1)), colour = spec.palette?.outfit ?? (b[6]?.tieColor || b[0] === "lab-coat" || b[0] === "uniform-jacket" || !roll ? b[1] : hue![roll - 1]!);
  const upper = got.upperClothing ?? (child ? { style: "t-shirt" as const, color: spec.palette?.outfit ?? ["#C8553D", "#3F7A8C", "#D9A441", "#6A8C4F"][Math.floor(w.pick("clothes") * 4)]! } : { style: b[0], ...b[6], color: colour }), whole = WHOLE.has(upper.style);
  // Trousers that go with a top of the script's own: the plainest of that time and place.
  const lower = got.lowerClothing ?? (whole ? undefined : child ? { style: w.gender === "female" && w.pick("skirt") < 0.5 ? "skirt" as const : "shorts" as const, color: "#3F4C60" } : b[2] ? { style: b[2], color: b[3] } : upper.style === "tunic" && w.places?.[0] === "mediterranean" ? undefined : { style: w.gender === "female" && (w.age ?? "modern") !== "modern" ? "skirt" as const : "trousers" as const, color: "#5A4A3A" });
  const hat = got.headwear ?? (spec.hair && HAT[spec.hair] ? { style: HAT[spec.hair]! } : undefined);
  return { ...spec, appearance: { ...a, ...got, upperClothing: upper, ...(lower ? { lowerClothing: lower } : {}), footwear: got.footwear ?? (child && upper.style === "t-shirt" ? { style: "sneakers", color: "#E6E4DE" } : { style: b[4], color: b[5] }), ...(hat ? { headwear: hat } : {}) } };
}
