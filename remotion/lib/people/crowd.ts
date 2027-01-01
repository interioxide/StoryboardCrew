/**
 * The people of a 3D crowd: who they are, what they wear and hold, where each stands and what each does through the scene.
 * A few people are made for a block and shared; neighbours never come from the same one, and everyone has their own colours,
 * height, place and timing. Pure: made from the script alone.
 */
import type { ActorAction, ActorExpression, CharacterSpec, CrowdSpec, SceneEra } from "../../../src/script/scriptJson.ts";
import type { Actor3dState } from "../actor3d.ts";
import { evaluateCrowdOrigin } from "../crowd3d.ts";
import { STATURE, usualHeight, type Age, type Gender } from "./figure.ts";
import type { HairKind } from "./hair.ts";
import { WAY, type Held, type HeldName } from "./held.ts";
import { dice } from "./looks.ts";
import { SCENE_PEOPLE_SCALE, type Heritage } from "./settings.ts";
import type { Placed, Track } from "./stage.ts";
import { itemOf, type Region, type Slot } from "./wardrobe/items.ts";
import { dressed } from "./wardrobe/missing.ts";

type Look = NonNullable<CharacterSpec["appearance"]>;
type Roll = (what: string) => number;
const { max, min, sin, cos, PI, floor, hypot } = Math;

/** Colours that a shared person is made with, and that each member's own take the place of. */
export const PAINT = { upper: "#ff0000", lower: "#00ff00", outer: "#0000ff" } as const;
export type Kind = {
  /** One person that several members share, without colours of their own. */
  spec: CharacterSpec; key: string; holds: Held[]; face: ActorExpression; cheer: ActorExpression;
  /** Everything that members of this kind do, so that what they use can be made beforehand. */
  does: ActorAction[];
  quiver: boolean;
  /** Holds up a placard with both hands. */
  placard: boolean;
};
export type Beat = { at: number; does: ActorAction };
export type Member = {
  kind: number; id: string;
  skin?: string | undefined; hair?: string | undefined; upper: string; lower: string; outer: string;
  track: Track; size: number; y: number;
  beats: Beat[];
  /** Second at which they begin to cheer. */
  cheers?: number | undefined;
  /** Steps on the spot, in time: beats a second. */
  marks?: number | undefined;
  /** Top of what they sit on, and whether it has to be drawn. */
  seat?: { top: number; drawn: boolean } | undefined;
};
export type Crowd = { kinds: Kind[]; members: Member[] };
export type CrowdScene = {
  era?: SceneEra | undefined; /** Parts of the world that the story names. */ places?: readonly Region[] | undefined; heritage: Heritage | "varied";
  skins?: readonly string[] | undefined; hairs?: readonly string[] | undefined;
  frames: number; fps: number;
  /** Height of a deck at a place, if there is one. */
  deck?: ((x: number, z: number) => number | undefined) | undefined;
  /** Top of a seat that stands at a place. */
  seat?: ((x: number, z: number) => number | undefined) | undefined;
  /** How many kinds of people this block may have. */
  kinds: number;
};

const FIRST: Record<SceneEra, number> = { ancient: 0, medieval: 1000, renaissance: 1500, "early-modern": 1750, vintage: 1935, modern: 2020, futuristic: 2100 };
/** Whether an item was worn then and there. */
function fits(slot: Slot, name: string, era: SceneEra, places: readonly Region[]): boolean {
  const i = itemOf(slot, name); if (!i) return false; const year = FIRST[era];
  return i.from <= year && (i.to ?? 9999) >= year && (i.regions.includes("any") || places.slice(0, 2).some(p => i.regions.includes(p)));
}
const WARS = new Set<NonNullable<CrowdSpec["behavior"]>>(["battle", "archery"]), ARMOUR = new Set(["armor-lamellar", "armor-plate", "armor-roman"]);
const of = <T>(list: readonly T[], roll: number): T => list[min(list.length - 1, floor(roll * list.length))]!;

