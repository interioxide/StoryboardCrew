import type { ScriptJson } from "./scriptJson.js";

const PRE_MODERN_ERAS = new Set(["ancient", "medieval", "renaissance", "early-modern"]);

// Universal pre-1900 modern/sci-fi bans (apply to ALL cultures worldwide)
const MODERN_HEADWEAR = new Set(["cap", "visor-helmet", "cyber-visor"]);
const MODERN_UPPER = new Set(["hoodie", "blazer", "spacesuit", "exo-suit"]);
const MODERN_LOWER = new Set(["shorts", "leggings", "exo-greaves"]);
const MODERN_FOOTWEAR = new Set(["sneakers", "combat-boots"]);
const MODERN_EYEWEAR = new Set(["sunglasses", "cyber-visor"]);
const MODERN_PROPS = new Set(["smartphone", "laptop", "tablet", "laser-tool", "hologram-pad"]);

// Era chronology bans (apply to ALL cultures worldwide)
const POST_ANCIENT_HEADWEAR = new Set(["top-hat", "tricorne", "morion", "gat", "kabuto", "jingasa", "beret", "mitre"]);
const POST_ANCIENT_UPPER = new Set(["doublet", "uniform-jacket", "samurai-do", "filipiniana", "baro"]);
const POST_MEDIEVAL_HEADWEAR = new Set(["top-hat", "tricorne", "morion"]);

// Cross-cultural sets used when a region is active without the foreign culture in the scene
const WESTERN_HATS = new Set(["wide-brim", "feathered-hat", "top-hat", "beret", "tricorne", "mitre", "morion"]);
const LATE_WESTERN_HATS = new Set(["top-hat", "tricorne", "beret", "mitre"]);
const EAST_ASIAN_HEADWEAR = new Set(["gat", "kabuto", "jingasa", "chinese-general-helmet"]);
const EAST_ASIAN_UPPER = new Set(["samurai-do", "kimono", "hanfu", "chinese-general-armor"]);
const EAST_ASIAN_LOWER = new Set(["hakama"]);
const SE_ASIAN_HEADWEAR = new Set(["salakot", "putong"]);
const SE_ASIAN_UPPER = new Set(["baro", "filipiniana"]);
const EUROPEAN_UPPER_NON_KOREAN = new Set(["doublet", "toga", "filipiniana", "baro"]);

/**
 * Research-backed global historical attire validator covering all 9 major world cultural regions
 * across headwear, upperClothing, lowerClothing, outerwear/capes, footwear, accessories, eyewear,
 * and held props (reference: docs/HISTORICAL_ATTIRE_GUIDE.md).
 *
 * Multi-culture contact scenes (e.g. Spanish + Philippines, Japan + Korea, Europe + Ottoman/Aztec)
 * automatically relax foreign-culture exclusions for the co-present culture to avoid false positives.
 */
