import { planPassages } from "./passages.js";
import type { ToiletStage } from "../../remotion/lib/toilet/stages.js";
import type { EngineeringNotes } from "../config/engineeringNotes.js";
import { planMachine } from "./planMachine.js";
import { cameraPath } from "../../remotion/lib/world/path.js";
import { worldCues, worldLoops } from "../../remotion/lib/world/sounds.js";
import { worldLens } from "../script/worldChecks.js";
import { planWorld } from "./planWorld.js";
import { DEFAULT_STYLE_BIBLE } from "../../remotion/lib/styleBible.js";
import { arrivalRings } from "../geo/travelTime.js";
import { planModel } from "./planModel.js";
import type { ModelFile } from "../script/modelFile.js";
import { MACHINE_SHEET_FILE, type MachineSheet } from "../script/machineSheet.js";
import { loadModelCatalog } from "../assets/modelCatalog.js";
import type { CharacterSpec, Scene3dSpec, ScriptJson } from "../script/scriptJson.js";
import { crankAngleAt } from "../../remotion/lib/engineering/motion.js";
import { parseTaggedNarration } from "../script/tags.js";
import { cameraStyleOf } from "../../remotion/lib/sceneCamera.js";
import { carryOverCharacters, expandGroupReactions } from "../script/carryOver.js";
import type { Style } from "../config/style.js";
import type { StyleBible } from "../config/styleBibleTypes.js";
import { framesAtFps } from "../config/styleBible.js";
import { rateLimitCameraEvents } from "../../remotion/lib/camera.js";
import { parseCashAmountFromText } from "../../remotion/lib/cashStack.js";
import { docTimeline } from "../../remotion/lib/docReveal.js";
import { INFOGRAPHIC_TEMPLATES, resolveInfographicTiming } from "../../remotion/lib/infographicTimeline.js";
import { evaluateGeoMapTimeline, normalizeGeoRoutes, type PlannedGeoMapTiming } from "../../remotion/lib/geoMap.js";
import { sfxForCameraMove } from "./sfx.js";
import { injectAutoObjectZoom } from "./autoObjectZoom.js";
import { FORMAT, FIT_FRAMES, MAX_FRAMES, frameFor } from "./format.js";
import { layoutFor } from "./layout.js";
import { turningPage } from "../script/turningPage.js";
import { dressCast, storyPlaces } from "../people/dressCast.js";
import { crewOf, storyYear } from "../people/crew.js";
import { yearToEra } from "../script/era.js";
import { captionPageWords, paginate } from "./captions.js";
import { creditFor, showsData } from "./sources.js";
import { NarrationTooLongError } from "./errors.js";
import type { OutroStyle, PlannedNumberTicker, RenderPlan, Role, SceneAudio, ScenePlan, StudioSfxName } from "./types.js";

const FULL: Record<Role, number> = { hook: 0.15, body: 0.25, shoutout: 0.35, outro: 0.8 };
const FLOOR: Record<Role, number> = { hook: 0.08, body: 0.08, shoutout: 0.15, outro: 0.3 };
const REVEAL_AT = 3;
/** Looping ending (no outro scene): seconds after the last word before the video restarts at the hook. */
export const LOOP_TAIL = 0.1;
/** Looping ending: the follow badge shows over this many final frames. */
export const FOLLOW_BADGE_FRAMES = 45;
const STEPPED = new Set(["character-bullets", "timeline"]);

const frames = (seconds: number) => Math.max(1, Math.ceil(seconds * FORMAT.fps - 1e-9));
const total = (audio: number[], tails: number[]) => audio.reduce((n, a, i) => n + frames(a + tails[i]!), 0);

/** Pauses after each scene, shrunk as needed so the whole video fits within maxSeconds (default 60 s). */
export function fitTails(
  audioSeconds: number[],
  roles: Role[],
  maxSeconds = 60,
): { tails: number[]; tightenedPercent: number } {
  const maxFrames = maxSeconds === 60 ? MAX_FRAMES : Math.round(maxSeconds * FORMAT.fps);
  const fitFrames = maxSeconds === 60 ? FIT_FRAMES : maxFrames - FORMAT.fps / 2;
  const at = (f: number) => roles.map(r => Math.max(FLOOR[r], FULL[r] * f));
  const full = at(1);
  if (total(audioSeconds, full) <= fitFrames) return { tails: full, tightenedPercent: 0 };
  for (let pct = 1; pct <= 100; pct++) {
    const tails = at(1 - pct / 100);
    if (total(audioSeconds, tails) <= fitFrames) return { tails, tightenedPercent: pct };
  }
  // Last resort: no pauses, up to the full cap (finish cuts the audio to the video length).
  const zero = roles.map(() => 0);
  if (total(audioSeconds, zero) <= maxFrames) return { tails: zero, tightenedPercent: 100 };
  const secs = audioSeconds.reduce((a, b) => a + b, 0);
  const label = maxSeconds === 60 ? "60 s Shorts limit" : `${maxSeconds} s limit`;
  throw new NarrationTooLongError(
    `narration is ${secs.toFixed(1)} s after trimming; over the ${label}. Shorten the script (re-approve) or raise targetDurationSeconds`,
  );
}

function revealFrames(template: string, props: Record<string, unknown>, audioFrames: number, durationFrames: number): number[] {
  const items = template === "character-bullets" ? props.bullets : template === "timeline" ? props.events : null;
  const n = Array.isArray(items) && STEPPED.has(template) ? items.length : 0;
  const raw = n > 0
    ? Array.from({ length: n }, (_, k) => REVEAL_AT + Math.round((k * Math.max(0, audioFrames - REVEAL_AT)) / n))
    : [REVEAL_AT];
  return raw.map(f => Math.max(0, Math.min(f, durationFrames - 1)));
}

