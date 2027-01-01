/** What a character in a script looks like in 3D. */
import type { CharacterSpec } from "../../../src/script/scriptJson.js";
import type { HairKind } from "../../lib/people/hair.ts";
import { dice, faceFor } from "../../lib/people/looks.ts";
import type { Heritage } from "../../lib/people/settings.ts";
import type { Region } from "../../lib/people/wardrobe/items.ts";
import { dressed } from "../../lib/people/wardrobe/missing.ts";
import type { Age } from "../../lib/people/wardrobe/pieces.ts";
import type { PersonLook } from "./PersonFigure.ts";

/** The older one-word hairstyles. Crowns, caps and helmets among them are headwear, over short hair. */
const OLDER: Partial<Record<NonNullable<CharacterSpec["hair"]>, HairKind>> = { slick: "slick", spiky: "spiky", long: "long", bob: "bob", bald: "bald", tonsure: "tonsure" };

export function lookOf(spec: CharacterSpec, key: string, place: Heritage | "varied", when: { age?: Age | undefined; places?: readonly Region[] | undefined; /** Shirts are tucked in, for work. */ tucked?: boolean } = {}): PersonLook {
  const face = faceFor(spec, key, place), woman = face.figure.gender === "female", a = (spec.appearance?.upperClothing && spec.appearance.footwear ? spec : dressed(spec, { ...when, gender: face.figure.gender, pick: dice(key) })).appearance, f = a?.facialFeatures;
  return {
    figure: face.figure, skin: face.skin, lips: face.lips, iris: face.iris, brows: face.brows, browShape: face.browShape, lashes: face.lashes, lines: face.lines,
    hair: { kind: a?.hairStyle?.style ?? (spec.hair && OLDER[spec.hair]) ?? (woman ? "bun" : "short"), colour: face.hairColour, grey: face.grey, length: a?.hairStyle?.length },
    beard: f?.facialHair ?? spec.facialHair ?? "none", beardColour: f?.facialHairColor,
    eyewear: f?.eyewear ?? spec.eyewear, silhouette: a?.silhouette,
    ink: a?.tattoos?.flatMap(t => (t.placement === "both-arms" ? (["left-arm", "right-arm"] as const) : [t.placement]).map(place => ({ place, style: t.style, colour: t.color, opacity: t.opacity }))),
    wear: { headwear: a?.headwear, upperClothing: a?.upperClothing, lowerClothing: a?.lowerClothing, footwear: a?.footwear, outerwear: a?.outerwear, accessories: a?.accessories, customAccents: a?.customAccents, age: when.age, ...(when.tucked ? { tucked: true } : {}) },
  };
}
