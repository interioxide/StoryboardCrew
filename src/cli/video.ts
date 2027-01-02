import { stagePeople } from "../people/crowds.js";
import { readMachineSheet } from "../script/engineeringChecks.js";
import { readModelFile } from "../script/modelChecks.js";
import { spawn } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { ConfigError } from "../config/errors.js";
import type { ChannelConfig } from "../config/channel.js";
import { framesAtFps, type StyleBible } from "../config/styleBible.js";
import { resolveAutoCameras } from "../script/autoCamera.js";
import { DEFAULT_OVERLAYS, ScriptJsonSchema } from "../script/scriptJson.js";
import { parseTaggedNarration } from "../script/tags.js";
import { createSynthesizer, type Synthesizer } from "../tts/synthesize.js";
import type { PronunciationMap } from "../tts/pronunciation.js";
import { type ChannelBundle, loadVideoChannel } from "../config/channels.js";
import { wavSeconds } from "../tts/duration.js";
import { validateScriptJsonFile } from "./validate.js";
import { DRAWABLE_POSES } from "../../remotion/lib/poses.js";
import { formatAttributionBlock, loadLicenseLedger } from "../assets/licenses.js";
import { RenderFailedError, RenderInputError, ToolUnavailableError } from "../render/errors.js";
import { runCommand, type Run } from "../render/ffmpeg.js";
import { planVoices, synthesizeScenes } from "../render/voice.js";
import { stripEnglishMarks } from "../render/numbers.js";
import { createWhisperTranscribe, ensureWhisper, type Transcribe } from "../render/whisper.js";
import { sceneTimings } from "../render/timings.js";
import { pickMusic } from "../render/music.js";
import { ensureExtendedSfx, type ExtendedSfxName } from "../render/sfx.js";
import { ensureWorldSfx } from "../render/worldSfx.js";
import { soundFiles } from "../../remotion/lib/world/sounds.js";
import { buildPlan } from "../render/plan.js";
import { worldLens } from "../script/worldChecks.js";
import { pathHits } from "../../remotion/lib/world/path.js";
import { DEFAULT_STYLE_BIBLE } from "../../remotion/lib/styleBible.js";
import { stageShoutoutImages } from "../render/shoutoutAssets.js";
import { stagePhotoHeads } from "../render/photoHeadAssets.js";
import { mouthEnvelope, readPcm16 } from "../render/lipsync.js";
import { buildHeadAccentBob, expressionToMouthSet, fallbackPrestonBlair, postProcessMouthCues, runRhubarbCli } from "../render/rhubarb.js";
import { FORMAT } from "../render/format.js";
import { renderVideo, type RenderOpts } from "../render/remotion.js";
import { checkOutput, loudnorm, probe, twoPassLoudnorm, uploadText, chaptersBlock } from "../render/finish.js";
import type { MouthShape, RenderPlan, SfxName } from "../render/types.js";

/** Mouth values for a voice file; [] if it can't be read (characters then follow word timing). */
function mouthFromWav(path: string): number[] {
  try {
    const pcm = readPcm16(readFileSync(path));
    return pcm ? mouthEnvelope(pcm, FORMAT.fps) : [];
  } catch {
    return [];
  }
}

async function prestonBlairForScene(
  run: Run,
  wavPath: string,
  totalFrames: number,
  styleBible: StyleBible,
  expression?: string,
): Promise<MouthShape[]> {
  try {
    const cliCues = styleBible.render_flags.rhubarb_lipsync ? await runRhubarbCli(run, wavPath) : null;
    const pcm = cliCues ? null : readPcm16(readFileSync(wavPath));
    const rawCues = cliCues ?? (pcm ? fallbackPrestonBlair(pcm, FORMAT.fps) : null);
    if (!rawCues) return [];
    return postProcessMouthCues(rawCues, {
      fps: FORMAT.fps,
      totalFrames,
      mouthMinHoldFrames: framesAtFps(styleBible.timing_frames.mouth_min_hold, FORMAT.fps, styleBible.canvas.fps),
      lipsyncLeadFrames: framesAtFps(styleBible.timing_frames.lipsync_lead, FORMAT.fps, styleBible.canvas.fps),
      emotionalSet: expressionToMouthSet(expression),
    });
  } catch {
    return [];
  }
}

