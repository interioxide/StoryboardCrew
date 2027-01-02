import { withCarriedState } from "./carryOver.js";
import type { CharacterSpec, DressingKind, PracticalLightSpec, Prop3dSpec, Scene3dSpec, SceneEra, ScriptJson } from "./scriptJson.js";

/** Chronological ordering of eras for range comparisons. */
export const ERA_RANK: Record<SceneEra, number> = {
  ancient: 0,
  medieval: 1,
  renaissance: 2,
  "early-modern": 3,
  vintage: 4,
  modern: 5,
  futuristic: 6,
};

/** Maps a calendar year (negative = BCE) to its historical era. */
export function yearToEra(year: number): SceneEra {
  if (year < 500) return "ancient";
  if (year < 1450) return "medieval";
  if (year < 1700) return "renaissance";
  if (year < 1900) return "early-modern";
  if (year < 1990) return "vintage";
  if (year <= 2050) return "modern";
  return "futuristic";
}

const PRESENT_DAY_RE = /\b(today|nowadays|modern|currently|right now|in the 21st century|20\d{2})\b/i;

const ERA_KEYWORDS: Array<[RegExp, SceneEra]> = [
  [/\b(ancient|bc|bce|roman empire|roman republic|pharaoh|gladiator|sparta|athens|babylon|mesopotamia|julius caesar)\b/i, "ancient"],
  [/\b(medieval|middle ages|dark ages|feudal|crusade|viking|byzantine|carolingian|9th century|10th century|11th century|12th century|13th century|14th century)\b/i, "medieval"],
  [/\b(renaissance|tudor|elizabethan|baroque|15th century|16th century|17th century|shakespeare|medici)\b/i, "renaissance"],
  [/\b(victorian|industrial revolution|napoleon|18th century|19th century|colonial|civil war|wild west)\b/i, "early-modern"],
  [/\b(world war|ww1|ww2|wwii|cold war|1920s|1930s|1940s|1950s|1960s|1970s|1980s|20th century)\b/i, "vintage"],
];

/** Extracts explicit historical years from narration/topic/onScreenText. */
export function extractYears(text: string): number[] {
  const years: number[] = [];
  // BCE / BC dates (e.g. "44 BC", "490 BCE")
  for (const m of text.matchAll(/\b(\d{1,4})\s*(?:BC|BCE)\b/gi)) {
    years.push(-Number(m[1]));
  }
  // Explicit AD / CE dates (e.g. "897 AD", "AD 897", "897 CE")
  for (const m of text.matchAll(/\b(?:AD|CE)\s*(\d{2,4})\b|\b(\d{2,4})\s*(?:AD|CE)\b/gi)) {
    const n = Number(m[1] ?? m[2]);
    if (n > 0 && n <= 2200) years.push(n);
  }
  // Contextual 3-digit years (e.g. "January 897", "in 897", "by 897", "Rome, 897")
  const monthOrPrep = /(?:january|february|march|april|may|june|july|august|september|october|november|december|in|by|circa|around|year|rome,|london,|paris,|egypt,)\s+(\d{3})\b/gi;
  for (const m of text.matchAll(monthOrPrep)) {
    const n = Number(m[1]);
    if (n >= 100 && n <= 999) years.push(n);
  }
  // Standard 4-digit years (1000..2099)
  for (const m of text.matchAll(/\b(1\d{3}|20\d{2})\b/g)) {
    years.push(Number(m[1]));
  }
  return years;
}

/** Infers the historical era from text (years take priority over period keywords). */
export function inferEraFromText(text: string): SceneEra | undefined {
  const years = extractYears(text);
  if (years.length > 0) {
    // Use the earliest historical year mentioned as the primary anchor unless all are modern.
    const earliest = Math.min(...years);
    return yearToEra(earliest);
  }
  for (const [re, era] of ERA_KEYWORDS) {
    if (re.test(text)) return era;
  }
  return undefined;
}

/**
 * Earliest era in which a modular backdrop is historically accurate.
 */
const BACKDROP_MIN_ERA: Partial<Record<NonNullable<Scene3dSpec["backdrop"]>, SceneEra>> = {
  skyline: "vintage",
};

