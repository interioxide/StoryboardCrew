import { existsSync, readFileSync } from "node:fs";
import { readMachineSheet } from "../script/engineeringChecks.js";
import { readModelFile } from "../script/modelChecks.js";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import type { CameraStyle } from "../../remotion/lib/world/places.js";
import { readBriefCharacters, readBriefLook, readBriefShot, briefShot, briefCamera, briefChannel, briefFormat, briefCharacters, briefFinish, briefLook, folderChannel, loadVideoChannel, resolveChannelId } from "../config/channels.js";
import { loadTemplates } from "../config/templates.js";
import { loadLicenseLedger } from "../assets/licenses.js";
import { loadModelCatalog } from "../assets/modelCatalog.js";
import { resolveShoutoutImagePath } from "../render/shoutoutAssets.js";
import { resolveShoutoutImages } from "../../remotion/lib/shoutout.js";
import type { CatalogEntryInfo } from "../../remotion/lib/modelMatch.js";
import type { PlacementDomain } from "../../remotion/lib/worldPlacement.js";
import { parseScriptMd } from "../script/scriptMd.js";
import { chosenStops, worldWarnings } from "../script/worldChecks.js";
import { briefStructureWarnings, checkScriptMd, researchAngleWarnings, checkScriptJson, longFormWarnings, scriptMarkupWarnings, parseBriefDuration, parseBriefPhotoHeads, parseBriefMode, parseBriefEnding, parseBriefOverlays, endingErrors, hookDnaWarnings, oneTakeWarnings, photoHeadErrors, sceneWarnings, scriptClarityWarnings, thumbnailWarnings, docRevealWarnings, withStandInMetadata } from "../script/checks.js";
import { withCarriedState } from "../script/carryOver.js";
import { peopleWarnings } from "../script/peopleChecks.js";
import { DEFAULT_STYLE_BIBLE } from "../../remotion/lib/styleBible.js";
import { scriptForeignWarnings } from "../script/wardrobeRules.js";
import { infographicWarnings } from "../script/infographicChecks.js";
import { tagalogWarnings, unexplainedAcronyms } from "../script/tagalog.js";
import { resolveAutoCameras } from "../script/autoCamera.js";
import { DEFAULT_OVERLAYS, ScriptJsonSchema, type VideoFormat, type VideoLook, type VideoMode } from "../script/scriptJson.js";
import type { VideoFinish } from "../../remotion/lib/finish.js";
import type { CharacterStyle } from "../../remotion/lib/people/settings.js";
import type { ParsedScript } from "../script/scriptMd.js";

export type ValidateDeps = { log: (s: string) => void; err: (s: string) => void; channelsRoot?: string };

function read(path: string): string {
  try {
    return readFileSync(path, "utf8");
  } catch {
    throw new Error(`cannot read ${path}`);
  }
}

function readBriefDuration(dir: string): number | undefined {
  const briefPath = join(dir, "brief.md");
  return existsSync(briefPath) ? parseBriefDuration(readFileSync(briefPath, "utf8")) : undefined;
}

function readBriefEnding(dir: string): "outro" | "payoff" | undefined {
  const briefPath = join(dir, "brief.md");
  return existsSync(briefPath) ? parseBriefEnding(readFileSync(briefPath, "utf8")) : undefined;
}

function readBriefOverlays(dir: string): "full" | "captions-only" | undefined {
  const briefPath = join(dir, "brief.md");
  return existsSync(briefPath) ? parseBriefOverlays(readFileSync(briefPath, "utf8")) : undefined;
}

function readBriefMode(dir: string): VideoMode | undefined {
  const briefPath = join(dir, "brief.md");
  return existsSync(briefPath) ? parseBriefMode(readFileSync(briefPath, "utf8")) : undefined;
}

/** script.json's mode must agree with brief.md Mode: (absent in brief = no claim). */
export function modeConsistencyErrors(scriptMode: VideoMode, briefM?: VideoMode): string[] {
  if (briefM === undefined || briefM === scriptMode) return [];
  return [`script.json mode "${scriptMode}" does not match brief.md Mode: ${briefM}`];
}

