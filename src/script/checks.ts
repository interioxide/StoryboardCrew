import type { ChannelConfig } from "../config/channel.js";
import { actorJointErrors } from "./rigJoints.js";
import type { TemplatesConfig } from "../config/templates.js";
import { checkTemplateProps } from "../render/templateProps.js";
import { type ParsedScript, narrationParts, computeNarrationHash } from "./scriptMd.js";
import { ScriptJsonSchema, type VideoFormat } from "./scriptJson.js";
import type { StyleBible } from "../config/styleBibleTypes.js";
import { formatStyle, LANDSCAPE_DEFAULTS } from "../config/styleBible.js";
import { normalizeUrl, urlsIn } from "./urls.js";
import { frameFor } from "../render/format.js";
import { validateIllustrationPath, validateSvg } from "./svg.js";
import { validateBlenderModule, validateBlenderPath, validateBlenderScript } from "./blender.js";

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
    readAsset?: (relPath: string) => string | null;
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
    if (s.illustration) {
      if (s.illustration.actors?.length) {
        const seenActor = new Set<string>();
        for (const actor of s.illustration.actors) {
          if (seenActor.has(actor.id)) errs.push(`scene ${s.id}: duplicate illustration actor id "${actor.id}"`);
          seenActor.add(actor.id);
        }
      }
      const pathErr = validateIllustrationPath(s.illustration.file);
      if (pathErr) {
        errs.push(`illustration (scene ${s.id}): ${pathErr}`);
      } else if (ctx.readAsset) {
        const raw = ctx.readAsset(s.illustration.file);
        if (raw === null) errs.push(`illustration (scene ${s.id}): missing file ${s.illustration.file}`);
        else {
          errs.push(...validateSvg(raw, d.format).map(m => `illustration (scene ${s.id}): ${m}`));
          for (const actor of s.illustration.actors ?? []) {
            const bodyRe = new RegExp(`\\bid\\s*=\\s*["']${actor.id}-body["']`);
            const childRe = new RegExp(`\\bid\\s*=\\s*["']${actor.id}-(?:torso|head|eyes|arm-l|arm-r)["']`);
            if (!bodyRe.test(raw) || !childRe.test(raw)) {
              errs.push(`illustration (scene ${s.id}): missing rigged SVG groups for actor "${actor.id}" (need id="${actor.id}-body" with head/torso/arms inside)`);
            } else {
              // Verify arms & head are nested inside char-N-body (never orphaned siblings that detach on body tilt)
              const bodyStart = raw.search(new RegExp(`<g\\b[^>]*\\bid\\s*=\\s*["']${actor.id}-body["']`));
              if (bodyStart !== -1) {
                let depth = 0;
                let bodyEnd = raw.length;
                const tagRe = /<(\/?)g\b[^>]*>/gi;
                tagRe.lastIndex = bodyStart;
                let tm: RegExpExecArray | null;
                while ((tm = tagRe.exec(raw)) !== null) {
                  const selfClosing = /\/>\s*$/.test(tm[0]);
                  if (tm[1] === "/") depth--;
                  else if (!selfClosing) depth++;
                  if (depth === 0) { bodyEnd = tm.index + tm[0].length; break; }
                }
                const outside = raw.slice(0, bodyStart) + raw.slice(bodyEnd);
                const orphanRe = new RegExp(`\\bid\\s*=\\s*["'](${actor.id}-(?:torso|head|eyes|arm-l|arm-r))["']`);
                const om = outside.match(orphanRe);
                if (om) {
                  errs.push(`illustration (scene ${s.id}): "${om[1]}" must be nested inside "${actor.id}-body" so joints never detach`);
                }
              }
              // Render each limb on its own and check it really connects at its joint (no floating heads, detached hands, gaps)
              errs.push(...actorJointErrors(raw, actor.id, frameFor(d.format)).map(m => `illustration (scene ${s.id}): ${m}`));
            }
          }
          // Validate optional data-pivot="x y" attributes on SVG groups
          const pivotAttrRe = /\bdata-pivot\s*=\s*["']([^"']*)["']/gi;
          let pm: RegExpExecArray | null;
          while ((pm = pivotAttrRe.exec(raw)) !== null) {
            if (!/^\s*-?\d+(?:\.\d+)?\s+-?\d+(?:\.\d+)?\s*$/.test(pm[1]!)) {
              errs.push(`illustration (scene ${s.id}): invalid data-pivot="${pm[1]}" (expected "x y" numbers in viewBox units)`);
            }
          }
        }
      }
    }
    if (s.blender) {
      const pathErr = validateBlenderPath(s.blender.file);
      if (pathErr) {
        errs.push(`blender (scene ${s.id}): ${pathErr}`);
      } else if (ctx.readAsset) {
        const raw = ctx.readAsset(s.blender.file);
        if (raw === null) errs.push(`blender (scene ${s.id}): missing file ${s.blender.file}`);
        else errs.push(...validateBlenderScript(raw).map(m => `blender (scene ${s.id}): ${m}`));
      }
    }
    if ((d.visualMode === "3d" || d.visualMode === "2.5d") && s.role !== "outro" && !s.scene3d && !s.blender && !s.geoMap) {
      errs.push(`scene ${s.id}: ${d.visualMode} mode requires scene3d, blender, or geoMap`);
    }
    if ((d.visualMode === "3d" || d.visualMode === "2.5d") && !s.blender && !s.geoMap && d.scenes.some(x => x.blender)) {
      errs.push(`scene ${s.id}: mix of Blender and non-Blender scenes; give it a blender script too (one look per video)`);
    }
    if (s.characters?.length) {
      const seenPos = new Set<string>();
      for (const ch of s.characters) {
        if (seenPos.has(ch.position)) errs.push(`scene ${s.id}: duplicate character position "${ch.position}"`);
        seenPos.add(ch.position);
      }
    }
  }

  // shared Blender world module (optional scenes/world.py)
  if (ctx.readAsset && d.scenes.some(x => x.blender)) {
    const worldSrc = ctx.readAsset("scenes/world.py");
    if (worldSrc !== null) {
      errs.push(...validateBlenderModule(worldSrc).map(m => `blender (world.py): ${m}`));
    }
  }

  // frozen narration
  const fromScenes = norm(d.scenes.map(s => s.narration).join(" "));
  const approved = norm(narrationParts(md).join(" "));
  if (fromScenes !== approved) errs.push("scene narration differs from approved script.md");

  // metadata
  const m = d.metadata;
  if (m.title.length > 70) errs.push(`metadata.title is ${m.title.length} chars; limit 70`);
  if (m.hashtags.length < 3 || m.hashtags.length > 5) errs.push(`metadata.hashtags has ${m.hashtags.length}; need 3–5`);
  const tags = new Set(m.hashtags.map(h => h.toLowerCase()));
  for (const h of c.channel.hashtagsAlways) if (!tags.has(h.toLowerCase())) errs.push(`metadata.hashtags is missing ${h}`);
  const tw = words(m.thumbnailText).length;
  if (tw > MAX_THUMBNAIL_WORDS) errs.push(`metadata.thumbnailText is ${tw} words; limit ${MAX_THUMBNAIL_WORDS} (see docs/THUMBNAIL_GUIDE.md)`);
  if (norm(m.thumbnailText).toLowerCase() === norm(m.title).toLowerCase()) {
    errs.push("metadata.thumbnailText must not repeat metadata.title verbatim (tease the idea instead — see docs/THUMBNAIL_GUIDE.md)");
  }
  if (!/^Sources:/m.test(m.description)) errs.push('metadata.description needs a "Sources:" list');

  return errs;
}