/** The whole render, decided up front. Pure: same inputs, same plan. */
/** Lead so a word-timed reaction's anticipation reads before the word lands. */
const REACTION_LEAD_FRAMES = 4;

/** Resolves every reaction's `atWord` to `atPct` (4 frames before the word's start); atPct beats pass through. */
export function resolveReactionTimes(
  characters: CharacterSpec[],
  words: { startMs: number }[],
  durationFrames: number,
  fps: number,
): CharacterSpec[] {
  const toPct = (atWord: number): number => {
    if (words.length === 0) return 0;
    const w = words[Math.min(atWord, words.length - 1)]!;
    const f = (w.startMs / 1000) * fps - REACTION_LEAD_FRAMES;
    return Math.max(0, Math.min(1, f / Math.max(1, durationFrames - 1)));
  };
  return characters.map(c => {
    const reactionWords = Boolean(c.reactions?.some(r => r.atWord !== undefined));
    const handWords = Boolean(c.handTargets?.some(t => t.atWord !== undefined));
    const glanceWord = c.eyeGlance?.atWord !== undefined;
    if (!reactionWords && !handWords && !glanceWord) return c;
    return {
      ...c,
      ...(reactionWords ? {
        reactions: c.reactions!.map(r => {
          if (r.atWord === undefined) return r;
          const { atWord, ...rest } = r;
          return { ...rest, atPct: toPct(atWord) };
        }),
      } : {}),
      ...(handWords ? {
        handTargets: c.handTargets!.map(t => {
          if (t.atWord === undefined) return t;
          const { atWord, ...rest } = t;
          return { ...rest, atPct: toPct(atWord) };
        }),
      } : {}),
      ...(glanceWord ? {
        eyeGlance: (() => {
          const { atWord, ...rest } = c.eyeGlance!;
          return { ...rest, atPct: toPct(atWord!) };
        })(),
      } : {}),
    };
  });
}

type WordTimed = { atPct?: number; atWord?: number };
type PartAnimateLike = {
  colorShift?: WordTimed;
  emissiveShift?: WordTimed;
  move?: WordTimed;
  vibrate?: WordTimed;
};

/** Aligns any `cash-stack` prop missing an explicit `amount` (or `currency`) to the monetary amount in the scene or nearby script text. */
function alignCashStackProps<T extends ScriptJson["scenes"][number]["scene3d"]>(
  scene3d: T,
  scene: ScriptJson["scenes"][number],
  prevScene: ScriptJson["scenes"][number] | undefined,
  hookText: string,
): T {
  if (!scene3d?.props?.some(p => p.type === "cash-stack" && (p.amount === undefined || p.currency === undefined))) {
    return scene3d;
  }
  const candidates = [
    scene.narration,
    ...(scene.onScreenText ?? []),
    ...(scene.onScreen?.map(o => o.text) ?? []),
    prevScene?.narration ?? "",
    ...(prevScene?.onScreenText ?? []),
    hookText,
  ];
  let inferred: { currency: string; amount: number } | undefined;
  for (const text of candidates) {
    inferred = parseCashAmountFromText(text);
    if (inferred) break;
  }
  if (!inferred) return scene3d;
  return {
    ...scene3d,
    props: scene3d.props.map(p =>
      p.type !== "cash-stack"
        ? p
        : {
            ...p,
            currency: p.currency ?? inferred!.currency,
            amount: p.amount ?? inferred!.amount,
          }
    ),
  };
}

/** Fallback document-reveal timings when no style bible is loaded (matches the channel defaults). */
const DEFAULT_DOC_REVEAL: StyleBible["document_reveal"] = {
  fill_width: 0.82, center_y: 0.4, push_s: 1.0, lift_s: 0.45, unroll_s: 0.5, min_hold_s: 1.2, read_wps: 3.5,
  max_lines: 4, max_line_chars: 22, min_text_height_pct: 3.2,
  paper: "#EFE1C4", paper_modern: "#F4F1E8", ink: "#2B1D12", stamp: "#B91C1C", max_per_video: 2,
};

/** Actions that need the pen in hand. */
const WRITING_ACTIONS: ReadonlySet<string> = new Set(["write", "sit_write", "sign_law"]);

/** The document's holder carries it: a holder with no document/scroll prop gets the one matching the paper. */
export function giveDocumentToHolder<T extends CharacterSpec>(characters: T[], doc: { holder?: string; kind: string } | undefined): T[] {
  if (!doc?.holder) return characters;
  const i = characters.findIndex(c => c.id === doc.holder || c.role === doc.holder);
  if (i < 0) return characters;
  const c = characters[i]!;
  const weapon = c.appearance?.weaponOrProp;
  if (c.prop === "document" || c.prop === "scroll") return characters;
  // A quill still in hand from writing (often carried over from the scene before) makes way for the paper.
  const writes = [c.action, ...(c.reactions ?? []).map(r => r.action)].some(a => a !== undefined && WRITING_ACTIONS.has(a));
  const spareQuill = weapon?.style === "quill" && !writes;
  if (weapon && weapon.style !== "none" && !spareQuill) return characters;
  const out = characters.slice();
  out[i] = { ...c, ...(spareQuill ? { appearance: { ...c.appearance, weaponOrProp: { ...weapon, style: "none" as const } } } : {}), prop: doc.kind === "scroll" ? "scroll" : "document" };
  return out;
}

/**
 * A page its holder shows before it lifts is already written, so its lines drop their word timing.
 * Chat bubbles still arrive one by one, and a holder busy with something else never shows the page.
 */