/** script.json must carry the channel brief.md names, and agree with it. */
export function channelConsistencyErrors(scriptChannel: string | undefined, briefCh: string | undefined, folderCh?: string): string[] {
  const errs: string[] = [];
  if (briefCh !== undefined) {
    if (scriptChannel === undefined) errs.push(`script.json is missing "channel": "${briefCh}" (brief.md names it)`);
    else if (scriptChannel !== briefCh) errs.push(`script.json channel "${scriptChannel}" does not match brief.md Channel: ${briefCh}`);
  }
  const named = scriptChannel ?? briefCh;
  if (folderCh !== undefined && named !== undefined && named !== folderCh)
    errs.push(`video folder is under videos/${folderCh}/ but its channel is ${named}: move it to videos/${named}/`);
  return errs;
}

const FORMAT_LABEL: Record<VideoFormat, string> = { "short-9x16": "9:16", "landscape-16x9": "16:9" };

/** script.json's format must agree with brief.md Format: (absent in the brief = no claim). */
export function formatConsistencyErrors(scriptFormat: VideoFormat, briefF?: VideoFormat): string[] {
  if (briefF === undefined || briefF === scriptFormat) return [];
  return [`script.json format "${scriptFormat}" does not match brief.md Format: ${FORMAT_LABEL[briefF]}`];
}

/** script.json's look must agree with brief.md Look: (absent in the brief = no claim). */
export function lookConsistencyErrors(scriptLook: string | undefined, briefL?: VideoLook): string[] {
  if (briefL === undefined || briefL === scriptLook) return [];
  return [scriptLook === undefined ? `script.json is missing "look": "${briefL}" (brief.md names it)` : `script.json look "${scriptLook}" does not match brief.md Look: ${briefL}`];
}

/** script.json's finish must agree with brief.md Finish: (absent in the brief = no claim), and the cinematic one needs the realistic look. */
export function finishConsistencyErrors(scriptFinish: string | undefined, scriptLook: string | undefined, briefF?: VideoFinish): string[] {
  const out: string[] = [];
  if (scriptFinish === "cinematic" && scriptLook !== "realistic") out.push(`script.json finish "cinematic" needs "look": "realistic", but the look is "${scriptLook ?? "illustrated"}"`);
  if (briefF !== undefined && briefF !== scriptFinish) out.push(scriptFinish === undefined ? `script.json is missing "finish": "${briefF}" (brief.md names it)` : `script.json finish "${scriptFinish}" does not match brief.md Finish: ${briefF}`);
  return out;
}

/** script.json's character style must agree with brief.md Characters: (absent in the brief = no claim). 3D people need the realistic look and never wear a photo. */
export function characterStyleErrors(script: { characterStyle?: unknown; look?: unknown; scenes?: unknown }, briefC?: CharacterStyle): string[] {
  const style = typeof script.characterStyle === "string" ? script.characterStyle : undefined, out: string[] = [];
  if (briefC !== undefined && briefC !== style) out.push(style === undefined ? `script.json is missing "characterStyle": "${briefC}" (brief.md names it)` : `script.json characterStyle "${style}" does not match brief.md Characters: ${briefC}`);
  if (style !== "3d") return out;
  if (script.look !== "realistic") out.push(`3D characters need the realistic look, but the look is "${typeof script.look === "string" ? script.look : "illustrated"}"; use "characterStyle": "2d" or "look": "realistic"`);
  for (const sc of Array.isArray(script.scenes) ? script.scenes as { id?: unknown; characters?: { id?: unknown; role?: unknown; gender?: unknown; appearance?: { photoHead?: unknown; facialFeatures?: { species?: unknown } } }[] }[] : [])
    for (const c of Array.isArray(sc?.characters) ? sc.characters : [])
      {
        if (c?.id !== undefined && c.gender === undefined) out.push(`scene ${String(sc.id ?? "?")} character ${String(c.id)}: 3D characters need a gender; add "gender": "female" or "male"`);
        if (c?.appearance?.photoHead) out.push(`scene ${String(sc.id ?? "?")} character ${String(c.id ?? c.role ?? "?")}: a photo head cannot be used with 3D characters; remove photoHead or use "characterStyle": "2d"`);
        if (c?.appearance?.facialFeatures?.species === "monkey") out.push(`scene ${String(sc.id ?? "?")} character ${String(c.id ?? c.role ?? "?")}: 3D characters are people, so species "monkey" cannot be drawn; use an animal (scene3d.animals) or "characterStyle": "2d"`);
      }
  return out;
}

