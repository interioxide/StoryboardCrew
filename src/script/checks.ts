import { EngineeringSchema } from "../config/styleBibleTypes.js";
import { HOUSE_STYLES } from "./setPieceObjects.js";
import { engineeringErrors, engineeringWarnings, type SheetFile } from "./engineeringChecks.js";
import { modelErrors, modelValues, modelWarnings, realisticViewWarnings, type ModelFileRead } from "./modelChecks.js";
import { resolveSheet } from "./machineSheet.js";
import { FORMAT } from "../render/format.js";
import type { ChannelConfig } from "../config/channel.js";
import type { TemplatesConfig } from "../config/templates.js";
import { checkTemplateProps } from "../render/templateProps.js";
import { showsData } from "../render/sources.js";
import { TURNS } from "./markup.js";
import { captionPageWords, paginate } from "../render/captions.js";
import { type ParsedScript, type OnScreenKind, CTA_KINDS, ON_SCREEN_KINDS, narrationParts, computeNarrationHash } from "./scriptMd.js";
import { BIO_PROP_TYPES, SPACE_PROP_TYPES, UNDERWATER_PROP_TYPES, ScriptJsonSchema, type Scene3dSpec, type ScriptJson, type VideoFormat, type VideoMode } from "./scriptJson.js";
import type { StyleBible } from "../config/styleBibleTypes.js";
import { formatStyle, LANDSCAPE_DEFAULTS } from "../config/styleBible.js";
import { normalizeUrl, urlsIn } from "./urls.js";
import { parseTaggedNarration } from "./tags.js";
import { DEVICE_KINDS, DOC_ASPECT, DOC_FRAME_EXTRA, lineFontFrac, lineWriteSeconds } from "../../remotion/lib/docReveal.js";
import { unknownHighlightCountries } from "./geoCountries.js";
import { DEFAULT_CAMERA_RULES, DRONE_CAMERAS, FLAT_BROADSIDE_CAMS, groundPoints, MIN_ORBIT_CHAR_GAP, MONUMENTAL_CRAFT, ORBIT_CAMERAS, WIDE_ORBITS } from "./cameraRules.js";
import { resolveAutoCameras } from "./autoCamera.js";
import { checkEraAndTime } from "./era.js";
import { toiletErrors } from "./toiletChecks.js";
import { worldErrors } from "./worldChecks.js";
import { DEFAULT_STYLE_BIBLE } from "../../remotion/lib/styleBible.js";
import { only3dErrors, periodErrors } from "./wardrobeRules.js";
import { turningPage } from "./turningPage.js";
import { checkHistoricalAttire } from "./attireRules.js";
import { continuityErrors, movementWarnings, oneTakeErrors, passageErrors, passageWarnings, shotJoinErrors, shotJoinWarnings, TIME_JUMP_TRANSITIONS, withCarriedState } from "./carryOver.js";
import { bodyHeightScale, bodyProportions, SEATED_ACTIONS, SLOT_X } from "../../remotion/lib/actor3d.js";
import { PARTNER_REACH, PARTNER_REACTION } from "../../remotion/lib/storyActions.js";
import type { CharacterSpec, DressingItemSpec, SetPieceSpec } from "./scriptJson.js";
import { DRESSING_FOOTPRINT, hiddenShowcaseDressingIndices, resolveDressingLayout, WALL_DRESSING } from "../../remotion/lib/dressing.js";
import { camera3dPose, frameSubjects, setPieceFocus } from "../../remotion/lib/camera3d.js";
import type { CatalogEntryInfo } from "../../remotion/lib/modelMatch.js";
import { CHARACTER_CORE_RADIUS, CHARACTER_OBSTACLE_RADIUS, collectSceneObstacles, findVehicleCollisions, isPointColliding, LYING_ACTIONS, LYING_SURFACE_OBSTACLE_RE, obstaclesForCharacterAction, PROP_FOOTPRINT, resolveCharacterObstacles, seatPlaceAt, type ObstacleOBB } from "../../remotion/lib/obstacles3d.js";
import {
  checkSideFacingCoherence,
  findCharacterSightlineBlockers,
  findCharacterToCharacterBlockers,
  findFocusSightlineBlockers,
  findLensCharacterCollisions,
  type CharacterBodyVolume,
} from "../../remotion/lib/sightline.js";
import { deckSupportAt, isWalkableDeckPart, solidVolumeAt, validateWorldPlacement, worldZonesFor, type PlacementDomain } from "../../remotion/lib/worldPlacement.js";
import { findFlagCollisions } from "../../remotion/lib/flagClearance.js";
import { VOLLEY_REACH as ARCHER_VOLLEY_REACH } from "../../remotion/lib/archery.js";
import { GAP, gravityScene, restSetPieces } from "../../remotion/lib/gravity3d.js";
import { applyBattlefieldStandoff, factionCentroid } from "../../remotion/lib/battlefield.js";
import { checkJointContinuity } from "../../remotion/lib/rigContinuity.js";
import { bikeRideIssues } from "../../remotion/lib/rideFit.js";
import { hasGeoRegion } from "../../remotion/lib/geoRegions.js";
import { minGlobeSurfaceZoom } from "../../remotion/lib/globe3d.js";

const f1 = (n: number) => n.toFixed(1);
const f2 = (n: number) => n.toFixed(2);
const norm = (s: string) => s.replace(/\s+/g, " ").trim();
const words = (s: string) => s.split(/\s+/).filter(Boolean);

export const MAX_HOOK_WORDS = 12;
export const MAX_THUMBNAIL_WORDS = 10;

const HOOK_KILLER_RE =
  /^(?:hi\b|hello\b|hey\s+(?:guys|everyone|there|folks)\b|welcome\b|today\s+(?:we(?:'ll| will|'re going to)|i(?:'m going to|'ll))\b|in\s+this\s+video\b|did\s+you\s+know\b|ever\s+wonder(?:ed)?\b|have\s+you\s+(?:ever\s+)?heard\b)/i;

const BIO_PROP_SET = new Set<string>(BIO_PROP_TYPES);
const SPACE_PROP_SET = new Set<string>(SPACE_PROP_TYPES);
const UNDERWATER_PROP_SET = new Set<string>(UNDERWATER_PROP_TYPES);

/** True when a 3D scene is set in a microscopic or internal-body world. */
export function isMicroscopicScene(sc: Omit<Scene3dSpec, "camera">): boolean {
  if (sc.enclosure?.type === "fluid" || sc.enclosure?.type === "vessel") return true;
  if ((sc.ground?.kind === "none" && sc.water?.layout !== "full") || sc.ground?.kind === "tissue") return true;
  return sc.props.some(p => BIO_PROP_SET.has(p.type));
}

/** True when a 3D scene is set in outer space / cosmos. */
export function isSpaceScene(sc: Omit<Scene3dSpec, "camera">): boolean {
  if (sc.enclosure?.type === "space") return true;
  return sc.props.some(p => SPACE_PROP_SET.has(p.type));
}

/** True when a 3D scene is set underwater / deep-sea. */
export function isUnderwaterScene(sc: Omit<Scene3dSpec, "camera">): boolean {
  if (sc.enclosure?.type === "underwater") return true;
  if (sc.ground?.kind === "seabed") return true;
  return sc.props.some(p => UNDERWATER_PROP_SET.has(p.type));
}