/** Earliest era in which a 3D prop is historically accurate. */
const PROP_MIN_ERA: Partial<Record<Prop3dSpec["type"], SceneEra>> = {
  "server-rack": "modern",
  microchip: "vintage",
  satellite: "vintage",
  rocket: "vintage",
  "fighter-jet": "vintage",
  helicopter: "vintage",
  airplane: "vintage",
  tank: "vintage",
  bus: "vintage",
  jeepney: "vintage",
  expressway: "vintage",
  "port-crane": "vintage",
  factory: "early-modern",
  "colonial-palace": "renaissance",
  merlion: "vintage",
  tower: "vintage",
  train: "early-modern",
  bridge: "early-modern",
  trophy: "early-modern",
};

/** Earliest era in which a cataloged 3D GLB model prop is historically accurate. */
const MODEL_MIN_ERA: Record<string, SceneEra> = {
  cellphone: "modern",
  "modern-laptop": "vintage",
  "kitchen-fridge": "vintage",
  "sedan-car": "vintage",
  "modern-house": "vintage",
  "cruise-ship": "vintage",
  "container-ship": "vintage",
  battleship: "vintage",
  yacht: "vintage",
  "modern-rifle": "vintage",
  pistol: "vintage",
  "old-rifle": "early-modern",
};

/** Earliest era in which a set-dressing item is historically accurate. */
const DRESSING_MIN_ERA: Partial<Record<DressingKind, SceneEra>> = {
  tv: "vintage",
  fridge: "vintage",
  "wall-phone": "vintage",
  car: "vintage",
  "sticky-note": "vintage",
  "floor-lamp": "vintage",
  "electric-fan": "vintage",
  "trash-can": "vintage",
  streetlight: "early-modern",
  sofa: "early-modern",
  poster: "early-modern",
  calendar: "early-modern",
};

/** Earliest era in which a practical light source is historically accurate. */
const PRACTICAL_MIN_ERA: Partial<Record<PracticalLightSpec["type"], SceneEra>> = {
  screen: "vintage",
  flashlight: "vintage",
};

/** Earliest era in which a character costume is historically accurate. */
const COSTUME_MIN_ERA: Partial<Record<NonNullable<CharacterSpec["costume"]>, SceneEra>> = {
  labcoat: "vintage",
  pap_white: "vintage",
  colonial_police: "early-modern",
  trench: "vintage",
  suit: "early-modern",
};

/** Earliest era in which character hair/headwear is historically accurate. */
const HAIR_MIN_ERA: Partial<Record<NonNullable<CharacterSpec["hair"]>, SceneEra>> = {
  cap: "vintage",
  spiky: "vintage",
};

/** Earliest era in which character eyewear is historically accurate. */
const EYEWEAR_MIN_ERA: Partial<Record<NonNullable<CharacterSpec["eyewear"]>, SceneEra>> = {
  sunglasses: "vintage",
  round: "renaissance",
  square: "early-modern",
};

/** Earliest era in which a held character prop is historically accurate. */
const CHAR_PROP_MIN_ERA: Partial<Record<CharacterSpec["prop"], SceneEra>> = {
  chip: "vintage",
  briefcase: "early-modern",
  megaphone: "early-modern",
  chart: "early-modern",
};

/** Earliest era in which dynamic appearance options are historically accurate. */
/** Earliest era for actions that come with a modern prop. */
const ACTION_MIN_ERA: Partial<Record<CharacterSpec["action"], SceneEra>> = {
  selfie: "modern",
  livestream: "modern",
  karaoke_sing: "vintage",
  interview_mic: "vintage",
  jeepney_hang: "vintage",
  check_watch: "vintage",
  cast_vote: "early-modern",
};

const APPEARANCE_HEADWEAR_MIN_ERA: Record<string, SceneEra> = {
  cap: "vintage",
  "top-hat": "early-modern",
  tricorne: "early-modern",
  "visor-helmet": "modern",
  "cyber-visor": "futuristic",
};

const APPEARANCE_UPPER_MIN_ERA: Record<string, SceneEra> = {
  hoodie: "vintage",
  blazer: "vintage",
  "uniform-jacket": "early-modern",
  spacesuit: "vintage",
  "exo-suit": "futuristic",
};

const APPEARANCE_FOOTWEAR_MIN_ERA: Record<string, SceneEra> = {
  sneakers: "vintage",
  "combat-boots": "vintage",
};

const APPEARANCE_WEAPON_MIN_ERA: Record<string, SceneEra> = {
  matchlock: "renaissance",
  musket: "renaissance",
  rapier: "renaissance",
  briefcase: "early-modern",
  smartphone: "modern",
  laptop: "modern",
  tablet: "modern",
  "laser-tool": "futuristic",
  "hologram-pad": "futuristic",
};