/** A place that changes (brief.md `Shot: world`) has no 2D people and no photo heads. Only lines the brief really has count. */
export function changingPlaceErrors(briefMd: string | undefined): string[] {
  if (!briefMd || !/^[*_]*Shot\b/im.test(briefMd) || readBriefShot(briefMd) !== "world") return [];
  const out: string[] = [], fix = "or use Camera: scenes without the Shot: line";
  if (readBriefLook(briefMd) === "realistic" && readBriefCharacters(briefMd) === "2d") out.push(`brief.md says Shot: world and Characters: 2d, but a place that changes has only 3D people; use Characters: 3d, ${fix}`);
  if (parseBriefPhotoHeads(briefMd)) out.push(`brief.md says Shot: world and PhotoHeads: on, but a place that changes cannot show photo heads; remove PhotoHeads: on, ${fix}`);
  return out;
}

/** Fields that only 2D people have, and that 3D ones pass over. */
export function characterStyleWarnings(script: { characterStyle?: unknown; scenes?: unknown }): string[] {
  if (script.characterStyle !== "3d") return [];
  return (Array.isArray(script.scenes) ? script.scenes as { id?: unknown; characters?: { id?: unknown; role?: unknown; inkPath?: unknown }[] }[] : [])
    .flatMap(sc => (Array.isArray(sc?.characters) ? sc.characters : []).filter(c => c?.inkPath !== undefined).map(c => `scene ${String(sc.id ?? "?")} character ${String(c.id ?? c.role ?? "?")}: inkPath has no effect on 3D characters; it draws 2D arms`));
}

/** The script must move its camera the way brief.md Camera: says (absent in the brief = no claim). */
export function cameraConsistencyErrors(world: unknown, briefC: CameraStyle | undefined, maxCuts: number, oneTake?: unknown): string[] {
  if (briefC === undefined) return [];
  if (oneTake !== undefined && world === undefined) return oneTake === briefC ? [] : [`script.json says "oneTake": "${String(oneTake)}", but brief.md says Camera: ${briefC}; make them agree`];
  if (briefC === "scenes") return world === undefined ? [] : ['script.json has a "world", but brief.md says Camera: scenes; remove the world and give each scene its own place'];
  if (world === undefined) return [`script.json has no "world" or "oneTake", and brief.md Camera: ${briefC} needs one of them`];
  const raw = (world as { stops?: unknown } | null)?.stops;
  const cuts = (Array.isArray(raw) ? raw as { cut?: unknown; look?: unknown; scene?: unknown }[] : []).map((s, i) => ({ s, i })).filter(({ s }) => s?.cut === true);
  if (briefC === "one-take") return cuts.map(({ s, i }) => `world stop ${i + 1} ("${String(s.look)}", scene ${String(s.scene)}) is a cut, but brief.md says Camera: one-take; remove \`cut\``);
  return cuts.length >= 1 && cuts.length <= maxCuts ? [] : [`the world has ${cuts.length || "no"} cut${cuts.length === 1 ? "" : "s"}, but brief.md Camera: one-take-cuts needs 1 to ${maxCuts}`];
}