export function writeHeldDocument<T extends Scene3dSpec | undefined>(scene3d: T, characters: CharacterSpec[]): T {
  const doc = scene3d?.docReveal;
  if (!scene3d || !doc?.holder || doc.style !== "push-read" || doc.kind === "phone") return scene3d;
  const holder = characters.find(c => c.id === doc.holder || c.role === doc.holder);
  const item = holder?.appearance?.weaponOrProp;
  if (!holder || (holder.prop !== "document" && holder.prop !== "scroll") || (item && item.style !== "none")) return scene3d;
  return { ...scene3d, docReveal: { ...doc, lines: doc.lines.map(({ atPct: _at, atWord: _word, ...l }) => l) } };
}

/** Tells each hand that turns a page where that page is and when it turns. */
export function findTurningPages(characters: CharacterSpec[], scene3d: Scene3dSpec | undefined): CharacterSpec[] {
  if (!characters.some(c => c.turnsPage)) return characters;
  return characters.map(c => {
    const { page: _, ...turns } = c.turnsPage ?? { page: undefined }, page = c.turnsPage && turningPage(scene3d, c.turnsPage.piece);
    return c.turnsPage ? { ...c, turnsPage: { ...(turns as { arm: "left" | "right"; piece: string }), ...(page ? { page } : {}) } } : c;
  });
}

/** Resolves each scene3d shot's, vfx's, animal reaction's, and setPiece part animation's `atWord` to `atPct` at the word's start. */
/**
 * Converts every remaining `atWord` inside a scene3d spec (slow motion, explode, flips, crowd cheers...)
 * into `atPct` of the scene, the same way resolveShotTimes does for shots and vfx.
 */
export function resolveWordTimesDeep<T>(value: T, words: { startMs: number }[], durationFrames: number, fps: number): T {
  const wordToPct = (atWord: number): number => {
    if (words.length === 0) return 0;
    const w = words[Math.min(atWord, words.length - 1)]!;
    return Math.max(0, Math.min(1, ((w.startMs / 1000) * fps) / Math.max(1, durationFrames - 1)));
  };
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(walk);
    if (!v || typeof v !== "object") return v;
    const o = v as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(o)) if (k !== "atWord" && k !== "cheerAtWord") out[k] = walk(x);
    if (typeof o.atWord === "number") out.atPct = wordToPct(o.atWord);
    if (typeof o.cheerAtWord === "number") out.cheerAtPct = wordToPct(o.cheerAtWord);
    return out;
  };
  return walk(value) as T;
}

export function resolveShotTimes<
  T extends {
    shots?: WordTimed[];
    vfx?: WordTimed[];
    projectiles?: WordTimed[];
    animals?: { reactions?: WordTimed[] }[];
    setPieces?: { parts: { animate?: PartAnimateLike }[] }[];
  },
>(
  scene3d: T,
  words: { startMs: number }[],
  durationFrames: number,
  fps: number,
): T {
  const hasAnimWord = (an: PartAnimateLike | undefined) =>
    Boolean(
      an &&
      (an.colorShift?.atWord !== undefined ||
        an.emissiveShift?.atWord !== undefined ||
        an.move?.atWord !== undefined ||
        an.vibrate?.atWord !== undefined),
    );
  const hasShotWords = Boolean(scene3d.shots?.some(s => s.atWord !== undefined));
  const hasVfxWords = Boolean(scene3d.vfx?.some(v => v.atWord !== undefined));
  const hasProjWords = Boolean(scene3d.projectiles?.some(p => p.atWord !== undefined));
  const hasAnimalWords = Boolean(scene3d.animals?.some(a => a.reactions?.some(r => r.atWord !== undefined)));
  const hasSetPieceWords = Boolean(scene3d.setPieces?.some(sp => sp.parts.some(pt => hasAnimWord(pt.animate))));
  if (!hasShotWords && !hasVfxWords && !hasProjWords && !hasAnimalWords && !hasSetPieceWords) return scene3d;
  const wordToPct = (atWord: number): number => {
    if (words.length === 0) return 0;
    const w = words[Math.min(atWord, words.length - 1)]!;
    const f = (w.startMs / 1000) * fps;
    return Math.max(0, Math.min(1, f / Math.max(1, durationFrames - 1)));
  };
  const resolveTimed = <U extends WordTimed>(item: U | undefined): U | undefined => {
    if (!item || item.atWord === undefined) return item;
    const { atWord, ...rest } = item;
    return { ...rest, atPct: wordToPct(atWord) } as U;
  };
  return {
    ...scene3d,
    ...(hasShotWords && scene3d.shots
      ? {
          shots: scene3d.shots.map(sh => resolveTimed(sh)!),
        }
      : {}),
    ...(hasVfxWords && scene3d.vfx
      ? {
          vfx: scene3d.vfx.map(v => resolveTimed(v)!),
        }
      : {}),
    ...(hasProjWords && scene3d.projectiles
      ? {
          projectiles: scene3d.projectiles.map(p => resolveTimed(p)!),
        }
      : {}),
    ...(hasAnimalWords && scene3d.animals
      ? {
          animals: scene3d.animals.map(a => {
            if (!a.reactions?.some(r => r.atWord !== undefined)) return a;
            return {
              ...a,
              reactions: a.reactions.map(r => resolveTimed(r)!),
            };
          }),
        }
      : {}),
    ...(hasSetPieceWords && scene3d.setPieces
      ? {
          setPieces: scene3d.setPieces.map(sp => {
            if (!sp.parts.some(pt => hasAnimWord(pt.animate))) return sp;
            return {
              ...sp,
              parts: sp.parts.map(pt => {
                if (!hasAnimWord(pt.animate) || !pt.animate) return pt;
                return {
                  ...pt,
                  animate: {
                    ...pt.animate,
                    ...(pt.animate.colorShift ? { colorShift: resolveTimed(pt.animate.colorShift) } : {}),
                    ...(pt.animate.emissiveShift ? { emissiveShift: resolveTimed(pt.animate.emissiveShift) } : {}),
                    ...(pt.animate.move ? { move: resolveTimed(pt.animate.move) } : {}),
                    ...(pt.animate.vibrate ? { vibrate: resolveTimed(pt.animate.vibrate) } : {}),
                  },
                };
              }),
            };
          }),
        }
      : {}),
  };
}

