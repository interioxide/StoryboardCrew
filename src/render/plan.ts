import type { CharacterSpec, ScriptJson } from "../script/scriptJson.js";
import { applyHostLook, type HostLook } from "../config/host.js";
import { scopeSvgIds, validateSvg } from "../script/svg.js";
import { parseTaggedNarration } from "../script/tags.js";
import type { Style } from "../config/style.js";
import type { StyleBible } from "../config/styleBibleTypes.js";
import { rateLimitCameraEvents } from "../../remotion/lib/camera.js";
import { FORMAT, FIT_FRAMES, MAX_FRAMES, frameFor } from "./format.js";
import { layoutFor } from "./layout.js";
import { paginate } from "./captions.js";
import { NarrationTooLongError } from "./errors.js";
import type { OutroStyle, RenderPlan, Role, SceneAudio, ScenePlan, StudioSfxName } from "./types.js";

const FULL: Record<Role, number> = { hook: 0.15, body: 0.25, outro: 0.8 };
const FLOOR: Record<Role, number> = { hook: 0.08, body: 0.08, outro: 0.3 };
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

/** The channel's host for the "host" outro style: facing the viewer, celebrating, wearing its host.json look. */
function outroHost(host: HostLook): CharacterSpec {
  const [spec] = applyHostLook([{ role: "narrator", host: true, expression: "happy", action: "celebrate", prop: "none", position: "right" }], host);
  const { label: _nameTag, ...noTag } = spec!; // the bubble and channel name already say who this is
  return noTag;
}

/** The whole render, decided up front. Pure: same inputs, same plan. */
export function buildPlan(
  script: ScriptJson,
  style: Style,
  audio: SceneAudio[],
  musicSrc: string | null,
  assets: Record<string, string> = {},
  followText: string | null = null,
  styleBible?: StyleBible,
  host: HostLook = {},
  outro?: { style: OutroStyle; followLabel: string; tagline?: string },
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
  const maxWordsPerPage = Math.min(3, styleBible?.captions.max_words_on_screen ?? 3);

  let start = 0;
  const sfx: RenderPlan["sfx"] = [];
  const rawCamEvents: { sceneId: string; frame: number; move: NonNullable<ScenePlan["camera"]>["move"] }[] = [];

  const scenes: ScenePlan[] = script.scenes.map((s, i) => {
    const a = sceneAudio[i]!;
    const durationFrames = frames(a.audioSeconds + tails[i]!);
    const audioFrames = frames(a.audioSeconds);
    const reveals = revealFrames(s.template, s.templateProps, audioFrames, durationFrames);
    const parsedTags = parseTaggedNarration(s.narration);
    const rawSvg = s.illustration ? assets[s.id] : undefined;
    if (rawSvg !== undefined) {
      const svgErrs = validateSvg(rawSvg);
      if (svgErrs.length) throw new Error(`unsafe SVG for scene ${s.id}: ${svgErrs.join("; ")}`);
    }
    if (s.camera) rawCamEvents.push({ sceneId: s.id, frame: start, move: s.camera.move });
    const plan: ScenePlan = {
      id: s.id, role: s.role, template: s.template, pose: s.pose, templateProps: s.templateProps,
      bgColor: style.palette[i % style.palette.length]!,
      startFrame: start, durationFrames,
      audioSrc: `voice/${s.id}.wav`, audioFrames,
      words: a.words,
      pages: paginate(a.words, (durationFrames / FORMAT.fps) * 1000, maxWordsPerPage),
      ...(parsedTags.emphasisWordIndices.length ? { emphasisWordIndices: parsedTags.emphasisWordIndices } : {}),
      revealFrames: reveals,
      mouth: a.mouth?.length ? Array.from({ length: audioFrames }, (_, f) => a.mouth![f] ?? 0) : [],
      ...(a.mouthShapes?.length ? { mouthShapes: a.mouthShapes } : {}),
      ...(a.headAccentBob?.length ? { headAccentBob: a.headAccentBob } : {}),
      ...(parsedTags.hasFreeze ? { frozen: true } : {}),
      ...(rawSvg && s.illustration
        ? {
            illustration: {
              svg: scopeSvgIds(rawSvg, s.id),
              motion: s.illustration.motion,
              ...(s.illustration.actors?.length ? { actors: s.illustration.actors } : {}),
            },
          }
        : {}),
      ...(s.geoMap ? { geoMap: s.geoMap } : {}),
      ...(s.scene3d ? { scene3d: s.scene3d } : {}),
      characters: applyHostLook(s.characters ?? [], host),
      ...(s.camera ? { camera: s.camera } : {}),
      ...(s.transition ? { transition: s.transition } : {}),
      ...(s.fx?.length ? { fx: s.fx } : {}),
      ...(s.rehook ? { rehook: true } : {}),
    };
    if (i > 0) sfx.push({ name: "whoosh", frame: Math.max(0, start - sfxLead) });
    const cue: StudioSfxName = STEPPED.has(s.template) ? "blip" : "pop";
    (cue === "blip" ? reveals : reveals.slice(0, 1)).forEach(f => sfx.push({ name: cue, frame: Math.max(0, start + f - sfxLead) }));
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

  const heroScene =
    (script.metadata.heroSceneId ? scenes.find(s => s.id === script.metadata.heroSceneId && s.illustration) : undefined)
    ?? scenes.find(s => s.role === "body" && s.illustration)
    ?? scenes.find(s => s.illustration);
  const heroIllustration = heroScene?.illustration ? { svg: heroScene.illustration.svg, bgColor: heroScene.bgColor } : undefined;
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
    ? { scene3d: hero3d.scene3d, characters: hero3d.characters, bgColor: hero3d.bgColor }
    : undefined;

  const lastScene = scenes.at(-1)!;
  const followBadge = loops && followText
    ? { startFrame: Math.max(lastScene.startFrame, start - FOLLOW_BADGE_FRAMES), text: followText }
    : undefined;

  const frame = frameFor(script.format);
  return {
    ...frame,
    format: script.format,
    layout: layoutFor(script.format, styleBible),
    durationFrames: start,
    ...(followBadge ? { followBadge } : {}),
    ...(followText ? { channelName: followText } : {}),
    ...(outro ? { outro: { ...outro, host: outroHost(host) } } : {}),
    visualMode: script.visualMode ?? "2d",
    presentation: script.presentation ?? "cinematic",
    ...(styleBible ? { styleBible } : {}),
    scenes,
    sfx,
    music: musicSrc && style.musicVolume > 0 ? { src: musicSrc, volume: style.musicVolume } : null,
    sfxVolume: style.sfxVolume,
    style,
    thumbnailText: script.metadata.thumbnailText,
    ...(heroIllustration ? { heroIllustration } : {}),
    ...(heroGeoMap ? { heroGeoMap } : {}),
    ...(heroScene3d ? { heroScene3d } : {}),
    tightenedPercent,
  };
}