/** All errors for a script.json (reads the sibling script.md and, in documentary mode, research.md). Throws on unreadable files or bad config. */
export function validateScriptJsonFile(path: string, channelsRoot?: string): string[] {
  const dir = dirname(path);
  let json: unknown;
  try {
    json = JSON.parse(read(path));
  } catch (e) {
    if ((e as Error).message.startsWith("cannot read")) throw e;
    throw new Error(`${path}: not valid JSON (${(e as Error).message})`);
  }
  const rawMode = (json as { mode?: unknown } | null)?.mode;
  const briefM = readBriefMode(dir);
  const scriptMode: VideoMode = rawMode === "fiction" ? "fiction" : "documentary";
  const effectiveMode: VideoMode = rawMode === "fiction" || rawMode === "documentary" ? scriptMode : (briefM ?? "documentary");
  const researchPath = join(dir, "research.md");
  const researchMd = effectiveMode === "fiction"
    ? (existsSync(researchPath) ? read(researchPath) : "")
    : read(researchPath);
  const scriptMd = parseScriptMd(read(join(dir, "script.md")));
  const ledger = loadLicenseLedger();
  const licensedPaths = new Set(ledger.map(r => r.file));
  const checkModel = (modelId: string): string | null => {
    const rel = `assets/models/${modelId}.glb`;
    if (!existsSync(rel)) return `missing 3D model file ${rel}`;
    if (!licensedPaths.has(rel)) return `3D model ${rel} has no license entry in assets/LICENSES.csv (use npm run add-asset)`;
    return null;
  };
  const scriptChannel = (json as { channel?: unknown } | null)?.channel;
  const consistency = channelConsistencyErrors(typeof scriptChannel === "string" ? scriptChannel : undefined, briefChannel(dir), folderChannel(dir));
  const rawFormat = (json as { format?: unknown } | null)?.format;
  const scriptFormat: VideoFormat = rawFormat === "landscape-16x9" ? "landscape-16x9" : "short-9x16";
  consistency.push(...formatConsistencyErrors(scriptFormat, briefFormat(dir)));
  const rawLook = (json as { look?: unknown } | null)?.look;
  consistency.push(...lookConsistencyErrors(typeof rawLook === "string" ? rawLook : undefined, briefLook(dir)));
  const rawFinish = (json as { finish?: unknown } | null)?.finish;
  consistency.push(...finishConsistencyErrors(typeof rawFinish === "string" ? rawFinish : undefined, typeof rawLook === "string" ? rawLook : undefined, briefFinish(dir)));
  consistency.push(...characterStyleErrors((json ?? {}) as Parameters<typeof characterStyleErrors>[0], briefCharacters(dir)));
  consistency.push(...changingPlaceErrors(existsSync(join(dir, "brief.md")) ? readFileSync(join(dir, "brief.md"), "utf8") : undefined));
  consistency.push(...modeConsistencyErrors(scriptMode, briefM));
  const bundle = loadVideoChannel(dir, channelsRoot);
  consistency.push(...cameraConsistencyErrors((json as { world?: unknown } | null)?.world, briefCamera(dir), bundle.styleBible.world.max_cuts, (json as { oneTake?: unknown } | null)?.oneTake));
  const rawEnding = (json as { ending?: unknown } | null)?.ending;
  const ending = rawEnding === "payoff" || rawEnding === "outro" ? rawEnding : (readBriefEnding(dir) ?? bundle.channel.ending);
  const scenesRaw = (json as { scenes?: { id?: unknown; role?: unknown; template?: unknown; templateProps?: Record<string, unknown>; scene3d?: { setPieces?: { parts?: { image?: unknown }[] }[] } }[] } | null)?.scenes;
  consistency.push(...endingErrors(ending, {
    format: scriptFormat,
    mdHasOutro: Boolean(scriptMd.outro),
    jsonHasOutro: Array.isArray(scenesRaw) && scenesRaw.some(s => s?.role === "outro"),
    oneTake: (json as { world?: unknown } | null)?.world !== undefined || (json as { oneTake?: unknown } | null)?.oneTake !== undefined,
  }));
  for (const sc of Array.isArray(scenesRaw) ? scenesRaw : []) {
    for (const sp of sc?.scene3d?.setPieces ?? []) {
      for (const part of sp?.parts ?? []) {
        if (typeof part?.image !== "string" || !part.image) continue;
        const rel = `assets/images/${part.image}`;
        if (!existsSync(rel)) {
          consistency.push(`scene ${String(sc.id ?? "?")}: missing set-piece image file ${rel}`);
        } else if (!licensedPaths.has(rel)) {
          consistency.push(`scene ${String(sc.id ?? "?")}: set-piece image ${rel} has no license entry in assets/LICENSES.csv (use npm run add-asset)`);
        }
      }
    }
    if (sc?.role !== "shoutout" && sc?.template !== "shoutout") continue;
    for (const img of resolveShoutoutImages(sc.templateProps)) {
      if (!resolveShoutoutImagePath(dir, img)) {
        consistency.push(`scene ${String(sc.id ?? "?")}: shoutout screenshot "${img}" not found in ${dir}`);
      }
    }
  }
  if (Array.isArray(scenesRaw)) {
    consistency.push(...photoHeadErrors(scenesRaw as Parameters<typeof photoHeadErrors>[0], {
      exists: existsSync,
      videoDir: dir,
      licensedPaths,
    }));
  }
  const modelDomains: Record<string, PlacementDomain> = {};
  const modelCatalog: Record<string, CatalogEntryInfo> = {};
  for (const m of loadModelCatalog().models) {
    if (m.domain) modelDomains[m.id] = m.domain;
    modelCatalog[m.id] = { targetHeightM: m.targetHeightM, footprint: m.footprint };
  }
  return [...consistency, ...checkScriptJson(json, {
    channel: bundle.channel,
    styleBible: bundle.styleBible,
    templates: loadTemplates(),
    scriptMd,
    researchMd,
    machineSheet: readMachineSheet(dir),
    modelFile: readModelFile(dir),
    mode: effectiveMode,
    checkModel,
    modelDomains,
    modelCatalog,
    targetDurationSeconds: readBriefDuration(dir),
  })];
}

