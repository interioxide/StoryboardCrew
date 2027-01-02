/** Checks what people wear and hold against the item list: what existed then, what belongs there, and what only 3D people have. */
import { ITEMS, itemOf, type Item, type Region, type Slot } from "../../remotion/lib/people/wardrobe/items.js";
import { placesIn } from "../../remotion/lib/people/wardrobe/places.js";
import type { CharacterSpec, SceneEra } from "./scriptJson.js";

/** First and last year of each era, as `yearToEra` divides them. */
export const ERA_YEARS: Record<SceneEra, readonly [number, number]> = { ancient: [-3000, 499], medieval: [500, 1449], renaissance: [1450, 1699], "early-modern": [1700, 1899], vintage: [1900, 1989], modern: [1990, 2050], futuristic: [2051, 9999] };
const year = (y: number) => (y < 0 ? `${-y} BC` : `${y}`);
/** The years of an item in words. */
export const yearsOf = (i: Item): string => (i.from <= -3000 ? (i.to === undefined ? "any time" : `until ${year(i.to)}`) : i.to === undefined ? `from ${year(i.from)}` : `${year(i.from)} to ${year(i.to)}`);
const existed = (i: Item, era: SceneEra) => i.from <= ERA_YEARS[era][1] && (i.to ?? 9999) >= ERA_YEARS[era][0];
const belongs = (i: Item, places: readonly Region[]) => !places.length || i.regions.includes("any") || i.regions.some(r => places.includes(r));
const LABEL: Record<Slot, string> = { headwear: "headwear", upperClothing: "upper clothing", lowerClothing: "lower clothing", footwear: "footwear", outerwear: "outerwear", accessories: "accessory", eyewear: "eyewear", weaponOrProp: "held item", offhand: "off-hand item" };

/** Everything that one person wears or holds, by slot. */
export function wornBy(c: Pick<CharacterSpec, "appearance">): Item[] {
  const a = c.appearance, names: [Slot, string | undefined][] = [["headwear", a?.headwear?.style], ["upperClothing", a?.upperClothing?.style], ["lowerClothing", a?.lowerClothing?.style], ["footwear", a?.footwear?.style], ["outerwear", a?.outerwear?.style], ...(a?.accessories ?? []).map(x => ["accessories", x.style] as [Slot, string]), ["eyewear", a?.facialFeatures?.eyewear], ["weaponOrProp", a?.weaponOrProp?.style], ["offhand", a?.offhand?.style]];
  return names.flatMap(([slot, name]) => (name && name !== "none" ? itemOf(slot, name) ?? [] : []));
}
/** Up to three items of the same slot that fit: those of that place first, then the ones most like it. */
function instead(i: Item, era: SceneEra, places: readonly Region[]): string {
  const like = (x: Item) => (places.length && !x.regions.includes("any") ? 4 : 0) + (x.form === i.form ? 1 : 0) + (x.layer === i.layer ? 2 : 0) + (x.material === i.material ? 1 : 0);
  const fit = ITEMS.filter(x => x.slot === i.slot && x.name !== "none" && x.name !== i.name && existed(x, era) && belongs(x, places)).sort((a, b) => like(b) - like(a)).slice(0, 3);
  return fit.length ? fit.map(x => `"${x.name}"`).join(", ") : i.slot === "accessories" ? "none at all" : '"none"';
}
type Scene = { id: string; era: SceneEra | undefined; /** The video's topic and the scene's narration. */ text: string; characters: readonly CharacterSpec[] };
const who = (s: Scene, c: CharacterSpec) => `scene ${s.id}: character "${c.id ?? c.role}"`;

/** 3D people: things that were not in use in the scene's period. */
export function periodErrors(s: Scene): string[] {
  const era = s.era; if (!era) return [];
  const places = placesIn(s.text);
  return s.characters.flatMap(c => wornBy(c).filter(i => !existed(i, era)).map(i => `${who(s, c)} has ${LABEL[i.slot]} "${i.name}" (${i.what}, in use ${yearsOf(i)}) in a scene set in the "${era}" era; use ${instead(i, era, places)}`));
}
/** 3D people: things from a part of the world that the scene does not name. */
export function foreignWarnings(s: Scene): string[] {
  const places = placesIn(s.text); if (!places.length) return [];
  return s.characters.flatMap(c => wornBy(c).filter(i => !belongs(i, places) && (!s.era || existed(i, s.era))).map(i => `${who(s, c)} has ${LABEL[i.slot]} "${i.name}", which belongs to ${i.regions.join(", ")}, in a scene about ${places.join(" and ")}; keep it only if the story brings it there, or use ${instead(i, s.era ?? "modern", places)}`));
}
/** 2D people: things that only 3D people have. */
export const only3dErrors = (s: Pick<Scene, "id" | "characters">): string[] =>
  s.characters.flatMap(c => wornBy(c).filter(i => i.only3d).map(i => `${who(s as Scene, c)} has ${LABEL[i.slot]} "${i.name}", which only 3D characters have; use "${i.only3d}" or "characterStyle": "3d"`));
/** The same warnings for a whole script, for `npm run validate`. */
export const scriptForeignWarnings = (d: { topic: string; scenes: readonly { id: string; narration: string; scene3d?: { era?: SceneEra | undefined } | undefined; characters?: readonly CharacterSpec[] | undefined }[] }): string[] => d.scenes.flatMap(s => foreignWarnings({ id: s.id, era: s.scene3d?.era, text: `${d.topic} ${s.narration}`, characters: s.characters ?? [] }));

/** The table of items in `docs/SCRIPT_SYNTAX.md`. */
export function itemTable(): string {
  const field: Record<Slot, string> = { headwear: "headwear.style", upperClothing: "upperClothing.style", lowerClothing: "lowerClothing.style", footwear: "footwear.style", outerwear: "outerwear.style", accessories: "accessories[].style", eyewear: "facialFeatures.eyewear", weaponOrProp: "weaponOrProp.style", offhand: "offhand.style" };
  return ["| Field | Item | What it is | In use | Where | 2D |", "|---|---|---|---|---|---|", ...ITEMS.filter(i => i.name !== "none").map(i => `| \`${field[i.slot]}\` | \`${i.name}\` | ${i.what} | ${yearsOf(i)} | ${i.regions.includes("any") ? "anywhere" : i.regions.join(", ")} | ${i.only3d ? `no (\`${i.only3d}\`)` : "yes"} |`)].join("\n");
}
