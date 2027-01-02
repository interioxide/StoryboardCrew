import type { Scene3dSpec, VideoLook } from "../script/scriptJson.js";

type TimedWordLike = { word?: string; text?: string; startMs: number };

const OBJECT_CAMERAS = new Set<Scene3dSpec["camera"]>(["prop-ecu", "object-dive", "macro-prop-orbit"]);

/**
 * A close-up made for objects would fill the picture with one wall of a building, so in the realistic look a spoken
 * building stays in the wider shot.
 */
const BUILDING_PROPS = new Set(["house", "building", "tower"]);
const isBuildingSized = (sp: NonNullable<Scene3dSpec["setPieces"]>[number]): boolean => {
  const span = (axis: 0 | 1) => (sp.scale ?? 1) * (Math.max(...sp.parts.map(p => p.pos[axis] + (p.size[axis] ?? 0) / 2)) - Math.min(...sp.parts.map(p => p.pos[axis] - (p.size[axis] ?? 0) / 2)));
  return span(0) >= 2.2 && span(1) >= 2;
};
const GENERIC_PROP_TYPES = new Set(["tree", "bush", "rock", "mountain", "fence", "crate", "barrel", "cloud"]);
const GENERIC_DRESSING_KINDS = new Set(["rug", "plant", "chair", "bench", "curtain", "pillar"]);
const GENERIC_SETPIECE_TOKENS = new Set([
  "stand", "base", "setup", "prop", "left", "right", "main", "bg", "fg", "wall", "floor",
  "stone", "wood", "wooden", "metal", "iron", "gold", "golden", "red", "blue", "dark", "old",
  "joseon", "chinese", "japanese", "korean", "filipino", "spanish", "roman", "medieval", "modern",
  "war", "battle", "royal", "gaming", "memorial",
]);

const LARGE_VESSEL_TYPES = new Set([
  "turtle-ship", "panokseon", "atakebune", "ship", "warship", "fishing-boat", "wooden-skiff",
  "car", "truck", "bus", "tank", "train", "airplane", "helicopter", "rocket",
]);

/** Bilingual (English + Tagalog) canonical stem -> spoken word variants that describe that object. */
const OBJECT_SYNONYMS: Record<string, string[]> = {
  drum: ["drum", "drums", "drumming", "tambol", "nagtambol", "pagtambol"],
  ship: ["ship", "ships", "vessel", "warship", "barko", "bapor"],
  "turtle-ship": ["turtle", "geobukseon", "barko", "bubong", "pako", "pinako"],
  panokseon: ["panokseon", "flagship", "barko"],
  atakebune: ["atakebune", "barko"],
  boat: ["boat", "skiff", "bangka"],
  phone: ["phone", "cellphone", "smartphone", "mobile", "telepono", "selpon"],
  cellphone: ["phone", "cellphone", "smartphone", "mobile", "telepono", "selpon"],
  table: ["table", "lamesa", "mesa"],
  desk: ["desk", "lamesa", "mesa"],
  throne: ["throne", "trono"],
  cannon: ["cannon", "cannons", "kanyon", "kanyong"],
  sword: ["sword", "blade", "katana", "espada", "kampilan"],
  crown: ["crown", "korona"],
  flag: ["flag", "banner", "bandila", "watawat"],
  scroll: ["scroll", "letter", "decree", "order", "sulat", "kasulatan", "utos"],
  book: ["book", "diary", "journal", "libro", "aklat", "talaarawan"],
  chest: ["chest", "treasure", "kaban", "kayamanan"],
  coin: ["coin", "coins", "barya"],
  "cash-stack": ["cash", "money", "bill", "bills", "pera", "salapi", "piso", "peso", "dollar", "million", "billion", "milyon", "bilyon"],
  gold: ["gold", "ginto"],
  map: ["map", "mapa"],
  bell: ["bell", "kampana"],
  cross: ["cross", "krus"],
  trophy: ["trophy", "award", "tropeo", "premyo"],
  computer: ["computer", "laptop", "pc", "kompyuter"],
  monitor: ["monitor", "screen", "iskrin"],
  stele: ["stele", "monument", "statue", "memorial", "bantayog", "monumento", "rebulto"],
  statue: ["statue", "monument", "rebulto", "bantayog"],
  car: ["car", "vehicle", "kotse", "sasakyan"],
  tank: ["tank", "tangke"],
  airplane: ["airplane", "plane", "jet", "eroplano"],
  rocket: ["rocket", "roket"],
  shield: ["shield", "kalasag"],
  clock: ["clock", "watch", "orasan", "relo"],
  lamp: ["lamp", "lantern", "lampara", "parol"],
  painting: ["painting", "portrait", "mural", "larawan", "pinta"],
  microscope: ["microscope", "mikroskopyo"],
  globe: ["globe", "world", "globo", "mundo"],
  roof: ["roof", "bubong"],
  spike: ["spike", "spikes", "pako", "pinako"],
  television: ["tv", "television", "telebisyon"],
  bookshelf: ["bookshelf", "library", "aklatan"],
  poster: ["poster", "paskil"],
};

function normalizeToken(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9-]/g, "");
}

function expandAliases(stem: string): Set<string> {
  const out = new Set<string>();
  const clean = normalizeToken(stem);
  if (clean.length >= 3) out.add(clean);
  const direct = OBJECT_SYNONYMS[clean];
  if (direct) for (const w of direct) out.add(w);
  for (const part of stem.toLowerCase().split(/[^a-z0-9]+/)) {
    if (part.length < 3 || GENERIC_SETPIECE_TOKENS.has(part)) continue;
    out.add(part);
    const syn = OBJECT_SYNONYMS[part];
    if (syn) for (const w of syn) out.add(w);
  }
  return out;
}