export function isQuestion(text: string): boolean {
  return /\?$/.test(text.trim().replace(/["'”’»)\]\s]+$/u, ""));
}

export function countWords(parts: string[]): number {
  return parts.reduce((n, p) => n + words(p).length, 0);
}

export function checkHookText(text: string): string[] {
  const errs: string[] = [];
  const trimmed = text.trim();
  const n = words(trimmed).length;
  if (n > MAX_HOOK_WORDS) {
    errs.push(`hook is ${n} words; limit ${MAX_HOOK_WORDS} words (see docs/HOOK_FORMULA.md)`);
  }
  if (HOOK_KILLER_RE.test(trimmed)) {
    errs.push(`hook uses a banned intro or weak opener ("${trimmed}") — start mid-action using docs/HOOK_FORMULA.md`);
  }
  return errs;
}

/** Hook length range: channel.json's for 9:16; for 16:9 the upper bound is the style bible's 16:9 `hook_max_seconds`. */
export function hookLimits(c: ChannelConfig, format: VideoFormat = "short-9x16", styleBible?: StyleBible): [number, number] {
  const [lo, hi] = c.limits.hookSeconds;
  if (format === "short-9x16") return [lo, hi];
  return [lo, (styleBible ? formatStyle(styleBible, format) : LANDSCAPE_DEFAULTS).hook_max_seconds];
}

function hookRange(seconds: number, c: ChannelConfig, format?: VideoFormat, styleBible?: StyleBible): string[] {
  const [lo, hi] = hookLimits(c, format, styleBible);
  return seconds < lo || seconds > hi ? [`hook is ${f2(seconds)} s; limit ${f1(lo)}–${f1(hi)} s`] : [];
}

/** Parses optional `Duration: 180s` line from brief.md. */
export function parseBriefDuration(briefMd: string | undefined): number | undefined {
  if (!briefMd) return undefined;
  const m = briefMd.match(/^Duration:\s*(\d+)\s*s?\s*$/im);
  if (!m) return undefined;
  const n = Number(m[1]);
  return Number.isInteger(n) && n >= 10 && n <= 3600 ? n : undefined;
}

/** Parses optional `Mode: documentary | fiction` line from brief.md. */
/** brief.md `Ending: payoff|outro` (absent = follow channel.json). */
export function parseBriefEnding(brief: string): "outro" | "payoff" | undefined {
  const m = /^Ending:\s*(outro|payoff)\s*$/im.exec(brief);
  return m ? (m[1]!.toLowerCase() as "outro" | "payoff") : undefined;
}

/** brief.md `Overlays: full|captions-only` (absent = captions-only). */
export function parseBriefOverlays(brief: string): "full" | "captions-only" | undefined {
  const m = /^Overlays:\s*(full|captions-only)\s*$/im.exec(brief);
  return m ? (m[1]!.toLowerCase() as "full" | "captions-only") : undefined;
}

/** brief.md `PhotoHeads: on|off` (absent = off). */
export function parseBriefPhotoHeads(briefMd: string | undefined): boolean {
  if (!briefMd) return false;
  return /^PhotoHeads:\s*on\s*$/im.test(briefMd);
}

/** Validates `appearance.photoHead.src` and its `variants` across scenes (no remote URLs, .png only, exists locally, licensed if under assets/images/). */
export function photoHeadErrors(
  scenes: Array<{ id?: unknown; characters?: Array<{ id?: unknown; appearance?: { photoHead?: { src?: unknown; variants?: Record<string, { src?: unknown } | undefined> } } }> }>,
  opts: { exists: (path: string) => boolean; videoDir: string; licensedPaths: Set<string> },
): string[] {
  const out: string[] = [];
  for (const sc of scenes) {
    const scId = String(sc?.id ?? "?");
    for (const ch of sc?.characters ?? []) {
      const chId = String(ch?.id ?? "?");
      const ph = ch?.appearance?.photoHead;
      const photos: Array<[field: string, src: unknown]> = [
        ["photoHead", ph?.src],
        ...Object.entries(ph?.variants ?? {}).map(([name, v]): [string, unknown] => [`photoHead.variants.${name}`, v?.src]),
      ];
      for (const [field, rawSrc] of photos) {
        if (typeof rawSrc !== "string" || !rawSrc.trim()) continue;
        const src = rawSrc.trim();
        if (/^https?:\/\//i.test(src)) {
          out.push(`scene ${scId} character ${chId}: ${field}.src must be a local PNG path, not a remote URL (${src})`);
          continue;
        }
        if (!/\.png$/i.test(src)) {
          out.push(`scene ${scId} character ${chId}: ${field}.src must be a .png cutout (${src})`);
          continue;
        }
        const norm = src.replace(/\\/g, "/");
        if (norm.startsWith("assets/images/")) {
          if (!opts.exists(norm)) {
            out.push(`scene ${scId} character ${chId}: missing ${field} image file ${norm}`);
          } else if (!opts.licensedPaths.has(norm)) {
            out.push(`scene ${scId} character ${chId}: ${field} image ${norm} has no license entry in assets/LICENSES.csv (use npm run add-asset)`);
          }
          continue;
        }
        const candidate = norm.startsWith("/") ? norm : `${opts.videoDir.replace(/\/$/, "")}/${norm}`;
        if (!opts.exists(candidate)) {
          out.push(`scene ${scId} character ${chId}: missing ${field} image file "${src}" in ${opts.videoDir}`);
        }
      }
    }
  }
  return out;
}

/** A payoff ending has no outro: script.md has no `## Outro` and script.json no outro scene; 16:9 videos with separate scenes always need one. */
export function endingErrors(ending: "outro" | "payoff", o: { format?: VideoFormat; mdHasOutro?: boolean; jsonHasOutro?: boolean; oneTake?: boolean }): string[] {
  if (ending !== "payoff") return [];
  if (o.format === "landscape-16x9" && !o.oneTake) return ["ending: 16:9 videos with separate scenes end on an outro scene; a payoff ending is for 9:16 videos and one-takes"];
  const out: string[] = [];
  if (o.mdHasOutro) out.push("script.md: this video ends on the payoff (Ending: payoff); remove the ## Outro section");
  if (o.jsonHasOutro) out.push("scenes: this video ends on the payoff (ending \"payoff\"); remove the outro scene");
  return out;
}

export function parseBriefMode(briefMd: string | undefined): VideoMode | undefined {
  if (!briefMd) return undefined;
  const m = briefMd.match(/^Mode:\s*(documentary|fiction)\s*$/im);
  return m ? (m[1]!.toLowerCase() as VideoMode) : undefined;
}

/** Story structures a brief can name with `Structure: <name>` (the scriptwriter's beat template). */
export const STRUCTURES = ["explainer", "top-n", "versus", "mystery", "then-vs-now", "story"] as const;
export type Structure = (typeof STRUCTURES)[number];

/** Parses optional `Structure: explainer | top-n | versus | mystery | then-vs-now | story` from brief.md. */
export function parseBriefStructure(briefMd: string | undefined): Structure | undefined {
  const raw = briefMd?.match(/^Structure:\s*(\S+)\s*$/im)?.[1]?.toLowerCase();
  return (STRUCTURES as readonly string[]).includes(raw ?? "") ? (raw as Structure) : undefined;
}

/** Non-blocking: a `Structure:` line naming an unknown structure. */
export function briefStructureWarnings(briefMd: string | undefined): string[] {
  const raw = briefMd?.match(/^Structure:\s*(.*)$/im)?.[1]?.trim();
  if (raw === undefined || parseBriefStructure(briefMd)) return [];
  return [`brief.md Structure: "${raw}" is not one of ${STRUCTURES.join(", ")}`];
}

/** True when the target duration makes this a long-form video (chapters + periodic re-hooks). */
export function isLongForm(targetDurationSeconds: number | undefined, styleBible?: StyleBible): boolean {
  return targetDurationSeconds !== undefined && targetDurationSeconds >= (styleBible?.pacing.long_form_from_s ?? 120);
}

/**
 * Non-blocking long-form checks: chapters must exist, and no stretch between re-hooks
 * (hook → first chapter, chapter → chapter, last chapter → end) may run far past `rehook_every_s`.
 * Times are estimated from word counts at the style bible's mean words-per-second.
 */
export function longFormWarnings(s: ParsedScript, ctx: { targetDurationSeconds?: number; styleBible?: StyleBible }): string[] {
  if (!isLongForm(ctx.targetDurationSeconds, ctx.styleBible)) return [];
  const [wLo, wHi] = ctx.styleBible?.pacing.words_per_second ?? [2.5, 3.0];
  const wps = (wLo + wHi) / 2;
  const [rLo, rHi] = ctx.styleBible?.pacing.rehook_every_s ?? [45, 60];
  const spoken = (t: string) => words(parseTaggedNarration(t).spokenText).length;
  if (!s.beats.some(b => b.chapter)) {
    return [`long-form video (${ctx.targetDurationSeconds} s) has no chapters: put a "Chapter: <title>" line in the beat that opens each chapter (a new chapter every ${rLo}–${rHi} s)`];
  }
  const out: string[] = [];
  const marks: { at: number; label: string }[] = [{ at: 0, label: "the hook" }];
  let w = spoken(s.hook);
  for (const b of s.beats) {
    if (b.chapter) marks.push({ at: w / wps, label: `chapter "${b.chapter}" (${b.id})` });
    w += spoken(b.text);
  }
  marks.push({ at: w / wps, label: "the end" });
  const limit = rHi * 1.25; // word-count estimate: leave headroom before warning
  for (let i = 1; i < marks.length; i++) {
    const gap = marks[i]!.at - marks[i - 1]!.at;
    if (gap > limit)
      out.push(`about ${Math.round(gap)} s pass between ${marks[i - 1]!.label} and ${marks[i]!.label}; start a new chapter (re-hook) every ${rLo}–${rHi} s`);
  }
  return out;
}

export const MAX_TITLE_CARD_WORDS = 8;
const MAX_ON_SCREEN_PER_BEAT = 3;
const ON_SCREEN_MAX_WORDS: Record<OnScreenKind, number> = { pop: 6, list: 6, score: 8, label: 8 };
const MAX_CTA_WORDS = 30;

/** Errors in the script.md markup that isn't spoken: TitleCard, OnScreen and Cta lines. */
export function scriptMarkupErrors(s: ParsedScript): string[] {
  const errs: string[] = [];
  if (s.titleCard && words(s.titleCard).length > MAX_TITLE_CARD_WORDS)
    errs.push(`TitleCard is ${words(s.titleCard).length} words; limit ${MAX_TITLE_CARD_WORDS}`);
  for (const b of s.beats) {
    const items = b.onScreen ?? [];
    if (items.length > MAX_ON_SCREEN_PER_BEAT) errs.push(`beat ${b.id} has ${items.length} OnScreen lines; limit ${MAX_ON_SCREEN_PER_BEAT}`);
    for (const it of items) {
      if (!it.kind) errs.push(`beat ${b.id}: OnScreen "${it.text}" needs a kind — write OnScreen: <${ON_SCREEN_KINDS.join("|")}>: <text>`);
      else if (!it.text) errs.push(`beat ${b.id}: OnScreen ${it.kind} has no text`);
      else if (words(it.text).length > ON_SCREEN_MAX_WORDS[it.kind])
        errs.push(`beat ${b.id}: OnScreen ${it.kind} "${it.text}" is ${words(it.text).length} words; limit ${ON_SCREEN_MAX_WORDS[it.kind]}`);
    }
    for (const t of b.badTurns ?? []) errs.push(`beat ${b.id}: Turn "${t}" must be one of ${TURNS.join(", ")}`);
    if (b.cta !== undefined && !(CTA_KINDS as readonly string[]).includes(b.cta))
      errs.push(`beat ${b.id}: Cta "${b.cta}" must be one of ${CTA_KINDS.join(", ")}`);
  }
  return errs;
}

/**
 * Non-blocking: missing TitleCard, number pops that the beat never says, and comment calls to action
 * that are missing or doubled in long-form.
 */
export function scriptMarkupWarnings(
  s: ParsedScript,
  ctx: { channel: ChannelConfig; targetDurationSeconds?: number; styleBible?: StyleBible; overlays?: "full" | "captions-only" },
): string[] {
  const out: string[] = [];
  // A captions-only video shows no title card, like the reference hook DNA.
  if (!s.titleCard && ctx.overlays !== "captions-only") out.push(`hook has no "TitleCard:" line (3–${MAX_TITLE_CARD_WORDS} big words shown over the hook; see docs/HOOK_FORMULA.md)`);
  const digits = (t: string) => t.replace(/,/g, "");
  for (const b of s.beats) {
    for (const it of b.onScreen ?? []) {
      if (it.kind !== "pop" && it.kind !== "list" && it.kind !== "score") continue;
      for (const n of it.text.match(/\d[\d,.]*\d|\d/g) ?? [])
        if (!digits(b.text).includes(digits(n))) out.push(`beat ${b.id}: OnScreen ${it.kind} shows "${n}" but the beat never says it`);
    }
  }
  const long = isLongForm(ctx.targetDurationSeconds, ctx.styleBible);
  const cta = ctx.channel.cta;
  const comments = s.beats.filter(b => b.cta === "comment");
  for (const b of comments) {
    const n = words(parseTaggedNarration(b.text).spokenText).length;
    if (n > MAX_CTA_WORDS) out.push(`beat ${b.id} (Cta: ${b.cta}) is ${n} words; keep a call to action ≤ ${MAX_CTA_WORDS} words`);
  }
  if (!long) return out;
  if (comments.length > 1) out.push(`${comments.length} comment beats (${comments.map(b => b.id).join(", ")}); use one`);
  if (cta.commentPrompt && comments.length === 0) out.push(`long-form video has no "Cta: comment" beat (channel.json cta.commentPrompt)`);
  return out;
}

const MIN_LINKS = 3;
const MAX_TURN_GAP_S = 12;

/** Non-blocking: what makes a one-take script drag or its captions unclear. Only for videos whose camera is a one-take. */
export function oneTakeWarnings(s: ParsedScript, ctx: { maxWords: number; styleBible: Pick<StyleBible, "pacing" | "captions">; /** "places": a flight through ordinary places, which needs no chain of problems and no coloured marks. */ shot?: "world" | "places" }): string[] {
  const out: string[] = [], chained = ctx.shot !== "places";
  const [lo, hi] = ctx.styleBible.pacing.words_per_second;
  const wps = (lo + hi) / 2;
  const turns = s.beats.flatMap(b => b.turns ?? []);
  // A link is a problem that something later answers, before the next problem.
  const links = turns.filter((t, i) => t === "problem" && turns[i + 1] !== undefined && turns[i + 1] !== "problem").length;
  if (chained && links < MIN_LINKS) out.push(`the chain has ${links} link${links === 1 ? "" : "s"} (a problem, then its fix or result); aim for ${MIN_LINKS} to 5 and mark them with "Turn:" lines (docs/HOOK_FORMULA.md → 17)`);
  const count = (t: string) => words(parseTaggedNarration(t).spokenText).length;
  let at = count(s.hook), last = 0, label = "the hook";
  const gap = (to: string) => { const sec = (at - last) / wps; if (chained && sec > MAX_TURN_GAP_S) out.push(`about ${Math.round(sec)} s pass between ${label} and ${to} with no new turn; at most ${MAX_TURN_GAP_S} s`); };
  for (const b of s.beats) {
    if (b.turns?.length) { gap(`beat ${b.id}`); last = at; label = `beat ${b.id}`; }
    at += count(b.text);
  }
  gap("the end");
  const total = countWords(narrationParts(s));
  if (total > ctx.maxWords) out.push(`${total} words; a one-take video has at most ${ctx.maxWords}`);
  if (s.outro) out.push("a one-take video ends on its last picture; remove ## Outro");
  if (!chained) return out;
  for (const [id, text] of [["the hook", s.hook], ...s.beats.map(b => [`beat ${b.id}`, b.text])] as [string, string][]) {
    const p = parseTaggedNarration(text);
    for (const m of p.strayMeanings) out.push(`${id}: [${m}] needs a marked word right after it, like [${m}]*word*`);
    let from = 0;
    for (const page of paginate(p.words.map((w, i) => ({ text: w, startMs: i, endMs: i + 1 })), p.words.length, captionPageWords(ctx.styleBible.captions.max_words_on_screen))) {
      const marks = page.words.map((_, k) => p.emphasisWordIndices.includes(from + k) ? p.meanings[from + k] ?? "key" : undefined);
      const groups = marks.filter((m, k) => m && m !== marks[k - 1]).length;
      if (groups > 1) out.push(`${id}: "${page.words.map(w => w.text).join(" ")}" shows ${groups} coloured groups at once; keep one`);
      from += page.words.length;
    }
  }
  return out;
}

const MIN_ANGLE_CANDIDATES = 5;
const MIN_ANGLE_QUESTIONS = 3;
const MIN_ANGLE_LENSES = 4;
/** The guide asks for 20; the slack leaves room for Tagalog, which runs longer. */
const MAX_ANGLE_WORDS = 25;

/**
 * Non-blocking (docs/ANGLE_GUIDE.md): research.md should compare ≥ 5 angle candidates, name the covered angle,
 * use ≥ 4 different lenses, and give each candidate a short title, a surprise, ≥ 3 viewer questions and scores.
 */
export function researchAngleWarnings(researchMd: string): string[] {
  const m = researchMd.match(/^## +Angle candidates\s*$([\s\S]*?)(?=^## +|(?![\s\S]))/m);
  if (!m) return [`research.md has no "## Angle candidates" section (compare ${MIN_ANGLE_CANDIDATES}–7 angles; see docs/ANGLE_GUIDE.md)`];
  const body = m[1]!;
  const out: string[] = [];
  if (!/^\s*Covered angle:\s*\S/im.test(body)) out.push(`research.md "## Angle candidates" has no "Covered angle:" line (what everyone already said)`);
  const cands = body.split(/^### +/m).slice(1);
  if (cands.length < MIN_ANGLE_CANDIDATES) out.push(`research.md compares ${cands.length} angle candidate(s); compare ${MIN_ANGLE_CANDIDATES}–7`);
  const lenses = new Set(cands.map(c => c.match(/^\s*Lens:[ \t]*([^(\n]+)/im)?.[1]?.trim().toLowerCase()).filter(Boolean));
  if (cands.length >= MIN_ANGLE_CANDIDATES && lenses.size < MIN_ANGLE_LENSES) out.push(`research.md angles use ${lenses.size} lens(es); use at least ${MIN_ANGLE_LENSES} so they are different stories`);
  for (const c of cands) {
    const id = c.match(/^(\S+?):?\s/)?.[1] ?? "?";
    const q = c.match(/^\s*Questions:\s*$([\s\S]*?)(?=^\s*\S+:\s|(?![\s\S]))/m)?.[1] ?? "";
    const n = q.split("\n").filter(l => /^\s*-\s+\S/.test(l)).length;
    const words = (c.split("\n")[0] ?? "").replace(/^\S+?:\s/, "").replace(/\((?:recommended|owner selected)\)/gi, "").split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
    if (words > MAX_ANGLE_WORDS) out.push(`angle ${id} is ${words} words long; use one idea in 20 words or fewer`);
    for (const field of ["Short", "Surprise"]) {
      if (!new RegExp(`^\\s*${field}:[ \\t]*\\S`, "im").test(c)) out.push(`angle ${id} has no "${field}:" line`);
    }
    if (n < MIN_ANGLE_QUESTIONS) out.push(`angle ${id} lists ${n} viewer question(s); list ${MIN_ANGLE_QUESTIONS}–5`);
    if (!/^\s*Scores:/im.test(c)) out.push(`angle ${id} has no "Scores:" line (Curiosity, Audience, Information, Freshness)`);
  }
  return out;
}

/** Scales narration time & word limits when a video specifies a custom target duration (defaults to channel.json). */
export function effectiveLimits(c: ChannelConfig, targetDurationSeconds?: number): { narrationMaxSeconds: number; words: [number, number] } {
  if (!targetDurationSeconds || targetDurationSeconds === 60) {
    return { narrationMaxSeconds: c.limits.narrationMaxSeconds, words: c.limits.words };
  }
  const pad = targetDurationSeconds >= 20 ? 2 : 1;
  const narrationMaxSeconds = Math.max(8, targetDurationSeconds - pad);
  const wMin = Math.max(15, Math.round(targetDurationSeconds * 1.1));
  const wMax = Math.max(wMin + 20, Math.round(targetDurationSeconds * 3.1));
  return { narrationMaxSeconds, words: [wMin, wMax] };
}

function narrationLimit(seconds: number, c: ChannelConfig, targetDurationSeconds?: number): string[] {
  const { narrationMaxSeconds: max } = effectiveLimits(c, targetDurationSeconds);
  return seconds > max ? [`narration is ${f2(seconds)} s; limit ${max} s`] : [];
}

function sourcesInResearch(sources: string[], where: string, researchMd: string): string[] {
  const known = urlsIn(researchMd);
  return sources.filter(s => !known.has(normalizeUrl(s))).map(s => `source ${s} (${where}) is not in research.md`);
}

export function checkScriptMd(
  s: ParsedScript,
  ctx: { channel: ChannelConfig; researchMd?: string; mode?: VideoMode; targetDurationSeconds?: number; format?: VideoFormat; styleBible?: StyleBible },
): string[] {
  const c = ctx.channel;
  const isFiction = ctx.mode === "fiction";
  const errs: string[] = [...checkHookText(s.hook), ...scriptMarkupErrors(s)];
  const { words: [wMin, wMax] } = effectiveLimits(c, ctx.targetDurationSeconds);
  const n = countWords(narrationParts(s));
  if (n < wMin || n > wMax) errs.push(`narration is ${n} words; limit ${wMin}–${wMax}`);
  if (!isFiction) {
    for (const b of s.beats) {
      if (b.sources.length === 0 && !b.cta) errs.push(`beat ${b.id} has no sources`);
      errs.push(...sourcesInResearch(b.sources, `beat ${b.id}`, ctx.researchMd ?? ""));
    }
  }
  const { hookSeconds, narrationSeconds, words: measuredWords } = s.checks;
  if (hookSeconds === undefined || narrationSeconds === undefined || measuredWords === undefined || !s.narrationHash) {
    errs.push("Checks section is missing hookSeconds/narrationSeconds/words/narrationHash — run: npm run measure-hook -- --full <script.md>");
  } else if (s.narrationHash !== computeNarrationHash(s) || measuredWords !== n) {
    errs.push("Checks are stale (narration changed since it was measured) — re-run: npm run measure-hook -- --full <script.md> and copy its output into ## Checks");
  } else {
    errs.push(...hookRange(hookSeconds, c, ctx.format, ctx.styleBible), ...narrationLimit(narrationSeconds, c, ctx.targetDurationSeconds));
  }
  return errs;
}

/**
 * script.json has no metadata until the publisher runs. This fills in a stand-in so the scenes can be checked
 * before then; null when the metadata is already there.
 */
export function withStandInMetadata(j: unknown): Record<string, unknown> | null {
  if (!j || typeof j !== "object" || Array.isArray(j)) return null;
  const raw = j as Record<string, unknown>;
  if (raw.metadata !== undefined) return null;
  const topic = typeof raw.topic === "string" && raw.topic ? raw.topic : "review";
  return { ...raw, metadata: { title: topic, description: topic, hashtags: [], thumbnailText: topic } };
}

export function checkScriptJson(
  j: unknown,
  ctx: {
    channel: ChannelConfig;
    templates: TemplatesConfig;
    scriptMd: ParsedScript;
    researchMd?: string;
    mode?: VideoMode;
    /** Checks whether a local .glb model exists at assets/models/<id>.glb and is licensed in assets/LICENSES.csv. */
    checkModel?: (modelId: string) => string | null;
    /** Optional map of GLB model id -> habitat PlacementDomain (from assets/models/catalog.json). */
    modelDomains?: Record<string, PlacementDomain>;
    /** Optional map of GLB model id -> targetHeightM and footprint (from assets/models/catalog.json). */
    modelCatalog?: Readonly<Record<string, CatalogEntryInfo>>;
    targetDurationSeconds?: number;
    /** The channel's style bible (16:9 hook limit); built-in 16:9 defaults when absent. */
    styleBible?: StyleBible;
    /** The video folder's machine-sheet.json, for scenes with `scene3d.machine`. */
    machineSheet?: SheetFile;
    /** The video folder's model.json, for scenes with `scene3d.model`. */
    modelFile?: ModelFileRead;
  },
): string[] {
  const draft = withStandInMetadata(j);
  if (draft)
    return [
      "script.json: metadata: not written yet (the publisher adds it)",
      ...checkScriptJson(draft, ctx).filter(e => !e.startsWith("metadata.")),
    ];
  const parsed = ScriptJsonSchema.safeParse(j);
  if (!parsed.success)
    return parsed.error.issues.map(i => `script.json: ${i.path.join(".") || "(root)"}: ${i.message}`);
  const d = withCarriedState(resolveAutoCameras(parsed.data, ctx.styleBible?.camera).script);
  const { channel: c, templates, scriptMd: md } = ctx;
  const effectiveMode: VideoMode = d.mode ?? ctx.mode ?? "documentary";
  const isFiction = effectiveMode === "fiction";
  const targetDur = d.targetDurationSeconds ?? ctx.targetDurationSeconds;
  const errs: string[] = [];

  const labelLimits = (ctx.styleBible?.engineering ?? EngineeringSchema.parse({})).max_labels;
  errs.push(...engineeringErrors(d.scenes, ctx.machineSheet ?? {}, ctx.researchMd ?? "", FORMAT.fps,
    d.format === "landscape-16x9" ? labelLimits.landscape : labelLimits.portrait));
  errs.push(...modelErrors(d.scenes, ctx.modelFile ?? {}, ctx.machineSheet ?? {}, ctx.researchMd ?? "",
    d.format === "landscape-16x9" ? labelLimits.landscape : labelLimits.portrait));
  if (d.characterStyle !== "3d") for (const s of d.scenes) errs.push(...only3dErrors({ id: s.id, characters: s.characters ?? [] }));
  for (const s of d.scenes) for (const c of s.characters ?? []) {
    if (!c.turnsPage) continue;
    const who = c.id ?? c.role;
    if (d.characterStyle !== "3d") errs.push(`scene ${s.id}: ${who}: turnsPage is for 3D people; use handTargets`);
    else if (!turningPage(s.scene3d, c.turnsPage.piece)) errs.push(`scene ${s.id}: ${who}: turnsPage "${c.turnsPage.piece}" needs a custom set piece of that name whose first part has a \`pivot\` with negative x (the spine) and \`animate.flip\` with axis "z" and turns 0.5`);
  }
  for (const s of d.scenes) {
    if (s.scene3d?.machine && s.scene3d.model) errs.push(`scene ${s.id}: use \`machine\` or \`model\`, not both`);
  }
  errs.push(...checkScriptMd(md, { ...ctx, mode: effectiveMode, targetDurationSeconds: targetDur, format: d.format }).map(e => `script.md: ${e}`));
  if (md.status !== "approved") errs.push(`script.md is not approved (Status: ${md.status})`);
  if (d.voice !== c.voice.id) errs.push(`voice "${d.voice}" does not match channel.json voice "${c.voice.id}"`);

  // hook
  errs.push(...checkHookText(d.hook.text), ...hookRange(d.hook.measuredSeconds, c, d.format, ctx.styleBible));
  if (md.checks.hookSeconds !== undefined && Math.abs(d.hook.measuredSeconds - md.checks.hookSeconds) > 0.005)
    errs.push(`hook.measuredSeconds (${f2(d.hook.measuredSeconds)}) does not match script.md Checks hookSeconds (${f2(md.checks.hookSeconds)})`);
  errs.push(...narrationLimit(d.narrationSeconds, c, targetDur));
  if (md.checks.narrationSeconds !== undefined && Math.abs(d.narrationSeconds - md.checks.narrationSeconds) > 0.005)
    errs.push(`narrationSeconds (${f2(d.narrationSeconds)}) does not match script.md Checks narrationSeconds (${f2(md.checks.narrationSeconds)})`);

  // scene roles and order
  const first = d.scenes[0];
  if (first.role !== "hook") errs.push(`scene 1 must have role "hook" (got "${first.role}")`);
  else if (norm(first.narration) !== norm(d.hook.text)) errs.push("scene 1 narration must equal hook.text");
  const hooks = d.scenes.filter(s => s.role === "hook").length;
  if (hooks !== 1) errs.push(`script.json must have exactly one hook scene (found ${hooks})`);
  d.scenes.forEach((s, i) => {
    if (s.role === "outro" && i !== d.scenes.length - 1) errs.push(`outro scene ${s.id} must be last`);
  });
  if (!d.scenes.some(s => s.role === "body")) errs.push("script.json needs at least one body scene");

  if (d.format === "landscape-16x9") {
    if (!d.world && !d.oneTake && !d.scenes.some(s => s.role === "outro")) errs.push("16:9 videos need an outro scene (no looping ending)");
    if (targetDur === undefined) errs.push("16:9 videos need targetDurationSeconds (no 60 s default)");
  }

  // TitleCard and OnScreen lines from script.md must reach the screen
  if (md.titleCard && first.role === "hook") {
    const tp = (first.templateProps ?? {}) as Record<string, unknown>;
    const shown = ["title", "text", "label"].map(k => tp[k]).filter((v): v is string => typeof v === "string");
    if (!shown.some(v => norm(v).toLowerCase() === norm(md.titleCard!).toLowerCase()))
      errs.push(`scene ${first.id} (hook): templateProps.title must show the script.md TitleCard "${md.titleCard}"`);
  }
  for (const b of md.beats) {
    for (const it of b.onScreen ?? []) {
      if (!it.kind) continue;
      const found = d.scenes.some(sc => (sc.onScreen ?? []).some(o => o.kind === it.kind && norm(o.text).toLowerCase() === norm(it.text).toLowerCase()));
      if (!found) errs.push(`scenes: script.md OnScreen ${it.kind} "${it.text}" (beat ${b.id}) is missing from every scene's onScreen`);
    }
  }
  const ctaBeats = md.beats.filter(b => b.cta).map(b => ({ cta: b.cta!, text: norm(b.text).toLowerCase() }));
  const ctaOf = (narration: string) => {
    const n = norm(narration).toLowerCase();
    return n.length > 0 ? ctaBeats.find(b => b.text.includes(n))?.cta : undefined;
  };
  const isCtaScene = (narration: string) => ctaOf(narration) !== undefined;
  for (const sc of d.scenes) {
    const want = sc.role === "body" ? ctaOf(sc.narration) : undefined;
    if (want && sc.cta !== want) errs.push(`scene ${sc.id} speaks a "Cta: ${want}" beat; set "cta": "${want}" so its card is drawn`);
    if (sc.cta && sc.cta !== want) errs.push(`scene ${sc.id} has "cta": "${sc.cta}" but its narration is not a "Cta: ${sc.cta}" beat in script.md`);
  }
  for (const b of md.beats) {
    if (!b.chapter) continue;
    if (!d.scenes.some(sc => sc.chapter !== undefined && norm(sc.chapter).toLowerCase() === norm(b.chapter!).toLowerCase()))
      errs.push(`scenes: script.md Chapter "${b.chapter}" (beat ${b.id}) is not set as "chapter" on the scene that opens it`);
  }

  errs.push(...toiletErrors(d.scenes));
  errs.push(...worldErrors(d, ctx.styleBible ?? DEFAULT_STYLE_BIBLE));
  errs.push(...oneTakeErrors(d.oneTake ? resolveAutoCameras(d).script : d, (ctx.styleBible ?? DEFAULT_STYLE_BIBLE).world.max_cuts));

  // per-scene
  const templateNames = new Set(templates.templates.map(t => t.name));
  const poses = new Set(c.narrator.poses);
  for (const s of d.scenes) {
    if (!templateNames.has(s.template)) errs.push(`scene ${s.id}: unknown template "${s.template}"`);
    else errs.push(...checkTemplateProps(s.template, s.templateProps).map(m => `scene ${s.id}: ${m}`));
    if (!poses.has(s.pose)) errs.push(`scene ${s.id}: unknown pose "${s.pose}"`);
    if (!isFiction) {
      if (s.role === "body" && !(s.sources?.length) && !isCtaScene(s.narration)) errs.push(`scene ${s.id} (body) has no sources`);
      errs.push(...sourcesInResearch(s.sources ?? [], `scene ${s.id}`, ctx.researchMd ?? ""));
    }
    if (s.role === "shoutout" && s.template !== "shoutout") {
      errs.push(`scene ${s.id} (shoutout): must use template "shoutout"`);
    }
    if (s.role !== "outro" && s.role !== "shoutout" && !s.scene3d && !s.geoMap && !d.world) {
      errs.push(`scene ${s.id}: must include scene3d or geoMap`);
    }
    if (s.geoMap?.arrivals && s.geoMap.renderer === "globe3d") {
      errs.push(`scene ${s.id}: geoMap arrivals are drawn by renderer "svg" only`);
    }
    if (s.geoMap?.renderer === "globe3d" && (s.geoMap.labels?.length || s.geoMap.showLakes)) {
      errs.push(`scene ${s.id}: geoMap labels and showLakes work on the flat map only; remove them or drop renderer "globe3d"`);
    }
    if (s.geoMap?.renderer === "globe3d" && s.geoMap.projection === "mercator") {
      errs.push(`scene ${s.id}: geoMap renderer "globe3d" draws a globe, so it can't use projection "mercator"; remove projection or use renderer "svg"`);
    }
    if (s.geoMap && (s.geoMap.renderer === "globe3d" || s.geoMap.projection === "globe")) {
      const checks: Array<[string, number | undefined]> = [
        ["from", s.geoMap.from?.zoom],
        ["to", s.geoMap.to.zoom],
      ];
      for (const [which, z] of checks) {
        if (z !== undefined && z < 5.5) {
          errs.push(`scene ${s.id}: geoMap ${which}.zoom (${z}) is too far out and shows the entire globe in black space; set zoom >= 6.0 (and higher when pitched) so the map surface fills the frame`);
        }
        if (z !== undefined && z > 18) {
          errs.push(`scene ${s.id}: geoMap ${which}.zoom (${z}) is too close for a globe (max 18); use the flat map for city-scale views`);
        }
      }
    }
    for (const name of unknownHighlightCountries(s.geoMap?.highlightCountries ?? [])) {
      errs.push(`scene ${s.id}: geoMap highlight "${name}" not found`);
    }
    if (s.geoMap?.factions) {
      for (let fi = 0; fi < s.geoMap.factions.length; fi++) {
        const faction = s.geoMap.factions[fi]!;
        for (const name of unknownHighlightCountries(faction.countries)) {
          errs.push(`scene ${s.id}: geoMap faction[${fi}] country "${name}" not found`);
        }
      }
    }
    if (s.geoMap?.regions) {
      for (let ri = 0; ri < s.geoMap.regions.length; ri++) {
        const reg = s.geoMap.regions[ri]!;
        if (!hasGeoRegion(reg.country, reg.name)) {
          errs.push(`scene ${s.id}: geoMap region[${ri}] "${reg.name}" in "${reg.country}" not found in offline Admin-1 / map-regions data`);
        }
      }
    }
    if (s.geoMap?.territories) {
      for (let ti = 0; ti < s.geoMap.territories.length; ti++) {
        const terr = s.geoMap.territories[ti]!;
        const distinct = new Set(terr.points.map(([lon, lat]) => `${lon.toFixed(4)},${lat.toFixed(4)}`));
        if (distinct.size < 3) {
          errs.push(`scene ${s.id}: geoMap territory[${ti}] must have at least 3 distinct vertices`);
        }
        for (const [lon, lat] of terr.points) {
          if (!Number.isFinite(lon) || !Number.isFinite(lat) || lon < -180 || lon > 180 || lat < -90 || lat > 90) {
            errs.push(`scene ${s.id}: geoMap territory[${ti}] has out-of-range coordinate [${lon}, ${lat}]`);
            break;
          }
        }
      }
    }
    if (s.geoMap?.routes) {
      for (let ri = 0; ri < s.geoMap.routes.length; ri++) {
        const rt = s.geoMap.routes[ri]!;
        if (rt.waypoints.length < 2) {
          errs.push(`scene ${s.id}: geoMap route[${ri}] must have at least 2 waypoints`);
        }
      }
    }
    if (s.scene3d) {
      for (const prop of s.scene3d.props) {
        if (prop.type === "model") {
          if (!prop.model) {
            errs.push(`scene ${s.id}: prop with type "model" must set model id`);
          } else if (ctx.checkModel) {
            const mErr = ctx.checkModel(prop.model);
            if (mErr) errs.push(`scene ${s.id}: ${mErr}`);
          }
        }
      }
      errs.push(...overlappingFlagErrors(s.id, s.scene3d.props));
      // prop-ecu needs a dressing item; every focusDressing (scene or cut) must name a real one.
      const ecuShots = [
        ...(s.scene3d.camera === "prop-ecu" ? [s.scene3d.focusDressing] : []),
        ...(s.scene3d.shots ?? []).filter(sh => sh.camera === "prop-ecu").map(sh => sh.focusProp ?? sh.focusDressing ?? s.scene3d!.focusDressing),
      ];
      if (ecuShots.some(fd => fd === undefined)) errs.push(`scene ${s.id}: camera prop-ecu needs focusDressing (index into dressing) or, on a cut, focusProp (index into props)`);
      for (const fd of new Set([s.scene3d.focusDressing, ...(s.scene3d.shots ?? []).map(sh => sh.focusDressing)])) {
        if (fd !== undefined && !s.scene3d.dressing?.[fd]) errs.push(`scene ${s.id}: focusDressing ${fd} is not a dressing item`);
      }
      for (const fp of new Set((s.scene3d.shots ?? []).map(sh => sh.focusProp))) {
        if (fp !== undefined && !s.scene3d.props?.[fp]) errs.push(`scene ${s.id}: focusProp ${fp} is not a prop`);
      }
      (s.scene3d.shots ?? []).forEach((sh, k) => {
        if (sh.followTarget && !(s.characters ?? []).some(c => c.id === sh.followTarget || c.role === sh.followTarget)) {
          errs.push(`scene ${s.id}: shot ${k + 1} followTarget "${sh.followTarget}" is not a character in this scene`);
        }
      });
      if (s.scene3d.followTarget) {
        const target = s.scene3d.followTarget;
        const found = (s.characters ?? []).some(ch => ch.id === target || ch.role === target);
        if (!found) {
          errs.push(`scene ${s.id}: followTarget "${target}" does not match any character id or role in this scene`);
        }
      }
      if (s.scene3d.enclosure?.type === "prison" && s.scene3d.enclosure.ceiling === "none") {
        errs.push(`scene ${s.id}: prison enclosure must have a ceiling ("flat", "vaulted", or "beamed"), never "none"`);
      }
      // Hard-fail historical object, watercraft scale, architecture, and battle staging rules
      const WATERCRAFT_PROP_TYPES = new Set(["ship", "warship", "turtle-ship", "panokseon", "atakebune", "fishing-boat", "wooden-skiff"]);
      const watercraftProps = (s.scene3d.props ?? []).filter(p => WATERCRAFT_PROP_TYPES.has(p.type));
      const hasWater = s.scene3d.water?.layout && s.scene3d.water.layout !== "none";
      if (hasWater && watercraftProps.length === 0) {
        const handBuiltShip = (s.scene3d.setPieces ?? []).find(sp =>
          /(flagship|panokseon|geobukseon|turtle[_-]?ship|atakebune|warship|galleon|frigate|ship[_-]?hull|battleship)/i.test(sp.name),
        );
        if (handBuiltShip) {
          errs.push(`scene ${s.id}: hand-built ship setPiece "${handBuiltShip.name}" cannot replace real-scale Watercraft3D props (causes toy-raft scale); use scene3d.props with type "panokseon", "turtle-ship", "atakebune", "ship", "warship", "fishing-boat", or "wooden-skiff"`);
        }
      }
      for (const wp of watercraftProps) {
        if (wp.scale !== undefined && wp.scale < 0.35 && wp.z > -20) {
          errs.push(`scene ${s.id}: foreground watercraft "${wp.type}" has scale ${wp.scale} (< 0.35), making it look like a toy; keep foreground ships near real-life scale (0.7–1.2)`);
        }
        // Physics: ships cannot sit on/inside mountain backdrops
        if (s.scene3d.backdrop === "mountains") {
          const mtnCutoffZ = s.scene3d.water?.layout === "full" ? -82 : -11.5;
          if (wp.z <= mtnCutoffZ) {
            errs.push(`scene ${s.id}: watercraft "${wp.type}" at z=${wp.z} collides with mountain backdrop (starts at z<=${mtnCutoffZ}); keep open-sea ships in front of the mountain horizon`);
          }
        }
      }
      // Physics: prevent unintended solid hull-to-hull ship intersections (allow explicit boarding/ramming)
      const LARGE_SHIPS = new Set(["ship", "warship", "turtle-ship", "panokseon", "atakebune"]);
      const largeShips = watercraftProps.filter(p => LARGE_SHIPS.has(p.type));
      for (let ai = 0; ai < largeShips.length; ai++) {
        for (let bi = ai + 1; bi < largeShips.length; bi++) {
          const a = largeShips[ai]!;
          const b = largeShips[bi]!;
          if ((a.boarding && a.boarding !== "none") || (b.boarding && b.boarding !== "none")) continue;
          const dist = Math.hypot(a.x - b.x, a.z - b.z);
          if (dist < 3.5) {
            errs.push(`scene ${s.id}: watercraft "${a.type}" and "${b.type}" hulls physically intersect (${dist.toFixed(1)}u apart); separate them or set boarding: "gangplank" for intentional boarding`);
          }
        }
      }
      // Physics: validate on the EXACT post-battlefield-standoff coordinates rendered by Scene3D
      const stagedPhys = applyBattlefieldStandoff(s.scene3d, s.characters ?? []);
      const physScene = stagedPhys.scene3d;
      const physChars = stagedPhys.characters;
      const sceneZones = worldZonesFor(physScene);
      if (sceneZones.decks.length > 0 || sceneZones.solidVolumes.length > 0) {
        for (const ch of physChars) {
          if (ch.x !== undefined && ch.z !== undefined) {
            const deckY = deckSupportAt(sceneZones, ch.x, ch.z);
            const cy = ch.y ?? deckY ?? 0;
            if (ch.y !== undefined && deckY !== undefined && ch.y < deckY - 0.35) {
              errs.push(`scene ${s.id}: character "${ch.id ?? ch.role}" at y=${ch.y} is submerged inside ship/platform deck (deckY=${deckY.toFixed(2)}); raise y to >= ${deckY.toFixed(2)}`);
            }
            const solidHit = solidVolumeAt(sceneZones, ch.x, cy, ch.z);
            if (solidHit && physScene.placement !== "free") {
              errs.push(`scene ${s.id}: character "${ch.id ?? ch.role}" at (${ch.x}, ${cy.toFixed(2)}, ${ch.z}) clips through "${solidHit}"; stage on an open walkable deck or boarding gangplank`);
            }
          }
        }
        for (let ci = 0; ci < (physScene.crowd ?? []).length; ci++) {
          const cr = physScene.crowd![ci]!;
          const rows = cr.rows ?? 2;
          const cols = cr.cols ?? 4;
          const spacing = cr.spacing ?? 0.9;
          const rotY = cr.rotY ?? 0;
          const cosR = Math.cos(rotY);
          const sinR = Math.sin(rotY);
          const count = Math.min(rows * cols, 18);
          for (let idx = 0; idx < count; idx++) {
            const row = Math.floor(idx / cols);
            const col = idx % cols;
            const lx = (col - (cols - 1) / 2) * spacing;
            const lz = -row * spacing * 1.15;
            const wx = cr.pos[0] + lx * cosR + lz * sinR;
            const wz = cr.pos[1] - lx * sinR + lz * cosR;
            const deckY = deckSupportAt(sceneZones, wx, wz);
            if (cr.y !== undefined && deckY !== undefined && cr.y < deckY - 0.35) {
              errs.push(`scene ${s.id}: crowd[${ci}] at y=${cr.y} is submerged inside ship/platform deck (deckY=${deckY.toFixed(2)}); raise y to >= ${deckY.toFixed(2)}`);
              break;
            }
            if (physScene.placement !== "free" && sceneZones.isPointInWater(wx, wz) && deckY === undefined) {
              errs.push(`scene ${s.id}: crowd[${ci}] member overhangs open water at (${wx.toFixed(1)}, ${wz.toFixed(1)}) outside any walkable ship deck; tighten cols/spacing or move crowd inside the vessel deck`);
              break;
            }
            const wy = deckY !== undefined ? Math.max(deckY, cr.y ?? deckY) : (cr.y ?? 0);
            const solidHit = solidVolumeAt(sceneZones, wx, wy, wz);
            if (solidHit && physScene.placement !== "free") {
              errs.push(`scene ${s.id}: crowd[${ci}] clips through "${solidHit}" at (${wx.toFixed(1)}, ${wy.toFixed(2)}, ${wz.toFixed(1)}); move crowd onto an open walkable deck`);
              break;
            }
          }
        }
      }
      // Opposing & allied army density + combat kinematics on non-CU battlefield scenes
      if (s.scene3d.battlefield && s.scene3d.shot !== "CU" && s.scene3d.shot !== "ECU") {
        const allyCrowds = (s.scene3d.crowd ?? []).filter(c => c.faction === "ally").length;
        const enemyCrowds = (s.scene3d.crowd ?? []).filter(c => c.faction === "enemy").length;
        if (allyCrowds < 1 || enemyCrowds < 1) {
          errs.push(`scene ${s.id}: battlefield scene must stage BOTH "ally" and "enemy" crowd formations (found ally=${allyCrowds}, enemy=${enemyCrowds}) so opposing armies are visibly represented`);
        }
        const hasVfx = (s.scene3d.vfx?.length ?? 0) >= 1;
        const hasProjectiles = (s.scene3d.projectiles?.length ?? 0) >= 1;
        const hasCloseMelee = (s.characters ?? []).some(ch => ch.action === "sword_swing" || ch.action === "charge");
        if (!hasVfx || (!hasProjectiles && !hasCloseMelee)) {
          errs.push(`scene ${s.id}: active battlefield scene requires combat VFX and ballistic projectiles (or close melee combat)`);
        }
        // Cinematic battle VFX rule: require layered VFX (>=3) with atmosphere (ember-haze/dust-cloud/smoke) + water droplets (splash) on sea
        const vfxList = physScene.vfx ?? [];
        const hasAtmo = vfxList.some(v => v.kind === "ember-haze" || v.kind === "dust-cloud" || v.kind === "smoke");
        if (vfxList.length < 3 || !hasAtmo) {
          errs.push(`scene ${s.id}: active battlefield scene needs layered cinematic VFX (>=3 entries including smoke/ember-haze/dust-cloud)`);
        }
        if (hasWater && !vfxList.some(v => v.kind === "splash")) {
          errs.push(`scene ${s.id}: naval battlefield scene on water needs "splash" water-droplet VFX around hulls/impacts`);
        }
        // Unmanned ghost-ship check: foreground/midground open-deck battle ships (z > -24) must have crew onboard
        if (physScene.water?.layout === "full") {
          const OPEN_DECK_SHIPS = new Set(["panokseon", "atakebune", "ship", "warship"]);
          for (const sp of physScene.props ?? []) {
            if (!OPEN_DECK_SHIPS.has(sp.type) || sp.z <= -24) continue;
            const singleZone = worldZonesFor({ ...physScene, props: [sp], setPieces: [] });
            const hasCharOnDeck = physChars.some(ch => ch.x !== undefined && ch.z !== undefined && deckSupportAt(singleZone, ch.x, ch.z) !== undefined);
            const hasCrowdOnDeck = (physScene.crowd ?? []).some(cr => deckSupportAt(singleZone, cr.pos[0], cr.pos[1]) !== undefined);
            if (!hasCharOnDeck && !hasCrowdOnDeck) {
              errs.push(`scene ${s.id}: foreground/midground warship "${sp.type}" at (${sp.x}, ${sp.z}) has zero crew onboard; stage characters or a crowd formation on its deck`);
            }
          }
        }
        // Combat posture rule: soldiers/combatants and battle crowds cannot stand relaxed/idle during active battle
        const RELAXED_BATTLE_ACTIONS = new Set(["standing", "idle", "thinking", "nod", "wave", "hands_on_hips", "sit_talk", "sit_idle", "read", "whisper"]);
        for (const ch of physChars) {
          if (ch.faction === "ally" || ch.faction === "enemy" || ch.role === "soldier") {
            const act = ch.action ?? "standing";
            if (RELAXED_BATTLE_ACTIONS.has(act)) {
              errs.push(`scene ${s.id}: combatant "${ch.id ?? ch.role}" uses relaxed action "${act}" during an active battle; use a combat posture (draw_bow, aim_weapon, sword_swing, charge, pointing, dive_cover, celebrating, work_tool)`);
            }
          }
        }
        const RELAXED_CROWD_BEHAVIORS = new Set(["watch", "sit", "stroll", "dance"]);
        for (let ci = 0; ci < (physScene.crowd ?? []).length; ci++) {
          const cr = physScene.crowd![ci]!;
          const crBeh = cr.behavior ?? "watch";
          if (RELAXED_CROWD_BEHAVIORS.has(crBeh)) {
            errs.push(`scene ${s.id}: crowd[${ci}] uses relaxed behavior "${crBeh}" during an active battle; set behavior to "archery", "battle", "march", "panic", or "cheer" with wardrobe.gear weapons`);
          }
        }
      }
      const activeSceneEra = s.scene3d.era;
      const isHistoricalEra = activeSceneEra === "ancient" || activeSceneEra === "medieval" || activeSceneEra === "renaissance" || activeSceneEra === "early-modern";
      const eastAsianCtx = /(joseon|korea|korean|yi sun|china|chinese|han dynasty|three kingdoms|ming|tang|qing|japan|japanese|samurai|shogun|sengoku|edo|hanok|pagoda)/i.test(
        `${d.topic} ${s.narration} ${(s.scene3d.setPieces ?? []).map(sp => sp.name).join(" ")}`,
      );
      if (
        isHistoricalEra &&
        eastAsianCtx &&
        s.scene3d.enclosure?.type === "room" &&
        (s.scene3d.enclosure.windows === "tall" || s.scene3d.enclosure.windows === "panoramic" || s.scene3d.enclosure.windows === "blinds" || s.scene3d.enclosure.windows === "industrial")
      ) {
        errs.push(`scene ${s.id}: enclosure.windows "${s.scene3d.enclosure.windows}" renders Western/modern glass panes in an East Asian historical room; use windows: "lattice" (hanji/shoji paper screens) or "none"`);
      }
      // Dead/killed/died character X-X eyes rule
      if (/\b(patay|namatay|nasawi|dead|died|killed|corpse|slain|pagkamatay)\b/i.test(s.narration)) {
        for (const ch of physChars) {
          if ((ch.action === "lying" || ch.action === "seated_slumped") && ch.expression !== "dead") {
            errs.push(`scene ${s.id}: dead/fallen character "${ch.id ?? ch.role}" must use expression "dead" (X X eyes) rather than "${ch.expression ?? "neutral"}"`);
          }
        }
      }
      // Research-backed historical attire rules (headwear, upper/lower garments, capes/outerwear, footwear, accessories)
      errs.push(...(d.characterStyle === "3d" ? periodErrors({ id: s.id, era: activeSceneEra, text: `${d.topic} ${s.narration}`, characters: physChars }) : checkHistoricalAttire(s.id, activeSceneEra, `${d.topic} ${s.narration}`, physChars)));
      if (s.scene3d.battlefield) {
        const hasBattleElements =
          (s.scene3d.crowd?.length ?? 0) > 0 ||
          (s.scene3d.projectiles?.length ?? 0) > 0 ||
          watercraftProps.length >= 2;
        if (!hasBattleElements) {
          errs.push(`scene ${s.id}: battlefield scene has no opposing crowd, projectiles, or multi-vessel fleet props — add crowd formations, ballistic projectiles, or ≥2 ships so the battle reads at real scale`);
        }
      }
      errs.push(...validateWorldPlacement(s.id, physScene, physChars, ctx.modelDomains).errors);
      // Physics: characters and crowds must not physically penetrate solid 3D props, GLB models, setPieces, or floor dressing.
      if (physScene.placement !== "free") {
        const resolvedDressing = physScene.dressing?.length
          ? resolveDressingLayout(
              physScene.dressing,
              collectSceneObstacles({ ...physScene, dressing: [] }, 0, undefined, undefined, ctx.modelCatalog),
            ).items
          : physScene.dressing;
        const sceneObstacles = collectSceneObstacles(
          { ...physScene, dressing: resolvedDressing },
          0,
          DRESSING_FOOTPRINT,
          WALL_DRESSING,
          ctx.modelCatalog,
        );
        if (sceneObstacles.length > 0) {
          for (const ch of physChars) {
            const act = ch.action ?? "standing";
            const cx = ch.x ?? SLOT_X[ch.position ?? "center"] ?? 0;
            const cz = ch.z ?? 0;
            const cy = ch.y ?? deckSupportAt(sceneZones, cx, cz) ?? 0;
            if (act === "carried" || cy > 1.2) continue;
            const activeObs = obstaclesForCharacterAction(sceneObstacles, standsAtOwnSeat(ch, cx, cz, sceneObstacles) ? "sit_idle" : act, cy);
            const hit = activeObs.find(ob => isPointColliding(cx, cz, [ob], CHARACTER_CORE_RADIUS));
            if (hit) {
              const sug = resolveCharacterObstacles([{ x: cx, y: cy, z: cz, action: act }], activeObs)[0]!;
              errs.push(
                `scene ${s.id}: character "${ch.id ?? ch.role}" at (${f2(cx)}, ${f2(cz)}) collides with solid object "${hit.name}" at (${f2(hit.cx)}, ${f2(hit.cz)}); move clear (e.g. x=${f2(sug.x)}, z=${f2(sug.z)})`,
              );
            }
          }
          for (let ci = 0; ci < (physScene.crowd ?? []).length; ci++) {
            const cr = physScene.crowd![ci]!;
            const rows = cr.rows ?? 2;
            const cols = cr.cols ?? 4;
            const spacing = cr.spacing ?? 0.9;
            const rotY = cr.rotY ?? 0;
            const cosR = Math.cos(rotY);
            const sinR = Math.sin(rotY);
            const count = Math.min(rows * cols, 18);
            const crAction = cr.behavior === "sit" ? "sit_idle" : "standing";
            for (let idx = 0; idx < count; idx++) {
              const row = Math.floor(idx / cols);
              const col = idx % cols;
              const lx = (col - (cols - 1) / 2) * spacing;
              const lz = -row * spacing * 1.15;
              const wx = cr.pos[0] + lx * cosR + lz * sinR;
              const wz = cr.pos[1] - lx * sinR + lz * cosR;
              const deckY = deckSupportAt(sceneZones, wx, wz);
              const wy = deckY !== undefined ? Math.max(deckY, cr.y ?? deckY) : (cr.y ?? 0);
              if (wy > 1.2) continue;
              const activeObs = obstaclesForCharacterAction(sceneObstacles, crAction, wy);
              const hit = activeObs.find(ob => isPointColliding(wx, wz, [ob], CHARACTER_CORE_RADIUS));
              if (hit) {
                errs.push(
                  `scene ${s.id}: crowd[${ci}] collides with solid object "${hit.name}" at (${f2(hit.cx)}, ${f2(hit.cz)}); move crowd or tighten cols/spacing`,
                );
                break;
              }
            }
          }
        }
      }
    }
    if (s.characters?.length) {
      const seenPos = new Set<string>();
      const seenId = new Set<string>();
      for (const ch of s.characters) {
        if (ch.x === undefined && ch.z === undefined) {
          if (seenPos.has(ch.position)) errs.push(`scene ${s.id}: duplicate character position "${ch.position}"`);
          seenPos.add(ch.position);
        }
        if (ch.id) {
          if (seenId.has(ch.id)) errs.push(`scene ${s.id}: duplicate character id "${ch.id}"`);
          seenId.add(ch.id);
        }
      }
    }
  }

  // Movie-like cinematography & lighting-arc gates (whole-video checks)
  const body3d = d.scenes.filter(s => s.role === "body" && s.scene3d);
  let flatOutdoorStreak: string[] = [];
  for (const s of body3d) {
    const s3 = s.scene3d!;
    const isOutdoor = !s3.enclosure || s3.enclosure.type === "open";
    const allCams = [s3.camera, ...(s3.shots ?? []).map(sh => sh.camera)];
    const isFlatOnly = isOutdoor && allCams.every(cam => FLAT_BROADSIDE_CAMS.has(cam));
    if (isFlatOnly) {
      flatOutdoorStreak.push(s.id);
      if (flatOutdoorStreak.length === 3) {
        errs.push(`scenes ${flatOutdoorStreak.join(", ")}: 3+ consecutive outdoor scenes use only flat broadside cameras; intercut 3/4 diagonal/raking/tracking moves (raking-bow, diagonal-sweep, deck-tracking, orbit-left, whip-push-in)`);
      }
    } else {
      flatOutdoorStreak = [];
    }
  }
  // The engineering stage has its own fixed lighting, so those scenes carry no mood of their own.
  const moodScenes = body3d.filter(s => !s.scene3d!.machine && !s.scene3d!.model && !s.scene3d!.toilet);
  if (d.presentation === "cinematic" && moodScenes.length >= 6) {
    const moods = new Set(moodScenes.map(s => s.scene3d!.lighting));
    if (moods.size < 2) {
      errs.push(`video: cinematic presentation with ${moodScenes.length} body scenes uses only one lighting mood ("${[...moods][0]}"); add at least 2 distinct lighting moods for a visual story arc`);
    }
  }

  // era & time-of-day consistency (environments, props, dressing, practicals, character attire, lighting)
  errs.push(...checkEraAndTime(d));
  errs.push(...continuityErrors(d.scenes), ...shotJoinErrors(d.scenes), ...passageErrors(d.scenes));

  // frozen narration
  const fromScenes = norm(d.scenes.map(s => s.narration).join(" "));
  const approved = norm(narrationParts(md).join(" "));
  if (fromScenes !== approved) errs.push("scene narration differs from approved script.md");

  // metadata
  const m = d.metadata;
  const maxTitle = d.format === "landscape-16x9" ? 100 : 70;
  if (m.title.length > maxTitle) errs.push(`metadata.title is ${m.title.length} chars; limit ${maxTitle}`);
  if (m.hashtags.length < 3 || m.hashtags.length > 5) errs.push(`metadata.hashtags has ${m.hashtags.length}; need 3–5`);
  const alwaysLower = new Set(c.channel.hashtagsAlways.map(h => h.toLowerCase()));
  const seenTags = new Set<string>();
  const BANNED_HASHTAGS = new Set([
    "#fyp", "#foryou", "#foryoupage", "#viral", "#trending", "#explore", "#explorepage",
    "#reels", "#tiktok", "#youtubeshorts", "#video", "#watch", "#follow", "#like", "#subscribe",
    "#random", "#funny", "#meme",
  ]);
  const storyText = [
    d.topic,
    m.title,
    m.description.replace(/https?:\/\/\S+/g, " "),
    ...d.scenes.map(s => s.narration),
    ...d.scenes.flatMap(s => s.onScreenText ?? []),
  ].join(" ");
  const storyWords = new Set(
    storyText
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter(w => w.length >= 3),
  );
  const storyCompact = storyText.toLowerCase().replace(/[^a-z0-9]/g, "");
  const isTopicGrounded = (rawTag: string): boolean => {
    const body = rawTag.replace(/^#/, "");
    const lower = body.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (lower.length < 3) return false;
    if (storyWords.has(lower) || storyCompact.includes(lower)) return true;
    // Split camelCase / snake_case / hyphenated compound tags (e.g. #AntiCorruption, #LeeKuanYew)
    const parts = body
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/[_-]+/g, " ")
      .toLowerCase()
      .split(/\s+/)
      .filter(p => p.length >= 3);
    if (parts.length > 0 && parts.some(p => storyWords.has(p) || (p.length >= 4 && [...storyWords].some(sw => sw.startsWith(p) || p.startsWith(sw))))) {
      return true;
    }
    return lower.length >= 4 && [...storyWords].some(sw => sw.startsWith(lower) || lower.startsWith(sw));
  };

  let topicTagCount = 0;
  for (const h of m.hashtags) {
    if (!/^#\S+$/.test(h)) errs.push(`metadata.hashtags "${h}" must start with # and have no spaces`);
    const low = h.toLowerCase();
    if (seenTags.has(low)) errs.push(`metadata.hashtags has duplicate tag ${h}`);
    seenTags.add(low);
    if (BANNED_HASHTAGS.has(low)) errs.push(`metadata.hashtags uses banned generic filler tag ${h}`);
    if (d.format === "landscape-16x9" && low === "#shorts") {
      errs.push("metadata.hashtags must not include #shorts on landscape-16x9 videos");
    }
    if (!alwaysLower.has(low)) {
      if (!isTopicGrounded(h)) {
        errs.push(`metadata.hashtags "${h}" is not related to the video topic/story`);
      } else {
        topicTagCount++;
      }
    }
  }
  if (d.format !== "landscape-16x9") {
    for (const h of c.channel.hashtagsAlways) if (!seenTags.has(h.toLowerCase())) errs.push(`metadata.hashtags is missing ${h}`);
  }
  if (topicTagCount < 1) {
    errs.push("metadata.hashtags must include at least 1 topic/story-specific hashtag beyond channel defaults");
  }
  const tw = words(m.thumbnailText).length;
  if (tw > MAX_THUMBNAIL_WORDS) errs.push(`metadata.thumbnailText is ${tw} words; limit ${MAX_THUMBNAIL_WORDS} (see docs/THUMBNAIL_GUIDE.md)`);
  if (norm(m.thumbnailText).toLowerCase() === norm(m.title).toLowerCase()) {
    errs.push("metadata.thumbnailText must not repeat metadata.title verbatim (tease the idea instead — see docs/THUMBNAIL_GUIDE.md)");
  }
  if (!isFiction && !/^Sources:/m.test(m.description)) errs.push('metadata.description needs a "Sources:" list');

  errs.push(...docRevealErrors(d, ctx.styleBible));
  return errs;
}

/** Style guideline (non-blocking): cap documents per video and warn if a reveal finishes too late in a short scene. */
export function docRevealWarnings(
  d: { scenes?: { id?: string; narration?: string; scene3d?: { docReveal?: unknown } }[] },
  styleBible?: StyleBible,
): string[] {
  const out: string[] = [];
  const max = styleBible?.document_reveal?.max_per_video ?? DOC_DEFAULTS.max_per_video;
  const scenes = d.scenes ?? [];
  const n = scenes.filter(s => s.scene3d?.docReveal).length;
  if (n > max) out.push(`${n} scenes use scene3d.docReveal; keep it to ${max} per video so it stays special`);

  const drCfg = styleBible?.document_reveal;
  for (const s of scenes) {
    const doc = s.scene3d?.docReveal as {
      atWord?: number;
      atPct?: number;
      style?: string;
      kind?: string;
      lines?: { text: string; hand?: boolean; atWord?: number; atPct?: number }[];
    } | undefined;
    if (!doc || typeof s.narration !== "string" || !s.narration.trim()) continue;
    const nWords = words(parseTaggedNarration(s.narration).spokenText).length;
    if (nWords <= 0) continue;
    const estS = Math.max(2.5, nWords / 2.7);
    const startS =
      typeof doc.atWord === "number"
        ? (doc.atWord / nWords) * estS
        : typeof doc.atPct === "number"
          ? doc.atPct * estS
          : 0;
    const setupS =
      (doc.style === "push-read" ? (drCfg?.push_s ?? 1.0) : 0) +
      (doc.style === "quill-macro" ? 0 : (drCfg?.lift_s ?? 0.45)) +
      (doc.style === "raise-unroll" && doc.kind === "scroll" ? (drCfg?.unroll_s ?? 0.5) : 0);
    const lines = doc.lines ?? [];
    const timedLines = lines.filter(l => l.atWord !== undefined || l.atPct !== undefined || doc.style === "quill-macro");
    const timedLinesS = timedLines.reduce(
      (sum, l) => sum + lineWriteSeconds(l.text, l.hand ?? doc.style === "quill-macro") + 0.08,
      0,
    );
    const latestLineStartS = lines.reduce((mx, l) => {
      const ws =
        typeof l.atWord === "number"
          ? (l.atWord / nWords) * estS
          : typeof l.atPct === "number"
            ? l.atPct * estS
            : 0;
      return Math.max(mx, ws);
    }, startS + setupS);
    const neededS = Math.max(startS + setupS + timedLinesS, latestLineStartS + (timedLines.length ? 0.35 : 0)) + 0.5;
    if (neededS > estS) {
      out.push(
        `scene ${s.id ?? "?"}: docReveal needs ~${f1(neededS)}s (estimated scene length ${f1(estS)}s) and may cut off blank or mid-write — move atWord earlier, use raise-unroll, or drop line atWord/atPct timings`,
      );
    }
  }
  return out;
}

const DOC_DEFAULTS = { fill_width: 0.82, max_lines: 4, max_line_chars: 22, min_text_height_pct: 3.2, max_per_video: 2 };

/**
 * Zoom-to-read documents must be readable on a phone: few short lines, text tall enough at the read pose,
 * a real holder, word timings in order and inside the narration, and only a couple per video.
 */
export function docRevealErrors(
  d: Pick<ScriptJson, "format" | "scenes">,
  styleBible?: StyleBible,
): string[] {
  const errs: string[] = [];
  const cfg = { ...DOC_DEFAULTS, ...(styleBible?.document_reveal ?? {}) };
  const docs = d.scenes.filter(s => s.scene3d?.docReveal);
  const landscape = d.format === "landscape-16x9";
  const frameAspect = landscape ? 16 / 9 : 9 / 16;
  // Space between the top UI band and the caption band (captions sit above the bottom safe zone).
  const safeTop = (styleBible?.safe_zones.top ?? 0.08) + 0.015;
  const captionTop = 1 - (styleBible?.safe_zones.bottom ?? 0.2) - 0.1 - 0.015;
  for (const s of docs) {
    const doc = s.scene3d!.docReveal!;
    const where = `scene ${s.id}: docReveal`;
    const nWords = words(parseTaggedNarration(s.narration).spokenText).length;
    if (doc.holder && !(s.characters ?? []).some(c => c.id === doc.holder || c.role === doc.holder)) {
      errs.push(`${where} holder "${doc.holder}" is not a character in this scene`);
    }
    if (doc.style === "raise-unroll" && !doc.holder) errs.push(`${where} style raise-unroll needs a holder (the character who raises it)`);
    if (doc.style === "quill-macro" && (DEVICE_KINDS.has(doc.kind) || doc.kind === "receipt")) {
      errs.push(`${where} a ${doc.kind} is not written by hand; use style push-read or raise-unroll`);
    }
    if (doc.kind === "phone" && (doc.stamp || doc.strike)) errs.push(`${where} a phone has no stamp or strike-through; put it in a message line`);
    if (doc.kind === "id-card" && doc.strike) errs.push(`${where} an id-card has no strike-through; use a stamp such as "VOID"`);
    if (doc.kind === "phone" && doc.lines.some(l => l.crossOut)) errs.push(`${where} a phone message cannot be crossed out`);
    if (doc.stamp?.onLine && doc.stamp.onLine > doc.lines.length) errs.push(`${where} stamp onLine points at line ${doc.stamp.onLine}, but there ${doc.lines.length === 1 ? "is 1 line" : `are ${doc.lines.length} lines`}`);
    if (doc.kind !== "phone" && doc.lines.some(l => l.me)) errs.push(`${where} "me" only applies to phone messages`);
    if (doc.lines.length > cfg.max_lines) errs.push(`${where} has ${doc.lines.length} lines; at most ${cfg.max_lines} so it reads at a glance`);
    doc.lines.forEach((l, k) => {
      if (l.text.length > cfg.max_line_chars) errs.push(`${where} line ${k + 1} "${l.text}" is ${l.text.length} characters; at most ${cfg.max_line_chars}`);
    });
    const timed: [string, number | undefined][] = [["the beat", doc.atWord], ...doc.lines.map((l, k) => [`line ${k + 1}`, l.atWord] as [string, number | undefined]), ...doc.lines.map((l, k) => [`line ${k + 1} crossOut`, l.crossOut?.atWord] as [string, number | undefined]), ["the stamp", doc.stamp?.atWord]];
    for (const [what, w] of timed) {
      if (w !== undefined && w >= nWords) errs.push(`${where} ${what} atWord ${w} is past the narration (${nWords} words)`);
    }
    const lineWords = doc.lines.map(l => l.atWord).filter((w): w is number => w !== undefined);
    if (lineWords.some((w, k) => k > 0 && w < lineWords[k - 1]!)) errs.push(`${where} line atWord values must go in reading order`);
    if (doc.atWord !== undefined && lineWords.some(w => w < doc.atWord!)) errs.push(`${where} a line is timed before the document appears (atWord ${doc.atWord})`);
    // Legibility at the read pose: paper fills fill_width, shrunk to fit between the UI band and the captions.
    const paperAspect = DOC_ASPECT[doc.kind];
    let widthFrac = cfg.fill_width;
    const tall = 1 / paperAspect + DOC_FRAME_EXTRA[doc.kind];
    const room = captionTop - safeTop;
    if (widthFrac * frameAspect * tall > room) widthFrac = room / (frameAspect * tall);
    const textPct = lineFontFrac(doc, paperAspect) * widthFrac * frameAspect * 100;
    if (textPct < cfg.min_text_height_pct) {
      errs.push(`${where} key lines would be ${textPct.toFixed(1)}% of the frame height (minimum ${cfg.min_text_height_pct}%); shorten the longest line`);
    }
  }
  return errs;
}

const STAND_MARGIN = 0.25;
const STAND_MIN_TOP = 0.6;

const rotate = (x: number, z: number, a: number): [number, number] =>
  [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];

const STAND_MAX_BOTTOM = 2.5;

/** Name of the first set piece whose solid part (between 0.6 m and 2.5 m height) covers ground point (x, z), or null. */
function setPieceAt(pieces: SetPieceSpec[], x: number, z: number): string | null {
  for (const piece of pieces) {
    const sc = piece.scale ?? 1;
    // Into the piece's local frame (inverse of translate → rotateY → scale).
    let [lx, lz] = rotate(x - piece.pos[0], z - piece.pos[2], -(piece.rotY ?? 0));
    lx /= sc;
    lz /= sc;
    for (const part of piece.parts) {
      // Standing on a pier/deck/raft slab is standing on the ground, not inside it.
      if (isWalkableDeckPart(piece, part)) continue;
      const [w, h, d] = part.size;
      const top = piece.pos[1] + (part.pos[1] + h / 2) * sc;
      const bottom = piece.pos[1] + (part.pos[1] - h / 2) * sc;
      if (top <= STAND_MIN_TOP || bottom >= STAND_MAX_BOTTOM) continue;
      const [px, pz] = rotate(lx - part.pos[0], lz - part.pos[2], -(part.rotY ?? 0));
      const m = STAND_MARGIN / sc;
      if (Math.abs(px) < w / 2 + m && Math.abs(pz) < d / 2 + m) return piece.name;
    }
  }
  return null;
}

/** True when a character sits down later at the seat they start beside: the render stands them in front of it. */
function standsAtOwnSeat(ch: { reactions?: { action?: string | undefined }[] | undefined }, x: number, z: number, obstacles: ObstacleOBB[]): boolean {
  return Boolean(ch.reactions?.some(r => r.action && (SEATED_ACTIONS as ReadonlySet<string>).has(r.action)) && seatPlaceAt(x, z, obstacles));
}

/** How far in front of a chair's centre its sitter sits (the seat's front half, back rest behind them). */
const SEAT_FRONT = 0.21;

/** True when ground point (x, z) is within `margin` of any part of `piece` (at any height). */
function footprintHit(piece: SetPieceSpec, x: number, z: number, margin: number): boolean {
  const sc = piece.scale ?? 1;
  let [lx, lz] = rotate(x - piece.pos[0], z - piece.pos[2], -(piece.rotY ?? 0));
  lx /= sc;
  lz /= sc;
  return piece.parts.some(part => {
    const [w, , d] = part.size;
    const [px, pz] = rotate(lx - part.pos[0], lz - part.pos[2], -(part.rotY ?? 0));
    return Math.abs(px) < w / 2 + margin / sc && Math.abs(pz) < d / 2 + margin / sc;
  });
}

function propsAsPieces(props: Array<{ type: string; x: number; z: number; rotY?: number; scale?: number }>): SetPieceSpec[] {
  const WALKABLE_WATERCRAFT = new Set(["ship", "warship", "turtle-ship", "panokseon", "atakebune", "fishing-boat", "wooden-skiff"]);
  const out: SetPieceSpec[] = [];
  for (const p of props) {
    if (WALKABLE_WATERCRAFT.has(p.type)) continue;
    const fp = PROP_FOOTPRINT[p.type as keyof typeof PROP_FOOTPRINT];
    if (!fp) continue;
    const sc = p.scale ?? 1;
    const [w, h, dd] = fp;
    const localOffX = p.type === "jeepney" ? 0.25 * sc : 0;
    const rotY = p.rotY ?? 0;
    const ox = localOffX * Math.cos(rotY);
    const oz = -localOffX * Math.sin(rotY);
    out.push({
      name: p.type,
      pos: [p.x + ox, 0, p.z + oz],
      rotY,
      scale: sc,
      parts: [{ shape: "box" as const, size: [w, h, dd] as [number, number, number], pos: [0, h / 2, 0] as [number, number, number], color: "#000000" }],
    });
  }
  return out;
}

/** Flag cloths extend 1.75 * scale along local +X (0.72 * scale for nobori); reject scenes where two flag cloths clip in 3D. */
function overlappingFlagErrors(sceneId: string, props: NonNullable<ScriptJson["scenes"][number]["scene3d"]>["props"]): string[] {
  const flags = props
    .map((p, idx) => ({ p, idx }))
    .filter(({ p }) => p.type === "flag" && p.flagSpec?.mounted !== "wall");
  if (flags.length < 2) return [];
  const ptSegDist = (px: number, pz: number, ax: number, az: number, bx: number, bz: number) => {
    const dx = bx - ax, dz = bz - az;
    const len2 = dx * dx + dz * dz;
    const t = len2 > 1e-8 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2)) : 0;
    return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
  };
  const segDist = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number, dx: number, dz: number) => {
    const cross = (ux: number, uz: number, vx: number, vz: number) => ux * vz - uz * vx;
    const d1 = cross(dx - cx, dz - cz, ax - cx, az - cz);
    const d2 = cross(dx - cx, dz - cz, bx - cx, bz - cz);
    const d3 = cross(bx - ax, bz - az, cx - ax, cz - az);
    const d4 = cross(bx - ax, bz - az, dx - ax, dz - az);
    if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return 0;
    return Math.min(
      ptSegDist(ax, az, cx, cz, dx, dz),
      ptSegDist(bx, bz, cx, cz, dx, dz),
      ptSegDist(cx, cz, ax, az, bx, bz),
      ptSegDist(dx, dz, ax, az, bx, bz),
    );
  };
  const spans = flags.map(({ p, idx }) => {
    const sc = p.scale ?? 1;
    const isNobori = p.flagSpec?.layout === "nobori-vertical";
    const w = (isNobori ? 0.72 : 1.75) * sc;
    const h = (isNobori ? 1.95 : 1.1) * sc;
    const yMid = (p.y ?? 0) + (isNobori ? 3.28 : 3.75) * sc;
    const rotY = p.rotY ?? 0;
    const cos = Math.cos(rotY), sin = Math.sin(rotY);
    const x0 = p.x + 0.04 * sc * cos, z0 = p.z - 0.04 * sc * sin;
    const x1 = p.x + (0.04 * sc + w) * cos, z1 = p.z - (0.04 * sc + w) * sin;
    const wave = (isNobori ? 0.08 : 0.14) * sc;
    return { idx, x0, z0, x1, z1, yMin: yMid - h / 2, yMax: yMid + h / 2, wave, w };
  });
  const errs: string[] = [];
  for (let i = 0; i < spans.length; i++) {
    for (let j = i + 1; j < spans.length; j++) {
      const a = spans[i]!, b = spans[j]!;
      if (a.yMax < b.yMin || b.yMax < a.yMin) continue;
      const d = segDist(a.x0, a.z0, a.x1, a.z1, b.x0, b.z0, b.x1, b.z1);
      if (d < a.wave + b.wave) {
        const need = (Math.max(a.w, b.w) + 0.12).toFixed(2);
        errs.push(`scene ${sceneId}: flag props ${a.idx} and ${b.idx} overlap in 3D (cloths clip — space flagpoles ≥ ${need}u apart or reduce scale)`);
      }
    }
  }
  return errs;
}

/** Floor dressing as set pieces (one box part each) so the same "stands inside" test applies. */
function dressingAsPieces(items: DressingItemSpec[]): SetPieceSpec[] {
  return items
    .filter(d => !WALL_DRESSING.has(d.kind))
    .map(d => {
      const [w, h, dd] = DRESSING_FOOTPRINT[d.kind];
      return {
        name: d.kind,
        pos: d.pos,
        rotY: d.rotY,
        scale: d.scale ?? 1,
        parts: [{ shape: "box" as const, size: [w, h, dd] as [number, number, number], pos: [0, h / 2, 0] as [number, number, number], color: "#000000" }],
      };
    });
}

/** A shot longer than this must keep the camera moving (a held static frame reads as dead air). */
const STATIC_SHOT_MAX_S = 3;
/** Hook DNA: the opening shot of the act holds about 0.9–1.5 s; past this the hook needs a cut. */
const HOOK_FIRST_SHOT_MAX_S = 2.5;
/** Poses that read as waiting, not doing: a hook actor in one of these at frame 0 is not mid-act. */
const PASSIVE_HOOK_ACTIONS = new Set<string>([
  "standing", "thinking", "think_chin", "arms_crossed", "lean", "nod", "head_shake", "sigh", "shrug",
  "present", "presenting", "wave", "bow_respect", "seated_slumped", "seated_perch", "seated_lounge",
]);
/** Showy scene changes (capped per video by style_bible transitions.max_showy); dissolves and cuts are not showy. */
/** Fewest set items (setPieces, props, dressing, practicals, animals) a non-ECU 3D scene should have. */
const DEFAULT_MIN_SET_ITEMS = 8;

export const SHOWY_TRANSITIONS = new Set([
  "whip_swoop", "sky_vault", "whip_pan", "speed_zoom", "slide_left", "slide_right", "slide_up", "slide_down",
  "character_wipe", "object_wipe", "shape_morph", "iris", "zoom_through", "light_leak",
  "ink_bleed", "fracture", "time_sweep", "glitch_tear",
]);
/** Transitions that carry one feeling, and the story moment each is for. The scene states that moment in `transitionReason`. */
export const EMOTIONAL_TRANSITIONS = new Map([
  ["memory_fade", "remembering or longing"],
  ["color_drain", "grief or loss"],
  ["eyelid_close", "death, sleep or losing consciousness"],
  ["shadow_creep", "dread or a threat closing in"],
  ["dawn_rise", "hope or recovery"],
  ["heartbeat", "panic or suspense"],
  ["ink_bleed", "a secret, lie or order spreading"],
  ["fracture", "betrayal or something breaking for good"],
  ["time_sweep", "years passing or a long wait"],
  ["glitch_tear", "a digital scandal, hack or false image"],
]);
/** Defaults matching style_bible.yaml pacing (used when validate passes no style bible). */
const DEFAULT_SHOT_PACING = { shot_avg_s: [2.5, 3.5] as [number, number], shot_max_s: 13, max_soft_transitions: 2 };
const spotX = (c: CharacterSpec) => c.x ?? SLOT_X[c.position];
const spotZ = (c: CharacterSpec) => c.z ?? 2.2;
/** Reacts by themselves, acts something scripted in answer, or is deliberately left out of it. */
const canRespond = (c: CharacterSpec) => {
  if (c.react === false || c.reactions?.some(r => r.action)) return true;
  const helpless = c.expression === "dead" || c.action === "lying" || c.action === "sleeping" || c.action === "carried" || SEATED_ACTIONS.has(c.action);
  return !helpless && !c.choreography?.length;
};

/** Non-blocking script.json problems (printed as warnings by npm run validate). */
const BATTLE_COMBAT_ACTIONS = new Set([
  "charge", "sword_swing", "block_shield", "cavalry_charge", "mounted_archery", "draw_bow", "loose_arrow", "aim_weapon",
]);

/** Detects battle/war scenes from active combat actions, mounted cavalry, or ballistic projectiles. */
export function isBattleScene(scene: ScriptJson["scenes"][number]): boolean {
  if (!scene.scene3d) return false;
  if ((scene.scene3d.projectiles?.length ?? 0) > 0) return true;
  const chars = scene.characters ?? [];
  return chars.some(ch => {
    const acts = [ch.action, ...(ch.reactions ?? []).map(r => r.action)];
    return Boolean(ch.mount) || acts.some(a => a !== undefined && BATTLE_COMBAT_ACTIONS.has(a));
  });
}

/** A house put together from plain parts looks like a toy beside the library's realistic ones. */
export function boxHouseWarnings(scenes: ScriptJson["scenes"]): string[] {
  const HOUSE = /(^|[^a-z])(house|hut|cottage|cabin|bahay|kubo|home|shed)([^a-z]|$)/i;
  return scenes.flatMap(s => (s.scene3d?.setPieces ?? [])
    .filter(p => !p.object && HOUSE.test(p.name) && p.parts.some(t => /roof/.test(t.shape)))
    .map(p => `scene ${s.id}: "${p.name}" is a house built from parts; use a library house (${HOUSE_STYLES.join(", ")}) for the realistic look`));
}

export function sceneWarnings(
  j: unknown,
  ctx: {
    wordsPerSecond?: number;
    /** Style bible engineering.read_wps. */
    readWps?: number;
    pacing?: { shot_avg_s: [number, number]; shot_max_s: number; max_soft_transitions: number };
    camera?: { max_move_kinds_per_video: number; impact_moves: string[] };
    transitions?: { max_showy: number; max_emotional?: number };
    staging?: { min_set_items: number };
    maxStaticSec?: number;
    modelCatalog?: Readonly<Record<string, CatalogEntryInfo>>;
    machineSheet?: SheetFile;
    modelFile?: ModelFileRead;
  } = {},
): string[] {
  const wps = ctx.wordsPerSecond ?? 2.75;
  const pacing = ctx.pacing ?? DEFAULT_SHOT_PACING;
  const camRules = ctx.camera ?? DEFAULT_CAMERA_RULES;
  const impactMoves = new Set(camRules.impact_moves);
  const parsed = ScriptJsonSchema.safeParse(withStandInMetadata(j) ?? j);
  if (!parsed.success) return [];
  const { script, choices } = resolveAutoCameras(parsed.data, camRules);
  // A living world has one camera path and no shots; worldWarnings looks after it.
  if (script.world) return [];
  /** Scenes given an impact move because an impact opens them. */
  const autoImpacts = new Set(choices.filter(c => impactMoves.has(c.camera)).map(c => c.sceneId));
  const out: string[] = [];
  out.push(...engineeringWarnings(script.scenes, { wordsPerSecond: wps, readWps: ctx.readWps ?? 3.5 }));
  out.push(...modelWarnings(script.scenes, ctx.modelFile ?? {}, wps, ctx.machineSheet?.sheet ? modelValues(resolveSheet(ctx.machineSheet.sheet)) : {}));
  if (script.look === "realistic") out.push(...realisticViewWarnings(script.scenes, ctx.modelFile ?? {}), ...boxHouseWarnings(script.scenes));
  out.push(...movementWarnings(script), ...shotJoinWarnings(script.scenes), ...passageWarnings(script.scenes));
  let shotCount = 0;
  /** Seconds the last scene's final shot ran, for a scene that plays on from it (continuesShot). */
  let lastShotSec = 0;
  let shotSeconds = 0;
  const moveKinds = new Set<string>();
  const softTransitions: string[] = [];
  const emotionalTransitions: string[] = [];
  for (const s of withCarriedState(script).scenes) {
    if (s.geoMap && (s.geoMap.renderer === "globe3d" || s.geoMap.projection === "globe")) {
      const vp = parsed.data.format === "landscape-16x9" ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 };
      const endpoints: Array<[string, { zoom?: number; pitch?: number } | undefined]> = [
        ["from", s.geoMap.from],
        ["to", s.geoMap.to],
      ];
      for (const [which, st] of endpoints) {
        if (!st || st.zoom === undefined) continue;
        const minZ = minGlobeSurfaceZoom(st.pitch ?? 0, vp);
        if (st.zoom < minZ) {
          out.push(`scene ${s.id}: geoMap ${which}.zoom (${st.zoom}) at pitch ${st.pitch ?? 0}° will be clamped to ${minZ} at render so the globe surface fills the frame without showing black space`);
        }
      }
    }
    if (s.geoMap?.territories) {
      for (let ti = 0; ti < s.geoMap.territories.length; ti++) {
        const terr = s.geoMap.territories[ti]!;
        const distinct = new Set(terr.points.map(([lon, lat]) => `${lon.toFixed(4)},${lat.toFixed(4)}`));
        const uniqueLons = new Set(terr.points.map(([lon]) => lon.toFixed(3)));
        const uniqueLats = new Set(terr.points.map(([, lat]) => lat.toFixed(3)));
        if (distinct.size === 4 && uniqueLons.size === 2 && uniqueLats.size === 2) {
          out.push(`scene ${s.id}: geoMap territory[${ti}] is a 4-point axis-aligned rectangle — use geoMap.regions[] for real sub-national regions instead of guessing bounding boxes`);
        }
      }
    }
    const carried = s.characters?.find(c => c.continues);
    if (carried && s.transition && TIME_JUMP_TRANSITIONS.has(s.transition))
      out.push(`scene ${s.id}: "${carried.id ?? carried.role}" continues from the previous scene, but ${s.transition} marks a jump in time; drop continues or use another transition`);
    if (s.role !== "outro" && s.role !== "shoutout" && s.transition && SHOWY_TRANSITIONS.has(s.transition)) softTransitions.push(`${s.id} ${s.transition}`);
    const feeling = s.transition && EMOTIONAL_TRANSITIONS.get(s.transition);
    if (s.transition && feeling) {
      if (emotionalTransitions.includes(s.transition)) out.push(`scene ${s.id}: transition ${s.transition} is already used in this video; each emotional transition works once`);
      emotionalTransitions.push(s.transition);
      if (!s.transitionReason) out.push(`scene ${s.id}: transition ${s.transition} is for ${feeling}; name that story moment in transitionReason, or remove the transition`);
      if (s.role === "hook" || s.role === "outro" || s.role === "shoutout") out.push(`scene ${s.id}: transition ${s.transition} belongs on a body scene where the story's feeling changes, not the ${s.role}`);
    }
    if (s.role !== "outro" && s.role !== "shoutout" && !s.scene3d) {
      // A map or template scene is one shot.
      shotCount += 1;
      shotSeconds += parseTaggedNarration(s.narration).words.length / wps;
    }
    if (s.role !== "outro" && s.role !== "shoutout" && showsData(s.template, s.onScreen) && s.sourceCredit === undefined && !(s.sources?.length))
      out.push(`scene ${s.id}: shows data but has no sources to credit on screen; add "sourceCredit" (e.g. "World Bank, 2024")`);
    if (s.numberTickers?.length) {
      const wordCount = parseTaggedNarration(s.narration).words.length;
      s.numberTickers.forEach((nt, nti) => {
        if (nt.atWord !== undefined && nt.atWord >= wordCount) {
          out.push(`scene ${s.id}: numberTickers[${nti}].atWord=${nt.atWord} is >= scene word count (${wordCount}); it will clamp to the last word`);
        }
      });
    }
    if (s.scene3d && (s.scene3d.enclosure?.type === "room" || s.scene3d.enclosure?.type === "prison" || s.scene3d.enclosure?.type === "car-interior" || s.scene3d.enclosure?.type === "aircraft-interior" || s.scene3d.enclosure?.type === "cockpit" || s.scene3d.enclosure?.type === "train-interior" || s.scene3d.enclosure?.type === "bus-interior")) {
      const cams = new Set([s.scene3d.camera, ...(s.scene3d.shots ?? []).map(sh => sh.camera)]);
      for (const cam of cams) {
        if (WIDE_ORBITS.has(cam)) out.push(`scene ${s.id}: camera ${cam} shows the open sides of the indoor ${s.scene3d.enclosure.type} enclosure; use it outdoors or pick orbit-left/orbit-right/arc-push`);
        if (DRONE_CAMERAS.has(cam)) out.push(`scene ${s.id}: aerial camera ${cam} rises above the indoor ${s.scene3d.enclosure.type} enclosure; use it outdoors or pick high-angle/dolly-out/orbit-left`);
      }
    }
    if (s.scene3d) {
      const hasPrisonSetPiece = s.scene3d.setPieces.some(sp => /jail|prison|cell_bars|cell_front_bars|dungeon_cell/i.test(sp.name));
      const hasPrisonRoomCue = s.scene3d.enclosure?.type === "room" && /\b(in prison|in jail|behind bars|prison cell|jail cell|dungeon|nakulong|sa loob ng kulungan|bilangguan)\b/i.test(s.narration);
      if ((hasPrisonSetPiece || hasPrisonRoomCue) && s.scene3d.enclosure?.type !== "prison") {
        out.push(`scene ${s.id}: prison scene should use enclosure.type: "prison" with a ceiling ("flat", "vaulted", or "beamed") so the cell has a seamless ceiling and no open edges`);
      }
      const hasContainerImprisonCue = /\b(furnace|pugon|cauldron|cage|kiln|oven|coffin|sealed inside|locked inside|trapped inside|ikinulong sa)\b/i.test(s.narration);
      if (hasContainerImprisonCue) {
        const hasVisibleContainment = s.scene3d.setPieces.some(sp => /bars|grate|cage|cutaway|window/i.test(sp.name));
        const solidShell = s.scene3d.setPieces.find(sp =>
          /furnace|pugon|cauldron|kiln|oven|coffin|pot/i.test(sp.name) &&
          sp.parts.some(pt => pt.shape === "lathe" && (pt.lathePreset === "pot" || pt.lathePreset === "jar" || pt.lathePreset === "vase" || pt.lathePreset === "barrel")),
        );
        if (solidShell && !hasVisibleContainment) {
          out.push(`scene ${s.id}: narration depicts imprisonment inside "${solidShell.name}", but it uses a solid opaque shell with no bars/grate/cutaway — build a cutaway/grated chamber so the prisoner is visibly trapped behind bars and bursts out on the escape word`);
        }
      }
      const hasEatCue = /\b(ate|eats|eating|devoured|bit into|kinain|kumain|kinakain)\b/i.test(s.narration);
      if (hasEatCue && (s.characters?.length ?? 0) > 0) {
        const EAT_ACTIONS = new Set(["eat_fruit", "eat_kamayan", "sit_eat"]);
        const hasEatAction = (s.characters ?? []).some(ch =>
          EAT_ACTIONS.has(ch.action) || (ch.reactions ?? []).some(r => r.action && EAT_ACTIONS.has(r.action)),
        );
        if (!hasEatAction) {
          out.push(`scene ${s.id}: narration says a character ate/consumed food or fruit, but no character performs eat_fruit, eat_kamayan, or sit_eat — stage an opening MS/CU eating beat before cutting to the next action`);
        }
      }
      const maxStaticSec = ctx.maxStaticSec ?? 3;
      const estSec = parseTaggedNarration(s.narration).words.length / wps;
      const hasCharMotion = Boolean(s.characters?.some(c =>
        (c.choreography && c.choreography.length > 1) ||
        (c.motionSegments && c.motionSegments.length > 0) ||
        (c.handTargets && c.handTargets.length > 0) ||
        (c.reactions && c.reactions.length > 0) ||
        c.eyeGlance !== undefined,
      ));
      const hasPortalDoors = s.scene3d.setPieces.some(sp => sp.parts.some(pt => pt.shape === "portal-doors"));
      if (
        s.role !== "outro" &&
        s.role !== "shoutout" &&
        s.scene3d.camera === "static" &&
        !s.scene3d.toilet &&
        !(s.scene3d.shots && s.scene3d.shots.length > 0) &&
        !hasCharMotion &&
        !s.scene3d.lightingWave &&
        !hasPortalDoors &&
        estSec > maxStaticSec
      ) {
        out.push(`scene ${s.id}: static camera holds ~${estSec.toFixed(1)}s (> ${maxStaticSec}s) with no shot cuts, character motion, lightingWave, or animated portal-doors; add a camera move, mid-scene shot, or visual progression`);
      }
    }
    if (s.scene3d && s.scene3d.enclosure?.type === "vessel") {
      const cams = new Set([s.scene3d.camera, ...(s.scene3d.shots ?? []).map(sh => sh.camera)]);
      for (const cam of cams) {
        if (DRONE_CAMERAS.has(cam)) out.push(`scene ${s.id}: aerial camera ${cam} rises outside the vessel tunnel; pick dolly-in, orbit-left, macro-prop-orbit, or object-dive`);
      }
    }
    if (s.scene3d) {
      const flights = [{ camera: s.scene3d.camera, flyTo: s.scene3d.flyTo, label: "opening shot" }, ...(s.scene3d.shots ?? []).map((sh, k) => ({ camera: sh.camera, flyTo: sh.flyTo, label: `shot ${k + 1}` }))];
      for (const f of flights)
        if (f.camera === "fly-between" && !f.flyTo) out.push(`scene ${s.id}: ${f.label} uses fly-between with no flyTo; set flyTo [x, z] to the second location`);
      if (s.scene3d.enclosure?.type === "room" || s.scene3d.enclosure?.type === "prison") {
        const allShots = [
          { shot: s.scene3d.shot, label: "opening shot" },
          ...(s.scene3d.shots ?? []).map((sh, k) => ({ shot: sh.shot, label: `shot ${k + 1}` })),
        ];
        for (const sh of allShots) {
          if (sh.shot === "WIDE") {
            out.push(`scene ${s.id}: ${sh.label} uses WIDE inside an indoor ${s.scene3d.enclosure.type}; WIDE is only allowed for outdoor environments (use MS, CU, or ECU indoors)`);
          }
        }
      }
      if (s.scene3d.enclosure?.type === "car-interior" || s.scene3d.enclosure?.type === "aircraft-interior" || s.scene3d.enclosure?.type === "cockpit" || s.scene3d.enclosure?.type === "train-interior" || s.scene3d.enclosure?.type === "bus-interior") {
        const allShots = [
          { shot: s.scene3d.shot, label: "opening shot" },
          ...(s.scene3d.shots ?? []).map((sh, k) => ({ shot: sh.shot, label: `shot ${k + 1}` })),
        ];
        for (const sh of allShots) {
          if (sh.shot !== "CU" && sh.shot !== "ECU") {
            out.push(`scene ${s.id}: ${sh.label} inside ${s.scene3d.enclosure.type} should use a close-up camera angle (shot: "CU" or "ECU") so the cabin and subjects fill the frame`);
          }
        }
      }
    }
    if (s.role !== "outro" && s.role !== "shoutout" && s.scene3d && s.scene3d.enclosure?.type !== "engineering") {
      const sc = s.scene3d;
      const minItems = ctx.staging?.min_set_items ?? DEFAULT_MIN_SET_ITEMS;
      const items = sc.setPieces.length + sc.props.length + (sc.dressing?.length ?? 0) + (sc.practicals?.length ?? 0) + (sc.animals?.length ?? 0);
      if (sc.shot !== "ECU" && items < minItems)
        out.push(`scene ${s.id}: sparse set (${items} items; at least ${minItems}): dress it like a lived-in place (setPieces, dressing, props, practicals, animals)`);
      const chars = s.characters ?? [];
      const secs = parseTaggedNarration(s.narration).words.length / wps;
      if (chars.length > 0 && secs > 3 && !chars.some(ch => ch.reactions?.length) && !(s.groupReactions?.length))
        out.push(`scene ${s.id}: ${secs.toFixed(1)}s with no character reactions; add reactions or groupReactions on the key words so the cast acts the line`);
      out.push(...authoredArmSnapWarnings(s.id, chars, secs, parseTaggedNarration(s.narration).words.length));
      for (const ch of chars) {
        const meets = [ch.action, ...(ch.reactions ?? []).map(r => r.action)].find(a => a === "hug" || a === "kneel_hug" || a === "mano_po" || a === "punch" || a === "interview_mic" || a === "dragged_away");
        if (meets && chars.length < 2)
          out.push(`scene ${s.id}: "${ch.id ?? ch.role}" uses "${meets}" with no one else in the scene; add the other person`);
        const done = [ch.action, ...(ch.reactions ?? []).map(r => r.action)].find(a => a && PARTNER_REACTION[a]);
        const others = chars.filter(o => o !== ch);
        if (done && others.length > 0 && !others.some(o => Math.hypot(spotX(o) - spotX(ch), spotZ(o) - spotZ(ch)) <= PARTNER_REACH && canRespond(o)))
          out.push(`scene ${s.id}: "${ch.id ?? ch.role}" uses "${done}" but no one reacts (everyone else is busy or more than ${PARTNER_REACH} units away); script a reaction or move someone closer`);
      }
      for (const ch of chars)
        if ((ch.action === "lying" || ch.action === "sleeping") && ch.y === undefined && !(sc.dressing ?? []).some(d => d.kind === "bed"))
          out.push(`scene ${s.id}: "${ch.id ?? ch.role}" is lying with no bed dressing and no y; set y to the top of the bunk/table it lies on, or it lies on the floor`);
      // Archers shoot from the aim: anyone holding a bow near an arrow volley's launch must be drawing or loosing it
      // (draw_bow / loose_arrow are then timed to the volley and turned side-on to the target automatically).
      for (const p of sc.projectiles ?? []) {
        if (p.kind !== "arrow" && p.kind !== "bolt") continue;
        for (const ch of chars) {
          const holdsBow = ch.appearance?.weaponOrProp?.style === "bow";
          if (!holdsBow || ch.action === "draw_bow" || ch.action === "loose_arrow" || ch.action === "mounted_archery") continue;
          if (Math.hypot(spotX(ch) - p.from[0], spotZ(ch) - p.from[2]) > ARCHER_VOLLEY_REACH) continue;
          out.push(`scene ${s.id}: archer "${ch.id ?? ch.role}" holds a bow next to the "${p.id ?? p.kind}" volley but is not shooting; give them action "draw_bow" or "loose_arrow" so they aim and release with it`);
        }
      }
      // Battle / war scene density: ensure non-close-up combat scenes stage realistic armies rather than sparse 1-on-1 duels
      if (isBattleScene(s) && sc.shot !== "CU" && sc.shot !== "ECU") {
        if (chars.length < 3) {
          out.push(`scene ${s.id}: battle scene has only ${chars.length} foreground character(s); stage at least 3 2D combatants so it reads like a real battle`);
        }
        if (!(sc.crowd && sc.crowd.length > 0)) {
          out.push(`scene ${s.id}: battle scene has no background crowd formation; add at least one scene3d.crowd block to depict the wider army`);
        }
        const stagedBf = applyBattlefieldStandoff(sc, chars);
        const allyC = factionCentroid(stagedBf.scene3d, stagedBf.characters, "ally");
        const enemyC = factionCentroid(stagedBf.scene3d, stagedBf.characters, "enemy");
        const hasMelee = chars.some(c => c.action === "sword_swing" || c.action === "block_shield" || c.action === "shove" || c.action === "punch");
        if (allyC && enemyC && !hasMelee) {
          const sep = Math.hypot(enemyC[0] - allyC[0], enemyC[2] - allyC[2]);
          if (sep < 12) {
            out.push(`scene ${s.id}: opposing "ally" and "enemy" armies are only ${sep.toFixed(1)}u apart (< 12u); add scene3d.battlefield: { separation: 24 } or wider x/z standoff distance`);
          }
        }
      }
      // Crowd regional skin-tone guardrail: warn when crowd blocks omit wardrobe.skinTones
      for (let ci = 0; ci < (sc.crowd ?? []).length; ci++) {
        const cr = sc.crowd![ci]!;
        if (!cr.wardrobe?.skinTones?.length) {
          out.push(`scene ${s.id}: crowd[${ci}] omits wardrobe.skinTones — set regional skinTones (and hairColors) matching the cast so crowd extras match the story's setting`);
        }
      }
      // Screen title jargon & missing-title guardrail: avoid "TERMINAL", "SYSTEM ALERT", etc. on 3D screens
      const JARGON_SCREEN_TITLE_RE = /^(?:system\s*alert|system\s*terminal|terminal|system|analytics|console|cmd|shell|stdout|debug(?:\s*log)?)$/i;
      const checkScreenTitle = (who: string, rawTitle: string | undefined, lines: string[] | undefined, requireTitle: boolean) => {
        const title = (rawTitle ?? "").trim();
        if (title && JARGON_SCREEN_TITLE_RE.test(title)) {
          out.push(`scene ${s.id}: ${who} uses technical jargon screen title "${title}" — use a plain story-specific title instead`);
        } else if (requireTitle && !title && (lines?.length ?? 0) < 2) {
          out.push(`scene ${s.id}: ${who} omits a screen title ("text") — add a plain story-specific title`);
        }
      };
      for (const sp of sc.setPieces) {
        for (let pi = 0; pi < sp.parts.length; pi++) {
          const part = sp.parts[pi]!;
          if (part.shape === "screen") checkScreenTitle(`setPiece "${sp.name}" part ${pi}`, part.text, part.screenLines, true);
        }
      }
      for (let pi = 0; pi < sc.props.length; pi++) {
        const prop = sc.props[pi]!;
        if (prop.hasComputer || prop.screenMotif || (prop.screenLines?.length ?? 0) > 0) {
          checkScreenTitle(`prop "${prop.type}" [${pi}]`, prop.screenTitle, prop.screenLines, false);
        }
      }
      for (let di = 0; di < (sc.dressing?.length ?? 0); di++) {
        const dr = sc.dressing![di]!;
        if (dr.kind === "tv" || dr.screenMotif || (dr.screenLines?.length ?? 0) > 0) {
          checkScreenTitle(`dressing "${dr.kind}" [${di}]`, dr.text, dr.screenLines, false);
        }
      }
      // Advisory real-world placement warnings (blocking habitat errors run in checkScriptJson)
      out.push(...validateWorldPlacement(s.id, sc, chars).warnings);
    }
    if (s.role === "hook" && s.scene3d) {
      // Reference hook DNA: frame 0 shows a person mid-act in a medium shot, then cuts to the result.
      const secs = parseTaggedNarration(s.narration).words.length / wps;
      const hasNonHumanFocus = Boolean(s.scene3d.toilet) || (isMicroscopicScene(s.scene3d) || isSpaceScene(s.scene3d) || isUnderwaterScene(s.scene3d)) && (s.scene3d.props.length > 0 || s.scene3d.setPieces.length > 0 || (s.scene3d.animals?.length ?? 0) > 0);
      if (!(s.characters?.length) && !hasNonHumanFocus) out.push(`scene ${s.id} (hook): no one is on screen; the hook DNA opens on a person already doing the act`);
      if (DRONE_CAMERAS.has(s.scene3d.camera) || s.scene3d.shot === "WIDE")
        out.push(`scene ${s.id} (hook): opens wide or aerial; open on a medium shot of the act and cut wide for its result`);
      const firstCut = (s.scene3d.toilet?.shots.slice(1) ?? s.scene3d.shots ?? []).map(sh => sh.atPct !== undefined ? sh.atPct * secs : (sh.atWord ?? 0) / wps).sort((a, b) => a - b)[0] ?? secs;
      if (firstCut > HOOK_FIRST_SHOT_MAX_S)
        out.push(`scene ${s.id} (hook): first shot runs ${firstCut.toFixed(1)}s; cut by ${HOOK_FIRST_SHOT_MAX_S}s to the act's result (hook DNA)`);
      // Grab rules: frame 0 is already moving, and someone is mid-act (not posing) on the first word.
      if (s.scene3d.camera === "static" && !s.scene3d.toilet)
        out.push(`scene ${s.id} (hook): opens on a static camera; open with a fast push on the act (low-angle-push, close-up-push, follow-actor or snap-zoom) so frame 0 already moves`);
      const chars = s.characters ?? [];
      const actsAtStart = (c: CharacterSpec) =>
        !PASSIVE_HOOK_ACTIONS.has(c.action) || (c.choreography?.length ?? 0) > 0 || (c.reactions ?? []).some(r => r.action && !PASSIVE_HOOK_ACTIONS.has(r.action) && ((r.atWord ?? Infinity) <= 1 || (r.atPct ?? Infinity) <= 0.1));
      if (chars.length > 0 && !chars.some(actsAtStart))
        out.push(`scene ${s.id} (hook): no one is mid-act at frame 0 (everyone is ${[...new Set(chars.map(c => c.action))].join("/")}); start the actor at the peak of the hook's verb (a working action, motion path or a reaction on word 0–1)`);
    }
    if (s.scene3d) {
      // Reference pacing: shots average ~3 s; a long shot is fine while the camera moves and characters act.
      const secs = parseTaggedNarration(s.narration).words.length / wps;
      const shotList = [
        // The cutaway toilet's camera never stands still: it drifts, and glides from place to place.
        { camera: s.scene3d.toilet ? "dolly-in" as const : s.scene3d.camera, opening: true, at: 0 },
        ...(s.scene3d.toilet?.shots.slice(1).map(sh => ({ ...sh, camera: "dolly-in" as const })) ?? s.scene3d.shots ?? []).map(sh => ({ camera: sh.camera, opening: false, at: sh.atPct !== undefined ? sh.atPct * secs : (sh.atWord ?? 0) / wps })),
      ].sort((a, b) => a.at - b.at);
      if (s.role !== "outro" && s.role !== "shoutout") {
        shotCount += shotList.length - (s.continuesShot || s.passage ? 1 : 0);
        shotSeconds += secs;
      }
      shotList.forEach((sh, k) => {
        const len = (shotList[k + 1]?.at ?? secs) - sh.at + (k === 0 && (s.continuesShot || s.passage) ? lastShotSec : 0);
        if (k === shotList.length - 1) lastShotSec = len;
        // A one-take has no cuts to add; its own warnings ask for a turn in the story instead.
        if (len > pacing.shot_max_s && !script.oneTake) out.push(`scene ${s.id}: shot ${k} runs ${len.toFixed(1)}s (max ${pacing.shot_max_s}s); add a cut`);
        else if (len > STATIC_SHOT_MAX_S && sh.camera === "static") out.push(`scene ${s.id}: shot ${k} holds a static camera for ${len.toFixed(1)}s; a shot over ${STATIC_SHOT_MAX_S}s needs a moving camera (dolly-in, orbit, follow-actor)`);
        if (s.role !== "outro" && s.role !== "shoutout") {
          moveKinds.add(sh.camera);
          if (impactMoves.has(sh.camera) && !(sh.opening && autoImpacts.has(s.id))) out.push(`scene ${s.id}: camera ${sh.camera} is kept for real impacts (a crash, blast or hit); use a steady push, orbit or follow otherwise`);
        }
      });
      // Furniture that overlaps (or sinks into a set piece or GLB model) is pushed apart at render; say where so the script matches.
      const resolvedDressingForWarn = s.scene3d.dressing?.length
        ? (() => {
            const fixed = collectSceneObstacles({ ...s.scene3d, dressing: [] }, 0, undefined, undefined, ctx.modelCatalog);
            const { items, moves } = resolveDressingLayout(s.scene3d.dressing, fixed);
            for (const m of moves) {
              const p = items[m.index]!.pos.map(v => Math.round(v * 100) / 100);
              out.push(`scene ${s.id}: dressing ${m.index} "${m.kind}" ${m.reason}; it renders at pos [${p.join(", ")}], so set that in the script`);
            }
            return items;
          })()
        : s.scene3d.dressing;
      // Warn if a character is within CHARACTER_OBSTACLE_RADIUS of a solid obstacle (nudged at render time).
      if (s.scene3d.placement !== "free" && (s.characters?.length ?? 0) > 0) {
        const warnObs = collectSceneObstacles(
          { ...s.scene3d, dressing: resolvedDressingForWarn },
          0,
          DRESSING_FOOTPRINT,
          WALL_DRESSING,
          ctx.modelCatalog,
        );
        if (warnObs.length > 0) {
          for (const ch of s.characters ?? []) {
            const act = ch.action ?? "standing";
            const cx = spotX(ch);
            const cz = spotZ(ch);
            const cy = ch.y ?? 0;
            if (act === "carried" || cy > 1.2) continue;
            const activeObs = obstaclesForCharacterAction(warnObs, standsAtOwnSeat(ch, cx, cz, warnObs) ? "sit_idle" : act, cy);
            const hit = activeObs.find(ob => isPointColliding(cx, cz, [ob], CHARACTER_OBSTACLE_RADIUS));
            if (hit && !isPointColliding(cx, cz, activeObs, CHARACTER_CORE_RADIUS)) {
              const sug = resolveCharacterObstacles([{ x: cx, y: cy, z: cz, action: act }], activeObs)[0]!;
              out.push(
                `scene ${s.id}: character "${ch.id ?? ch.role}" at (${f2(cx)}, ${f2(cz)}) is close to solid object "${hit.name}" and will be nudged to (${f2(sug.x)}, ${f2(sug.z)}) at render`,
              );
            }
          }
        }
      }
      // An object dive should land on the thing the narration names; without one it dives onto the followTarget.
      const dives = [
        ...(s.scene3d.camera === "object-dive" ? [{ k: "opening shot", sp: s.scene3d.focusSetPiece, fd: s.scene3d.focusDressing }] : []),
        ...(s.scene3d.shots ?? []).flatMap((sh, k) => sh.camera === "object-dive" && sh.focusProp === undefined
          ? [{ k: `shot ${k}`, sp: sh.focusSetPiece ?? (sh.focusDressing === undefined ? s.scene3d!.focusSetPiece : undefined), fd: sh.focusDressing ?? (sh.focusSetPiece === undefined ? s.scene3d!.focusDressing : undefined) }]
          : []),
      ];
      for (const dv of dives) {
        if (dv.sp === undefined && dv.fd === undefined) {
          out.push(`scene ${s.id}: object-dive (${dv.k}) has no focusSetPiece or focusDressing, so it dives onto the followTarget; name the object the narration is about`);
        }
      }
      // Warn if focusSetPiece references a name not present in scene3d.setPieces.
      const pieceNames = new Set((s.scene3d.setPieces ?? []).map(sp => sp.name));
      const focusNames = [
        ...(s.scene3d.focusSetPiece ? [s.scene3d.focusSetPiece] : []),
        ...(s.scene3d.shots ?? []).flatMap(sh => (sh.focusSetPiece ? [sh.focusSetPiece] : [])),
      ];
      for (const fn of focusNames) {
        if (!pieceNames.has(fn)) {
          out.push(`scene ${s.id}: focusSetPiece "${fn}" does not match any setPieces[].name`);
        }
      }
      // Warn against building flat square box/rounded-box boat or ship platforms instead of using real curved watercraft.
      const WATERCRAFT_PLATFORM_RE = /(^|_|-|\b)(hull|deck|boat|ship|canoe|skiff|raft|carrack|galleon|vessel)($|_|-|\b)/i;
      for (const sp of s.scene3d.setPieces ?? []) {
        if (sp.object || !WATERCRAFT_PLATFORM_RE.test(sp.name ?? "")) continue;
        const parts = sp.parts ?? [];
        if (parts.length === 0) continue;
        const hasCurvedHull = parts.some(pt => pt.shape === "boat-hull");
        if (hasCurvedHull) continue;
        const structural = parts.filter(pt => pt.shape !== "cylinder" && pt.shape !== "torus" && pt.shape !== "sphere");
        if (structural.length > 0 && structural.every(pt => pt.shape === "box" || pt.shape === "rounded-box")) {
          out.push(
            `scene ${s.id}: setPiece "${sp.name}" builds a boat/ship hull or deck from flat box primitives; use a real-scale "ship"/"wooden-skiff" prop or a curved "boat-hull" shape instead`,
          );
        }
      }
      // Warn if a standalone flag prop collides with ship sails/masts, tall solid props/setPieces, or characters.
      for (const issue of findFlagCollisions(s.scene3d.props, s.scene3d.setPieces, s.characters, s.scene3d.era)) {
        out.push(
          `scene ${s.id}: flag prop ${issue.flagIdx} collides with ${issue.obstacleLabel} (auto-nudged at render; move the flagpole clear or omit redundant deck flags on rigged ships)`,
        );
      }
      // Warn if two land vehicles overlap (auto-separated by SAT OBB solver at render).
      for (const vc of findVehicleCollisions(s.scene3d.props)) {
        out.push(
          `scene ${s.id}: vehicle prop ${vc.idxA} "${vc.labelA}" collides with vehicle prop ${vc.idxB} "${vc.labelB}" (overlap ${vc.overlap.toFixed(2)}m; auto-separated at render — space them clear)`,
        );
      }
      // Warn if a dressing obstacle sits in the camera sightline of an object-showcase shot (runtime hides it automatically).
      if (s.scene3d.dressing?.length) {
        const showcaseShots = [
          { k: "opening shot", camera: s.scene3d.camera, shot: s.scene3d.shot, sp: s.scene3d.focusSetPiece, fd: s.scene3d.focusDressing },
          ...(s.scene3d.shots ?? []).map((sh, k) => ({
            k: `shot ${k}`,
            camera: sh.camera,
            shot: sh.shot,
            sp: sh.focusSetPiece ?? (sh.focusDressing === undefined ? s.scene3d!.focusSetPiece : undefined),
            fd: sh.focusDressing ?? (sh.focusSetPiece === undefined ? s.scene3d!.focusDressing : undefined),
          })),
        ].filter(sh => sh.sp !== undefined || sh.fd !== undefined);
        const orientation = parsed.data.format === "landscape-16x9" ? "landscape" : "portrait";
        const backWallZ = (s.scene3d.enclosure?.type === "room" || s.scene3d.enclosure?.type === "prison" || Boolean(s.scene3d.envPalette?.wallColor)) ? -8.5 : undefined;
        for (const sh of showcaseShots) {
          const focusItem = sh.fd !== undefined ? s.scene3d.dressing[sh.fd] : undefined;
          const focus = sh.sp
            ? setPieceFocus(s.scene3d.setPieces, sh.sp, 0)
            : focusItem
              ? (() => {
                  const [w, h, d] = DRESSING_FOOTPRINT[focusItem.kind];
                  const sc = focusItem.scale ?? 1;
                  const y = WALL_DRESSING.has(focusItem.kind) ? focusItem.pos[1] : focusItem.pos[1] + (h * sc) / 2;
                  return { point: [focusItem.pos[0], y, focusItem.pos[2]] as [number, number, number], size: Math.max(w, h, d) * sc, rotY: focusItem.rotY ?? 0 };
                })()
              : undefined;
          if (!focus) continue;
          const sightlines = [0, 50, 100].map(f =>
            camera3dPose(sh.camera, f, 101, 0.5, {
              orientation,
              shot: sh.shot,
              ...(backWallZ !== undefined ? { backWallZ } : {}),
              focusPoint: focus.point,
              focusSize: focus.size,
              focusRotY: focus.rotY,
            }),
          );
          const blocked = hiddenShowcaseDressingIndices(s.scene3d.dressing, sightlines, sh.fd);
          for (const idx of blocked) {
            const d = s.scene3d.dressing[idx]!;
            const targetName = sh.sp ? `focusSetPiece "${sh.sp}"` : `focusDressing ${sh.fd}`;
            out.push(`scene ${s.id}: dressing ${idx} "${d.kind}" blocks camera sightline to ${targetName} (${sh.k}); auto-hidden during showcase`);
          }
          for (const blocker of findFocusSightlineBlockers(s.scene3d, sightlines.map(sl => ({ pos: sl.pos, target: sl.lookAt })), sh.sp, sh.fd)) {
            const targetName = sh.sp ? `focusSetPiece "${sh.sp}"` : `focusDressing ${sh.fd}`;
            out.push(`scene ${s.id}: ${blocker} blocks camera sightline to ${targetName} (${sh.k})`);
          }
        }
      }
      // Check character sightlines (props/dressing/setPieces & foreground characters), prop-zoom lens clearance,
      // side-profile facing coherence, and intimate WIDE/drone-reveal openings.
      if ((s.characters?.length ?? 0) > 0) {
        const orientation = parsed.data.format === "landscape-16x9" ? "landscape" : "portrait";
        const aspect = orientation === "landscape" ? 16 / 9 : 9 / 16;
        const encType = s.scene3d.enclosure?.type;
        const isIndoor = encType === "room" || encType === "prison";
        const backWallZ = (isIndoor || Boolean(s.scene3d.envPalette?.wallColor)) ? -8.5 : undefined;
        const shotsToCheck = [
          {
            k: "opening shot",
            camera: s.scene3d.camera,
            shot: s.scene3d.shot,
            followTarget: s.scene3d.followTarget,
            focusTo: s.scene3d.focusTo,
            focusSetPiece: s.scene3d.focusSetPiece,
            focusDressing: s.scene3d.focusDressing,
            focusProp: undefined as number | undefined,
          },
          ...(s.scene3d.shots ?? []).map((sh, k) => ({
            k: `shot ${k}`,
            camera: sh.camera,
            shot: sh.shot,
            followTarget: sh.followTarget ?? s.scene3d!.followTarget,
            focusTo: sh.focusTo ?? s.scene3d!.focusTo,
            focusSetPiece: sh.focusSetPiece ?? (sh.focusDressing === undefined && sh.focusProp === undefined ? s.scene3d!.focusSetPiece : undefined),
            focusDressing: sh.focusDressing ?? (sh.focusSetPiece === undefined && sh.focusProp === undefined ? s.scene3d!.focusDressing : undefined),
            focusProp: sh.focusProp,
          })),
        ];
        const allChars = s.characters ?? [];
        const charPts = allChars.map(ch => groundPoints(ch)[0]);
        const charVolumes: CharacterBodyVolume[] = allChars.flatMap((ch, i) => {
          const pt = charPts[i];
          if (!pt) return [];
          return [{
            charId: ch.id ?? ch.role,
            pos: [pt[0], ch.y ?? 0, pt[1]] as const,
            seated: ch.action ? SEATED_ACTIONS.has(ch.action) : false,
            lying: ch.action ? LYING_ACTIONS.has(ch.action) : false,
            heightScale: bodyHeightScale(bodyProportions(ch.build, ch.id ?? ch.role)),
          }];
        });
        const SEATED_BODY_SET = new Set<string>(SEATED_ACTIONS);
        const hasSceneObjects =
          (s.scene3d.props?.length ?? 0) > 0 || (s.scene3d.dressing?.length ?? 0) > 0 || (s.scene3d.setPieces?.length ?? 0) > 0;
        const SHOWCASE_CAMS = new Set(["macro-prop-orbit", "prop-ecu", "object-dive"]);

        for (const sh of shotsToCheck) {
          const effectiveShot = isIndoor && sh.shot === "WIDE" ? "MS" : sh.shot;
          const closeShot = effectiveShot === "CU" || effectiveShot === "ECU";
          const targetIdx = sh.followTarget
            ? allChars.findIndex(c => c.id === sh.followTarget || c.role === sh.followTarget)
            : -1;
          const targetCh = targetIdx >= 0 ? allChars[targetIdx] : allChars[0];
          const targetPt = (targetIdx >= 0 ? charPts[targetIdx] : charPts[0]) ?? [0, 0];
          const targetPos: [number, number, number] | undefined = targetCh
            ? [targetPt[0], targetCh.y ?? 0, targetPt[1]]
            : undefined;
          let secondaryPos: [number, number, number] | undefined;
          if (sh.focusTo !== undefined) {
            if (Array.isArray(sh.focusTo)) {
              secondaryPos = sh.focusTo;
            } else if (typeof sh.focusTo === "string") {
              const fi = allChars.findIndex(c => c.id === sh.focusTo || c.role === sh.focusTo);
              if (fi >= 0 && charPts[fi]) secondaryPos = [charPts[fi]![0], allChars[fi]!.y ?? 0, charPts[fi]![1]];
            }
          }
          if (!secondaryPos) {
            const oi = allChars.findIndex(c => c !== targetCh);
            if (oi >= 0 && charPts[oi]) secondaryPos = [charPts[oi]![0], allChars[oi]!.y ?? 0, charPts[oi]![1]];
          }
          const framedIndices = closeShot && sh.followTarget && targetIdx >= 0
            ? [targetIdx]
            : effectiveShot === "MS" && sh.followTarget && targetIdx >= 0
              ? allChars.flatMap((_, i) => {
                  const pt = charPts[i];
                  return pt && Math.hypot(pt[0] - targetPt[0], pt[1] - targetPt[1]) <= 2.5 ? [i] : [];
                })
              : sh.followTarget && targetIdx >= 0
                ? allChars.flatMap((_, i) => {
                    const pt = charPts[i];
                    return pt && Math.hypot(pt[0] - targetPt[0], pt[1] - targetPt[1]) <= 12 ? [i] : [];
                  })
                : allChars.map((_, i) => i);
          const fit = framedIndices.length
            ? frameSubjects(framedIndices.flatMap(i => (charPts[i] ? [[charPts[i]![0], 0, charPts[i]![1]] as [number, number, number]] : [])), aspect)
            : undefined;
          const focusItem = (sh.camera === "prop-ecu" || sh.camera === "object-dive") && sh.focusDressing !== undefined
            ? s.scene3d.dressing?.[sh.focusDressing]
            : undefined;
          const focus = sh.focusSetPiece
            ? setPieceFocus(s.scene3d.setPieces, sh.focusSetPiece, 0)
            : focusItem
              ? (() => {
                  const [w, h, d] = DRESSING_FOOTPRINT[focusItem.kind];
                  const sc = focusItem.scale ?? 1;
                  const y = WALL_DRESSING.has(focusItem.kind) ? focusItem.pos[1] : focusItem.pos[1] + (h * sc) / 2;
                  return { point: [focusItem.pos[0], y, focusItem.pos[2]] as [number, number, number], size: Math.max(w, h, d) * sc, rotY: focusItem.rotY ?? 0 };
                })()
              : undefined;

          const poseAt = (f: number) =>
            camera3dPose(sh.camera, f, 101, 0.5, {
              orientation,
              shot: effectiveShot,
              targetPos,
              secondaryPos,
              subject: fit?.subject,
              ...(fit ? { minDistance: fit.minDistance } : {}),
              ...(backWallZ !== undefined ? { backWallZ } : {}),
              ...(focus ? { focusPoint: focus.point, focusSize: focus.size, focusRotY: focus.rotY } : {}),
            });

          const midPose = poseAt(50);
          if (hasSceneObjects) {
            const seenObjBlockers = new Set<string>();
            const charSightlines = allChars.flatMap((ch, i) => {
              const pt = charPts[i];
              if (!pt) return [];
              const cid = ch.id ?? ch.role;
              const faceY = (ch.y ?? 0) + (ch.action && SEATED_BODY_SET.has(ch.action) ? 1.5 : 1.85);
              return [
                { charId: cid, camPos: midPose.pos, target: [pt[0], 1.25, pt[1]] as const },
                { charId: cid, camPos: midPose.pos, target: [pt[0], faceY, pt[1]] as const },
              ];
            });
            for (const b of findCharacterSightlineBlockers(s.scene3d, charSightlines, sh.focusSetPiece, sh.focusDressing)) {
              const key = `${b.charId}:${b.blocker}`;
              if (!seenObjBlockers.has(key)) {
                seenObjBlockers.add(key);
                out.push(`scene ${s.id}: ${b.blocker} blocks camera sightline to character "${b.charId}" (${sh.k})`);
              }
            }
          }

          if (sh.followTarget && targetCh && allChars.length >= 2) {
            const targetId = targetCh.id ?? targetCh.role;
            const faceY = (targetCh.y ?? 0) + (targetCh.action && SEATED_BODY_SET.has(targetCh.action) ? 1.5 : 1.85);
            const targetFace: [number, number, number] = [targetPt[0], faceY, targetPt[1]];
            const seenCharBlockers = new Set<string>();
            for (const f of [15, 50, 85]) {
              const p = f === 50 ? midPose : poseAt(f);
              for (const blockerId of findCharacterToCharacterBlockers(p.pos, targetId, targetFace, charVolumes)) {
                if (!seenCharBlockers.has(blockerId)) {
                  seenCharBlockers.add(blockerId);
                  out.push(
                    `scene ${s.id}: character "${blockerId}" blocks camera sightline to followTarget "${sh.followTarget}" (${sh.k}); use whip-push-in, over-the-shoulder, or re-stage`,
                  );
                }
              }
            }
          }

          if (SHOWCASE_CAMS.has(sh.camera)) {
            const seenLensHits = new Set<string>();
            for (const f of [0, 25, 50, 75, 100]) {
              const p = f === 50 ? midPose : poseAt(f);
              for (const cid of findLensCharacterCollisions(p.pos, charVolumes, 1.15)) {
                if (!seenLensHits.has(cid)) {
                  seenLensHits.add(cid);
                  out.push(
                    `scene ${s.id}: ${sh.camera} (${sh.k}) orbits within 1.15u of character "${cid}"; widen spacing or use an actor-aware angle (dolly-arc-settle, over-the-shoulder)`,
                  );
                }
              }
            }
          }

          const seenFacingFlips = new Set<string>();
          for (let ci = 0; ci < allChars.length; ci++) {
            const ch = allChars[ci]!;
            const pt = charPts[ci];
            if (!pt || ch.facingMode === "screen" || (ch.facing !== "left" && ch.facing !== "right")) continue;
            const cid = ch.id ?? ch.role;
            for (const f of [15, 50, 85]) {
              const p = f === 50 ? midPose : poseAt(f);
              const res = checkSideFacingCoherence(ch.facing, ch.facingMode, p.pos, [pt[0], ch.y ?? 0, pt[1]]);
              if (res.flippedToRear && !seenFacingFlips.has(cid)) {
                seenFacingFlips.add(cid);
                out.push(
                  `scene ${s.id}: camera angle (${sh.k}) turns side-facing character "${cid}" into rear view (${res.resolvedView}); use a gentler angle (dolly-arc-settle, close-up-push) or adjust facing`,
                );
              }
            }
          }
        }

        const validPts = charPts.filter((p): p is [number, number] => Boolean(p));
        const hasScaleElement =
          Boolean(s.scene3d.battlefield) ||
          Boolean(s.scene3d.crowd?.length) ||
          (s.scene3d.props ?? []).some(p => MONUMENTAL_CRAFT.has(p.type));
        if (s.role === "body" && !isIndoor && !hasScaleElement && validPts.length > 0) {
          const xs = validPts.map(p => p[0]);
          const zs = validPts.map(p => p[1]);
          const spanX = Math.max(...xs) - Math.min(...xs);
          const spanZ = Math.max(...zs) - Math.min(...zs);
          if (spanX <= 6.5 && spanZ <= 6.5) {
            const cam = s.scene3d.camera;
            const shot = s.scene3d.shot;
            if (cam === "drone-reveal" || cam === "drone-pull-away" || (shot === "WIDE" && !s.scene3d.followTarget)) {
              out.push(
                `scene ${s.id}: opening ${cam}/${shot ?? "default"} frames closely grouped characters too far away; reserve WIDE/drone-reveal for scale or geography beats and use an actor-aware MS (dolly-arc-settle, over-the-shoulder, two-shot, high-angle)`,
              );
            }
          }
        }
      }
      // Orbit cameras compress apparent horizontal spacing; warn if standing characters are packed < 2.4u apart.
      const sceneCams = [s.scene3d.camera, ...(s.scene3d.shots ?? []).map(sh => sh.camera)];
      if (sceneCams.some(c => ORBIT_CAMERAS.has(c)) && (s.characters?.length ?? 0) >= 2) {
        const standing = (s.characters ?? []).filter(ch => ch.action !== "carried" && ch.action !== "lying" && ch.action !== "sleeping" && ch.action !== "carry");
        for (let i = 0; i < standing.length; i++) {
          for (let j = i + 1; j < standing.length; j++) {
            const a = standing[i]!;
            const b = standing[j]!;
            const [ax, az] = groundPoints(a)[0] ?? [0, 0];
            const [bx, bz] = groundPoints(b)[0] ?? [0, 0];
            const dist = Math.hypot(bx - ax, bz - az);
            if (dist < MIN_ORBIT_CHAR_GAP) {
              out.push(`scene ${s.id}: orbit camera with ${a.id ?? a.role} and ${b.id ?? b.role} only ${dist.toFixed(1)}u apart (space ≥ ${MIN_ORBIT_CHAR_GAP}u so outstretched arms stay clear)`);
            }
          }
        }
      }
    }
    const pieces = [
      ...(s.scene3d?.setPieces ?? []),
      ...dressingAsPieces(s.scene3d?.dressing ?? []),
      ...propsAsPieces(s.scene3d?.props ?? []),
    ];
    if (pieces.length) {
      const SEATED_SET = new Set([
        "seated_slumped", "seated_perch", "seated_lounge", "feet_on_desk", "spin_chair",
        "sit_idle", "sit_talk", "sit_type", "sit_write", "sit_read", "sit_shocked",
        "sit_raise_hand", "sit_cheer", "sit_sleep", "sleep_desk", "wake_startled", "sit_laugh", "sit_eat", "sit_weep",
      ]);
      const SEAT_RE = /(chair|armchair|bench|sofa|stool|throne|couch|seat|desk|table|console|counter|workstation)/i;
      for (const ch of s.characters ?? []) {
        const isSeated = ch.action ? SEATED_SET.has(ch.action) : false;
        const isLying = ch.action ? LYING_ACTIONS.has(ch.action) : false;
        for (const [x, z] of groundPoints(ch)) {
          const hit = setPieceAt(pieces, x, z);
          if (hit && !(isSeated && SEAT_RE.test(hit)) && !(isLying && LYING_SURFACE_OBSTACLE_RE.test(hit))) {
            out.push(`scene ${s.id}: character "${ch.id ?? ch.role}" stands inside set piece "${hit}"`);
            break;
          }
        }
      }
    }
    // Check ground animals against thin vertical bars/posts in setPieces (e.g. cage bars cutting through an animal's head/snout).
    if ((s.scene3d?.animals?.length ?? 0) > 0 && (s.scene3d?.setPieces?.length ?? 0) > 0) {
      const FLYING_OR_AQUATIC = new Set(["vulture", "eagle", "hawk", "crow", "owl", "seagull", "pigeon", "fish", "whale", "shark"]);
      const bars: Array<{ name: string; x: number; z: number; r: number }> = [];
      for (const sp of s.scene3d?.setPieces ?? []) {
        const spScale = sp.scale ?? 1;
        const ry = sp.rotY ?? 0;
        const c = Math.cos(ry);
        const sn = Math.sin(ry);
        for (const pt of sp.parts ?? []) {
          if (pt.shape !== "cylinder" && pt.shape !== "box") continue;
          const [sx, sy, sz] = pt.size;
          if (sx > 0.25 || sz > 0.25 || sy < 0.5) continue;
          const count = pt.repeat?.count ?? 1;
          const step = pt.repeat?.step ?? [0, 0, 0];
          const mirrors = pt.mirrorX ? [1, -1] : [1];
          for (const mx of mirrors) {
            for (let k = 0; k < count; k++) {
              const lx = (pt.pos[0] + step[0] * k) * mx * spScale;
              const lz = (pt.pos[2] + step[2] * k) * spScale;
              const wx = sp.pos[0] + lx * c + lz * sn;
              const wz = sp.pos[2] - lx * sn + lz * c;
              bars.push({ name: sp.name, x: wx, z: wz, r: Math.max(sx, sz) * 0.5 * spScale });
            }
          }
        }
      }
      if (bars.length > 0) {
        for (const a of s.scene3d?.animals ?? []) {
          if (FLYING_OR_AQUATIC.has(a.species) || a.pos[1] > 1.5) continue;
          const sc = a.scale ?? 1;
          const yaw = a.rotY ?? 0;
          const fx = Math.sin(yaw);
          const fz = Math.cos(yaw);
          const samplePts: Array<[number, number, number]> = [
            [a.pos[0], a.pos[2], 0.22 * sc],
            [a.pos[0] + fx * 0.48 * sc, a.pos[2] + fz * 0.48 * sc, 0.26 * sc],
            [a.pos[0] + fx * 0.72 * sc, a.pos[2] + fz * 0.72 * sc, 0.24 * sc],
          ];
          let hitName: string | null = null;
          for (const bar of bars) {
            for (const [px, pz, rad] of samplePts) {
              if (Math.hypot(bar.x - px, bar.z - pz) < rad + bar.r) {
                hitName = bar.name;
                break;
              }
            }
            if (hitName) break;
          }
          if (hitName) {
            out.push(`scene ${s.id}: animal "${a.id ?? a.species}" clips vertical bar/post in setPiece "${hitName}" (keep animal head/snout ≥ 0.28u clear of cage bars)`);
          }
        }
      }
      // Check ground animals against solid ground setPieces (cradles, desks, carts, tables) so bodies/snouts never clip into 3D furniture.
      {
        const ENCLOSING_OR_FLAT_RE = /(cage|pen|corral|gallows|scaffold|dais|platform|stage|sidewalk|curb|road|bridge|deck|rug|carpet|floor|mural|banner|flag)/i;
        for (const a of s.scene3d?.animals ?? []) {
          if (FLYING_OR_AQUATIC.has(a.species) || a.pos[1] > 1.2) continue;
          const sc = a.scale ?? 1;
          const yaw = a.rotY ?? 0;
          const fx = Math.sin(yaw);
          const fz = Math.cos(yaw);
          const checkPts: Array<[number, number, number]> = [
            [a.pos[0], a.pos[2], 0.28 * sc],
            [a.pos[0] + fx * 0.78 * sc, a.pos[2] + fz * 0.78 * sc, 0.14 * sc],
          ];
          for (const sp of s.scene3d?.setPieces ?? []) {
            if (ENCLOSING_OR_FLAT_RE.test(sp.name)) continue;
            if (sp.pos[1] > a.pos[1] + 0.9 * sc) continue;
            if (checkPts.some(([px, pz, rad]) => footprintHit(sp, px, pz, rad))) {
              out.push(`scene ${s.id}: animal "${a.id ?? a.species}" collides with solid setPiece "${sp.name}" (space animal body and snout clear of 3D furniture)`);
              break;
            }
          }
        }
      }
      // On vertical 9:16, a CU/ECU focused on a setPiece has a narrow horizontal frame (~0.9u half-width) and crops nearby ground animals off-screen.
      if (parsed.data.format !== "landscape-16x9") {
        const allShots = [
          { shot: s.scene3d?.shot, focusSetPiece: s.scene3d?.focusSetPiece },
          ...(s.scene3d?.shots ?? []).map(sh => ({ shot: sh.shot, focusSetPiece: sh.focusSetPiece })),
        ];
        for (const sh of allShots) {
          if ((sh.shot === "CU" || sh.shot === "ECU") && sh.focusSetPiece) {
            const target = (s.scene3d?.setPieces ?? []).find(sp => sp.name === sh.focusSetPiece);
            if (!target) continue;
            for (const a of s.scene3d?.animals ?? []) {
              if (FLYING_OR_AQUATIC.has(a.species) || a.pos[1] > 1.5) continue;
              const dx = Math.abs(a.pos[0] - target.pos[0]);
              if (dx > 0.85 && dx < 2.2) {
                out.push(`scene ${s.id}: ${sh.shot} on "${target.name}" crops nearby animal "${a.id ?? a.species}" (${dx.toFixed(2)}u away horizontally on 9:16); use MS or move the animal within 0.8u so both subjects stay in frame`);
                break;
              }
            }
          }
        }
      }
    }
    // Floor-grounded furniture/architecture setPieces should sit on y ≈ 0 (not float in midair).
    {
      const FLOOR_FURNITURE_RE = /(cradle|crib|dais|gallows|cage|desk|table|bench|hearth|cart|house|keep)/i;
      for (const sp of s.scene3d?.setPieces ?? []) {
        if (FLOOR_FURNITURE_RE.test(sp.name) && sp.pos[1] > 0.05) {
          out.push(`scene ${s.id}: setPiece "${sp.name}" floats at y=${sp.pos[1]} (set pos[1] to 0 so floor furniture rests solidly on the ground)`);
        }
      }
      for (const c of s.characters ?? []) {
        const to = c.holding?.passTo;
        if (to && !(s.characters ?? []).some(o => o.id === to && o !== c)) {
          out.push(`scene ${s.id}: character "${c.id ?? c.role}" passes a gift to "${to}", who is not another character in this scene`);
        }
      }
      for (const issue of bikeRideIssues(s.characters ?? [], s.scene3d?.setPieces ?? [])) out.push(`scene ${s.id}: ${issue}`);
      // Report what gravity will move at render time, and stacks that would not stand.
      const setPieces = s.scene3d?.setPieces ?? [];
      restSetPieces(setPieces, gravityScene(s.scene3d ?? {}, s.characters ?? [])).forEach((rest, i) => {
        const name = setPieces[i]!.name;
        const fallen = rest.raised - rest.dy;
        if (rest.raised > GAP) {
          out.push(`scene ${s.id}: setPiece "${name}" dips ${rest.raised.toFixed(2)}u below its supporting tabletop or floor and is raised at render (set placement: "free" to keep it where authored)`);
        }
        if (fallen > GAP) {
          out.push(`scene ${s.id}: setPiece "${name}" floats and is lowered ${fallen.toFixed(2)}u at render (set placement: "free" to keep it where authored)`);
        }
        if (rest.unstableOn) out.push(`scene ${s.id}: setPiece "${name}" is unstable: its middle is not over "${rest.unstableOn}"`);
      });
    }
    // A sitting pose needs something to sit on: a chair, armchair, sofa, bed, bench, stool or throne under the character.
    {
      const SITTING = new Set([
        "seated_slumped", "seated_lounge", "feet_on_desk", "spin_chair",
        "sit_idle", "sit_talk", "sit_type", "sit_write", "sit_read", "sit_shocked",
        "sit_raise_hand", "sit_cheer", "sit_sleep", "sleep_desk", "wake_startled", "sit_laugh", "sit_eat", "sit_weep",
      ]);
      const SEAT_NAME = /(chair|bench|sofa|stool|throne|couch|seat|pew|bed)/i;
      const seats = [
        ...(s.scene3d?.setPieces ?? []).filter(p => SEAT_NAME.test(p.name)),
        ...dressingAsPieces((s.scene3d?.dressing ?? []).filter(d => d.kind === "chair" || d.kind === "armchair" || d.kind === "sofa" || d.kind === "bed")),
        ...propsAsPieces((s.scene3d?.props ?? []).filter(p => p.type === "papal-throne")),
      ];
      for (const ch of s.characters ?? []) {
        if (!ch.action || !SITTING.has(ch.action) || ch.y !== undefined || ch.choreography?.length) continue;
        const x = ch.x ?? SLOT_X[ch.position];
        const z = ch.z ?? 2.2;
        if (!seats.some(p => footprintHit(p, x, z, 0.35))) {
          out.push(`scene ${s.id}: character "${ch.id ?? ch.role}" sits (${ch.action}) at (${x}, ${z}) with no chair, sofa, bench or throne under them; put a seat at their spot or move them onto one`);
          continue;
        }
        // On an unturned chair the sitter sits on the seat's front, 0.21 ahead of its centre, so the seat never covers their legs.
        const chair = (s.scene3d?.dressing ?? []).find(d => d.kind === "chair" && !d.rotY && Math.abs(d.pos[0] - x) <= 0.45 && Math.abs(d.pos[2] - z) <= 0.6);
        if (chair && z < chair.pos[2] + SEAT_FRONT - 0.08) {
          out.push(`scene ${s.id}: character "${ch.id ?? ch.role}" sits behind the front of the chair at z ${chair.pos[2]}, so the seat covers their legs; set their z to ${(chair.pos[2] + SEAT_FRONT).toFixed(2)}`);
        }
      }
    }
    // Warn if a ground animal (y < 1.2) is placed too close to a character's legs (body or forward snout)
    for (const an of s.scene3d?.animals ?? []) {
      if (an.pos[1] >= 1.2) continue;
      const sc = an.scale ?? 1;
      const yaw = an.rotY ?? 0;
      const hx = an.pos[0] + Math.sin(yaw) * 0.72 * sc;
      const hz = an.pos[2] + Math.cos(yaw) * 0.72 * sc;
      for (const ch of s.characters ?? []) {
        const pts = groundPoints(ch);
        if (pts.length === 0) continue;
        const [cx, cz] = pts[0]!;
        const bodyDist = Math.hypot(an.pos[0] - cx, an.pos[2] - cz);
        const headDist = Math.hypot(hx - cx, hz - cz);
        if (bodyDist < 0.95 || headDist < 0.7) {
          out.push(`scene ${s.id}: animal "${an.id ?? an.species}" overlaps character "${ch.id ?? ch.role}"`);
          break;
        }
      }
    }
  }
  out.push(...shoutWarnings(parsed.data.scenes));
  if (shotCount >= 3) {
    const avg = shotSeconds / shotCount;
    const [lo, hi] = pacing.shot_avg_s;
    if (avg < lo) out.push(`video: shots average ${avg.toFixed(1)}s (target ${lo}–${hi}s); use fewer cuts and let moving shots run longer`);
    else if (avg > hi && !script.oneTake) out.push(`video: shots average ${avg.toFixed(1)}s (target ${lo}–${hi}s); add cuts`);
  }
  if (moveKinds.size > camRules.max_move_kinds_per_video)
    out.push(`video: ${moveKinds.size} different camera moves (${[...moveKinds].join(", ")}); keep to ${camRules.max_move_kinds_per_video} or fewer`);
  const maxShowy = ctx.transitions?.max_showy ?? 2;
  if (softTransitions.length > maxShowy)
    out.push(`video: ${softTransitions.length} showy transitions (${softTransitions.join(", ")}); keep at most ${maxShowy} and let the rest use the quick dissolve default (or camera_carry / a hard cut)`);
  const maxEmotional = ctx.transitions?.max_emotional ?? 3;
  if (emotionalTransitions.length > maxEmotional)
    out.push(`video: ${emotionalTransitions.length} emotional transitions (${emotionalTransitions.join(", ")}); keep the ${maxEmotional} strongest feelings and let the rest use the quick dissolve default`);
  return out;
}

const SHOUT_RE = /\b(shout(s|ed|ing)?|yell(s|ed|ing)?|scream(s|ed|ing)?|roar(s|ed|ing)?|bellow(s|ed|ing)?|cr(y|ies|ied) out)\b/i;

/** Scenes whose line says someone shouts/yells but no character (or reaction) uses the "shouting" expression. */
export function shoutWarnings(scenes: { id: string; narration: string; characters?: { expression?: string; reactions?: { expression?: string }[] }[] }[]): string[] {
  const out: string[] = [];
  for (const sc of scenes) {
    if (!SHOUT_RE.test(sc.narration)) continue;
    const shouting = (sc.characters ?? []).some(c => c.expression === "shouting" || (c.reactions ?? []).some(r => r.expression === "shouting"));
    if (!shouting) out.push(`scene ${sc.id}: the line says someone shouts/yells but no character has expression "shouting"`);
  }
  return out;
}

export const MAX_THUMBNAIL_CHARS_WARN = 60;
const GENERIC_THUMBNAIL_RE =
  /^(?:wait,?\s*what|no\s+way|it'?s\s+a\s+lie|nobody\s+knew|the\s+real\s+reason|you\s+won'?t\s+believe|mind\s*blown|shocking\s+truth|did\s+you\s+know|guess\s+why|unbelievable)[?!.\s]*$/i;
const THUMBNAIL_FILLER_RE =
  /\b(?:did\s+you\s+know|here'?s\s+why|here\s+is\s+why|watch\s+why|this\s+is\s+why|the\s+story\s+of|the\s+truth\s+about|ever\s+wondered|you\s+won'?t\s+believe|believe\s+it\s+or\s+not|alam\s+mo\s+ba|ito\s+ang\s+dahilan|ang\s+kwento\s+ng|hindi\s+mo\s+aakalain|totoo\s+pala|alamin\s+kung\s+bakit|panoorin\s+kung\s+bakit|grabe\s+'?(?:to|ito))\b/i;

/** Non-blocking thumbnail headline warnings: flags > 60 chars (shrinks font on mobile), generic clichés, and throat-clearing filler. */
export function thumbnailWarnings(raw: unknown): string[] {
  const meta = (raw as { metadata?: { thumbnailText?: unknown } } | null)?.metadata;
  if (!meta || typeof meta.thumbnailText !== "string") return [];
  const text = norm(meta.thumbnailText);
  if (!text) return [];
  const out: string[] = [];
  if (text.length > MAX_THUMBNAIL_CHARS_WARN) {
    out.push(`thumbnailText "${text}" is ${text.length} chars (aim for 4–8 tight words, ≤ 60 chars so it stays bold and scannable on phones; see docs/THUMBNAIL_GUIDE.md)`);
  }
  if (GENERIC_THUMBNAIL_RE.test(text)) {
    out.push(`thumbnailText "${text}" is a generic filler cliché — anchor it to a specific contrast, number, or twist from the story (see docs/THUMBNAIL_GUIDE.md)`);
  } else if (THUMBNAIL_FILLER_RE.test(text)) {
    out.push(`thumbnailText "${text}" contains throat-clearing filler — cut the lead-in and start directly on the concrete subject, action, or number (see docs/THUMBNAIL_GUIDE.md)`);
  }
  return out;
}

export const MAX_SPOKEN_SENTENCE_WORDS = 20;
export const MAX_BEAT_WORDS_WARN = 45;
/** More figures than this in one beat is too much to follow by ear (the scriptwriter aims for one, two to compare). */
export const MAX_BEAT_NUMBERS_WARN = 2;
const SPOKEN_NUMBER_RE = /\d+(?:[.,:]\d+)*/g;
const DATE_OR_YEAR_RE =
  /\b(?:(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}|(?:1\d{3}|20\d{2})|\d{1,4}\s*(?:AD|BC|BCE|CE)|taong\s+\d{1,4})\b/gi;
const META_FILLER_RE =
  /\b(?:here'?s\s+the\s+(?:crazy|wild|insane|best|craziest|wildest)\s+part|believe\s+it\s+or\s+not|fun\s+fact|i\s+love\s+this\s+twist|alam\s+mo\s+ba\s+na|this\s+is\s+where\s+(?:it|things)\s+gets?\s+(?:wild|crazy|interesting|good)|but\s+wait,?\s+there'?s\s+more|you\s+won'?t\s+believe|let'?s\s+dive\s+in|let\s+me\s+explain|so\s+basically|ito\s+na\s+ang\s+matindi|grabe\s+'?(?:to|ito))\b/i;
/** Vague summary lines and generic morals that tell the viewer something happened instead of showing what. */
const VAGUE_FILLER_RE =
  /\b(?:(?:and\s+)?(?:that|it|this)\s+changed\s+everything|things\s+got\s+(?:complicated|messy|worse)|history\s+was\s+made|it\s+just\s+goes\s+to\s+show|the\s+lesson\s+here\s+is|isn'?t\s+that\s+(?:amazing|crazy|incredible)|can\s+you\s+imagine|nagbago\s+ang\s+lahat|kaya\s+tandaan\s+natin)\b/i;
const TECHNICAL_JARGON_RE =
  /\b(?:socioeconomic|macroeconomic|microeconomic|monetary\s+policy|fiscal\s+(?:policy|deficit|consolidation)|quantitative\s+easing|sovereign\s+default|liquidity\s+crisis|geopolitical|hegemony|jurisprudence|amortization|deflationary|inflationary\s+spiral|status\s+quo|paradigm\s+shift|bureaucratic\s+inertia|stakeholders?|retrenchments?|sosyo-?ekonomik\w*|hurisdiksyon|implementasyon|oligopolistic|bilateral\s+framework|imprastraktura|kartilya|teologong|inilista\s+kalaunan)\b/i;
const AWKWARD_PHRASE_RE =
  /\b(?:due\s+to\s+the\s+fact\s+that|in\s+order\s+to|for\s+the\s+purpose\s+of|made\s+the\s+decision\s+to|at\s+the\s+end\s+of\s+the\s+day|it\s+is\s+important\s+to\s+note\s+that|needless\s+to\s+say|as\s+a\s+matter\s+of\s+fact|in\s+spite\s+of\s+the\s+fact\s+that|utilize|commence|subsequently|aforementioned|nag-?e-?espanyol|balarila|ipinagkait|pagsapit\s+ng|naungusan|espesyal\s+na\s+kapulungan|ari-?arian\s+ng\s+estado|babalang\s+video|sa\s+kadahilanang|sa\s+pamamagitan\s+ng\s+pag)\b/i;
const ACRONYM_TOKEN_RE = /\b[A-Z]{3,5}\b/g;
const COMMON_ACRONYMS = new Set(["BCE", "USA", "CEO", "VIP", "DNA", "GPS", "ATM", "SOS"]);

/** Non-blocking readability & spoken-clarity warnings for script.md (run-on sentences, multi-date cramming, dense beats, AI filler, technical jargon). */
/** Words that pivot from the twist to the why ("You see," / "because"), English and Tagalog. */
const HOOK_PIVOT_RE = /\b(you see|because|but|yet|turns out|kasi|dahil|pero|ngunit|subalit|alam mo|ang totoo)\b/i;
const HOOK_PIVOT_WORDS = 30;
/** A hook that warms up before the act: a time, place or storybook opener (English and Tagalog). */
const HOOK_SLOW_START_RE =
  /^(?:(?:in|by|back\s+in)\s+(?:the\s+)?\d{2,4}s?\b|back\s+in\b|one\s+(?:day|night|morning)\b|once\b|long\s+ago\b|years\s+ago\b|there\s+(?:was|were|lived)\b|meet\b|this\s+is\s+(?:the\s+story|a\s+story)\b|noong\b|isang\s+araw\b|minsan\b|may\s+isang\b|sa\s+taong\b|ito\s+ang\s+kwento\b)/i;
/** Flat verbs that tell instead of show; the hook's act needs a verb you can picture. */
const HOOK_WEAK_VERB_RE =
  /\b(?:was|were|is|are|had|has|did|made|got|went|became|decided|tried|started|began|wanted|naging|nagkaroon|nagpasya|sinubukan|nagsimula|gusto)\b/i;
const HOOK_WEAK_VERB_WORDS = 5;

/**
 * Non-blocking reference hook DNA (docs/HOOK_FORMULA.md → 16. The Strange Act):
 * the hook states an act, not a question, opens on the act with a vivid verb, and b1 lands the twist and pivots to the why early.
 */
export function hookDnaWarnings(s: ParsedScript): string[] {
  const out: string[] = [];
  const hook = parseTaggedNarration(s.hook).spokenText.trim();
  if (/\?\s*$/.test(hook))
    out.push("hook asks a question; the reference hook DNA states a strange act someone did (docs/HOOK_FORMULA.md → 16. The Strange Act)");
  if (HOOK_SLOW_START_RE.test(hook))
    out.push("hook warms up with a time, place or setup before the act; open on the act itself (docs/HOOK_FORMULA.md → The Grab Rules)");
  const weak = words(hook).slice(0, HOOK_WEAK_VERB_WORDS).join(" ").match(HOOK_WEAK_VERB_RE);
  if (weak && !/\?\s*$/.test(hook))
    out.push(`hook leans on a flat verb ("${weak[0]}"); use a verb you can picture (blasted, buried, drilled, swallowed) (docs/HOOK_FORMULA.md → The Grab Rules)`);
  const b1 = s.beats[0];
  if (b1) {
    const opening = words(parseTaggedNarration(b1.text).spokenText).slice(0, HOOK_PIVOT_WORDS).join(" ");
    if (!HOOK_PIVOT_RE.test(opening))
      out.push(`beat ${b1.id}: land the twist and pivot to the why ("You see," / "because" / "Kasi" / "Pero") within its first ${HOOK_PIVOT_WORDS} words (hook DNA)`);
  }
  return out;
}

export function scriptClarityWarnings(s: ParsedScript): string[] {
  const out: string[] = [];
  const hookClean = parseTaggedNarration(s.hook).spokenText;
  const hookJargon = hookClean.match(TECHNICAL_JARGON_RE);
  if (hookJargon) {
    out.push(`hook uses technical/academic jargon "${hookJargon[0]}" — use plain everyday words so anyone understands in 2 seconds`);
  }
  const hookAwkward = hookClean.match(AWKWARD_PHRASE_RE);
  if (hookAwkward) {
    out.push(`hook uses awkward or overly formal phrasing "${hookAwkward[0]}" — use simpler, direct everyday words`);
  }
  for (const b of s.beats) {
    const clean = parseTaggedNarration(b.text).spokenText;
    const beatWords = words(clean).length;
    if (beatWords > MAX_BEAT_WORDS_WARN) {
      out.push(`beat ${b.id} has ${beatWords} words (aim for ≤ ${MAX_BEAT_WORDS_WARN} words per beat so each scene stays focused on one clear idea)`);
    }
    const numbers = clean.match(SPOKEN_NUMBER_RE) ?? [];
    if (numbers.length > MAX_BEAT_NUMBERS_WARN) {
      out.push(`beat ${b.id} has ${numbers.length} numbers (${numbers.join(", ")}) — keep one, or two to compare; viewers can't hold more in one listen`);
    }
    const sentences = clean.split(/(?<=[.!?])\s+/).map(x => x.trim()).filter(Boolean);
    for (const sent of sentences) {
      const sw = words(sent).length;
      if (sw > MAX_SPOKEN_SENTENCE_WORDS) {
        out.push(`beat ${b.id} has a ${sw}-word sentence (limit ≤ ${MAX_SPOKEN_SENTENCE_WORDS} words for easy one-listen comprehension — split into two shorter sentences)`);
      }
      const dates = sent.match(DATE_OR_YEAR_RE) ?? [];
      if (dates.length >= 3) {
        out.push(`beat ${b.id} packs ${dates.length} dates/years into one sentence (${dates.join(", ")}) — spread dates across separate sentences so viewers don't lose track`);
      }
      const filler = sent.match(META_FILLER_RE);
      if (filler) {
        out.push(`beat ${b.id} uses meta-filler "${filler[0]}" — stay inside the story instead of hyping it`);
      }
      const vague = sent.match(VAGUE_FILLER_RE);
      if (vague) {
        out.push(`beat ${b.id} uses vague filler "${vague[0]}" — say what changed, for whom and how, with a concrete detail from research.md`);
      }
      const jargon = sent.match(TECHNICAL_JARGON_RE);
      if (jargon) {
        out.push(`beat ${b.id} uses technical/academic jargon "${jargon[0]}" — replace with everyday spoken words or explain it simply in the same sentence`);
      }
      const awkward = sent.match(AWKWARD_PHRASE_RE);
      if (awkward) {
        out.push(`beat ${b.id} uses awkward or overly formal phrasing "${awkward[0]}" — use simpler, direct everyday words`);
      }
      const acronyms = (sent.match(ACRONYM_TOKEN_RE) ?? []).filter(tok => !COMMON_ACRONYMS.has(tok));
      if (acronyms.length >= 3) {
        out.push(`beat ${b.id} packs ${acronyms.length} acronyms into one sentence (${acronyms.join(", ")}) — use plain words and spread technical labels across beats`);
      }
    }
  }
  const names = [...new Set(s.beats.flatMap(b => parseTaggedNarration(b.text).spokenText.match(ACRONYM_TOKEN_RE) ?? []))].filter(tok => !COMMON_ACRONYMS.has(tok));
  if (names.length > 1) {
    out.push(`script uses ${names.length} acronyms (${names.join(", ")}) — even explained ones are hard to follow; keep at most one (one per chapter in long-form) and say what the others do in plain words`);
  }
  return out;
}

/**
 * Plays each character that has authored arm moves (motionSegments / handTargets) through the scene
 * at 30 fps and warns where a joint jumps more than half its bone length in one frame.
 * atWord hand targets are placed by word position (the render plan uses real word timings).
 */
function authoredArmSnapWarnings(sceneId: string, chars: readonly CharacterSpec[], secs: number, wordCount: number): string[] {
  const out: string[] = [];
  const fps = 30;
  const durationFrames = Math.max(2, Math.round(Math.max(1, secs) * fps));
  for (const ch of chars) {
    if (!ch.motionSegments?.length && !ch.handTargets?.length) continue;
    const handTargets = ch.handTargets?.map(t => ({ ...t, atPct: t.atPct ?? (wordCount > 0 ? Math.min(1, (t.atWord ?? 0) / wordCount) : 0) }));
    const v = checkJointContinuity(ch, durationFrames, fps, handTargets ? { handTargets } : {});
    if (!v.length) continue;
    const worst = v.reduce((a, b) => (b.ratio > a.ratio ? b : a));
    out.push(
      `scene ${sceneId}: "${ch.id ?? ch.role}" ${worst.joint} snaps ${worst.ratio.toFixed(2)}× its bone length in one frame at ~${(worst.frame / fps).toFixed(2)}s; ` +
        `give that motionSegment / handTarget more time or a gentler ease (inOutCubic, smooth)`,
    );
  }
  return out;
}
