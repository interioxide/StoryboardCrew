import type { ChannelConfig } from "../config/channel.js";
import type { TemplatesConfig } from "../config/templates.js";
import { checkTemplateProps } from "../render/templateProps.js";
import { type ParsedScript, narrationParts, computeNarrationHash } from "./scriptMd.js";
import { ScriptJsonSchema, type VideoFormat } from "./scriptJson.js";
import type { StyleBible } from "../config/styleBibleTypes.js";
import { formatStyle, LANDSCAPE_DEFAULTS } from "../config/styleBible.js";
import { normalizeUrl, urlsIn } from "./urls.js";
import { parseTaggedNarration } from "./tags.js";
import { unknownHighlightCountries } from "./geoCountries.js";
import { SLOT_X } from "../../remotion/lib/actor3d.js";
import type { CharacterSpec, DressingItemSpec, SetPieceSpec } from "./scriptJson.js";
import { DRESSING_FOOTPRINT, WALL_DRESSING } from "../../remotion/lib/dressing.js";

const f1 = (n: number) => n.toFixed(1);
const f2 = (n: number) => n.toFixed(2);
const norm = (s: string) => s.replace(/\s+/g, " ").trim();
const words = (s: string) => s.split(/\s+/).filter(Boolean);

export const MAX_HOOK_WORDS = 12;
export const MAX_THUMBNAIL_WORDS = 5;

