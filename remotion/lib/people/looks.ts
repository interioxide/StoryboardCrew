/** From a script's words about a person to a body, a face and its colours. What nobody wrote is chosen from the person's name, so it is varied and always the same. Pure. */
import type { CharacterSpec } from "../../../src/script/scriptJson.ts";
import { usualHeight, type Age, type Build, type Figure, type Gender } from "./figure.ts";
import type { BrowShape } from "./hair.ts";
import { FACE_SHAPES, HERITAGES, type Heritage } from "./settings.ts";

/** Even numbers from 0 to 1, from a name. */
export function dice(name: string): (what: string) => number {
  return what => {
    let h = 2166136261;
    for (const c of `${name}/${what}`) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
    h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

/** Natural tones of each region, light to dark. A script's own tone always goes first. */
const TONES: Record<Heritage, readonly [string, string]> = {
  "southeast-asian": ["#D0A27C", "#7E5338"], "east-asian": ["#E3BF9F", "#B5835C"], "south-asian": ["#C69468", "#603C27"], european: ["#EBC8B0", "#C2906C"],
  "middle-eastern": ["#DBB08C", "#97694A"], african: ["#8F5E41", "#3D251A"], american: ["#C48F69", "#80523A"], pacific: ["#A87450", "#633F2B"],
};
const EYES: Record<Heritage, readonly string[]> = {
  "southeast-asian": ["#3A2113", "#4A2A16"], "east-asian": ["#35200F", "#4A2A16"], "south-asian": ["#3A2113", "#54321A"], european: ["#5B7C99", "#6B5A33", "#5A3A1E", "#66806A"],
  "middle-eastern": ["#4A2A16", "#6B4A24"], african: ["#2E1A10", "#3A2113"], american: ["#3A2113", "#4A2A16"], pacific: ["#35200F", "#3A2113"],
};
const HAIR: Record<Heritage, readonly string[]> = {
  "southeast-asian": ["#17110E", "#1F1511"], "east-asian": ["#14100E", "#1C1411"], "south-asian": ["#15100D", "#1E1410"], european: ["#5A3E28", "#2F2018", "#8B6A43", "#3F2A1C"],
  "middle-eastern": ["#1C1410", "#2B1D15"], african: ["#120E0C", "#1A1310"], american: ["#14100E", "#1A1310"], pacific: ["#17110E", "#211611"],
};
const mix = (a: string, b: string, t: number) => { const n = (h: string, k: number) => parseInt(h.slice(1 + k * 2, 3 + k * 2), 16); return `#${[0, 1, 2].map(k => Math.round(n(a, k) + (n(b, k) - n(a, k)) * t).toString(16).padStart(2, "0")).join("")}`; };

/** What each word adds to a face. */
const JAW = { soft: { "chin/chin-width": -0.35, "chin/chin-bones": -0.7, "chin/chin-prominent": -0.3 }, strong: { "chin/chin-width": 0.65, "chin/chin-bones": 0.8, "chin/chin-prominent": 0.35, "chin/chin-height": 0.2 }, narrow: { "chin/chin-width": -0.85, "chin/chin-bones": -0.35 } };
const LIP = { thin: { "mouth/mouth-lowerlip-volume": -0.75, "mouth/mouth-upperlip-volume": -0.75 }, medium: {}, full: { "mouth/mouth-lowerlip-volume": 0.7, "mouth/mouth-upperlip-volume": 0.75 } };
const CHEEK = { hollow: { "cheek/cheek-volume": -0.85, "cheek/cheek-inner": -0.6, "head/head-fat": -0.4 }, full: { "cheek/cheek-volume": 0.8, "head/head-fat": 0.35 }, high: { "cheek/cheek-bones": 0.9 } };
const NOSE = {
  straight: { "nose/nose-hump": -0.15, "nose/nose-greek": 0.3 }, button: { "nose/nose-scale-vert": -0.6, "nose/nose-point": 0.7, "nose/nose-curve": -0.4, "nose/nose-volume": 0.15 },
  aquiline: { "nose/nose-hump": 0.95, "nose/nose-point": -0.45, "nose/nose-scale-depth": 0.5, "nose/nose-scale-horiz": -0.25 }, broad: { "nose/nose-scale-horiz": 0.5, "nose/nose-nostrils-width": 0.5, "nose/nose-width3": 0.4, "nose/nose-volume": -0.2 },
};
const EYE = {
  round: { "eyes/eye-height2": 0.55, "eyes/eye-scale": 0.7 }, almond: { "eyes/eye-corner2": 0.5, "eyes/eye-height2": -0.1, "eyes/eye-scale": 0.45 },
  hooded: { "eyes/eye-eyefold": -0.8, "eyes/eye-height2": -0.3, "eyes/eye-scale": 0.35 }, wide: { "eyes/eye-scale": 1, "eyes/eye-height2": 0.45, "eyes/eye-trans": 0.35 },
};
/** How thick they are, and where they sit. */
const BROW = { normal: [0.75, {}], thick: [1.25, {}], arched: [0.65, { "eyebrows/eyebrows-angle": -0.3, "eyebrows/eyebrows-trans": 0.4 }], stern: [1, { "eyebrows/eyebrows-angle": 0.6, "eyebrows/eyebrows-trans": -0.5 }] } as const;

export type Face = { figure: Figure; skin: string; lips: string; iris: string; hairColour: string; grey: number; lines: number; brows: number; browShape?: BrowShape | undefined; lashes: number };

/** Where people who do not say come from: as most of those who do, else the channel's setting. */
export function placeOf(cast: readonly CharacterSpec[], channel: Heritage | "varied"): Heritage | "varied" {
  const said = new Map<Heritage, Set<string>>();
  cast.forEach((c, i) => { const h = c.appearance?.facialFeatures?.heritage; if (h) (said.get(h) ?? said.set(h, new Set()).get(h)!).add(c.id ?? String(i)); });
  return [...said].sort((a, b) => b[1].size - a[1].size || HERITAGES.indexOf(a[0]) - HERITAGES.indexOf(b[0]))[0]?.[0] ?? channel;
}
export const ageOf = (c: CharacterSpec): Age => (c.build === "child" ? "child" : c.age ?? "young");
export const genderOf = (c: CharacterSpec, key: string): Gender => c.gender ?? (dice(key)("gender") < 0.5 ? "female" : "male");

export function faceFor(c: CharacterSpec, key: string, place: Heritage | "varied"): Face {
  const f = c.appearance?.facialFeatures, roll = dice(key), pick = <T>(of: readonly T[], what: string): T => of[Math.floor(roll(what) * of.length)]!;
  const heritage = f?.heritage ?? (place === "varied" ? pick(HERITAGES, "place") : place), age = ageOf(c), gender = genderOf(c, key);
  const build: Build = c.build && c.build !== "child" ? c.build : c.build ? "average" : pick(["slim", "average", "average", "stocky"] as const, "build");
  const features: Record<string, number> = {}, add = (more: Readonly<Record<string, number>>) => { for (const [k, v] of Object.entries(more)) features[k] = (features[k] ?? 0) + v; };
  // Slightly larger eyes in everyone: they carry expressions at phone size.
  add({ "eyes/eye-scale": gender === "female" ? 0.65 : 0.45 });
  // Everyone differs a little, more so where the script says nothing.
  const own = (name: string, most: number, said: unknown) => add({ [name]: (roll(name) * 2 - 1) * most * (said ? 0.25 : 1) });
  own("nose/nose-scale-horiz", 0.4, f?.noseShape); own("nose/nose-scale-vert", 0.35, f?.noseShape); own("nose/nose-hump", 0.35, f?.noseShape); own("nose/nose-point", 0.35, f?.noseShape); own("nose/nose-volume", 0.3, f?.noseShape);
  own("mouth/mouth-scale-horiz", 0.4, f?.lips); own("mouth/mouth-lowerlip-volume", 0.35, f?.lips); own("mouth/mouth-upperlip-volume", 0.35, f?.lips);
  own("chin/chin-width", 0.4, f?.jaw); own("chin/chin-height", 0.4, f?.jaw); own("chin/chin-prominent", 0.3, f?.jaw); own("cheek/cheek-bones", 0.4, f?.cheeks); own("cheek/cheek-volume", 0.35, f?.cheeks);
  own("eyes/eye-corner2", 0.35, f?.eyeShape); own("eyes/eye-height2", 0.25, f?.eyeShape); own("eyes/eye-trans", 0.3, f?.eyeShape); own("forehead/forehead-scale-vert", 0.35, false); own("eyebrows/eyebrows-trans", 0.3, f?.brows); own("ears/ear-scale", 0.35, false);
  if (gender === "female" && age !== "child") add({ "neck/neck-scale-horiz": -0.4, "chin/chin-bones": -0.3 });
  if (f?.jaw) add(JAW[f.jaw]); if (f?.lips) add(LIP[f.lips]); if (!f?.cheeks) add({ "head/head-fat": build === "stocky" ? 0.45 : build === "slim" ? -0.35 : 0, "neck/neck-double": build === "stocky" && age !== "child" ? 0.25 : 0 }); if (f?.cheeks) add(CHEEK[f.cheeks]); if (f?.noseShape) add(NOSE[f.noseShape]); if (f?.eyeShape) add(EYE[f.eyeShape]);
  const [thick, brow] = BROW[f?.brows ?? "normal"]; add(brow);
  if (age === "elder") add({ "eyes/eye-bag": 0.5, "eyes/eye-eyefold": -0.3 }); else if (age === "middle") add({ "eyes/eye-bag": 0.2 });
  for (const k of Object.keys(features)) features[k] = Math.max(-1, Math.min(1, features[k]!));
  const skin = f?.skinTone ?? c.palette?.skin ?? mix(...TONES[heritage], 0.1 + 0.8 * roll("tone"));
  const lines = f?.ageLines === "deep" ? 1 : f?.ageLines === "light" ? 0.4 : f?.ageLines === "none" ? 0 : { child: 0, young: 0, middle: 0.4, elder: 1 }[age];
  const said = c.appearance?.hairStyle?.color ?? c.palette?.hair;
  return {
    figure: { gender, age, build, heritage, face: f?.faceShape ?? pick(FACE_SHAPES, "face"), features, height: usualHeight(gender, age, build) * (1 + (roll("height") - 0.5) * 0.05) },
    skin, lips: f?.lipColor ?? mix(skin, gender === "female" ? "#A03C40" : "#7A3A34", gender === "female" ? 0.45 : 0.3), iris: f?.eyeColor ?? pick(EYES[heritage], "iris"),
    hairColour: said ?? pick(HAIR[heritage], "hair"), grey: said ? 0 : { child: 0, young: 0, middle: 0.12, elder: 0.75 }[age], lines,
    brows: thick * (gender === "female" ? 0.7 : 1) * (age === "child" ? 0.7 : 1),
    browShape: f?.brows === "arched" || f?.brows === "stern" ? f.brows : undefined, lashes: f?.eyelashes ? 1 : f?.eyelashes === false ? 0.15 : gender === "female" ? 0.75 : 0.3,
  };
}
