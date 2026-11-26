import type { ScriptJson } from "../script/scriptJson.js";
import { scopeSvgIds, validateSvg } from "../script/svg.js";
import type { Style } from "../config/style.js";
import { FORMAT, FIT_FRAMES, MAX_FRAMES } from "./format.js";
import { paginate } from "./captions.js";
import { NarrationTooLongError } from "./errors.js";
import type { RenderPlan, Role, SceneAudio, ScenePlan, SfxName } from "./types.js";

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

/** Pauses after each scene, shrunk as needed so the whole video fits in 60 s. */
export function fitTails(audioSeconds: number[], roles: Role[]): { tails: number[]; tightenedPercent: number } {
  const at = (f: number) => roles.map(r => Math.max(FLOOR[r], FULL[r] * f));
  const full = at(1);
  if (total(audioSeconds, full) <= FIT_FRAMES) return { tails: full, tightenedPercent: 0 };
  for (let pct = 1; pct <= 100; pct++) {
    const tails = at(1 - pct / 100);
    if (total(audioSeconds, tails) <= FIT_FRAMES) return { tails, tightenedPercent: pct };
  }
  // Last resort: no pauses, up to the full 60 s (finish cuts the audio to the video length).
  const zero = roles.map(() => 0);
  if (total(audioSeconds, zero) <= MAX_FRAMES) return { tails: zero, tightenedPercent: 100 };
  const secs = audioSeconds.reduce((a, b) => a + b, 0);
  throw new NarrationTooLongError(
    `narration is ${secs.toFixed(1)} s after trimming; over the 60 s Shorts limit. Shorten the script (re-approve)`,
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
export function buildPlan(
  script: ScriptJson,
  style: Style,
  audio: SceneAudio[],
  musicSrc: string | null,
  assets: Record<string, string> = {},
  followText: string | null = null,
): RenderPlan {
  const byId = new Map(audio.map(a => [a.id, a]));
  const sceneAudio = script.scenes.map(s => {
    const a = byId.get(s.id);
    if (!a) throw new Error(`no audio for scene ${s.id}`);
    return a;
  });
  const { tails, tightenedPercent } = fitTails(sceneAudio.map(a => a.audioSeconds), script.scenes.map(s => s.role));
  const loops = !script.scenes.some(s => s.role === "outro");
  if (loops) tails[tails.length - 1] = Math.min(tails.at(-1)!, LOOP_TAIL);

  let start = 0;
  const sfx: RenderPlan["sfx"] = [];
  const scenes: ScenePlan[] = script.scenes.map((s, i) => {
    const a = sceneAudio[i]!;
    const durationFrames = frames(a.audioSeconds + tails[i]!);
    const audioFrames = frames(a.audioSeconds);
    const reveals = revealFrames(s.template, s.templateProps, audioFrames, durationFrames);
    const rawSvg = s.illustration ? assets[s.id] : undefined;
    if (rawSvg !== undefined) {
      const svgErrs = validateSvg(rawSvg);
      if (svgErrs.length) throw new Error(`unsafe SVG for scene ${s.id}: ${svgErrs.join("; ")}`);
    }
    const plan: ScenePlan = {
      id: s.id, role: s.role, template: s.template, pose: s.pose, templateProps: s.templateProps,
      bgColor: style.palette[i % style.palette.length]!,
      startFrame: start, durationFrames,
      audioSrc: `voice/${s.id}.wav`, audioFrames,
      words: a.words,
      pages: paginate(a.words, (durationFrames / FORMAT.fps) * 1000),
      revealFrames: reveals,
      mouth: a.mouth?.length ? Array.from({ length: audioFrames }, (_, f) => a.mouth![f] ?? 0) : [],
      ...(rawSvg && s.illustration ? { illustration: { svg: scopeSvgIds(rawSvg, s.id), motion: s.illustration.motion } } : {}),
      ...(s.scene3d ? { scene3d: s.scene3d } : {}),
      characters: s.characters ?? [],
    };
    if (i > 0) sfx.push({ name: "whoosh", frame: start });
    const cue: SfxName = STEPPED.has(s.template) ? "blip" : "pop";
    (cue === "blip" ? reveals : reveals.slice(0, 1)).forEach(f => sfx.push({ name: cue, frame: start + f }));
    start += durationFrames;
    return plan;
  });

  const heroScene =
    (script.metadata.heroSceneId ? scenes.find(s => s.id === script.metadata.heroSceneId && s.illustration) : undefined)
    ?? scenes.find(s => s.role === "body" && s.illustration)
    ?? scenes.find(s => s.illustration);
  const heroIllustration = heroScene?.illustration ? { svg: heroScene.illustration.svg, bgColor: heroScene.bgColor } : undefined;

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

  return {
    ...FORMAT,
    durationFrames: start,
    ...(followBadge ? { followBadge } : {}),
    visualMode: script.visualMode ?? "2d",
    presentation: script.presentation ?? "cinematic",
    scenes,
    sfx,
    music: musicSrc && style.musicVolume > 0 ? { src: musicSrc, volume: style.musicVolume } : null,
    sfxVolume: style.sfxVolume,
    style,
    thumbnailText: script.metadata.thumbnailText,
    ...(heroIllustration ? { heroIllustration } : {}),
    ...(heroScene3d ? { heroScene3d } : {}),
    tightenedPercent,
  };
}