const APPEARANCE_OFFHAND_MIN_ERA: Record<string, SceneEra> = {
  tablet: "modern",
  "holo-shield": "futuristic",
};

/** All built-in flag IDs rendered by remotion/three/Flag3D.tsx. */
export const BUILTIN_FLAG_IDS = new Set([
  "singapore", "sg",
  "philippines", "ph",
  "katipunan-kkk", "katipunan-supremo", "katipunan-magdiwang", "katipunan-magdalo",
  "taiwan", "roc", "tw",
  "south-korea", "korea", "kr",
  "uk", "british-empire", "britain",
  "usa", "us", "usa-45", "usa-48",
  "spain", "spain-colonial", "spain-burgundy", "spanish-empire", "cross-of-burgundy",
  "japan",
  "china",
  "france",
  "germany",
  "papal-states", "papacy",
  "east-francia", "carolingian", "holy-roman-empire", "hre",
  "spoleto",
  "rome", "roman-empire",
  "ottoman",
  "zimbabwe", "zw",
  "venezuela", "ve",
  "un",
]);

/** Earliest era in which a modern nation-state flag design existed. */
const FLAG_MIN_ERA: Record<string, { minEra: SceneEra; suggestion?: string }> = {
  germany: { minEra: "early-modern", suggestion: '"east-francia", "carolingian", or "holy-roman-empire"' },
  singapore: { minEra: "vintage" },
  sg: { minEra: "vintage" },
  philippines: { minEra: "early-modern" },
  ph: { minEra: "early-modern" },
  zimbabwe: { minEra: "vintage" },
  zw: { minEra: "vintage" },
  venezuela: { minEra: "early-modern" },
  ve: { minEra: "early-modern" },
  "south-korea": { minEra: "early-modern" },
  korea: { minEra: "early-modern" },
  kr: { minEra: "early-modern" },
  usa: { minEra: "early-modern" },
  us: { minEra: "early-modern" },
  "usa-45": { minEra: "early-modern" },
  "usa-48": { minEra: "vintage" },
  uk: { minEra: "early-modern" },
  "british-empire": { minEra: "early-modern" },
  britain: { minEra: "early-modern" },
  france: { minEra: "early-modern" },
  china: { minEra: "vintage" },
  un: { minEra: "vintage" },
  spain: { minEra: "early-modern" },
  japan: { minEra: "early-modern" },
};

const WINDOW_MIN_ERA: Record<string, SceneEra> = {
  panoramic: "vintage",
  blinds: "vintage",
  industrial: "early-modern",
};

const NIGHT_CUE_RE = /\b(midnight|at night|in the dead of night|under cover of night|pitch[- ]black|moonlit)\b/i;
const DAY_CUE_RE = /\b(broad daylight|bright sunny|high noon|midday sun|sunny afternoon)\b/i;
const CEMETERY_CUE_RE = /\b(cemetery|graveyard|dug up|exhumed|burial ground)\b/i;
const PRISON_CUE_RE = /\b(prison|dungeon|imprisoned)\b/i;
const RIVER_CUE_RE = /\b(river|tiber|nile|thames|danube|seine|rhine)\b/i;

/**
 * Validates that every 3D scene's environment, era tag, props, dressing,
 * practical lights, character attire, and time-of-day lighting match the
 * historical era and time described by the script.
 */