// Cloth of each time: what could be dyed then, and what is worn now.
const TOPS: Record<"old" | "vintage" | "modern", readonly string[]> = {
  old: ["#8B5A3C", "#6B7355", "#7C4D3A", "#B39B6B", "#6E6558", "#704F5A", "#54677A", "#A88B62", "#9C8F78"],
  vintage: ["#D9CDB4", "#8C9AA4", "#A06A50", "#6A7A5C", "#C2A878", "#5C6678", "#B9B3A4", "#7E5A5E"],
  modern: ["#3F6A8A", "#D8D4C8", "#9A4A44", "#5E7A54", "#2F3A4E", "#C79A4B", "#7A6A8E", "#55585E", "#B7C4CC", "#B46A4A"],
};
const BOTTOMS = { old: ["#5A4A3A", "#4A4438", "#6B5A44", "#3F3A36", "#70614C"], vintage: ["#5E5344", "#3F4450", "#6F6450", "#4A4036"], modern: ["#34465E", "#2A2F3A", "#7A6E58", "#4A5566", "#232428"] } as const;
const clothOf = (era: SceneEra) => (era === "modern" || era === "futuristic" ? "modern" : era === "vintage" ? "vintage" : "old");
const HAIR_OF: Record<"old" | "now", Record<Gender, readonly HairKind[]>> = {
  old: { male: ["short", "short", "curly", "long", "wavy", "topknot"], female: ["bun", "braid", "long", "half-up", "bun", "side-braid"] },
  now: { male: ["short", "buzz", "side-part", "curly", "side-swept", "short", "curtains"], female: ["long", "bob", "ponytail", "wavy", "bun", "long-layered", "pixie"] },
};
/** Modern day clothes beyond the plainest, so that a street does not come in uniform. */
const STREET: Record<Gender, readonly (readonly [NonNullable<Look["upperClothing"]>["style"], NonNullable<Look["lowerClothing"]>["style"] | undefined, NonNullable<Look["footwear"]>["style"]])[]> = {
  male: [["t-shirt", "jeans", "sneakers"], ["shirt", "trousers", "shoes"], ["hoodie", "jeans", "sneakers"], ["polo-shirt", "trousers", "shoes"], ["t-shirt", "shorts", "sneakers"], ["blazer", "trousers", "shoes"]],
  female: [["blouse", "jeans", "sneakers"], ["dress", undefined, "shoes"], ["t-shirt", "jeans", "sneakers"], ["hoodie", "leggings", "sneakers"], ["blouse", "skirt", "shoes"], ["blazer", "trousers", "shoes"]],
};