/** Labelled Tagalog texts of a video: narration from script.md, plus on-screen text and upload text from script.json when it exists. */
function tagalogTexts(md: ParsedScript | null, json: unknown): [string, string][] {
  const texts: [string, string][] = [];
  if (md) {
    texts.push(["hook", md.hook], ...md.beats.map(b => [`beat ${b.id}`, b.text] as [string, string]));
    if (md.titleCard) texts.push(["TitleCard", md.titleCard]);
    for (const b of md.beats) for (const it of b.onScreen ?? []) texts.push([`OnScreen (beat ${b.id})`, it.text]);
    if (md.shoutout) texts.push(["shoutout", md.shoutout]);
    if (md.outro) texts.push(["outro", md.outro]);
  }
  const j = json as { scenes?: { id?: string; onScreenText?: unknown }[]; metadata?: Record<string, unknown> } | null;
  for (const s of j?.scenes ?? [])
    for (const t of Array.isArray(s.onScreenText) ? s.onScreenText : []) if (typeof t === "string") texts.push([`scene ${s.id} onScreenText`, t]);
  for (const k of ["title", "description", "thumbnailText"])
    if (typeof j?.metadata?.[k] === "string") texts.push([`metadata.${k}`, j.metadata[k] as string]);
  return texts;
}