export type VideoDeps = {
  log: (s: string) => void;
  err: (s: string) => void;
  channel: () => ChannelConfig;
  styleBible?: () => StyleBible;
  /** The video's channel: id for the log, logo and pronunciation. */
  channelInfo?: { id: string; logoPath: string | null; pronunciation: PronunciationMap };
  validate: (path: string) => string[];
  synth: (voice: ChannelConfig["voice"]) => Synthesizer;
  run: Run;
  seconds: (wav: string) => Promise<number>;
  ensureWhisper: (log: (s: string) => void) => Promise<void>;
  transcribe: Transcribe;
  render: (plan: RenderPlan, opts: RenderOpts) => Promise<void>;
  studio: (planPath: string, publicDir: string) => Promise<number>;
  listMusic: () => string[];
  musicDir: string;
  sfx: () => Promise<Record<SfxName, string> & Partial<Record<ExtendedSfxName, string>>>;
};

/** Scale that brings the short side of the frame to 720 px (1280×720 or 720×1280). */
export const draftScale = (plan: { width: number; height: number }): number => 720 / Math.min(plan.width, plan.height);

const USAGE = "Usage: npm run video -- videos/<channel>/<slug>/script.json [--preview] [--force] [--thumbnail-only] [--draft] [--spend-credits]";
const FLAGS = ["--preview", "--force", "--thumbnail-only", "--draft", "--spend-credits"];

/** Exit codes: 0 done · 1 failed · 2 a tool is unavailable · 3 bad input or config · 4 a paid TTS engine would spend credits (re-run with --spend-credits). */
export const NEEDS_CREDITS = 4;