/** The steel, leather and cloth of an army, for where it comes from. */
function armour(c: NonNullable<NonNullable<CrowdSpec["wardrobe"]>["clothing"]>, trim: string | undefined): Pick<Look, "upperClothing" | "lowerClothing" | "footwear"> {
  const t = trim ? { trimColor: trim } : {};
  if (c === "armor-lamellar") return { upperClothing: { style: "chinese-general-armor", color: PAINT.upper, ...t }, lowerClothing: { style: "armor-tassets", color: PAINT.lower, ...t }, footwear: { style: "boots", color: "#2A2320" } };
  if (c === "armor-roman") return { upperClothing: { style: "cuirass", color: "#A9A59A", secondaryColor: PAINT.upper, ...t }, lowerClothing: { style: "armor-tassets", color: "#6B4428", ...t }, footwear: { style: "sandals", color: "#5A3A24" } };
  return { upperClothing: { style: "cuirass", color: "#A9AFB4", ...t }, lowerClothing: { style: "armor-tassets", color: "#A9AFB4", ...t }, footwear: { style: "greaves", color: "#9BA1A6" } };
}
function clothes(spec: CrowdSpec, s: CrowdScene, g: Gender, age: Age, roll: Roll, leads: boolean): Partial<Look> {
  const w = spec.wardrobe, era = s.era ?? "modern", places = s.places ?? [], trim = w?.trimColor, now = clothOf(era), want = w?.clothing ?? (WARS.has(spec.behavior ?? "watch") ? (now === "old" && era !== "early-modern" ? "tunic" : "uniform") : "civilian");
  const plain = dressed({ role: "citizen", build: age === "child" ? "child" : undefined } as unknown as CharacterSpec, { age: era, places, gender: g, pick: roll }).appearance!;
  const paint = <T extends Partial<Look>>(a: T): T => ({ ...a, ...(a.upperClothing ? { upperClothing: { ...a.upperClothing, color: PAINT.upper } } : {}), ...(a.lowerClothing ? { lowerClothing: { ...a.lowerClothing, color: PAINT.lower } } : {}) });
  const t = trim ? { trimColor: trim } : {}, lower = plain.lowerClothing ?? { style: "trousers" as const }, foot = plain.footwear!;
  let out: Partial<Look>;
  if (ARMOUR.has(want)) out = armour(want, trim);
  else if (want === "uniform") out = { upperClothing: { style: "uniform-jacket", collar: "high", ...t, color: PAINT.upper }, lowerClothing: { style: "trousers", color: PAINT.lower }, footwear: { style: "boots", color: "#26211D" } };
  else if (want === "suit") out = { upperClothing: { style: "blazer", color: PAINT.upper, ...(g === "male" ? { tieColor: of(["#7A2A30", "#2F4468", "#5A5A60", "#6A4A2E"], roll("tie")) } : {}) }, lowerClothing: { style: "trousers", color: PAINT.lower }, footwear: { style: "shoes", color: "#221D1A" } };
  else if (want === "workwear") out = { upperClothing: { style: now === "old" ? "tunic" : "shirt", color: PAINT.upper, sleeves: "rolled" }, lowerClothing: { style: g === "female" && now !== "modern" ? "skirt" : "trousers", color: PAINT.lower }, footwear: { style: "boots", color: "#4A3322" }, ...(now === "modern" && roll("vest") < 0.5 ? { outerwear: { style: "safety-vest" as const, color: "#F26A1B" } } : fits("outerwear", "apron", era, places) && roll("apron") < 0.35 ? { outerwear: { style: "apron" as const, color: PAINT.outer } } : {}) };
  else if (want === "tunic") out = { upperClothing: { style: "tunic", sleeves: "full", ...t, color: PAINT.upper }, lowerClothing: { ...lower, color: PAINT.lower }, footwear: foot };
  else if (want === "robe") out = { upperClothing: { style: places.includes("china") ? "hanfu" : places.includes("japan") ? "kimono" : "robe", sleeves: "full", ...t, color: PAINT.upper }, footwear: foot };
  else if (now === "modern" && era === "modern" && age !== "child") {
    const [top, bottom, feet] = of(STREET[g], roll("street"));
    out = { upperClothing: { style: top, color: PAINT.upper }, ...(bottom ? { lowerClothing: { style: bottom, color: PAINT.lower } } : {}), footwear: { style: feet, color: feet === "sneakers" ? of(["#E6E4DE", "#3A3D44", "#B7B2A8"], roll("shoes")) : of(["#2A2320", "#4A3322"], roll("shoes")) } };
  } else out = paint({ upperClothing: plain.upperClothing, lowerClothing: plain.lowerClothing, footwear: foot });
  const feet = w?.footwear && w.footwear !== "auto" ? w.footwear : undefined; if (feet) out = { ...out, footwear: { style: feet, color: feet === "greaves" ? "#9BA1A6" : feet === "sandals" ? "#6B4428" : "#33281F" } };

  const army = ARMOUR.has(want) || want === "uniform", bonus = new Set(w?.accessories ?? []), cape = w?.cape ?? "auto";
  if (cape === "short" || cape === "long" || (cape === "commander-only" && leads) || (cape === "auto" && army && want !== "uniform" && leads)) out = { ...out, outerwear: { style: cape === "short" ? "shoulder-mantle" : "cape", color: w?.capeColor ?? PAINT.outer, ...t } };
  else if (bonus.has("pauldrons") || bonus.has("shoulder-pad")) { if (!out.outerwear) out = { ...out, outerwear: { style: "pauldron", color: want === "armor-lamellar" ? "#5A3A2A" : "#A0A6AA" } }; }
  else if (bonus.has("sash")) out = { ...out, outerwear: { style: "sash", color: w?.trimColor ?? "#8C2F2B" } };
  if (bonus.has("belt-plaque") && out.upperClothing) out = { ...out, upperClothing: { ...out.upperClothing, beltColor: w?.trimColor ?? "#B08D46" } };
  const extras: NonNullable<Look["accessories"]> = []; if (bonus.has("backpack")) extras.push({ style: "backpack", color: "#5A5444" });
  if (!army && now === "modern" && !extras.length && roll("bag") < 0.14 && ["watch", "stroll"].includes(spec.behavior ?? "watch") && spec.cheerAtPct === undefined) extras.push(g === "female" ? { style: "handbag", color: "#5A3A2A" } : { style: "backpack", color: "#3A4250" });
  if (extras.length) out = { ...out, accessories: extras };
  const hat = hatFor(spec, s, g, age, roll, want, leads, trim); if (hat) out = { ...out, headwear: hat };
  return out;
}
function hatFor(spec: CrowdSpec, s: CrowdScene, g: Gender, age: Age, roll: Roll, want: string, leads: boolean, trim: string | undefined): Look["headwear"] {
  const w = spec.wardrobe?.headwear ?? "auto", era = s.era ?? "modern", places = s.places ?? [], t = trim ? { trimColor: trim } : {}, old = clothOf(era) === "old";
  switch (w) {
    case "none": return undefined;
    case "helmet-chinese": return { style: "chinese-general-helmet", ...t };
    case "helmet-roman": return { style: "helmet", color: "#B08D46", ...(leads ? { crestColor: "#8C2F2B" } : {}), ...t };
    case "helmet-medieval": case "helmet-modern": return { style: "helmet", color: w === "helmet-modern" ? "#5A6048" : "#A9AFB4", ...t };
    case "conical-hat": case "turban": case "headscarf": case "hood": case "cap": case "beret": return { style: w };
    case "fedora": return { style: "wide-brim", color: of(["#4A4036", "#3A3D44", "#6B5844"], roll("hat colour")) };
  }
  if (want === "armor-lamellar") return { style: "chinese-general-helmet", ...t };
  if (want === "armor-roman") return { style: "helmet", color: "#B08D46", ...(leads ? { crestColor: "#8C2F2B" } : {}), ...t };
  if (want === "armor-plate") return { style: "helmet", color: "#A9AFB4", ...t };
  if (want === "uniform") return era === "modern" || era === "vintage" || era === "futuristic" ? { style: "helmet", color: "#5A6048" } : fits("headwear", "tricorne", era, places) ? { style: "tricorne" } : undefined;
  if (want === "workwear" && clothOf(era) === "modern") return { style: "hard-hat", color: of(["#E8B62A", "#F2F0EA", "#D9732A"], roll("hat colour")) };
  if (want === "suit" || age === "child") return undefined;
  // What people of that place wore against the sun and the cold; few do now.
  const some = roll("hat"); if (some > (old ? 0.45 : era === "vintage" ? 0.4 : 0.14)) return undefined;
  const names = (g === "female" ? ["salakot", "conical-hat", "headscarf", "hood", "wide-brim"] : ["salakot", "conical-hat", "gat", "turban", "putong", "wide-brim", "hood", "cap"]).filter(n => (n === "hood" ? era === "medieval" : n === "cap" || n === "headscarf" ? true : itemOf("headwear", n)?.regions.some(r => places.slice(0, 2).includes(r))) && fits("headwear", n, era, places) && !(n === "headscarf" && clothOf(era) === "modern"));
  return names.length ? { style: of(names, roll("which hat")) as NonNullable<Look["headwear"]>["style"] } : undefined;
}