/** The "Source: …" credit for a scene that shows data (override, else publishers of its sources); none when disabled or already labelled. */
function sceneCredit(s: ScriptJson["scenes"][number], cfg?: { enabled: boolean; label: string }): { sourceCredit?: string } {
  if (!cfg?.enabled || s.role === "outro" || s.role === "shoutout" || !showsData(s.template, s.onScreen)) return {};
  if (s.onScreen?.some(o => o.kind === "label" && /^\s*source/i.test(o.text))) return {};
  const credit = s.sourceCredit !== undefined ? s.sourceCredit : creditFor(s.sources ?? []);
  return credit ? { sourceCredit: `${cfg.label}: ${credit}` } : {};
}

/** Scene-local frame where word `atWord` starts (0 when absent or there are no timings). */
function wordFrame(words: SceneAudio["words"], atWord: number | undefined, durationFrames: number): number {
  if (atWord === undefined || words.length === 0) return 0;
  const w = words[Math.min(atWord, words.length - 1)]!;
  return Math.max(0, Math.min(Math.round((w.startMs / 1000) * FORMAT.fps), durationFrames - 1));
}

/** What is heard when the cutaway toilet goes to a stage. */
const TOILET_SOUNDS: Partial<Record<ToiletStage, { name: StudioSfxName; seconds: number; volume: number }>> = {
  flush: { name: "toilet_flush", seconds: 3.4, volume: 1 }, gulp: { name: "toilet_gulp", seconds: 1.3, volume: 1 }, refill: { name: "water_trickle", seconds: 2.6, volume: 1 },
  trickle: { name: "water_trickle", seconds: 2.6, volume: 0.9 }, pour: { name: "water_pour", seconds: 1.9, volume: 1 },
};

/** How far through its scene the thumbnail shows an engine. */
const THUMBNAIL_AT = 0.66;

/** An engine stopped where it stands late in its scene, with the picture left clear for the headline. */
export function thumbnailEngine(scene3d: Scene3dSpec, durationSec: number): Scene3dSpec {
  const m = scene3d.machine;
  if (!m) return scene3d;
  const { startDeg, shownRpm, atPct, holdAtPct, holdAtDeg } = m.motion;
  const angle = crankAngleAt({
    startDeg, shownRpm, startS: (atPct ?? 0) * durationSec,
    ...(holdAtPct !== undefined ? { holdS: holdAtPct * durationSec } : {}),
    ...(holdAtDeg !== undefined ? { holdAtDeg } : {}),
  }, THUMBNAIL_AT * durationSec);
  return { ...scene3d, machine: { ...m, motion: { startDeg: angle % 720, shownRpm: 0 }, labels: [], arrows: [], dimensions: [] } };
}