export async function main(argv: string[], deps: VideoDeps): Promise<number> {
  const flags = new Set(argv.filter(a => a.startsWith("--")));
  const path = argv.find(a => !a.startsWith("--"));
  const unknown = [...flags].filter(f => !FLAGS.includes(f));
  if (!path || !path.endsWith(".json") || unknown.length) { deps.err(USAGE); return 3; }
  const force = flags.has("--force");
  const draft = flags.has("--draft");
  const dir = dirname(path), r = join(dir, "render"), pub = join(r, "public");
  const log = deps.log;
  if (deps.channelInfo) log(`channel: ${deps.channelInfo.id}`);

  try {
    // 1. check
    log("check: validating script.json");
    let errs: string[];
    try {
      errs = deps.validate(path);
    } catch (e) {
      if (e instanceof ConfigError) throw e;
      throw new RenderInputError((e as Error).message);
    }
    if (errs.length) {
      errs.forEach(e => deps.err(e));
      throw new RenderInputError(`script.json doesn't validate; fix it (npm run validate -- ${path}) before rendering`);
    }
    const channel = deps.channel();
    const styleBible = deps.styleBible ? deps.styleBible() : undefined;
    const { script } = resolveAutoCameras(ScriptJsonSchema.parse(JSON.parse(readFileSync(path, "utf8"))), styleBible?.camera);
    const channelPronunciation = styleBible ? (deps.channelInfo?.pronunciation ?? {}) : undefined;
    const pronunciation =
      channelPronunciation || script.pronunciation
        ? { ...(channelPronunciation ?? {}), ...(script.pronunciation ?? {}) }
        : undefined;
    const drawable = new Set<string>(DRAWABLE_POSES);
    for (const pose of new Set([...channel.narrator.poses, ...script.scenes.map(s => s.pose)]))
      if (!drawable.has(pose))
        throw new RenderInputError(`pose '${pose}' isn't supported; drawable: ${DRAWABLE_POSES.join(", ")}`);

    // 2. voice (with pronunciation dictionary + broadcast voice chain when enabled in style_bible.yaml)
    const voiceChain = styleBible?.render_flags.voice_chain_enabled
      ? {
          highpassHz: styleBible.audio.voice_highpass_hz,
          mudCutHz: styleBible.audio.voice_mud_cut_hz,
          mudCutDb: styleBible.audio.voice_mud_cut_db,
          presenceHz: styleBible.audio.voice_presence_hz,
          presenceDb: styleBible.audio.voice_presence_db,
          compRatio: styleBible.audio.voice_comp_ratio,
          maxSilenceGapS: styleBible.audio.max_silence_gap_s,
        }
      : undefined;
    const voiceOpts = {
      dir: r, voice: channel.voice, synth: deps.synth(channel.voice), run: deps.run, seconds: deps.seconds, force, log,
      ...(pronunciation ? { pronunciation } : {}),
      ...(voiceChain ? { voiceChain } : {}),
      // Tagalog channels pronounce calendar day numbers as cardinals ("December 1" -> "December one").
      ...(channel.channel.language === "tl" ? { cardinalDates: true } : {}),
      // A Tagalog ElevenLabs voice reads "March twenty twenty five" as "Marso dalawang libo...": voice dates as English pieces.
      ...(channel.voice.engine === "elevenlabs" && channel.channel.language === "tl" ? { englishDates: true } : {}),
    };
    if (channel.voice.engine === "elevenlabs") {
      const toVoice = planVoices(script.scenes, voiceOpts).filter(v => v.action === "synthesize");
      if (toVoice.length) {
        const chars = toVoice.reduce((n, v) => n + v.chars, 0);
        log(`ElevenLabs credits: ${toVoice.length} scene(s), ${chars} characters to voice (other scenes reuse their audio):`);
        for (const v of toVoice) log(`  - ${v.id} (${v.chars} chars): ${stripEnglishMarks(v.text)}`);
        if (!flags.has("--spend-credits")) {
          deps.err(`not spent: re-run with --spend-credits to voice ${toVoice.length === 1 ? "it" : "them"}`);
          return NEEDS_CREDITS;
        }
      }
    }
    const voices = await synthesizeScenes(script.scenes, voiceOpts);
    const synthesized = voices.filter(v => v.synthesized).length;
    log(`voice: ${voices.length} scenes (${voices.filter(v => v.reused).length} reused, ${voices.length - synthesized - voices.filter(v => v.reused).length} re-processed, ${synthesized} synthesized)`);

    // 3. timings
    await deps.ensureWhisper(log);
    const audio = await sceneTimings(
      script.scenes.map((s, i) => ({
        id: s.id,
        narration: parseTaggedNarration(s.narration).spokenText,
        wav16k: voices[i]!.wav16k,
        audioSeconds: voices[i]!.audioSeconds,
        key: voices[i]!.key,
      })),
      { dir: r, transcribe: deps.transcribe, force, log },
    );
    log("timings: done");

    // lip sync: RMS openness + optional Rhubarb / Preston Blair A-H+X shapes + emphasis head-accent bobs
    const withMouth = await Promise.all(
      audio.map(async (a, i) => {
        const mouth = mouthFromWav(voices[i]!.wav16k);
        const totalFrames = Math.max(1, Math.ceil(a.audioSeconds * FORMAT.fps));
        const parsed = parseTaggedNarration(script.scenes[i]!.narration);
        const headAccentBob = parsed.emphasisWordIndices.length
          ? buildHeadAccentBob(a.words, parsed.emphasisWordIndices, FORMAT.fps, totalFrames)
          : undefined;
        const mouthShapes = styleBible
          ? await prestonBlairForScene(deps.run, voices[i]!.wav16k, totalFrames, styleBible, script.scenes[i]!.characters?.[0]?.expression)
          : undefined;
        return {
          ...a,
          mouth,
          ...(mouthShapes?.length ? { mouthShapes } : {}),
          ...(headAccentBob ? { headAccentBob } : {}),
        };
      }),
    );
    log(`lip sync: ${withMouth.filter(a => a.mouth.length).length}/${withMouth.length} scenes from the voice audio`);

    // 4. plan
    const pinPath = join(r, "music.txt");
    const pinned = existsSync(pinPath) ? readFileSync(pinPath, "utf8").trim() || null : null;
    const track = pickMusic(deps.listMusic(), script.slug, pinned);
    let musicSrc: string | null = null;
    if (track) {
      writeFileSync(pinPath, track + "\n");
      mkdirSync(join(pub, "music"), { recursive: true });
      copyFileSync(join(deps.musicDir, track), join(pub, "music", track));
      musicSrc = `music/${track}`;
    }
    const sfx = await deps.sfx();
    mkdirSync(join(pub, "sfx"), { recursive: true });
    for (const [name, file] of Object.entries(sfx)) copyFileSync(file, join(pub, "sfx", `${name}.wav`));
    const autoModels = new Set<string>();
    const screenImages = new Set<string>();
    for (const s of script.scenes) {
      const isHistoric =
        s.scene3d?.era === "ancient" ||
        s.scene3d?.era === "medieval" ||
        s.scene3d?.era === "renaissance" ||
        s.scene3d?.era === "early-modern";
      for (const prop of s.scene3d?.props ?? []) {
        if (prop.type === "model" && prop.model) autoModels.add(prop.model);
        if (prop.screenImage) screenImages.add(prop.screenImage);
        if (prop.type === "wooden-skiff") autoModels.add("wooden-boat");
        if (prop.type === "car") autoModels.add("sedan-car");
        if (prop.type === "ship") autoModels.add(isHistoric ? "sail-ship" : "cruise-ship");
        if (prop.type === "warship") autoModels.add(isHistoric ? "galleon-ship" : "battleship");
      }
      for (const sp of s.scene3d?.setPieces ?? []) {
        for (const part of sp.parts ?? []) {
          if (part.image) screenImages.add(part.image);
        }
      }
      if (
        (s.characters ?? []).some(c => Boolean(c.mount)) ||
        (s.scene3d?.animals ?? []).some(a => a.species === "horse")
      ) {
        autoModels.add("horse-animated");
      }
    }
    for (const modelId of autoModels) {
      const src = join("assets/models", `${modelId}.glb`);
      if (existsSync(src)) {
        mkdirSync(join(pub, "models"), { recursive: true });
        copyFileSync(src, join(pub, "models", `${modelId}.glb`));
      }
    }
    for (const imgFile of screenImages) {
      const src = join("assets/images", imgFile);
      if (existsSync(src)) {
        mkdirSync(join(pub, "images"), { recursive: true });
        copyFileSync(src, join(pub, "images", imgFile));
      }
    }
    // Overlays are per video only; a per-video ending overrides the channel's (channel.json ending).
    const plan = buildPlan({ ...script, overlays: script.overlays ?? DEFAULT_OVERLAYS, ending: script.ending ?? channel.ending, hideWatermark: script.hideWatermark ?? channel.hideWatermark, hideOutroLogo: script.hideOutroLogo ?? channel.hideOutroLogo }, channel.style, withMouth, musicSrc, {}, channel.channel.name, styleBible, { ...channel.outro, tagline: channel.channel.tagline }, { commentLabel: channel.cta.commentLabel }, { ...channel.sourceCredit, enabled: script.showSourceCredit ?? channel.sourceCredit.enabled }, { sheet: readMachineSheet(dir).sheet, models: readModelFile(dir).file, imperial: channel.units.imperial, notes: channel.engineeringNotes });
    stagePeople(plan, pub);
    if (plan.world) for (const [name, file] of Object.entries(await ensureWorldSfx(deps.run, soundFiles([...plan.sfx, ...(plan.loops ?? [])])))) copyFileSync(file, join(pub, "sfx", `${name}.wav`));
    // Checked again here, as real speech moves the camera's stops.
    if (plan.world) for (const h of pathHits(plan.world, worldLens(styleBible ?? DEFAULT_STYLE_BIBLE, plan.format))) deps.log(`warning: with this voice the camera passes through "${h.thing}" after the stop on "${h.stop.look}" (scene ${h.stop.scene})`);
    if (script.metadata.thumbnailLogo) {
      const logoPath = join(dir, script.metadata.thumbnailLogo);
      if (existsSync(logoPath)) {
        const logoFile = `thumb-logo${extname(logoPath) || ".svg"}`;
        copyFileSync(logoPath, join(pub, logoFile));
        plan.thumbnailLogo = logoFile;
        if (script.metadata.thumbnailLogoPosition) plan.thumbnailLogoPosition = script.metadata.thumbnailLogoPosition;
      }
    }
    const channelLogoPath = (script.hideWatermark ?? channel.hideWatermark) && (script.hideOutroLogo ?? channel.hideOutroLogo) ? null : deps.channelInfo?.logoPath;
    if (channelLogoPath && existsSync(channelLogoPath)) {
      copyFileSync(channelLogoPath, join(pub, "logo.png"));
      plan.channelLogo = "logo.png";
    }
    stageShoutoutImages(plan, dir, pub);
    stagePhotoHeads(plan, dir, pub);
    const planPath = join(r, "plan.json");
    writeFileSync(planPath, JSON.stringify(plan, null, 2));
    log(`plan: ${plan.scenes.length} scenes, ${(plan.durationFrames / plan.fps).toFixed(1)} s`);
    if (plan.tightenedPercent > 0) log(`plan: tightened pauses by ${plan.tightenedPercent}% to fit 60 s`);

    // 5. render (or preview)
    if (flags.has("--preview")) {
      log("preview: opening Remotion Studio (Ctrl+C to stop)");
      return await deps.studio(planPath, pub);
    }
    const rawMp4 = join(r, "video.mp4"), thumb = join(dir, "thumbnail.png");
    const thumbnailOnly = flags.has("--thumbnail-only");
    const renderScale = draft ? draftScale(plan) : undefined;
    const wide = plan.width > plan.height;
    if (draft) log(`draft: rendering at 720p (${Math.round(plan.width * renderScale!)}×${Math.round(plan.height * renderScale!)}) for fast preview`);
    await deps.render(plan, { publicDir: pub, outMp4: rawMp4, outPng: thumb, log, thumbnailOnly, thumbnailId: wide ? "ThumbnailWide" : "Thumbnail", ...(renderScale ? { scale: renderScale } : {}) });
    if (thumbnailOnly) {
      log(`\nDone: ${thumb}`);
      return 0;
    }

    // 6. finish
    const draftSuffix = draft ? "-draft" : "";
    const mp4Name = `${script.slug}${draftSuffix}.mp4`;
    const final = join(dir, mp4Name);
    const targetLufs = styleBible?.audio.integrated_lufs ?? -14;
    const targetTp = styleBible?.audio.true_peak_dbtp ?? -1;
    const sampleRate = styleBible?.audio.sample_rate ?? 48000;
    log(`finish: loudness ${targetLufs} LUFS${styleBible?.render_flags.two_pass_loudnorm ? " (two-pass)" : ""}`);
    if (styleBible?.render_flags.two_pass_loudnorm) {
      await twoPassLoudnorm(deps.run, rawMp4, final, plan.durationFrames / plan.fps, {
        targetLufs,
        targetTp,
        sampleRate,
        audioBitrateKbps: styleBible.export.audio_bitrate_kbps,
      });
    } else {
      await loudnorm(deps.run, rawMp4, final, plan.durationFrames / plan.fps, targetLufs, targetTp, sampleRate);
    }
    const p = await probe(deps.run, final);
    const bad = checkOutput(p, script.targetDurationSeconds ?? 60, renderScale ? { width: Math.round(plan.width * renderScale), height: Math.round(plan.height * renderScale) } : { width: plan.width, height: plan.height });
    if (bad.length) throw new RenderFailedError(`output check failed: ${bad.join("; ")}`);
    const upload = join(dir, "upload.txt");
    const usedAssets = [
      ...(track ? [`assets/music/${track}`] : []),
      ...(script.scenes.some(s => (s.characters?.length ?? 0) > 0) ? ["config/rig.json"] : []),
      "@fontsource/poppins",
      ".cache/sfx/pop.wav",
    ];
    const ledger = styleBible ? loadLicenseLedger() : [];
    const attributionBlock = ledger.length ? formatAttributionBlock(usedAssets, ledger) : "";
    const briefPath = join(dir, "brief.md");
    // The raw topic may hold a name or a year, so these modes use the publisher's title instead.
    const hideTopic = existsSync(briefPath) && /^Names:\s*hide-(all|dates)\b/im.test(readFileSync(briefPath, "utf8"));
    const hookProps = (script.scenes[0]?.templateProps ?? {}) as Record<string, unknown>;
    const introTitle = [hookProps.title, hookProps.text].find((v): v is string => typeof v === "string") ?? (hideTopic ? script.metadata.title : script.topic);
    const chapters = chaptersBlock(plan.scenes, plan.fps, introTitle, plan.durationFrames);
    writeFileSync(upload, uploadText(script.metadata, attributionBlock, hideTopic ? undefined : script.topic, chapters));
    log("");
    log(`Done: ${final}`);
    log(`  thumbnail  ${thumb}`);
    log(`  upload     ${upload}`);
    log(`  duration ${p.durationSeconds.toFixed(1)} s · scenes ${plan.scenes.length}`);
    log(`  music: ${track ?? "none (add tracks to assets/music/)"}`);
    return 0;
  } catch (e) {
    deps.err((e as Error).message);
    if (e instanceof ToolUnavailableError) return 2;
    if (e instanceof RenderInputError || e instanceof ConfigError) return 3;
    return 1;
  }
}

