import type { ScriptJson } from "./scriptJson.js";

const PRE_MODERN_ERAS = new Set(["ancient", "medieval", "renaissance", "early-modern"]);

const MODERN_HEADWEAR = new Set(["cap", "visor-helmet", "cyber-visor"]);
const MODERN_UPPER = new Set(["hoodie", "blazer", "spacesuit", "exo-suit"]);
const MODERN_LOWER = new Set(["shorts", "leggings", "exo-greaves"]);
const MODERN_FOOTWEAR = new Set(["sneakers", "combat-boots"]);
const MODERN_EYEWEAR = new Set(["sunglasses", "cyber-visor"]);
const MODERN_PROPS = new Set(["smartphone", "laptop", "tablet", "laser-tool", "hologram-pad"]);

const WESTERN_HATS = new Set(["wide-brim", "feathered-hat", "top-hat", "beret", "tricorne", "mitre", "morion"]);
const EUROPEAN_UPPER = new Set(["doublet", "toga", "filipiniana", "baro"]);

/**
 * Research-backed historical attire validator covering headwear, upper garments,
 * lower garments, capes/outerwear, footwear, accessories, eyewear, and held props
 * across pre-1900 eras and major cultural regions.
 */
export function checkHistoricalAttire(
  sceneId: string,
  era: string | undefined,
  contextText: string,
  characters: ScriptJson["scenes"][number]["characters"] = [],
): string[] {
  const errs: string[] = [];
  if (!era || !PRE_MODERN_ERAS.has(era)) return errs;

  const isKorea = /(joseon|korea|korean|yi sun)/i.test(contextText);
  const isChina = /(china|chinese|han dynasty|three kingdoms|tang|song|ming|qing)/i.test(contextText);
  const isJapan = /(japan|japanese|samurai|shogun|sengoku|edo)/i.test(contextText);
  const isPreColonialPh = /(philippines|filipino|tagalog|visaya|lapulapu|tondo|magellan)/i.test(contextText);

  for (const ch of characters) {
    const app = ch.appearance;
    if (!app) continue;
    const label = `scene ${sceneId}: character "${ch.id ?? ch.role}"`;

    const hw = app.headwear?.style;
    const upper = app.upperClothing?.style;
    const lower = app.lowerClothing?.style;
    const outer = app.outerwear?.style;
    const foot = app.footwear?.style;
    const eyewear = app.facialFeatures?.eyewear;
    const prop = app.weaponOrProp?.style;
    const accs = (app.accessories ?? []).map(a => a.style);

    // 1. Pre-1900 universal modern/sci-fi garment & prop bans
    if (hw && MODERN_HEADWEAR.has(hw)) {
      errs.push(`${label} wears modern headwear "${hw}" in "${era}" era; use a period-accurate hat, helmet, headband, or "none"`);
    }
    if (upper && MODERN_UPPER.has(upper)) {
      errs.push(`${label} wears modern upper garment "${upper}" in "${era}" era; use period robes, tunic, armor, or doublet`);
    }
    if (lower && MODERN_LOWER.has(lower)) {
      errs.push(`${label} wears modern lower garment "${lower}" in "${era}" era; use period trousers, robe-skirt, hakama, or armor-tassets`);
    }
    if (foot && MODERN_FOOTWEAR.has(foot)) {
      errs.push(`${label} wears modern footwear "${foot}" in "${era}" era; use period sandals, boots, shoes, waraji, or barefoot`);
    }
    if (eyewear && MODERN_EYEWEAR.has(eyewear)) {
      errs.push(`${label} wears modern eyewear "${eyewear}" in "${era}" era; remove or use "none"`);
    }
    if (prop && MODERN_PROPS.has(prop)) {
      errs.push(`${label} holds modern prop "${prop}" in "${era}" era; replace with a period weapon, scroll, document, or lantern`);
    }

    // 2. Regional & cultural historical garment rules (museum-verified)
    if (isKorea) {
      if (hw && WESTERN_HATS.has(hw)) {
        errs.push(`${label} wears Western headwear "${hw}" in a historical Korean setting; use "gat" (cylindrical crown + wide flat brim + chin string gatkkeun), winged samo, or period helmet`);
      }
      if (upper && EUROPEAN_UPPER.has(upper)) {
        errs.push(`${label} wears non-Korean upper garment "${upper}" in a Joseon Korean setting; use hanbok/dallyeong "robe", "hanfu", "tunic", or period armor`);
      }
      if (outer === "cape") {
        errs.push(`${label} wears European "cape" in a Joseon Korean setting; Joseon monarchs, officials, and admirals wore robes or dujunggap armor with "sash", "pauldron", or "none"`);
      }
      if (accs.includes("epaulettes")) {
        errs.push(`${label} wears Western "epaulettes" in a Joseon Korean setting; Joseon armor/robes used rank badges or sashes instead of European epaulettes`);
      }
    }

    if (isChina && !isKorea && !isJapan) {
      if (hw && WESTERN_HATS.has(hw)) {
        errs.push(`${label} wears Western headwear "${hw}" in an imperial Chinese setting; use "chinese-general-helmet", "crown", "headband", or "conical-hat"`);
      }
      if (accs.includes("epaulettes")) {
        errs.push(`${label} wears Western "epaulettes" in an imperial Chinese setting; remove epaulettes`);
      }
    }

    if (isJapan && !isKorea) {
      if (hw === "top-hat" || hw === "beret" || hw === "mitre" || hw === "tricorne") {
        errs.push(`${label} wears Western headwear "${hw}" in a feudal Japanese setting; use "kabuto", "jingasa", "conical-hat", "headband", or "none"`);
      }
      if (accs.includes("epaulettes")) {
        errs.push(`${label} wears Western "epaulettes" in a feudal Japanese setting; remove epaulettes`);
      }
    }

    if (isPreColonialPh && (hw === "top-hat" || hw === "beret" || hw === "tricorne")) {
      errs.push(`${label} wears "${hw}" in a pre/early-colonial Philippine setting; use "salakot", "putong", "headband", or period "morion"`);
    }
  }

  return errs;
}