const SWORDS: readonly (readonly [HeldName, Region])[] = [["katana", "japan"], ["kampilan", "philippines"], ["kris", "southeast-asia"]];
/** What they hold: weapons of their army, or things that people bring. */
function holding(spec: CrowdSpec, s: CrowdScene, roll: Roll, want: string): Held[] {
  const w = spec.wardrobe, era = s.era ?? "modern", places = s.places ?? [], old = clothOf(era) === "old", does = spec.behavior ?? "watch", r = roll("gear");
  const one = (name: HeldName, hand: 0 | 1 = 0, color?: string): Held => ({ name, way: WAY[name], hand, scale: 1, color });
  let gear: NonNullable<NonNullable<CrowdSpec["wardrobe"]>["gear"]> = w?.gear ?? "auto";
  if (gear === "auto") {
    const mode = spec.props ?? "auto";
    gear = mode === "signs" ? (r < 0.5 ? "sign" : "none") : mode === "flags" ? (r < 0.5 ? "flag" : "none") : mode === "phones" ? (clothOf(era) === "modern" && r < 0.55 ? "phone" : "none") : mode === "umbrellas" ? (r < 0.7 ? "umbrella" : "none") : mode === "torches" ? (r < 0.55 ? "torch" : "none")
      : mode === "none" ? "none" : does === "archery" ? "bow" : ARMOUR.has(want) || (does === "battle" && old && era !== "early-modern") ? (r < 0.6 ? "spear" : "sword") : does === "battle" || (does === "march" && want === "uniform") ? (era === "early-modern" ? "musket" : "rifle") : does === "protest" ? (r < 0.45 ? "sign" : "none") : "none";
  }
  const sword = SWORDS.find(([, place]) => places[0] === place)?.[0] ?? (era === "renaissance" && !places[0]?.includes("asia") ? "rapier" : "sword");
  const names: Partial<Record<typeof gear, HeldName>> = { spear: "spear", halberd: "halberd", sword, bow: "bow", musket: "musket", rifle: "rifle", flag: "flag", torch: "torch", sign: "sign", phone: "smartphone", umbrella: "umbrella", tool: era === "modern" ? "hammer" : places[0] === "philippines" ? "bolo" : "sickle" };
  const main = names[gear], out: Held[] = main ? [main === "bow" ? one("bow", 1) : main === "flag" ? one("flag", 0, w?.trimColor ?? spec.colors?.[0]) : main === "umbrella" ? one("umbrella", 0, of(["#2A2D34", "#7A2A30", "#2F4A6A", "#4A5A3A", "#C2B79C"], roll("umbrella"))) : main === "torch" ? { ...one("torch"), /* The other arm is the one that is raised: a flame stays upright. */ way: "upright" } : one(main)] : [];
  const both = main === "bow" || main === "musket" || main === "rifle" || main === "halberd";
  const shield = w?.shield === "auto" || (w?.shield === undefined && ARMOUR.has(want) && roll("shield") < 0.7) ? (places[0] === "philippines" ? "kalasag" : want === "armor-plate" ? "kite-shield" : "round-shield") : w?.shield === "round" ? "round-shield" : w?.shield === "kite" ? "kite-shield" : w?.shield === "scutum" ? "scutum" : w?.shield === "buckler" ? "buckler" : undefined;
  if (shield && !both) out.push(one(shield, 1, w?.shieldColor ?? PAINT.upper));
  else if (w?.accessories?.includes("lantern") && !both) out.push(one("lantern", 1));
  else if (w?.accessories?.includes("scabbard") && !both) out.push(one("scabbard", 1));
  return out;
}