export function checkEraAndTime(source: ScriptJson): string[] {
  const script = withCarriedState(source);
  const errs: string[] = [];

  // Infer a video-wide historical anchor from the topic + all scenes.
  const fullStoryText = [
    script.topic,
    ...script.scenes.filter(s => s.role !== "outro").map(s => `${s.narration} ${s.onScreenText.join(" ")}`),
  ].join(" ");
  const videoEra = inferEraFromText(fullStoryText);

  let scenesWith3d = 0;
  let scenesWithCrate = 0;
  const flagPairOrder = new Map<string, { left: string; right: string; sceneId: string }>();

  for (const s of script.scenes) {
    if (!s.scene3d) continue;
    const s3 = s.scene3d;
    if (s.role !== "outro") {
      scenesWith3d++;
      if ((s3.dressing ?? []).some(d => d.kind === "crate")) scenesWithCrate++;
    }
    const flags = s3.props.filter(p => p.type === "flag" && p.flag);
    if (flags.length >= 2) {
      for (let i = 0; i < flags.length; i++) {
        for (let j = i + 1; j < flags.length; j++) {
          const a = flags[i]!;
          const b = flags[j]!;
          const fa = a.flag!.toLowerCase().trim();
          const fb = b.flag!.toLowerCase().trim();
          if (fa === fb || Math.abs(a.x - b.x) < 1.0) continue;
          const left = a.x < b.x ? fa : fb;
          const right = a.x < b.x ? fb : fa;
          const pairKey = [fa, fb].sort().join("|");
          const prev = flagPairOrder.get(pairKey);
          if (!prev) flagPairOrder.set(pairKey, { left, right, sceneId: s.id });
          else if (prev.left !== left) {
            errs.push(`scene ${s.id}: flags "${fa}" and "${fb}" swapped left/right sides compared to scene ${prev.sceneId} — keep each country locked to the same side across the video`);
          }
        }
      }
    }
    const sceneText = `${s.narration} ${s.onScreenText.join(" ")}`;
    const sceneInferred = inferEraFromText(sceneText);
    const isPresentShift = PRESENT_DAY_RE.test(sceneText);

    // Determine effective historical era for this scene.
    const expectedEra: SceneEra | undefined = isPresentShift
      ? s3.era
      : (sceneInferred ?? (s.role === "outro" ? s3.era : videoEra));

    // Check explicit scene3d.era consistency against inferred pre-1900 historical era.
    if (expectedEra && ERA_RANK[expectedEra] <= ERA_RANK["early-modern"]) {
      if (s3.era === "modern" || s3.era === "futuristic") {
        errs.push(`scene ${s.id}: scene3d.era is "${s3.era}" but the story takes place in the "${expectedEra}" era`);
      } else if (s3.era === "vintage" && ERA_RANK[expectedEra] <= ERA_RANK.renaissance) {
        errs.push(`scene ${s.id}: scene3d.era is "vintage" (1900s) for a "${expectedEra}" scene — use "${expectedEra}" instead`);
      }
    }

    const activeEra: SceneEra | undefined =
      s3.era && (!expectedEra || ERA_RANK[s3.era] <= ERA_RANK[expectedEra])
        ? s3.era
        : (expectedEra ?? s3.era);

    // 0. Always verify every flag prop has either a built-in renderer or flagSpec (prevents silent fallback flags)
    for (const p of s3.props) {
      if (p.type === "flag" && !p.flagSpec) {
        const fk = (p.flag ?? "").toLowerCase().trim();
        if (!fk || !BUILTIN_FLAG_IDS.has(fk)) {
          errs.push(`scene ${s.id}: flag "${p.flag ?? ""}" has no built-in renderer and no flagSpec — add it to Flag3D.tsx + BUILTIN_FLAG_IDS or provide flagSpec`);
        }
      }
    }

    // 0b. Reject town buildings placed in the middle of open horizon water behind ships
    if (
      s3.water?.layout === "horizon" &&
      s3.backdrop === "town" &&
      s3.props.some(p => p.type === "ship" || p.type === "warship" || p.type === "turtle-ship" || p.type === "panokseon" || p.type === "atakebune" || p.type === "fishing-boat")
    ) {
      errs.push(`scene ${s.id}: backdrop "town" places houses in the open ocean behind the ship when water.layout is "horizon" — use backdrop "none" or "mountains"`);
    }

    // 0c. Reject medieval cobblestone ground on vintage/modern industrial ports, factories, or expressways
    if (
      s3.ground?.kind === "cobble" &&
      s3.props.some(p => p.type === "port-crane" || p.type === "factory" || p.type === "expressway")
    ) {
      errs.push(`scene ${s.id}: ground.kind "cobble" does not match industrial infrastructure (port-crane/factory/expressway) — use "asphalt" concrete tarmac`);
    }

    // 0d. Reject foreground-ots in 9:16 portrait when two characters sit close enough to occlude each other's faces
    const isPortrait = script.format !== "landscape-16x9";
    const usesForegroundOts = s3.camera === "foreground-ots" || (s3.shots ?? []).some(sh => sh.camera === "foreground-ots");
    if (isPortrait && usesForegroundOts && (s.characters?.length ?? 0) >= 2) {
      const xs = s.characters!.map(ch => ch.x ?? 0).sort((a, b) => a - b);
      let tooClose = false;
      for (let i = 1; i < xs.length; i++) {
        if (Math.abs(xs[i]! - xs[i - 1]!) < 2.2) tooClose = true;
      }
      if (tooClose) {
        errs.push(`scene ${s.id}: camera "foreground-ots" in 9:16 portrait occludes characters spaced < 2.2u apart — use "two-shot" or "over-the-shoulder" instead`);
      }
    }

    if (activeEra) {
      const rank = ERA_RANK[activeEra];

      // 1. Modular backdrop & ground era check
      if (s3.backdrop) {
        const minBd = BACKDROP_MIN_ERA[s3.backdrop];
        if (minBd && rank < ERA_RANK[minBd]) {
          errs.push(`scene ${s.id}: scene3d.backdrop "${s3.backdrop}" does not match "${activeEra}" era (use "town", "mountains", "forest", or "palms")`);
        }
      }
      if (s3.ground?.kind === "asphalt" && rank < ERA_RANK["early-modern"]) {
        errs.push(`scene ${s.id}: scene3d.ground.kind "asphalt" is anachronistic for "${activeEra}" era (use "cobble", "dirt", "sand", "grass", or "wood")`);
      }
      if (s3.enclosure?.windows) {
        const minWin = WINDOW_MIN_ERA[s3.enclosure.windows];
        if (minWin && rank < ERA_RANK[minWin]) {
          errs.push(`scene ${s.id}: scene3d.enclosure.windows "${s3.enclosure.windows}" is anachronistic for "${activeEra}" era (use "tall", "arched", "shuttered", "stained-glass", or "curtained")`);
        }
      }
      for (const cr of s3.crowd ?? []) {
        if (cr.props === "phones" && rank < ERA_RANK.modern) {
          errs.push(`scene ${s.id}: scene3d.crowd props "phones" is anachronistic for "${activeEra}" era (use "none", "auto", "signs", "flags", "umbrellas", or "torches")`);
        }
        const w = cr.wardrobe;
        if (w) {
          if (w.gear === "phone" && rank < ERA_RANK.modern) {
            errs.push(`scene ${s.id}: scene3d.crowd wardrobe gear "phone" is anachronistic for "${activeEra}" era`);
          }
          if (w.gear === "rifle" && rank < ERA_RANK["vintage"]) {
            errs.push(`scene ${s.id}: scene3d.crowd wardrobe gear "rifle" is anachronistic for "${activeEra}" era`);
          }
          if (w.gear === "musket" && rank < ERA_RANK["renaissance"]) {
            errs.push(`scene ${s.id}: scene3d.crowd wardrobe gear "musket" is anachronistic for "${activeEra}" era`);
          }
          if (w.headwear === "helmet-modern" && rank < ERA_RANK["vintage"]) {
            errs.push(`scene ${s.id}: scene3d.crowd wardrobe headwear "helmet-modern" is anachronistic for "${activeEra}" era`);
          }
        }
      }

      // 2. Props & historical flags check
      for (const p of s3.props) {
        const minProp = PROP_MIN_ERA[p.type];
        if (minProp && rank < ERA_RANK[minProp]) {
          errs.push(`scene ${s.id}: scene3d prop "${p.type}" is anachronistic for "${activeEra}" era (requires "${minProp}" or later)`);
        }
        if (p.type === "model" && p.model) {
          const minModel = MODEL_MIN_ERA[p.model];
          if (minModel && rank < ERA_RANK[minModel]) {
            errs.push(`scene ${s.id}: scene3d model "${p.model}" is anachronistic for "${activeEra}" era (requires "${minModel}" or later)`);
          }
        }
        if (p.type === "desk" && p.hasComputer && rank < ERA_RANK["vintage"]) {
          errs.push(`scene ${s.id}: desk prop with hasComputer: true is anachronistic for "${activeEra}" era (omit hasComputer or set false before "vintage")`);
        }
        if (p.type === "flag" && p.flag) {
          const fk = p.flag.toLowerCase().trim();
          const fRule = FLAG_MIN_ERA[fk];
          if (fRule && rank < ERA_RANK[fRule.minEra]) {
            const hint = fRule.suggestion ? ` (use ${fRule.suggestion})` : "";
            errs.push(`scene ${s.id}: modern flag "${p.flag}" did not exist in the "${activeEra}" era${hint}`);
          }
        }
      }

      // 3. Dressing check
      for (const d of s3.dressing ?? []) {
        const minDress = DRESSING_MIN_ERA[d.kind];
        if (minDress && rank < ERA_RANK[minDress]) {
          errs.push(`scene ${s.id}: scene3d dressing "${d.kind}" is anachronistic for "${activeEra}" era (requires "${minDress}" or later)`);
        }
        if ((s3.enclosure?.type === "room" || s3.enclosure?.type === "prison") && s3.enclosure.windows && s3.enclosure.windows !== "none" && d.kind === "window") {
          errs.push(`scene ${s.id}: redundant "window" dressing when enclosure.windows is already "${s3.enclosure.windows}"`);
        }
      }

      // 4. Practical lights check
      for (const pr of s3.practicals ?? []) {
        const minPr = PRACTICAL_MIN_ERA[pr.type];
        if (minPr && rank < ERA_RANK[minPr]) {
          errs.push(`scene ${s.id}: scene3d practical "${pr.type}" is anachronistic for "${activeEra}" era (use "lamp", "window", or "door-crack")`);
        }
      }

      // 5. Character costume, eyewear, held prop check
      for (const ch of s.characters ?? []) {
        if (ch.costume) {
          const minCostume = COSTUME_MIN_ERA[ch.costume];
          if (minCostume && rank < ERA_RANK[minCostume]) {
            errs.push(`scene ${s.id}: character "${ch.id ?? ch.role}" costume "${ch.costume}" is anachronistic for "${activeEra}" era`);
          }
        }
        if (ch.hair) {
          const minHair = HAIR_MIN_ERA[ch.hair];
          if (minHair && rank < ERA_RANK[minHair]) {
            errs.push(`scene ${s.id}: character "${ch.id ?? ch.role}" hair "${ch.hair}" is anachronistic for "${activeEra}" era`);
          }
        }
        if (ch.eyewear && ch.eyewear !== "none") {
          const minEye = EYEWEAR_MIN_ERA[ch.eyewear];
          if (minEye && rank < ERA_RANK[minEye]) {
            errs.push(`scene ${s.id}: character "${ch.id ?? ch.role}" eyewear "${ch.eyewear}" is anachronistic for "${activeEra}" era`);
          }
        }
        for (const action of new Set([ch.action, ...(ch.reactions ?? []).flatMap(r => r.action ?? [])])) {
          const minAction = ACTION_MIN_ERA[action];
          if (minAction && rank < ERA_RANK[minAction]) {
            errs.push(`scene ${s.id}: character "${ch.id ?? ch.role}" action "${action}" is anachronistic for "${activeEra}" era`);
          }
        }
        const minCharProp = CHAR_PROP_MIN_ERA[ch.prop];
        if (minCharProp && rank < ERA_RANK[minCharProp]) {
          errs.push(`scene ${s.id}: character "${ch.id ?? ch.role}" prop "${ch.prop}" is anachronistic for "${activeEra}" era`);
        }
        // What 3D people wear and hold goes by the years of each item (`periodErrors`), not by these older, coarser lists.
        if (ch.appearance && script.characterStyle !== "3d") {
          const ap = ch.appearance;
          if (ap.headwear?.style) {
            const minHw = APPEARANCE_HEADWEAR_MIN_ERA[ap.headwear.style];
            if (minHw && rank < ERA_RANK[minHw]) {
              errs.push(`scene ${s.id}: character "${ch.id ?? ch.role}" appearance.headwear "${ap.headwear.style}" is anachronistic for "${activeEra}" era`);
            }
          }
          if (ap.facialFeatures?.eyewear && ap.facialFeatures.eyewear !== "none") {
            const eyeKey = ap.facialFeatures.eyewear;
            const minEye = eyeKey === "cyber-visor" ? "futuristic" : eyeKey === "monocle" ? "early-modern" : EYEWEAR_MIN_ERA[eyeKey as NonNullable<CharacterSpec["eyewear"]>];
            if (minEye && rank < ERA_RANK[minEye]) {
              errs.push(`scene ${s.id}: character "${ch.id ?? ch.role}" appearance.facialFeatures.eyewear "${eyeKey}" is anachronistic for "${activeEra}" era`);
            }
          }
          if (ap.upperClothing?.style) {
            const minUp = APPEARANCE_UPPER_MIN_ERA[ap.upperClothing.style];
            if (minUp && rank < ERA_RANK[minUp]) {
              errs.push(`scene ${s.id}: character "${ch.id ?? ch.role}" appearance.upperClothing "${ap.upperClothing.style}" is anachronistic for "${activeEra}" era`);
            }
          }
          if (ap.footwear?.style) {
            const minFw = APPEARANCE_FOOTWEAR_MIN_ERA[ap.footwear.style];
            if (minFw && rank < ERA_RANK[minFw]) {
              errs.push(`scene ${s.id}: character "${ch.id ?? ch.role}" appearance.footwear "${ap.footwear.style}" is anachronistic for "${activeEra}" era`);
            }
          }
          if (ap.weaponOrProp?.style) {
            const minWp = APPEARANCE_WEAPON_MIN_ERA[ap.weaponOrProp.style];
            if (minWp && rank < ERA_RANK[minWp]) {
              errs.push(`scene ${s.id}: character "${ch.id ?? ch.role}" appearance.weaponOrProp "${ap.weaponOrProp.style}" is anachronistic for "${activeEra}" era`);
            }
          }
          if (ap.offhand?.style) {
            const minOh = APPEARANCE_OFFHAND_MIN_ERA[ap.offhand.style];
            if (minOh && rank < ERA_RANK[minOh]) {
              errs.push(`scene ${s.id}: character "${ch.id ?? ch.role}" appearance.offhand "${ap.offhand.style}" is anachronistic for "${activeEra}" era`);
            }
          }
        }
      }
      const PROJ_MIN_ERA: Record<string, SceneEra> = {
        bullet: "early-modern",
        cannonball: "medieval",
      };
      for (const proj of s3.projectiles ?? []) {
        const minEra = PROJ_MIN_ERA[proj.kind];
        if (minEra && rank < ERA_RANK[minEra]) {
          errs.push(`scene ${s.id}: projectile "${proj.kind}" is anachronistic for "${activeEra}" era (requires "${minEra}"+)`);
        }
      }
    }

    // 6. Time-of-day lighting contradiction check
    if (NIGHT_CUE_RE.test(s.narration) && s3.lighting === "day") {
      errs.push(`scene ${s.id}: scene3d.lighting is "day" but narration explicitly describes nighttime (use "night", "noir", or "dramatic")`);
    }
    if (DAY_CUE_RE.test(s.narration) && (s3.lighting === "night" || s3.lighting === "noir")) {
      errs.push(`scene ${s.id}: scene3d.lighting is "${s3.lighting}" but narration explicitly describes bright daylight (use "day" or "golden")`);
    }

    // 7. Physical / human-like staging logic (corpses never stand alone; carried bodies need carriers; seated_slumped must sit on a throne/chair)
    const CORPSE_ACTIONS = new Set(["seated_slumped", "carried", "lying", "collapse"]);
    const chars = s.characters ?? [];
    for (const ch of chars) {
      if (ch.expression === "dead" && !CORPSE_ACTIONS.has(ch.action)) {
        errs.push(`scene ${s.id}: dead character "${ch.id ?? ch.role}" cannot use upright action "${ch.action}" (use "seated_slumped", "carried", "lying", or "collapse")`);
      }
      if (ch.action === "carried") {
        const carriers = chars.filter(other => other !== ch && (other.action === "carry" || other.action === "pulling"));
        if (carriers.length === 0) {
          errs.push(`scene ${s.id}: carried character "${ch.id ?? ch.role}" must be flanked by at least one carrier with action "carry" or "pulling"`);
        } else if (ch.z !== undefined) {
          const maxCarrierZ = Math.max(...carriers.map(c => c.z ?? 2.2));
          if (ch.z < maxCarrierZ) {
            errs.push(`scene ${s.id}: carried character "${ch.id ?? ch.role}" (z=${ch.z}) is behind its carriers (z=${maxCarrierZ}); place carried body in front (z >= ${(maxCarrierZ + 0.08).toFixed(2)})`);
          }
        }
      }
      if (ch.action === "seated_slumped") {
        const thrones = s3.props.filter(p => p.type === "papal-throne").map(p => [p.x, p.z] as [number, number]);
        const chairs = (s3.dressing ?? []).filter(d => d.kind === "chair" || d.kind === "armchair" || d.kind === "sofa").map(d => [d.pos[0], d.pos[2]] as [number, number]);
        const seats: Array<[number, number]> = [...thrones, ...chairs];
        if (seats.length > 0 && ch.x !== undefined && ch.z !== undefined) {
          const onSeat = seats.some(([sx, sz]) => Math.abs(ch.x! - sx) <= 0.65 && Math.abs(ch.z! - sz) <= 0.85);
          if (!onSeat) {
            errs.push(`scene ${s.id}: seated character "${ch.id ?? ch.role}" at (${ch.x}, ${ch.z}) is not sitting on any throne/chair in the scene`);
          } else {
            // Check throne front clearance so seated legs never clip inside the solid throne seat base
            const clippedThrone = thrones.find(([sx, sz]) => Math.abs(ch.x! - sx) <= 0.65 && ch.z! < sz + 0.25);
            if (clippedThrone) {
              errs.push(`scene ${s.id}: seated character "${ch.id ?? ch.role}" (z=${ch.z}) clips inside papal-throne base (z=${clippedThrone[1]}); place seated z >= ${(clippedThrone[1] + 0.3).toFixed(2)} so legs stay visible`);
            }
          }
        }
      }
      // 8a. Reject faking held instruments/tools with bare oval+strip customAccents on hands when weaponOrProp is "none"
      const handAccents = (ch.appearance?.customAccents ?? []).filter(a => a.anchor === "left-hand" || a.anchor === "right-hand");
      if (
        (ch.appearance?.weaponOrProp?.style ?? "none") === "none" &&
        handAccents.length >= 2 &&
        handAccents.every(a => a.shape === "oval" || a.shape === "strip")
      ) {
        errs.push(`scene ${s.id}: character "${ch.id ?? ch.role}" fakes a held object with hand oval/strip customAccents — use a sculpted appearance.weaponOrProp (e.g. "violin", "drum", "lute", "guitar", "flute", "trumpet", "scroll", "book")`);
      }
    }

    // 8b. Reject lazy primitive stand-ins for objects that have dedicated sculpted 3D shapes
    for (const sp of s3.setPieces ?? []) {
      // A library object's parts are only its stand-in box.
      if (sp.object) continue;
      const shapes = new Set(sp.parts.map(p => p.shape));
      if (/\b(shoe|shoes|boot|boots|slipper|slippers)\b/i.test(sp.name) && !shapes.has("shoe") && sp.parts.some(p => p.shape === "rounded-box" || p.shape === "box")) {
        errs.push(`scene ${s.id}: setPiece "${sp.name}" uses box primitives for shoes — use shape "shoe" or prop type "shoes"`);
      }
      if (/\bdrum\b/i.test(sp.name) && !shapes.has("drum") && sp.parts.every(p => p.shape === "cylinder" || p.shape === "box")) {
        errs.push(`scene ${s.id}: setPiece "${sp.name}" uses bare cylinder primitives for a drum — use shape "drum" or prop type "drum"`);
      }
      if (
        /\b(rye|wheat|grain|barley|oat)(?:-|\b)/i.test(sp.name) &&
        !/(sack|cart|bin|barn|granary|bag)/i.test(sp.name) &&
        !shapes.has("grain-stalk") &&
        !shapes.has("grain-patch") &&
        sp.parts.every(p => p.shape === "cone" || p.shape === "capsule" || p.shape === "cylinder")
      ) {
        errs.push(`scene ${s.id}: setPiece "${sp.name}" uses bare cone/capsule primitives for grain — use shape "grain-stalk", "grain-patch", or prop type "grain-field"`);
      }
      if (
        /(croc|crocodile|alligator|caiman|buwaya)/i.test(sp.name) &&
        !/(skeleton|skull|bone|cage|pen|pond|enclosure|sign|plaque|statue)/i.test(sp.name) &&
        !shapes.has("crocodile")
      ) {
        errs.push(`scene ${s.id}: setPiece "${sp.name}" fakes a crocodile with generic primitives — use shape "crocodile" or prop type "crocodile"`);
      }
      if (
        /(croc|crocodile|alligator|buwaya).*skeleton|skeleton.*(croc|crocodile|alligator|buwaya)/i.test(sp.name) &&
        !shapes.has("crocodile-skeleton")
      ) {
        errs.push(`scene ${s.id}: setPiece "${sp.name}" fakes a crocodile skeleton with generic primitives — use shape "crocodile-skeleton" or prop type "crocodile-skeleton"`);
      }
    }
  }

  if (scenesWith3d >= 4 && scenesWithCrate > scenesWith3d * 0.5) {
    errs.push(`video-wide: "crate" dressing appears in ${scenesWithCrate}/${scenesWith3d} 3D scenes — remove generic filler crates and use location-specific dressing`);
  }

  return errs;
}