export function checkHistoricalAttire(
  sceneId: string,
  era: string | undefined,
  contextText: string,
  characters: ScriptJson["scenes"][number]["characters"] = [],
): string[] {
  const errs: string[] = [];
  if (!era || !PRE_MODERN_ERAS.has(era)) return errs;

  const isKorea = /\b(joseon|goryeo|korea|korean|yi sun|hanyang)\b/i.test(contextText);
  const isChina = /\b(china|chinese|han dynasty|three kingdoms|tang|song dynasty|ming|qing|beijing|chang'an)\b/i.test(contextText);
  const isJapan = /\b(japan|japanese|samurai|shogun|sengoku|edo|kyoto|osaka|tokugawa)\b/i.test(contextText);
  const isMongol = /\b(mongol|mongolia|genghis|kublai|yuan dynasty|steppe)\b/i.test(contextText);
  const isPreColonialPh = /\b(philippines|filipino|tagalog|visaya|lapulapu|tondo|mactan|rajah)\b/i.test(contextText);
  const isSeAsia = /\b(khmer|angkor|majapahit|java|javanese|ayutthaya|siam|siamese|dai viet|vietnam|vietnamese|champa)\b/i.test(contextText);
  const isSouthAsia = /\b(india|indian|mughal|maurya|gupta|delhi sultanate|maratha|rajput|akbar|ashoka)\b/i.test(contextText);
  const isMiddleEast = /\b(ottoman|caliphate|baghdad|constantinople|istanbul|persia|persian|safavid|abbasid|umayyad|arab|arabia|mamluk|saladin|sultan)\b/i.test(contextText);
  const isAncientMed = /\b(ancient egypt|egyptian|pharaoh|cleopatra|ancient greece|greek|sparta|athens|alexander|ancient rome|roman|caesar|augustus|gladiator|carthage)\b/i.test(contextText);
  const isEurope = /\b(europe|european|viking|norse|medieval|renaissance|england|english|tudor|france|french|spain|spanish|portugal|portuguese|italy|italian|venice|florence|germany|german|papal|holy roman|byzantine|knight|crusade)\b/i.test(contextText);
  const isAfrica = /\b(mali empire|mansa musa|songhai|timbuktu|zulu|shaka|ethiopia|aksum|benin kingdom|kongo|ashanti|nubia|kush)\b/i.test(contextText);
  const isAmericas = /\b(aztec|tenochtitlan|maya|mayan|inca|incan|tawantinsuyu|cusco|machu picchu|montezuma|mesoamerica)\b/i.test(contextText);
  const isOceania = /\b(polynesia|polynesian|hawaii|hawaiian|samoa|samoan|tonga|tongan|maori|aotearoa|tahiti)\b/i.test(contextText);

  const hasEastAsia = isKorea || isChina || isJapan || isMongol;
  const hasSeAsia = isPreColonialPh || isSeAsia;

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

    // 1. Pre-1900 universal modern/sci-fi garment & prop bans (ALL cultures)
    if (hw && MODERN_HEADWEAR.has(hw)) {
      errs.push(`${label} wears modern headwear "${hw}" in "${era}" era; use a period-accurate hat, helmet, headband, turban, or "none"`);
    }
    if (upper && MODERN_UPPER.has(upper)) {
      errs.push(`${label} wears modern upper garment "${upper}" in "${era}" era; use period robes, tunic, armor, or doublet`);
    }
    if (lower && MODERN_LOWER.has(lower)) {
      errs.push(`${label} wears modern lower garment "${lower}" in "${era}" era; use period trousers, robe-skirt, hakama, sarong, or armor-tassets`);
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

    // 2. Universal era chronology locks (ALL cultures)
    if (era === "ancient") {
      if (hw && POST_ANCIENT_HEADWEAR.has(hw)) {
        errs.push(`${label} wears post-ancient headwear "${hw}" in "ancient" era; use period helmet, crown, laurel-wreath, headband, or "none"`);
      }
      if (upper && POST_ANCIENT_UPPER.has(upper)) {
        errs.push(`${label} wears post-ancient upper garment "${upper}" in "ancient" era; use period tunic, toga, robe, cuirass, or hanfu`);
      }
      if (accs.includes("epaulettes")) {
        errs.push(`${label} wears 18th/19th-c. "epaulettes" in "ancient" era; remove epaulettes`);
      }
    } else if (era === "medieval") {
      if (hw && POST_MEDIEVAL_HEADWEAR.has(hw)) {
        errs.push(`${label} wears post-medieval headwear "${hw}" in "medieval" era; use period hood, helmet, crown, turban, or "none"`);
      }
      if (accs.includes("epaulettes")) {
        errs.push(`${label} wears 18th/19th-c. "epaulettes" in "medieval" era; remove epaulettes`);
      }
    }

    // 3. Regional & cultural historical garment rules (docs/HISTORICAL_ATTIRE_GUIDE.md)
    // East Asia
    if (isKorea) {
      if (hw && WESTERN_HATS.has(hw) && !isEurope) {
        errs.push(`${label} wears Western headwear "${hw}" in a historical Korean setting; use "gat" (cylindrical crown + wide flat brim + chin string gatkkeun), winged samo, or period helmet`);
      }
      if (upper && EUROPEAN_UPPER_NON_KOREAN.has(upper) && !isEurope) {
        errs.push(`${label} wears non-Korean upper garment "${upper}" in a Joseon Korean setting; use hanbok/dallyeong "robe", "hanfu", "tunic", or period armor`);
      }
      if (outer === "cape" && !isEurope) {
        errs.push(`${label} wears European "cape" in a Joseon Korean setting; Joseon monarchs, officials, and admirals wore robes or dujunggap armor with "sash", "pauldron", or "none"`);
      }
      if (accs.includes("epaulettes") && !isEurope) {
        errs.push(`${label} wears Western "epaulettes" in a Joseon Korean setting; Joseon armor/robes used rank badges or sashes instead of European epaulettes`);
      }
    }

    if (isChina && !isKorea && !isJapan) {
      if (hw && WESTERN_HATS.has(hw) && !isEurope) {
        errs.push(`${label} wears Western headwear "${hw}" in an imperial Chinese setting; use "chinese-general-helmet", "crown", "headband", or "conical-hat"`);
      }
      if ((upper === "samurai-do" || lower === "hakama" || hw === "kabuto")) {
        errs.push(`${label} wears Japanese attire ("${hw ?? upper ?? lower}") in a purely Chinese setting; use imperial Chinese "hanfu", "chinese-general-armor", or "robe"`);
      }
      if (accs.includes("epaulettes") && !isEurope) {
        errs.push(`${label} wears Western "epaulettes" in an imperial Chinese setting; remove epaulettes`);
      }
    }

    if (isJapan && !isKorea) {
      if (hw && LATE_WESTERN_HATS.has(hw) && !isEurope) {
        errs.push(`${label} wears Western headwear "${hw}" in a feudal Japanese setting; use "kabuto", "jingasa", "conical-hat", "headband", or "none"`);
      }
      if (accs.includes("epaulettes") && !isEurope) {
        errs.push(`${label} wears Western "epaulettes" in a feudal Japanese setting; remove epaulettes`);
      }
    }

    if (isMongol && !isEurope && !isJapan) {
      if (hw && (LATE_WESTERN_HATS.has(hw) || hw === "morion")) {
        errs.push(`${label} wears Western headwear "${hw}" in a Mongol Empire setting; use period "helmet", "conical-hat" (toortsog), or "crown"`);
      }
      if (upper === "samurai-do" || upper === "toga") {
        errs.push(`${label} wears "${upper}" in a Mongol Empire setting; use a Mongol deel "robe"/"coat" or period armor`);
      }
      if (accs.includes("epaulettes")) {
        errs.push(`${label} wears Western "epaulettes" in a Mongol Empire setting; remove epaulettes`);
      }
    }

    // Southeast Asia
    if (isPreColonialPh) {
      if (hw && (hw === "top-hat" || hw === "beret" || hw === "tricorne")) {
        errs.push(`${label} wears "${hw}" in a pre/early-colonial Philippine setting; use "salakot", "putong", "headband", or period "morion"`);
      }
      if (hw === "gat" || (hw === "kabuto" && !isJapan)) {
        errs.push(`${label} wears East Asian "${hw}" in a Philippine setting; use "salakot", "putong", or "headband"`);
      }
    }

    if (isSeAsia && !isEurope && !isJapan) {
      if (hw && (LATE_WESTERN_HATS.has(hw) || hw === "wide-brim" || hw === "kabuto" || hw === "gat")) {
        errs.push(`${label} wears anachronistic/foreign headwear "${hw}" in a historical Southeast Asian setting; use "crown", "turban", "headband", "conical-hat", or "none"`);
      }
      if (upper === "doublet" || upper === "toga" || upper === "samurai-do") {
        errs.push(`${label} wears non-Southeast Asian "${upper}"; use period "robe", "tunic", or "hanfu" (Dai Viet) with "sarong"/"trousers"`);
      }
      if (accs.includes("epaulettes")) {
        errs.push(`${label} wears Western "epaulettes" in a pre-colonial Southeast Asian setting; remove epaulettes`);
      }
    }

    // South Asia (Ancient India / Mughal)
    if (isSouthAsia && !isEurope && !hasEastAsia) {
      if (hw && (LATE_WESTERN_HATS.has(hw) || hw === "morion" || EAST_ASIAN_HEADWEAR.has(hw))) {
        errs.push(`${label} wears foreign headwear "${hw}" in a historical South Asian setting; use "turban" (pagri), "crown", "helmet", "headscarf", or "none"`);
      }
      if (upper && (upper === "doublet" || upper === "toga" || EAST_ASIAN_UPPER.has(upper))) {
        errs.push(`${label} wears foreign upper garment "${upper}" in a historical South Asian setting; use Mughal/Indian "robe", "tunic", "coat" (jama/chogha), or "cuirass"`);
      }
      if (lower && EAST_ASIAN_LOWER.has(lower)) {
        errs.push(`${label} wears Japanese "${lower}" in a historical South Asian setting; use "trousers" (paijama) or "sarong" (dhoti)`);
      }
      if (accs.includes("epaulettes")) {
        errs.push(`${label} wears Western "epaulettes" in a pre-colonial South Asian setting; use a waist "sash" (patka) or period jewelry`);
      }
    }

    // Middle East, North Africa & Islamic Empires (Ottoman, Caliphates, Persia)
    if (isMiddleEast && !isEurope && !hasEastAsia) {
      if (hw && (LATE_WESTERN_HATS.has(hw) || hw === "morion" || EAST_ASIAN_HEADWEAR.has(hw))) {
        errs.push(`${label} wears foreign headwear "${hw}" in an Islamic/Ottoman/Persian setting; use "turban" (sarik/imama), "helmet", "headscarf", or "hijab"`);
      }
      if (upper && (upper === "doublet" || upper === "toga" || EAST_ASIAN_UPPER.has(upper))) {
        errs.push(`${label} wears foreign upper garment "${upper}" in an Islamic/Ottoman/Persian setting; use kaftan/entari "robe", "coat", "tunic", or "cuirass"`);
      }
      if (lower && EAST_ASIAN_LOWER.has(lower)) {
        errs.push(`${label} wears Japanese "${lower}" in an Islamic/Ottoman/Persian setting; use baggy salvar "trousers" or "robe-skirt"`);
      }
      if (accs.includes("epaulettes")) {
        errs.push(`${label} wears Western "epaulettes" in a pre-1800 Islamic/Ottoman/Persian setting; remove epaulettes`);
      }
    }

    // Ancient Mediterranean (Egypt, Greece, Rome)
    if (isAncientMed && !hasEastAsia && !hasSeAsia) {
      if (hw && (EAST_ASIAN_HEADWEAR.has(hw) || SE_ASIAN_HEADWEAR.has(hw) || POST_ANCIENT_HEADWEAR.has(hw))) {
        errs.push(`${label} wears anachronistic/foreign headwear "${hw}" in an Ancient Mediterranean setting; use "helmet", "laurel-wreath", "crown", "headscarf", or "none"`);
      }
      if (upper && (EAST_ASIAN_UPPER.has(upper) || SE_ASIAN_UPPER.has(upper) || upper === "doublet")) {
        errs.push(`${label} wears anachronistic/foreign upper garment "${upper}" in an Ancient Mediterranean setting; use "tunic", "toga", "cuirass", or "dress"`);
      }
      if (lower && (EAST_ASIAN_LOWER.has(lower) || lower === "bahag")) {
        errs.push(`${label} wears foreign lower garment "${lower}" in an Ancient Mediterranean setting; use "robe-skirt", "sarong" (shenti), or "armor-tassets"`);
      }
      if (foot === "waraji") {
        errs.push(`${label} wears Japanese "waraji" in an Ancient Mediterranean setting; use "sandals", "boots" (caligae), "shoes", or "barefoot"`);
      }
    }

    // Viking, Medieval & Renaissance Europe
    if (isEurope && !hasEastAsia && !hasSeAsia) {
      if (hw && (EAST_ASIAN_HEADWEAR.has(hw) || SE_ASIAN_HEADWEAR.has(hw))) {
        errs.push(`${label} wears Asian headwear "${hw}" in a European historical setting; use period "hood", "helmet", "beret", "feathered-hat", "morion", "crown", or "none"`);
      }
      if (upper && (EAST_ASIAN_UPPER.has(upper) || SE_ASIAN_UPPER.has(upper))) {
        errs.push(`${label} wears Asian upper garment "${upper}" in a European historical setting; use "tunic", "doublet", "cuirass", "robe", or "dress"`);
      }
      if (lower && (EAST_ASIAN_LOWER.has(lower) || lower === "bahag")) {
        errs.push(`${label} wears Asian lower garment "${lower}" in a European historical setting; use "trousers", "breeches", "robe-skirt", or "armor-tassets"`);
      }
      if (foot === "waraji") {
        errs.push(`${label} wears Japanese "waraji" in a European historical setting; use "shoes", "boots", or "greaves"`);
      }
    }

    // Sub-Saharan Africa (Mali, Songhai, Zulu, Ethiopia, Benin, Kongo)
    if (isAfrica && !hasEastAsia && !isEurope) {
      if (hw && (EAST_ASIAN_HEADWEAR.has(hw) || LATE_WESTERN_HATS.has(hw) || hw === "morion")) {
        errs.push(`${label} wears foreign headwear "${hw}" in a historical African setting; use "turban", "headband", "crown", "headscarf", or "none"`);
      }
      if (upper && (EAST_ASIAN_UPPER.has(upper) || upper === "doublet")) {
        errs.push(`${label} wears foreign upper garment "${upper}" in a historical African setting; use "robe" (boubou), "tunic", or period wrap`);
      }
      if (lower && EAST_ASIAN_LOWER.has(lower)) {
        errs.push(`${label} wears Japanese "${lower}" in a historical African setting; use "trousers", "sarong", "skirt", or "bahag"`);
      }
      if (accs.includes("epaulettes")) {
        errs.push(`${label} wears European "epaulettes" in a pre-colonial African setting; remove epaulettes`);
      }
    }

    // Indigenous Americas (Aztec, Maya, Inca)
    if (isAmericas && !hasEastAsia) {
      if (hw && (EAST_ASIAN_HEADWEAR.has(hw) || hw === "top-hat" || hw === "tricorne" || (hw === "morion" && !isEurope))) {
        errs.push(`${label} wears anachronistic/foreign headwear "${hw}" in an Indigenous Americas setting; use "crown", "helmet", "headband", or "none"`);
      }
      if (upper && (EAST_ASIAN_UPPER.has(upper) || (upper === "doublet" && !isEurope))) {
        errs.push(`${label} wears foreign upper garment "${upper}" in an Indigenous Americas setting; use "tunic" (uncu/huipil), "dress", or "cape" (tilma)`);
      }
      if (lower && EAST_ASIAN_LOWER.has(lower)) {
        errs.push(`${label} wears Japanese "${lower}" in an Indigenous Americas setting; use "bahag" (maxtlatl), "skirt", or "sarong"`);
      }
      if (accs.includes("epaulettes") && !isEurope) {
        errs.push(`${label} wears European "epaulettes" in an Indigenous Americas setting; remove epaulettes`);
      }
    }

    // Oceania & Polynesia (Hawaii, Samoa, Tonga, Maori)
    if (isOceania && !hasEastAsia && !isEurope) {
      if (hw && (EAST_ASIAN_HEADWEAR.has(hw) || LATE_WESTERN_HATS.has(hw) || hw === "morion")) {
        errs.push(`${label} wears foreign headwear "${hw}" in a historical Polynesian/Oceanic setting; use "headband", "helmet" (mahiole), or "none"`);
      }
      if (upper && (EAST_ASIAN_UPPER.has(upper) || upper === "doublet")) {
        errs.push(`${label} wears foreign upper garment "${upper}" in a historical Polynesian/Oceanic setting; use "tunic", "cape" (kahu huruhuru), or "shoulder-mantle"`);
      }
      if (lower && EAST_ASIAN_LOWER.has(lower)) {
        errs.push(`${label} wears Japanese "${lower}" in a historical Polynesian/Oceanic setting; use "sarong" (tupenu/pareu) or "bahag" (malo)`);
      }
      if (accs.includes("epaulettes")) {
        errs.push(`${label} wears European "epaulettes" in a pre-colonial Oceanic setting; remove epaulettes`);
      }
    }
  }

  return errs;
}