const TALK: readonly ActorAction[] = ["standing", "nod", "presenting", "standing", "shrug", "nod", "standing", "thinking"];
/** What someone does, one thing after another until the end. `t` is how long the scene is in seconds. */
function doings(spec: CrowdSpec, roll: Roll, { holds, placard }: Kind, moving: boolean, t: number, era: SceneEra): Beat[] {
  const does = spec.behavior ?? "watch", main = holds[0], full = main && main.name !== "smartphone", out: Beat[] = [], has = (n: HeldName) => holds.some(h => h.name === n), gun = has("rifle") || has("musket"), shield = holds.some(h => h.way === "shield" || h.way === "strap");
  /** Different things in turn, each for a while of its own. */
  const turns = (list: readonly ActorAction[], long: readonly [number, number]) => { let at = -roll("start") * long[1], n = 0, last: ActorAction | undefined; while (at < t && n < 40) { let a = of(list, roll(`does ${n}`)); if (a === last) a = list[(list.indexOf(a) + 1) % list.length]!; if (a !== last) out.push({ at, does: a }); last = a; at += long[0] + roll(`long ${n++}`) * (long[1] - long[0]); } return out; };
  const only = (a: ActorAction) => [{ at: -roll("start") * 4, does: a }];
  if (placard && does !== "sit") return only(does === "protest" ? "protest" : "hold_sign_up");
  switch (does) {
    case "march": return only(gun || full ? "standing" : "march");
    case "stroll": return moving ? only("standing") : full ? only("standing") : turns(TALK, [1.8, 4]);
    case "panic": return moving ? only(full ? "running" : roll("wild") < 0.6 ? "run_panic" : "running") : turns(["shake_panic", "shocked", "cover_ears", "gasp", "surrender"], [1.6, 3.2]);
    case "cheer": return turns(has("flag") || has("umbrella") || has("torch") ? ["celebrate", "standing"] : ["celebrate", "clap", "celebrating", "wave", "clap"], [1.5, 3.5]);
    case "dance": return full ? only("standing") : only("dance");
    case "protest": return full ? turns(["celebrate", "standing"], [1.8, 3.4]) : turns(["celebrate", "pointing", "clap", "argue", "celebrate"], [1.4, 3]);
    case "sit": return full ? only("sit_idle") : turns(["sit_idle", "sit_talk", "sit_idle", "sit_laugh", "seated_perch"], [2.5, 5]);
    case "archery": {
      if (moving) return only("running");
      // Draw, hold, let go, take the next arrow.
      let at = -roll("start") * 2.8; while (at < t) { const hold = 1.9 + roll(`hold ${out.length}`) * 1.1; out.push({ at, does: "draw_bow" }, { at: at + hold, does: "loose_arrow" }); at += hold + 0.45; } return out;
    }
    case "battle": {
      if (moving) return only(gun ? "running" : full ? "charge" : "running");
      if (gun) return only("aim_weapon");
      if (!main) return only("dodge");
      return shield ? turns(["sword_swing", "block_shield"], [1.6, 3.2]) : only("sword_swing");
    }
    default: return full ? only("standing") : main ? turns(["scroll_phone", "take_photo", "scroll_phone"], [2.5, 5]) : turns(era === "modern" ? ["standing", "arms_crossed", "standing", "hands_on_hips", "nod", "think_chin"] : ["standing", "hands_on_hips", "standing", "arms_crossed", "nod"], [2.4, 5.5]);
  }
}
const FACES: Record<NonNullable<CrowdSpec["behavior"]>, readonly ActorExpression[]> = {
  watch: ["neutral", "neutral", "curious", "happy"], cheer: ["excited", "happy", "laughing"], dance: ["happy", "excited"], protest: ["shouting", "angry", "determined"], march: ["determined", "neutral"], sit: ["neutral", "happy", "curious"], stroll: ["neutral", "happy"], panic: ["scared", "terrified", "shocked"], battle: ["determined", "angry", "shouting"], archery: ["determined"],
};
const CHEERS: readonly ActorAction[] = ["celebrate", "celebrating", "clap"];