export function main(argv: string[], deps: ValidateDeps): number {
  const path = argv[0];
  if (!path || !/\.(md|json)$/.test(path)) {
    deps.err("Usage: npm run validate -- videos/<channel>/<slug>/script.md | videos/<channel>/<slug>/script.json");
    return 1;
  }
  try {
    const dir = dirname(path);
    const id = resolveChannelId(dir, deps.channelsRoot);
    deps.log(`channel: ${id}`);
    const { channel, styleBible } = loadVideoChannel(dir, deps.channelsRoot);
    const mode = readBriefMode(dir) ?? "documentary";
    let errs: string[];
    if (path.endsWith(".md")) {
      const researchPath = join(dir, "research.md");
      const researchMd = mode === "fiction"
        ? (existsSync(researchPath) ? read(researchPath) : "")
        : read(researchPath);
      const md = parseScriptMd(read(path));
      errs = endingErrors(readBriefEnding(dir) ?? channel.ending, { format: briefFormat(dir), mdHasOutro: Boolean(md.outro), oneTake: (briefCamera(dir) ?? "scenes") !== "scenes" });
      errs.push(...checkScriptMd(md, {
        channel,
        researchMd,
        mode,
        targetDurationSeconds: readBriefDuration(dir),
        format: briefFormat(dir),
        styleBible,
      }));
    } else {
      errs = validateScriptJsonFile(path, deps.channelsRoot);
    }
    const mdPath = join(dir, "script.md");
    const parsedMdForWarnings = existsSync(mdPath) ? (() => { try { return parseScriptMd(read(mdPath)); } catch { return null; } })() : null;
    if (parsedMdForWarnings) {
      for (const w of scriptClarityWarnings(parsedMdForWarnings)) deps.log(`warn clarity: ${w}`);
      for (const w of longFormWarnings(parsedMdForWarnings, { targetDurationSeconds: readBriefDuration(dir), styleBible })) deps.log(`warn long-form: ${w}`);
      const camera = briefCamera(dir);
      const oneTake = camera === "one-take" || camera === "one-take-cuts", shot = briefShot(dir);
      if (oneTake)
        for (const w of oneTakeWarnings(parsedMdForWarnings, { maxWords: channel.limits.words[1], styleBible, shot })) deps.log(`warn one-take: ${w}`);
      // The hook DNA is about a person's strange act; a place that changes opens on a simple act instead.
      if (!oneTake || shot === "places") for (const w of hookDnaWarnings(parsedMdForWarnings)) deps.log(`warn hook: ${w}`);
      for (const w of scriptMarkupWarnings(parsedMdForWarnings, { channel, targetDurationSeconds: readBriefDuration(dir), styleBible, overlays: readBriefOverlays(dir) ?? DEFAULT_OVERLAYS })) deps.log(`warn script: ${w}`);
    }
    const researchPath = join(dir, "research.md");
    if (mode === "documentary" && existsSync(researchPath))
      for (const w of researchAngleWarnings(read(researchPath))) deps.log(`warn research: ${w}`);
    const briefPath = join(dir, "brief.md");
    for (const w of briefStructureWarnings(existsSync(briefPath) ? readFileSync(briefPath, "utf8") : undefined)) deps.log(`warn brief: ${w}`);
    if (channel.channel.language === "tl") {
      const jsonPath = join(dir, "script.json");
      const json = path.endsWith(".json") && existsSync(jsonPath) ? (() => { try { return JSON.parse(read(jsonPath)); } catch { return null; } })() : null;
      // Non-blocking: fix these before hand-off (docs/TAGALOG_GUIDE.md); they never fail validation.
      for (const w of tagalogWarnings(tagalogTexts(parsedMdForWarnings, json))) deps.log(`warn tagalog: ${w}`);
    } else if (parsedMdForWarnings) {
      // Universal acronym clarity check for all non-Tagalog channels too.
      const fullNarration = [parsedMdForWarnings.hook, ...parsedMdForWarnings.beats.map(b => b.text), parsedMdForWarnings.shoutout ?? "", parsedMdForWarnings.outro ?? ""].join(" ");
      for (const w of unexplainedAcronyms(fullNarration)) deps.log(`warn script: ${w}`);
    }
    if (path.endsWith(".json")) {
      const json = (() => { try { return JSON.parse(read(path)); } catch { return null; } })();
      // Non-blocking staging problems (scene-director should fix before render).
      if (json) {
        const modelCatalog: Record<string, CatalogEntryInfo> = {};
        for (const m of loadModelCatalog().models) {
          modelCatalog[m.id] = { targetHeightM: m.targetHeightM, footprint: m.footprint };
        }
        const [lo, hi] = styleBible?.pacing.words_per_second ?? [2.5, 3.0];
        for (const w of sceneWarnings(json, {
          wordsPerSecond: (lo + hi) / 2,
          modelCatalog,
          modelFile: readModelFile(dirname(path)),
          ...(styleBible ? { readWps: styleBible.engineering.read_wps } : {}),
          ...(styleBible ? { pacing: styleBible.pacing, camera: styleBible.camera, transitions: styleBible.transitions, staging: styleBible.staging } : {}),
        })) deps.log(`warn scene: ${w}`);
        const parsedJson = ScriptJsonSchema.safeParse(withStandInMetadata(json) ?? json);
        if (parsedJson.success)
          for (const c of resolveAutoCameras(parsedJson.data, styleBible?.camera).choices) deps.log(`auto camera: scene ${c.sceneId} ${c.camera} (${c.reason})`);
        if (parsedJson.success && styleBible) {
          const { script } = resolveAutoCameras(parsedJson.data, styleBible.camera);
          for (const w of worldWarnings(script, styleBible)) deps.log(`warn scene: ${w}`);
          for (const s of chosenStops(script, styleBible)) deps.log(s);
        }
        if (parsedJson.success && parsedJson.data.characterStyle === "3d") {
          const told = { topic: parsedJson.data.topic, scenes: withCarriedState(resolveAutoCameras(parsedJson.data, styleBible?.camera).script).scenes };
          for (const w of scriptForeignWarnings(told)) deps.log(`warn clothes: ${w}`);
          for (const w of peopleWarnings(told, (styleBible ?? DEFAULT_STYLE_BIBLE).people_3d.heritage)) deps.log(`warn characters: ${w}`);
        }
        for (const w of characterStyleWarnings(json as Parameters<typeof characterStyleWarnings>[0])) deps.log(`warn characters: ${w}`);
        for (const w of thumbnailWarnings(json)) deps.log(`warn thumbnail: ${w}`);
        for (const w of docRevealWarnings(json, styleBible)) deps.log(`warn scene: ${w}`);
        for (const w of infographicWarnings(json, styleBible)) deps.log(`warn scene: ${w}`);
      }
    }
    if (errs.length === 0) { deps.log("OK"); return 0; }
    errs.forEach(e => deps.log(e));
    return 1;
  } catch (e) {
    deps.err((e as Error).message);
    return 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = main(process.argv.slice(2), { log: console.log, err: console.error });
}