const HOOK_KILLER_RE =
  /^(?:hi\b|hello\b|hey\s+(?:guys|everyone|there|folks)\b|welcome\b|today\s+(?:we(?:'ll| will|'re going to)|i(?:'m going to|'ll))\b|in\s+this\s+video\b|did\s+you\s+know\b|ever\s+wonder(?:ed)?\b|have\s+you\s+(?:ever\s+)?heard\b)/i;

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
  ctx: { channel: ChannelConfig; researchMd: string; targetDurationSeconds?: number; format?: VideoFormat; styleBible?: StyleBible },
): string[] {
  const c = ctx.channel;
  const errs: string[] = [...checkHookText(s.hook)];
  const { words: [wMin, wMax] } = effectiveLimits(c, ctx.targetDurationSeconds);
  const n = countWords(narrationParts(s));
  if (n < wMin || n > wMax) errs.push(`narration is ${n} words; limit ${wMin}–${wMax}`);
  for (const b of s.beats) {
    if (b.sources.length === 0) errs.push(`beat ${b.id} has no sources`);
    errs.push(...sourcesInResearch(b.sources, `beat ${b.id}`, ctx.researchMd));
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

export function checkScriptJson(
  j: unknown,
  ctx: {
    channel: ChannelConfig;
    templates: TemplatesConfig;
    scriptMd: ParsedScript;
    researchMd: string;
    /** Checks whether a local .glb model exists at assets/models/<id>.glb and is licensed in assets/LICENSES.csv. */
    checkModel?: (modelId: string) => string | null;
    targetDurationSeconds?: number;
    /** The channel's style bible (16:9 hook limit); built-in 16:9 defaults when absent. */
    styleBible?: StyleBible;
  },
): string[] {
  const parsed = ScriptJsonSchema.safeParse(j);
  if (!parsed.success)
    return parsed.error.issues.map(i => `script.json: ${i.path.join(".") || "(root)"}: ${i.message}`);
  const d = parsed.data;
  const { channel: c, templates, scriptMd: md } = ctx;
  const targetDur = d.targetDurationSeconds ?? ctx.targetDurationSeconds;
  const errs: string[] = [];

  errs.push(...checkScriptMd(md, { ...ctx, targetDurationSeconds: targetDur, format: d.format }).map(e => `script.md: ${e}`));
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
    if (!d.scenes.some(s => s.role === "outro")) errs.push("16:9 videos need an outro scene (no looping ending)");
    if (targetDur === undefined) errs.push("16:9 videos need targetDurationSeconds (no 60 s default)");
  }

  // per-scene
  const templateNames = new Set(templates.templates.map(t => t.name));
  const poses = new Set(c.mascot.poses);
  for (const s of d.scenes) {
    if (!templateNames.has(s.template)) errs.push(`scene ${s.id}: unknown template "${s.template}"`);
    else errs.push(...checkTemplateProps(s.template, s.templateProps).map(m => `scene ${s.id}: ${m}`));
    if (!poses.has(s.pose)) errs.push(`scene ${s.id}: unknown pose "${s.pose}"`);
    if (s.role === "body" && !(s.sources?.length)) errs.push(`scene ${s.id} (body) has no sources`);
    errs.push(...sourcesInResearch(s.sources ?? [], `scene ${s.id}`, ctx.researchMd));
    if (s.role !== "outro" && !s.scene3d && !s.geoMap) {
      errs.push(`scene ${s.id}: must include scene3d or geoMap`);
    }
    for (const name of unknownHighlightCountries(s.geoMap?.highlightCountries ?? [])) {
      errs.push(`scene ${s.id}: geoMap highlight "${name}" not found`);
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
      if (s.scene3d.camera === "prop-ecu" || s.scene3d.shots?.some(sh => sh.camera === "prop-ecu")) {
        const fd = s.scene3d.focusDressing;
        if (fd === undefined) errs.push(`scene ${s.id}: camera prop-ecu needs focusDressing (index into dressing)`);
        else if (!s.scene3d.dressing?.[fd]) errs.push(`scene ${s.id}: focusDressing ${fd} is not a dressing item`);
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

  // frozen narration
  const fromScenes = norm(d.scenes.map(s => s.narration).join(" "));
  const approved = norm(narrationParts(md).join(" "));
  if (fromScenes !== approved) errs.push("scene narration differs from approved script.md");

  // metadata
  const m = d.metadata;
  const maxTitle = d.format === "landscape-16x9" ? 100 : 70;
  if (m.title.length > maxTitle) errs.push(`metadata.title is ${m.title.length} chars; limit ${maxTitle}`);
  if (m.hashtags.length < 3 || m.hashtags.length > 5) errs.push(`metadata.hashtags has ${m.hashtags.length}; need 3–5`);
  const tags = new Set(m.hashtags.map(h => h.toLowerCase()));
  if (d.format !== "landscape-16x9") {
    for (const h of c.channel.hashtagsAlways) if (!tags.has(h.toLowerCase())) errs.push(`metadata.hashtags is missing ${h}`);
  }
  const tw = words(m.thumbnailText).length;
  if (tw > MAX_THUMBNAIL_WORDS) errs.push(`metadata.thumbnailText is ${tw} words; limit ${MAX_THUMBNAIL_WORDS} (see docs/THUMBNAIL_GUIDE.md)`);
  if (norm(m.thumbnailText).toLowerCase() === norm(m.title).toLowerCase()) {
    errs.push("metadata.thumbnailText must not repeat metadata.title verbatim (tease the idea instead — see docs/THUMBNAIL_GUIDE.md)");
  }
  if (!/^Sources:/m.test(m.description)) errs.push('metadata.description needs a "Sources:" list');

  return errs;
}

const STAND_MARGIN = 0.25;
const STAND_MIN_TOP = 0.6;

/** Ground points a character occupies: its start spot and every choreography waypoint. */
function groundPoints(ch: CharacterSpec): [number, number][] {
  const start: [number, number] = [ch.x ?? SLOT_X[ch.position], ch.z ?? 2.2];
  return [start, ...(ch.choreography ?? []).map(b => [b.x, b.z] as [number, number])];
}

const rotate = (x: number, z: number, a: number): [number, number] =>
  [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];

/** Name of the first set piece whose part (taller than 0.6 m) covers ground point (x, z), or null. */
function setPieceAt(pieces: SetPieceSpec[], x: number, z: number): string | null {
  for (const piece of pieces) {
    const sc = piece.scale ?? 1;
    // Into the piece's local frame (inverse of translate → rotateY → scale).
    let [lx, lz] = rotate(x - piece.pos[0], z - piece.pos[2], -(piece.rotY ?? 0));
    lx /= sc;
    lz /= sc;
    for (const part of piece.parts) {
      const [w, h, d] = part.size;
      const top = piece.pos[1] + (part.pos[1] + h / 2) * sc;
      if (top <= STAND_MIN_TOP) continue;
      const [px, pz] = rotate(lx - part.pos[0], lz - part.pos[2], -(part.rotY ?? 0));
      const m = STAND_MARGIN / sc;
      if (Math.abs(px) < w / 2 + m && Math.abs(pz) < d / 2 + m) return piece.name;
    }
  }
  return null;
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

const MAX_SHOT_SECONDS = 3;
/** Indoor sets are one back wall; wide orbits swing past its ends. */
const INDOOR_SETS = new Set(["office", "lab", "diner", "courtroom"]);
const WIDE_ORBITS = new Set(["orbit-around", "orbit-reveal", "spiral-crane"]);

/** Non-blocking script.json problems (printed as warnings by npm run validate). */
export function sceneWarnings(j: unknown, ctx: { wordsPerSecond?: number } = {}): string[] {
  const wps = ctx.wordsPerSecond ?? 2.75;
  const parsed = ScriptJsonSchema.safeParse(j);
  if (!parsed.success) return [];
  const out: string[] = [];
  for (const s of parsed.data.scenes) {
    if (s.scene3d && INDOOR_SETS.has(s.scene3d.environment)) {
      const cams = new Set([s.scene3d.camera, ...(s.scene3d.shots ?? []).map(sh => sh.camera)]);
      for (const cam of cams) {
        if (WIDE_ORBITS.has(cam)) out.push(`scene ${s.id}: camera ${cam} shows the open sides of the indoor "${s.scene3d.environment}" set; use it outdoors or pick orbit-left/orbit-right/arc-push`);
      }
    }
    if (s.scene3d) {
      // Reference pacing: a new shot every 2–3 s.
      const secs = parseTaggedNarration(s.narration).words.length / wps;
      const cuts = (s.scene3d.shots ?? [])
        .map(sh => (sh.atPct !== undefined ? sh.atPct * secs : (sh.atWord ?? 0) / wps))
        .sort((a, b) => a - b);
      const bounds = [0, ...cuts, secs];
      let longest = 0;
      for (let k = 1; k < bounds.length; k++) longest = Math.max(longest, bounds[k]! - bounds[k - 1]!);
      if (longest > MAX_SHOT_SECONDS) out.push(`scene ${s.id}: ${longest.toFixed(1)}s with no shot change (target ≤ ${MAX_SHOT_SECONDS}s)`);
    }
    const pieces = [...(s.scene3d?.setPieces ?? []), ...dressingAsPieces(s.scene3d?.dressing ?? [])];
    if (!pieces.length) continue;
    for (const ch of s.characters ?? []) {
      for (const [x, z] of groundPoints(ch)) {
        const hit = setPieceAt(pieces, x, z);
        if (hit) {
          out.push(`scene ${s.id}: character "${ch.id ?? ch.role}" stands inside set piece "${hit}"`);
          break;
        }
      }
    }
  }
  return out;
}