/** Everyone in one block of a crowd. `limit` is the most people it may have. */
export function crowdOf(spec: CrowdSpec, block: number, s: CrowdScene, limit = Infinity): Crowd {
  const rows = spec.rows ?? 3, cols = spec.cols ?? 6, count = min(max(1, rows * cols), limit), spacing = spec.spacing ?? 0.95, does = spec.behavior ?? "watch", era = s.era ?? "modern", sec = s.frames / s.fps, want = spec.wardrobe?.clothing ?? "", war = WARS.has(does) || ARMOUR.has(want), ranks = war || want === "uniform" || does === "march";
  const moving = Boolean(spec.moveTo) && hypot(spec.moveTo![0] - spec.pos[0], spec.moveTo![1] - spec.pos[1]) > 0.3, cheerAt = spec.cheerAtPct === undefined ? undefined : spec.cheerAtPct * sec;
  // Blocks that are dressed and act alike are made of the same people.
  const w = spec.wardrobe, like = JSON.stringify([war, ranks, spec.people, w && { ...w, skinTones: 0, hairColors: 0, capeColor: 0, shieldColor: 0 }, 0]);
  const many = min(count, max(3, s.kinds)), kinds: Kind[] = [];
  for (let k = 0; k < many; k++) {
    const key = `crowd ${like} kind ${k}`, roll = dice(key);
    // By turns, so that a small crowd is mixed too.
    const gender: Gender = spec.people === "women" ? "female" : spec.people === "men" ? "male" : spec.people === undefined && war ? "male" : want === "uniform" ? (k % 5 === 3 ? "female" : "male") : k % 2 ? "male" : "female";
    const age: Age = ranks && want !== "" ? of(["young", "young", "middle"], roll("age")) : war ? of(["young", "middle"], roll("age")) : k % 9 === 7 && does !== "protest" ? "child" : k % 5 === 4 ? "elder" : of(["young", "middle", "young"], roll("age"));
    const build = of(["average", "slim", "average", "stocky", "tall"] as const, (k * 0.382 + roll("build") * 0.2) % 1), leads = k === 0 && war, holds = age === "child" ? [] : holding(spec, s, roll, want || (war ? "" : "civilian"));
    const a = clothes(spec, s, gender, age, roll, leads), old = clothOf(era) === "old", face = gender === "male" && age !== "child" ? roll("beard") : 1, near = s.places?.[0], styles = HAIR_OF[old ? "old" : "now"][gender].filter(h => h !== "topknot" || near === "china" || near === "korea" || near === "japan");
    const hair: HairKind = age === "elder" && gender === "male" && roll("bald") < 0.4 ? "bald" : age === "child" && gender === "female" ? "pigtails" : (near === "china" || near === "korea") && old && gender === "male" ? "topknot" : styles[(k >> 1) % styles.length]!;
    kinds.push({
      key, holds: holds[0]?.name === "sign" ? [] : holds, placard: holds[0]?.name === "sign", quiver: Boolean(spec.wardrobe?.accessories?.includes("quiver") || (holds[0]?.name === "bow" && !spec.wardrobe?.accessories)), face: of(FACES[does], roll("face")), cheer: of(FACES.cheer, roll("cheer")), does: [],
      spec: {
        id: key, role: war || want === "uniform" ? "soldier" : "citizen", gender, build: age === "child" ? "child" : build, ...(age === "child" ? {} : { age }), expression: "neutral", action: "standing", prop: "none",
        appearance: { ...a, hairStyle: { style: hair }, facialFeatures: { ...(face < (old ? 0.42 : 0.24) ? { facialHair: of(["beard", "mustache", "stubble", "goatee"] as const, roll("which beard")) } : {}), ...(s.heritage === "varied" ? {} : { heritage: s.heritage }), ...(spec.wardrobe?.accessories?.includes("glasses") || (!war && clothOf(era) === "modern" && roll("glasses") < 0.16) ? { eyewear: "square" as const } : {}) } },
      } as unknown as CharacterSpec,
    });
  }

  const members: Member[] = [], dyes: number[] = [], tops = spec.colors?.length ? spec.colors : TOPS[clothOf(era)], same = ranks && (want === "uniform" || ARMOUR.has(want)), n = s.frames + 1, home = evaluateCrowdOrigin(spec, 0, s.frames);
  const front = spec.rotY ?? (moving ? home.rotY : spec.faction === "enemy" ? -1.3 : spec.faction === "ally" ? 1.3 : 0);
  for (let i = 0; i < count; i++) {
    const row = floor(i / cols), col = i % cols, id = `${"abcdefg"[floor(dice(`${block}/${i}`)("clock") * 7)]}rowd ${block}/${i}`, roll = dice(id), loose = (ranks ? 0.03 : 0.17) * spacing;
    // Nobody is like the person beside, before or diagonally before them.
    const beside = [i - 1, i - cols, i - cols - 1, i - cols + 1].filter(j => j >= 0 && Math.abs((j % cols) - col) <= 1), near = new Set(beside.map(j => members[j]!.kind)), worn = new Set(beside.map(j => dyes[j]!));
    let kind = floor(roll("kind") * many); for (let g = 0; g < many && near.has(kind); g++) kind = (kind + 1) % many;
    const k = kinds[kind]!, child = k.spec.build === "child", age: Age = child ? "child" : k.spec.age ?? "young", build = child ? "average" : (k.spec.build as "average") ?? "average", size = (SCENE_PEOPLE_SCALE * usualHeight(k.spec.gender!, age, build) * (0.965 + 0.07 * roll("height"))) / STATURE;
    // Seats stand in line; people who wander keep a little more apart.
    const lx = (col - (cols - 1) / 2) * spacing + (roll("x") * 2 - 1) * loose + (ranks || does === "sit" ? 0 : (row % 2) * spacing * 0.35), lz = -row * spacing * 1.15 + (does === "sit" ? 0 : (roll("z") * 2 - 1) * loose);
    const turned = does === "stroll" && !moving ? (i % 2 ? -1.15 : 1.15) * (0.7 + 0.5 * roll("turn")) : does === "dance" ? (roll("turn") * 2 - 1) * 0.9 : ranks ? 0 : (roll("turn") * 2 - 1) * (does === "sit" ? 0.06 : 0.2);
    const late = ranks || !moving ? 0 : roll("late") * (does === "panic" ? 0.09 : 0.06), drift = ranks || !moving ? 0 : (does === "panic" ? 0.22 : 0.12) * spacing, waves = 0.6 + roll("waves") * 0.8, phase = roll("phase") * 2 * PI;
    const track: Track = { x: new Float32Array(n), z: new Float32Array(n), yaw: new Float32Array(n), look: [], fx: new Array(n).fill(undefined), action: [], mode: new Array(n).fill("stand"), size };
    const beats = doings(spec, roll, k, moving, sec, era), cheers = cheerAt === undefined ? undefined : cheerAt + roll("startled") * 0.45;
    if (cheers !== undefined) { while (beats.length > 1 && beats.at(-1)!.at >= cheers) beats.pop(); if (!["cheer", "battle"].includes(does)) { let at = cheers; const list = does === "sit" ? (["sit_cheer"] as const) : k.placard ? (["protest"] as const) : k.holds.length ? (["celebrate"] as const) : CHEERS; for (let g = 0; at < sec && g < 12; g++) { const a = of(list, roll(`cheer ${g}`)); if (beats.at(-1)!.does !== a) beats.push({ at, does: a }); at += 1.6 + roll(`cheer long ${g}`) * 1.8; } } }
    for (const b of beats) if (!k.does.includes(b.does)) k.does.push(b.does);
    for (let f = 0; f < n; f++) {
      const o = evaluateCrowdOrigin(spec, max(0, f / s.frames - late) * s.frames, s.frames + 1), yaw = spec.rotY ?? (moving ? o.rotY : front), c = cos(yaw), q = sin(yaw), aside = drift * sin((f / s.fps) * waves + phase) - drift * sin(phase);
      const a = lx + aside; track.x[f] = o.x + a * c + lz * q; track.z[f] = o.z - a * q + lz * c; track.yaw[f] = yaw + turned;
      let b = 0; while (b + 1 < beats.length && f / s.fps >= beats[b + 1]!.at) b++; track.action.push(beats[b]!.does);
    }
    // Eyes go to what there is to see, and now and then to someone beside them.
    for (let f = 0; f < n; f++) {
      const t = f / s.fps + roll("glance") * 7, turn = floor(t / 3.1), away = !war && roll(`aside ${turn}`) < 0.3 && t % 3.1 < 1.5, x = track.x[f]!, z = track.z[f]!, yaw = track.yaw[f]! + (away ? (roll(`side ${turn}`) < 0.5 ? -0.8 : 0.8) : (roll(`wander ${turn}`) - 0.5) * 0.24);
      track.look.push(spec.lookAt && !away ? [spec.lookAt[0], 2, spec.lookAt[1]] : [x + sin(yaw) * 7, 2.3 + (away ? 0 : (roll(`up ${turn}`) - 0.4) * 1.2), z + cos(yaw) * 7]);
    }
    let dye = same ? 0 : floor(roll("top") * tops.length); for (let g = 0; !same && g < tops.length && worn.has(dye); g++) dye = (dye + 1) % tops.length; dyes.push(dye);
    const x = track.x[0]!, z = track.z[0]!, deck = s.deck?.(x, z), sits = does === "sit" ? s.seat?.(x, z) : undefined, base = tops[dye]!, skins = spec.wardrobe?.skinTones ?? s.skins, hairs = spec.wardrobe?.hairColors ?? s.hairs;
    members.push({
      kind, id, track, size, beats, cheers, y: deck === undefined ? spec.y ?? 0 : max(deck, spec.y ?? deck),
      skin: skins?.length ? tint(of(skins, roll("skin")), 0.94 + 0.12 * roll("tan")) : undefined, hair: hairs?.length ? tint(of(hairs, roll("hair")), 0.85 + 0.3 * roll("dye")) : undefined,
      upper: same ? base : tint(base, 0.86 + 0.26 * roll("worn")), lower: same ? tint(base, 0.72) : tint(of(BOTTOMS[clothOf(era)], roll("bottom")), 0.85 + 0.3 * roll("faded")), outer: tint(of(tops, roll("outer")), same ? 0.8 : 0.9),
      ...(does === "march" && !moving ? { marks: 0.85 } : {}), ...(does === "sit" ? { seat: sits === undefined ? { top: 0.75, drawn: true } : { top: sits, drawn: false } } : {}),
    });
  }
  return { kinds, members };
}
const tint = (c: string, by: number) => `#${[1, 3, 5].map(k => Math.round(min(255, parseInt(c.slice(k, k + 2), 16) * by)).toString(16).padStart(2, "0")).join("")}`;