type FocusMatch = {
  wordIndex: number;
  isLargeVessel: boolean;
  focusSetPiece?: string;
  focusProp?: number;
  focusDressing?: number;
};

/**
 * Finds the first staged 3D object (setPiece, hero prop, or story-telling dressing item)
 * explicitly described in the scene's spoken narration and returns its word index and focus target.
 */
export function findDescribedObjectFocus(
  scene3d: Scene3dSpec,
  narration: string,
  words?: TimedWordLike[],
  look?: VideoLook,
): FocusMatch | null {
  const rawTokens =
    words && words.length > 0
      ? words.map(w => normalizeToken(w.word ?? w.text ?? ""))
      : narration.split(/\s+/).map(normalizeToken).filter(Boolean);
  if (rawTokens.length < 2) return null;

  type Candidate = {
    aliases: Set<string>;
    priority: number; // 0 = setPiece, 1 = prop, 2 = dressing
    isLargeVessel: boolean;
    focusSetPiece?: string;
    focusProp?: number;
    focusDressing?: number;
  };

  const candidates: Candidate[] = [];

  const buildingsStay = look === "realistic";
  for (const sp of scene3d.setPieces ?? []) {
    if (buildingsStay && isBuildingSized(sp)) continue;
    const aliases = expandAliases(sp.name);
    if (aliases.size > 0) {
      candidates.push({ aliases, priority: 0, isLargeVessel: false, focusSetPiece: sp.name });
    }
  }

  for (let idx = 0; idx < (scene3d.props ?? []).length; idx++) {
    const p = scene3d.props![idx]!;
    if (GENERIC_PROP_TYPES.has(p.type) || (buildingsStay && BUILDING_PROPS.has(p.type))) continue;
    const stem = p.type === "model" && p.model ? p.model : p.type;
    const aliases = expandAliases(stem);
    if (aliases.size > 0) {
      candidates.push({
        aliases,
        priority: 1,
        isLargeVessel: LARGE_VESSEL_TYPES.has(p.type),
        focusProp: idx,
      });
    }
  }

  for (let idx = 0; idx < (scene3d.dressing ?? []).length; idx++) {
    const d = scene3d.dressing![idx]!;
    if (GENERIC_DRESSING_KINDS.has(d.kind)) continue;
    const aliases = expandAliases(d.kind);
    if (aliases.size > 0) {
      candidates.push({ aliases, priority: 2, isLargeVessel: false, focusDressing: idx });
    }
  }

  if (candidates.length === 0) return null;

  let best: (FocusMatch & { priority: number }) | null = null;
  for (const c of candidates) {
    for (let wi = 0; wi < rawTokens.length; wi++) {
      const tok = rawTokens[wi]!;
      if (!tok || !c.aliases.has(tok)) continue;
      // Ensure at least 1 opening beat before smoothly zooming in when the sentence has 3+ words.
      const triggerWord = rawTokens.length >= 3 ? Math.max(1, Math.min(wi, rawTokens.length - 1)) : wi;
      if (!best || c.priority < best.priority || (c.priority === best.priority && triggerWord < best.wordIndex)) {
        best = {
          wordIndex: triggerWord,
          priority: c.priority,
          isLargeVessel: c.isLargeVessel,
          ...(c.focusSetPiece !== undefined ? { focusSetPiece: c.focusSetPiece } : {}),
          ...(c.focusProp !== undefined ? { focusProp: c.focusProp } : {}),
          ...(c.focusDressing !== undefined ? { focusDressing: c.focusDressing } : {}),
        };
      }
      break;
    }
  }

  if (!best) return null;
  const { priority: _p, ...result } = best;
  return result;
}

/**
 * Automatically inserts a smooth word-triggered `prop-ecu` zoom-in shot when a 3D scene's
 * narration describes a staged object and the author has not already defined mid-scene shots
 * or opted out via `autoObjectZoom: false`.
 */
export function injectAutoObjectZoom(
  scene3d: Scene3dSpec,
  narration: string,
  role: string,
  words?: TimedWordLike[],
  look?: VideoLook,
): Scene3dSpec {
  if (scene3d.autoObjectZoom === false) return scene3d;
  if (role === "outro") return scene3d;
  if (scene3d.docReveal) return scene3d;
  if (OBJECT_CAMERAS.has(scene3d.camera)) return scene3d;

  const existingShots = scene3d.shots ?? [];
  const hasMidSceneCut = existingShots.some(
    sh => (sh.atPct !== undefined && sh.atPct > 0) || (sh.atWord !== undefined && sh.atWord > 0),
  );
  if (hasMidSceneCut) return scene3d;

  const match = findDescribedObjectFocus(scene3d, narration, words, look);
  if (!match) return scene3d;

  const openingShot =
    existingShots.length > 0
      ? existingShots[0]!
      : {
          atPct: 0,
          camera: scene3d.camera,
          ...(scene3d.shot ? { shot: scene3d.shot } : {}),
          ...(scene3d.followTarget ? { followTarget: scene3d.followTarget } : {}),
        };

  const zoomShot: NonNullable<Scene3dSpec["shots"]>[number] = {
    atWord: match.wordIndex,
    camera: "prop-ecu",
    shot: match.isLargeVessel ? "CU" : "ECU",
    smooth: true,
    ...(match.focusSetPiece !== undefined ? { focusSetPiece: match.focusSetPiece } : {}),
    ...(match.focusProp !== undefined ? { focusProp: match.focusProp } : {}),
    ...(match.focusDressing !== undefined ? { focusDressing: match.focusDressing } : {}),
  };

  return {
    ...scene3d,
    shots: [openingShot, zoomShot],
  };
}