/** Remotion Studio on this plan; resolves with its exit code. */
export const openStudio = (planPath: string, publicDir: string) =>
  new Promise<number>(resolve => {
    const p = spawn("npx", ["remotion", "studio", "remotion/index.ts", `--props=${planPath}`, `--public-dir=${publicDir}`], {
      stdio: "inherit",
      shell: process.platform === "win32",
    });
    p.on("close", code => resolve(code ?? 0));
    p.on("error", () => resolve(2));
  });

const MUSIC_DIR = "assets/music";

/** Loads the channel (script.json → brief.md → default) and voice (brief.md Voice: → channel default) of the script in argv. */
function channelForArgv(argv: string[]): ChannelBundle {
  const path = argv.find(a => !a.startsWith("--"));
  return loadVideoChannel(path ? dirname(path) : undefined);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const argv = process.argv.slice(2);
  let b: ChannelBundle;
  try {
    b = channelForArgv(argv);
  } catch (e) {
    console.error((e as Error).message);
    process.exit(3);
  }
  const lang = b.channel.channel.language;
  process.exitCode = await main(argv, {
    log: console.log,
    err: console.error,
    channel: () => b.channel,
    styleBible: () => b.styleBible,
    channelInfo: { id: b.id, logoPath: b.logoPath, pronunciation: b.pronunciation },
    validate: validateScriptJsonFile,
    synth: voice => createSynthesizer(voice),
    run: runCommand,
    seconds: wavSeconds,
    ensureWhisper: log => ensureWhisper(log, lang),
    transcribe: createWhisperTranscribe(lang),
    render: renderVideo,
    studio: openStudio,
    listMusic: () => (existsSync(MUSIC_DIR) ? readdirSync(MUSIC_DIR).map(f => basename(f)) : []),
    musicDir: MUSIC_DIR,
    sfx: () => ensureExtendedSfx(runCommand),
  });
}