/** What someone is doing at a frame, and where, in the words that a main person is drawn from. */
export function memberAt(m: Member, k: Kind, frame: number, fps: number): { state: Actor3dState; placed: Placed } {
  const t = frame / fps; let b = 0; while (b + 1 < m.beats.length && t >= m.beats[b + 1]!.at) b++;
  const now = m.beats[b]!, was = m.beats[b - 1] ?? now, f = max(0, min(m.track.x.length - 1, Math.round(frame))), x = m.track.x[f]!, z = m.track.z[f]!, yaw = m.track.yaw[f]!;
  const state = { x, y: m.y, z, moveMode: "stand", stridePhase: 0, facing: "front", expression: k.face, prevExpression: k.face, expressionBlend: 1, turn: 0, actionT: 1, actionElapsedSec: t - now.at, prevActionElapsedSec: t - was.at, action: now.does, prevAction: was.does, actionBlend: min(1, (t - now.at) / 0.3), fx: undefined } as unknown as Actor3dState;
  return { state, placed: { x, y: m.y, z, yaw, size: m.size, seat: m.seat?.top ?? 0.75 } };
}
/** How far someone's face has turned to cheering. */
export const cheering = (m: Member, t: number): number => { if (m.cheers === undefined) return 0; const k = max(0, min(1, (t - m.cheers) / 0.35)); return k * k * (3 - 2 * k); };