export function buildPlan(
  script: ScriptJson,
  style: Style,
  audio: SceneAudio[],
  musicSrc: string | null,
  assets: Record<string, string> = {},
  followText: string | null = null,
  styleBible?: StyleBible,
  outro?: { style: OutroStyle; followLabel: string; tagline?: string; showLine?: boolean },
  cta?: { commentLabel: string },
  sourceCredit?: { enabled: boolean; label: string },
  /** For scenes with `scene3d.machine`: the video's fact sheet and the channel's unit setting. */
  machine?: { sheet?: MachineSheet; models?: ModelFile; imperial: boolean; notes?: EngineeringNotes },
): RenderPlan {
  const byId = new Map(audio.map(a => [a.id, a]));
  const sceneAudio = script.scenes.map(s => {
    const a = byId.get(s.id);
    if (!a) throw new Error(`no audio for scene ${s.id}`);
    return a;
  });
  const { tails, tightenedPercent } = fitTails(
    sceneAudio.map(a => a.audioSeconds),
    script.scenes.map(s => s.role),
    script.targetDurationSeconds ?? 60,
  );
  // Shorts loop back to the start (short last tail + follow badge); 16:9 videos never loop.
  const loops = script.format !== "landscape-16x9" && !script.scenes.some(s => s.role === "outro");
  if (loops) tails[tails.length - 1] = Math.min(tails.at(-1)!, LOOP_TAIL);

  const sfxLead = styleBible?.audio.sfx_sync_lead_frames ?? 0;
  /** A scene with no transition gets the style bible default (reference DNA: a quick dissolve), not a hard cut. */
  const defaultTransition = (styleBible?.transitions?.default ?? "quick_dissolve") as NonNullable<ScenePlan["transition"]>;
  const maxWordsPerPage = captionPageWords(styleBible?.captions.max_words_on_screen);

  let start = 0;
  const sfx: RenderPlan["sfx"] = [];
  const rawCamEvents: { sceneId: string; frame: number; move: NonNullable<ScenePlan["camera"]>["move"] }[] = [];

  // Characters marked `continues` pick up how they ended the previous scene.
  const scenes3d = script.scenes.map((s, i) => {
    const { audioSeconds, words } = sceneAudio[i]!;
    const durationFrames = frames(audioSeconds + tails[i]!);
    const planned = s.scene3d && alignCashStackProps(
      resolveWordTimesDeep(
        resolveShotTimes(
          // A quick dive at a thing and a passage right after it would break the one smooth move.
          script.oneTake ? s.scene3d : injectAutoObjectZoom(s.scene3d, s.narration, s.role, words, script.look),
          words,
          durationFrames,
          FORMAT.fps,
        ),
        words,
        durationFrames,
        FORMAT.fps,
      ),
      s,
      script.scenes[i - 1],
      script.hook.text,
    );
    if (!planned?.machine && !planned?.model) return planned;
    if (!machine?.sheet) throw new Error(`scene ${s.id} shows a machine but there is no ${MACHINE_SHEET_FILE}`);
    if (planned.model) {
      if (!machine.models) throw new Error(`scene ${s.id} shows a model but there is no model.json`);
      return { ...planned, model: planModel(planned.model, machine.models, machine.sheet, words, durationFrames, FORMAT.fps, machine.imperial, machine.notes) };
    }
    if (!planned.machine) return planned;
    return { ...planned, machine: planMachine(planned.machine, machine.sheet, words, durationFrames, FORMAT.fps, machine.imperial, machine.notes) };
  });
  const told = carryOverCharacters(script.scenes.map((s, i) => {
    const { audioSeconds, words } = sceneAudio[i]!;
    const durationFrames = frames(audioSeconds + tails[i]!);
    const characters = resolveReactionTimes(expandGroupReactions(s.characters ?? [], s.groupReactions), words, durationFrames, FORMAT.fps);
    return { characters, durationSec: durationFrames / FORMAT.fps, scene3d: scenes3d[i], transition: s.transition };
  }), { ...frameFor(script.format), ...(styleBible ? { cameraStyle: cameraStyleOf(styleBible) } : {}) })
    .map((characters, i) => giveDocumentToHolder(characters, script.scenes[i]!.scene3d?.docReveal));
  const eras = script.scenes.map(s => ({ era: s.scene3d?.era, narration: s.narration })), places = script.characterStyle === "3d" ? storyPlaces(told, eras, script.topic) : undefined;
  const cast = places ? dressCast(told, eras, script.topic, styleBible?.people_3d.heritage ?? "varied", places) : told;

  const scenes: ScenePlan[] = script.scenes.map((s, i) => {
    const a = sceneAudio[i]!;
    const durationFrames = frames(a.audioSeconds + tails[i]!);
    const audioFrames = frames(a.audioSeconds);
    const reveals = s.revealAtWord !== undefined && a.words.length && !STEPPED.has(s.template)
      ? [Math.max(0, Math.min(Math.round((a.words[Math.min(s.revealAtWord, a.words.length - 1)]!.startMs / 1000) * FORMAT.fps), durationFrames - 1))]
      : revealFrames(s.template, s.templateProps, audioFrames, durationFrames);
    const parsedTags = parseTaggedNarration(s.narration);
    if (s.camera) rawCamEvents.push({ sceneId: s.id, frame: start, move: s.camera.move });
    const optWordFrame = (atWord: number | undefined): number | null =>
      atWord === undefined ? null : wordFrame(a.words, atWord, durationFrames);
    const geoMapTiming: PlannedGeoMapTiming | undefined = s.geoMap
      ? {
          pins: (s.geoMap.pins ?? []).map(p => optWordFrame(p.atWord)),
          zones: (s.geoMap.zones ?? []).map(z => optWordFrame(z.atWord)),
          routes: normalizeGeoRoutes(s.geoMap).map(r => optWordFrame(r.atWord)),
          factions: (s.geoMap.factions ?? []).map(f => optWordFrame(f.atWord)),
          ...(s.geoMap.regions?.length ? { regions: s.geoMap.regions.map(r => optWordFrame(r.atWord)) } : {}),
          territories: (s.geoMap.territories ?? []).map(t => optWordFrame(t.atWord)),
          ...(s.geoMap.labels?.length ? { labels: s.geoMap.labels.map(l => optWordFrame(l.atWord)) } : {}),
          ...(s.geoMap.arrivals ? { arrivals: {
            frame: optWordFrame(s.geoMap.arrivals.atWord) ?? 0,
            rings: arrivalRings(s.geoMap.arrivals),
            source: [s.geoMap.arrivals.lon, s.geoMap.arrivals.lat] as [number, number],
          } } : {}),
        }
      : undefined;
    const hasGeoMapTiming =
      geoMapTiming !== undefined &&
      [
        ...geoMapTiming.pins,
        ...geoMapTiming.zones,
        ...geoMapTiming.routes,
        ...geoMapTiming.factions,
        ...(geoMapTiming.regions ?? []),
        ...geoMapTiming.territories,
        ...(geoMapTiming.labels ?? []),
      ].some(f => f !== null) || geoMapTiming?.arrivals !== undefined;
    const plan: ScenePlan = {
      id: s.id, role: s.role, template: s.template, pose: s.pose, templateProps: s.templateProps,
      bgColor: style.palette[i % style.palette.length]!,
      startFrame: start, durationFrames,
      audioSrc: `voice/${s.id}.wav`, audioFrames,
      words: a.words,
      pages: paginate(a.words, (durationFrames / FORMAT.fps) * 1000, maxWordsPerPage),
      ...(parsedTags.emphasisWordIndices.length ? { emphasisWordIndices: parsedTags.emphasisWordIndices } : {}),
      ...(script.world ? { wordMeanings: Object.fromEntries(parsedTags.emphasisWordIndices.map(n => [n, parsedTags.meanings[n] ?? "key"])) } : {}),
      revealFrames: reveals,
      mouth: a.mouth?.length ? Array.from({ length: audioFrames }, (_, f) => a.mouth![f] ?? 0) : [],
      ...(a.mouthShapes?.length ? { mouthShapes: a.mouthShapes } : {}),
      ...(a.headAccentBob?.length ? { headAccentBob: a.headAccentBob } : {}),
      ...(parsedTags.hasFreeze ? { frozen: true } : {}),
      ...(s.geoMap ? { geoMap: s.geoMap } : {}),
      ...(hasGeoMapTiming ? { geoMapTiming } : {}),
      ...(scenes3d[i] ? { scene3d: writeHeldDocument(scenes3d[i], cast[i]!) } : {}),
      ...(places?.[i]?.length && scenes3d[i]?.crowd?.length ? { places: places[i]! } : {}),
      characters: findTurningPages(cast[i]!, scenes3d[i]),
      ...(s.camera ? { camera: s.camera } : {}),
      ...(s.continuesShot && i > 0 ? { continuesShot: true } : (s.transition ?? (i > 0 && !script.world && !s.passage ? defaultTransition : undefined)) ? { transition: s.transition ?? defaultTransition } : {}),
      ...(s.fx?.length ? { fx: s.fx } : {}),
      ...(s.crt !== undefined ? { crt: s.crt } : {}),
      ...(s.rehook ? { rehook: true } : {}),
      ...(s.onScreen?.length ? { onScreen: s.onScreen.map(o => ({ kind: o.kind, text: o.text, frame: wordFrame(a.words, o.atWord, durationFrames) })) } : {}),
      ...(s.numberTickers?.length
        ? {
            numberTickers: (() => {
              const planned: PlannedNumberTicker[] = s.numberTickers.map(t => {
                const startFrame = wordFrame(a.words, t.atWord, durationFrames);
                const durationFramesTicker = Math.max(1, Math.round(t.durationS * FORMAT.fps));
                const holdFrames = t.holdS !== undefined ? Math.max(1, Math.round(t.holdS * FORMAT.fps)) : undefined;
                return {
                  ...t,
                  startFrame,
                  durationFrames: durationFramesTicker,
                  ...(holdFrames !== undefined ? { holdFrames } : {}),
                };
              });
              // Hand off cleanly when a later ticker in the same scene shares the same position.
              for (let ti = 0; ti < planned.length; ti++) {
                const cur = planned[ti]!;
                for (let tj = ti + 1; tj < planned.length; tj++) {
                  const nxt = planned[tj]!;
                  if (nxt.position === cur.position && nxt.startFrame > cur.startFrame) {
                    const holdEnd = cur.holdFrames !== undefined ? cur.startFrame + cur.holdFrames : nxt.startFrame;
                    cur.endFrame = Math.min(holdEnd, nxt.startFrame);
                    break;
                  }
                }
              }
              return planned;
            })(),
          }
        : {}),
      ...(s.cta ? { cta: s.cta } : {}),
      ...(s.chapter ? { chapter: s.chapter } : {}),
      ...sceneCredit(s, sourceCredit),
      ...(INFOGRAPHIC_TEMPLATES.has(s.template) && styleBible
        ? {
            infographicTiming: resolveInfographicTiming({
              template: s.template,
              props: s.templateProps,
              revealFrame: s.role === "hook" || i === 0 ? 0 : reveals[0] ?? 0,
              audioFrames,
              durationFrames,
              wordFrame: w => (a.words.length ? wordFrame(a.words, w, durationFrames) : null),
              staggerFrames: framesAtFps(styleBible.infographics.stagger_frames, FORMAT.fps, styleBible.canvas.fps),
              enterFrames: framesAtFps(styleBible.infographics.enter_frames, FORMAT.fps, styleBible.canvas.fps),
              countUpFrames: framesAtFps(styleBible.infographics.count_up_frames, FORMAT.fps, styleBible.canvas.fps),
              exitFrames: styleBible.infographics.exit_frames > 0 ? framesAtFps(styleBible.infographics.exit_frames, FORMAT.fps, styleBible.canvas.fps) : 0,
              nextJoined: Boolean(script.scenes[i + 1]?.continuesShot),
            }),
          }
        : {}),
    };
    const sfxBefore = sfx.length;
    const entryCamSfx = sfxForCameraMove(plan.scene3d?.camera ?? plan.camera?.move);
    if (plan.continuesShot || s.passage || script.world) {
      // One unbroken shot: no sound for a cut that isn't there.
    } else if (i > 0) {
      sfx.push({ name: entryCamSfx ?? "whoosh", frame: Math.max(0, start - sfxLead) });
    } else if (entryCamSfx) {
      sfx.push({ name: entryCamSfx, frame: 0 });
    }
    const lastCamFrame = () => {
      for (let k = sfx.length - 1; k >= 0; k--) {
        const n = sfx[k]!.name;
        if (n === "whoosh" || n === "whip_whoosh" || n === "zoom_punch" || n === "zoom_swish" || n === "glide_whoosh" || n === "impact" || n === "riser") {
          return sfx[k]!.frame;
        }
      }
      return -999;
    };
    for (const sh of plan.scene3d?.shots ?? []) {
      const shotSfx = sfxForCameraMove(sh.camera);
      if (!shotSfx || sh.atPct === undefined) continue;
      const f = Math.max(0, start + Math.round(sh.atPct * Math.max(1, durationFrames - 1)) - sfxLead);
      if (Math.abs(f - lastCamFrame()) > 5) sfx.push({ name: shotSfx, frame: f });
    }
    for (const proj of plan.scene3d?.projectiles ?? []) {
      const f = Math.max(0, start + Math.round((proj.atPct ?? 0.15) * Math.max(1, durationFrames - 1)) - sfxLead);
      const cue = proj.kind === "cannonball" ? "stamp_thud" : proj.kind === "bullet" ? "pop" : "whoosh";
      sfx.push({ name: cue, frame: f });
    }
    // A shell leaving its mortar and each burst sound on the first frame that shows them; what began before the scene is silent.
    const sky = plan.scene3d?.model?.fireworks;
    if (sky) {
      const heard = (name: StudioSfxName, moments: (number | undefined)[]) => [...new Set(moments.filter(t => t !== undefined).map(t => start + Math.ceil(t * Math.max(1, durationFrames - 1) - 1e-6)))]
        .sort((a, b) => a - b).filter((f, k, all) => k === 0 || f - all[k - 1]! >= 4).forEach(frame => sfx.push({ name, frame }));
      heard("firework_launch", sky.show.filter(e => e.item === "lift").map(e => e.atPct));
      heard("firework_burst", [...sky.show.filter(e => e.item === "burst"), ...sky.bursts].map(e => e.atPct));
    }
    // Water is heard from the word that sets it moving.
    for (const step of plan.scene3d?.toilet?.steps ?? []) {
      const cue = TOILET_SOUNDS[step.to];
      if (cue) sfx.push({ ...cue, frame: start + Math.round((step.atPct ?? 0) * Math.max(1, durationFrames - 1)) });
    }
    // Document reveal: rustle as the paper lifts, unroll, quill scratch per written line, stamp thud.
    const doc = plan.scene3d?.docReveal;
    if (doc) {
      const dr = styleBible?.document_reveal ?? DEFAULT_DOC_REVEAL;
      const tl = docTimeline(doc, durationFrames, FORMAT.fps, { ...dr, captionTopPct: 0, safeTopPct: 0 });
      const at = (f: number) => Math.max(0, start + f - sfxLead);
      const phone = doc.kind === "phone";
      if (doc.style !== "quill-macro" && !phone) sfx.push({ name: "paper_rustle", frame: at(tl.pushEndF) });
      if (doc.style === "raise-unroll" && doc.kind === "scroll") sfx.push({ name: "unroll", frame: at(tl.landF) });
      tl.lines.forEach((l, li) => {
        if (phone) sfx.push({ name: "message_ping", frame: at(l.startF) });
        else if (l.endF > l.startF && (doc.lines[li]?.hand ?? doc.style === "quill-macro")) sfx.push({ name: "quill_scratch", frame: at(l.startF) });
      });
      for (const c of tl.crossOuts) if (c) sfx.push({ name: "quill_scratch", frame: at(c.startF) });
      if (tl.stampF !== undefined) sfx.push({ name: "stamp_thud", frame: at(tl.stampF) });
    }
    // A page that a hand turns rustles as it lifts.
    for (const c of plan.characters) if (c.turnsPage?.page && s.sfx !== false) sfx.push({ name: "paper_rustle", frame: start + Math.round(c.turnsPage.page.atPct * (durationFrames - 1)) });
    // GeoMap automatic offline SFX (fly-in glide, pin pops, route draw, zone ping) unless `geoMap.sfx === false`.
    if (s.geoMap && !s.scene3d && s.geoMap.sfx !== false && geoMapTiming) {
      const hasFrom = Boolean(s.geoMap.from);
      const mapAt = (sceneLocalFrame: number) => Math.max(0, start + sceneLocalFrame - sfxLead);
      if (hasFrom) {
        const flyFrame = mapAt(0);
        if (Math.abs(flyFrame - lastCamFrame()) > 5) {
          sfx.push({ name: "glide_whoosh", frame: flyFrame });
        }
      }
      const mapTl = evaluateGeoMapTimeline(0, durationFrames, reveals[0] ?? 0, hasFrom, false, geoMapTiming);
      let lastPinF = -999;
      let pinCues = 0;
      for (let pi = 0; pi < (s.geoMap.pins ?? []).length && pinCues < 4; pi++) {
        const pf = mapAt(mapTl.pinStartFrame(pi));
        if (pf - lastPinF >= 6) {
          sfx.push({ name: "pop", frame: pf });
          lastPinF = pf;
          pinCues++;
        }
      }
      const routes = normalizeGeoRoutes(s.geoMap);
      let lastRouteF = -999;
      let routeCues = 0;
      for (let ri = 0; ri < routes.length && routeCues < 2; ri++) {
        const planned = geoMapTiming.routes[ri];
        const defaultF = Math.round(Math.min(0.75, (hasFrom ? 0.44 : 0.16) + ri * 0.08) * Math.max(1, durationFrames - 1));
        const rf = mapAt(planned ?? defaultF);
        if (rf - lastRouteF >= 12) {
          sfx.push({ name: "quill_scratch", frame: rf });
          lastRouteF = rf;
          routeCues++;
        }
      }
      let lastZoneF = -999;
      let zoneCues = 0;
      for (let zi = 0; zi < (s.geoMap.zones ?? []).length && zoneCues < 2; zi++) {
        const planned = geoMapTiming.zones[zi];
        const defaultF = Math.round((hasFrom ? 0.36 : 0.14) * Math.max(1, durationFrames - 1));
        const zf = mapAt(planned ?? defaultF);
        if (zf - lastZoneF >= 12) {
          sfx.push({ name: "message_ping", frame: zf });
          lastZoneF = zf;
          zoneCues++;
        }
      }
    }
    const cue: StudioSfxName = STEPPED.has(s.template) ? "blip" : "pop";
    if (!script.world) (cue === "blip" ? reveals : reveals.slice(0, 1)).forEach(f => sfx.push({ name: cue, frame: Math.max(0, start + f - sfxLead) }));
    for (const nt of plan.numberTickers ?? []) {
      if (nt.sfx === false) continue;
      const f = Math.max(0, start + nt.startFrame - sfxLead);
      if (!sfx.some(x => Math.abs(x.frame - f) <= 5)) sfx.push({ name: "pop", frame: f });
    }
    // A quiet scene drops its automatic cues; sounds the script asks for by tag are added below.
    if (s.sfx === false) sfx.length = sfxBefore;
    for (const c of parsedTags.cues) {
      if (c.kind === "audio" && (c.value === "sting" || c.value === "riser" || c.value === "record_scratch")) {
        const w = a.words[Math.min(c.wordIndex, Math.max(0, a.words.length - 1))];
        const wf = w ? Math.round((w.startMs / 1000) * FORMAT.fps) : reveals[0] ?? 0;
        sfx.push({ name: c.value, frame: Math.max(0, start + wf - sfxLead) });
      } else if (c.kind === "audio" && c.value === "reveal") {
        sfx.push({ name: "fact_ding", frame: Math.max(0, start + (reveals[0] ?? 0) - sfxLead) });
      }
    }
    start += durationFrames;
    return plan;
  });

  // Enforce style bible camera rate limit (max shakes/whips per 10s)
  if (rawCamEvents.length) {
    const { allowed } = rateLimitCameraEvents(rawCamEvents, FORMAT.fps, styleBible?.camera.max_shakes_or_whips_per_10s ?? 2);
    const byScene = new Map(allowed.map(e => [e.sceneId, e.move]));
    for (const sc of scenes) {
      if (sc.camera && byScene.has(sc.id)) sc.camera = { ...sc.camera, move: byScene.get(sc.id)! };
    }
  }

  planPassages(script, scenes, (styleBible ?? DEFAULT_STYLE_BIBLE).passages, FORMAT.fps);

  const timed = script.world && planWorld(script.world, scenes, (styleBible ?? DEFAULT_STYLE_BIBLE).world, FORMAT.fps);
  const crew = timed && script.characterStyle === "3d" && script.look === "realistic" ? crewOf(script.world!, { topic: script.topic, narration: script.scenes.map(s => s.narration).join(" ") }, timed.style.worker.colours) : undefined;
  const world = timed && (crew ? { ...timed, era: yearToEra(storyYear(script.world!, script.topic)), things: timed.things.map(t => (t.kind === "person" ? { ...t, person: crew.get(t.id)! } : t)) } : timed);
  const eye = world && cameraPath(world, worldLens(styleBible ?? DEFAULT_STYLE_BIBLE, script.format));
  if (world && eye) {
    const quiet = new Set(script.scenes.filter(s => s.sfx === false).map(s => s.id));
    for (const { scene, ...cue } of worldCues(world, eye, sfxLead)) if (!quiet.has(scene)) sfx.push(cue);
  }

  const heroGeoScene =
    (script.metadata.heroSceneId ? scenes.find(s => s.id === script.metadata.heroSceneId && s.geoMap) : undefined)
    ?? scenes.find(s => s.role === "body" && s.geoMap)
    ?? scenes.find(s => s.geoMap);
  const heroGeoMap = heroGeoScene?.geoMap;

  const hero3d =
    (script.metadata.heroSceneId ? scenes.find(s => s.id === script.metadata.heroSceneId && s.scene3d) : undefined)
    ?? scenes.find(s => s.role === "body" && s.scene3d)
    ?? scenes.find(s => s.scene3d);
  const heroScene3d = hero3d?.scene3d
    ? { scene3d: thumbnailEngine(hero3d.scene3d, hero3d.durationFrames / FORMAT.fps), characters: hero3d.characters, bgColor: hero3d.bgColor, ...(hero3d.places ? { places: hero3d.places } : {}) }
    : undefined;

  const lastScene = scenes.at(-1)!;
  // A payoff ending stops on the last shot: no follow badge.
  const followBadge = loops && followText && script.ending !== "payoff"
    ? { startFrame: Math.max(lastScene.startFrame, start - FOLLOW_BADGE_FRAMES), text: followText }
    : undefined;

  const frame = frameFor(script.format);
  const referencedModels = new Set<string>();
  for (const sc of script.scenes) {
    for (const p of sc.scene3d?.props ?? []) {
      if (p.type === "model" && p.model) referencedModels.add(p.model);
    }
  }
  const modelCatalog: Record<string, { targetHeightM: number; footprint?: [number, number] }> = {};
  if (referencedModels.size > 0) {
    try {
      const cat = loadModelCatalog();
      for (const entry of cat.models) {
        if (referencedModels.has(entry.id)) {
          modelCatalog[entry.id] = { targetHeightM: entry.targetHeightM, footprint: entry.footprint };
        }
      }
    } catch {
      // Uncataloged or missing catalog.json falls back cleanly in Props3D
    }
  }
  return {
    ...frame,
    format: script.format,
    ...(script.look ? { look: script.look } : {}),
    ...(script.finish ? { finish: script.finish } : {}),
    ...(script.characterStyle ? { characterStyle: script.characterStyle } : {}),
    layout: layoutFor(script.format, styleBible),
    durationFrames: start,
    ...(followBadge ? { followBadge } : {}),
    ...(followText && !script.hideOutroLogo ? { channelName: followText } : {}),
    ...(script.hideWatermark ? { hideWatermark: true } : {}),
    ...(script.overlays === "captions-only" ? { captionsOnly: true } : {}),
    ...(script.infographics === false ? { hideInfographics: true } : {}),
    ...(script.hideOutroLogo ? { hideOutroLogo: true } : {}),
    ...(outro ? { outro } : {}),
    ...(cta && scenes.some(s => s.cta === "comment") ? { commentLabel: cta.commentLabel } : {}),
    presentation: script.presentation ?? "cinematic",
    ...(styleBible ? { styleBible } : {}),
    ...(Object.keys(modelCatalog).length > 0 ? { modelCatalog } : {}),
    scenes,
    sfx,
    music: musicSrc && style.musicVolume > 0 ? { src: musicSrc, volume: style.musicVolume } : null,
    ...(world && eye ? { loops: worldLoops(world, eye) } : {}),
    sfxVolume: style.sfxVolume,
    style,
    thumbnailText: script.metadata.thumbnailText,
    ...(heroGeoMap ? { heroGeoMap } : {}),
    ...(heroScene3d ? { heroScene3d } : {}),
    ...(world ? { world, ...(script.metadata.heroSceneId ? { worldHeroScene: script.metadata.heroSceneId } : {}) } : {}),
    tightenedPercent,
  };
}
