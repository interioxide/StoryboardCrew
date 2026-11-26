import { spawn } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { ConfigError } from "../config/errors.js";
import { loadChannel, type ChannelConfig } from "../config/channel.js";
import { ScriptJsonSchema } from "../script/scriptJson.js";
import { createSynthesizer, type Synthesizer } from "../tts/synthesize.js";
import { wavSeconds } from "../tts/duration.js";
import { validateScriptJsonFile } from "./validate.js";
import { DRAWABLE_POSES } from "../../remotion/mascot/poses.js";
import { RenderFailedError, RenderInputError, ToolUnavailableError } from "../render/errors.js";
import { runCommand, type Run } from "../render/ffmpeg.js";
import { synthesizeScenes } from "../render/voice.js";
import { createWhisperTranscribe, ensureWhisper, type Transcribe } from "../render/whisper.js";
import { sceneTimings } from "../render/timings.js";
import { pickMusic } from "../render/music.js";
import { ensureSfx } from "../render/sfx.js";
import { buildPlan } from "../render/plan.js";
import { renderBlenderScenes } from "../render/blender.js";
import { mouthEnvelope, readPcm16 } from "../render/lipsync.js";
import { FORMAT } from "../render/format.js";

/** Mouth values for a voice file; [] if it can't be read (the mascot then follows word timing). */
function mouthFromWav(path: string): number[] {
  try {
    const pcm = readPcm16(readFileSync(path));
    return pcm ? mouthEnvelope(pcm, FORMAT.fps) : [];
  } catch {
    return [];
  }
}
import { renderVideo, type RenderOpts } from "../render/remotion.js";
import { checkOutput, loudnorm, probe, uploadText } from "../render/finish.js";
import type { RenderPlan, SfxName } from "../render/types.js";

export type VideoDeps = {
  log: (s: string) => void;
  err: (s: string) => void;
  channel: () => ChannelConfig;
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
  sfx: () => Promise<Record<SfxName, string>>;
};

const USAGE = "Usage: npm run video -- videos/<slug>/script.json [--preview] [--force]";

export async function main(argv: string[], deps: VideoDeps): Promise<number> {
  const flags = new Set(argv.filter(a => a.startsWith("--")));
  const path = argv.find(a => !a.startsWith("--"));
  const unknown = [...flags].filter(f => f !== "--preview" && f !== "--force");
  if (!path || !path.endsWith(".json") || unknown.length) { deps.err(USAGE); return 3; }
  const force = flags.has("--force");
  const dir = dirname(path), r = join(dir, "render"), pub = join(r, "public");
  const log = deps.log;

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
    const script = ScriptJsonSchema.parse(JSON.parse(readFileSync(path, "utf8")));
    const channel = deps.channel();
    const drawable = new Set<string>(DRAWABLE_POSES);
    for (const pose of new Set([...channel.mascot.poses, ...script.scenes.map(s => s.pose)]))
      if (!drawable.has(pose))
        throw new RenderInputError(`pose '${pose}' isn't drawn by the mascot; drawable: ${DRAWABLE_POSES.join(", ")}`);

    // 2. voice
    const voices = await synthesizeScenes(script.scenes, {
      dir: r, voice: channel.voice, synth: deps.synth(channel.voice), run: deps.run, seconds: deps.seconds, force, log,
    });
    log(`voice: ${voices.length} scenes (${voices.filter(v => v.reused).length} reused)`);

    // 3. timings
    await deps.ensureWhisper(log);
    const audio = await sceneTimings(
      script.scenes.map((s, i) => ({ id: s.id, narration: s.narration, wav16k: voices[i]!.wav16k, audioSeconds: voices[i]!.audioSeconds, key: voices[i]!.key })),
      { dir: r, transcribe: deps.transcribe, force, log },
    );
    log("timings: done");

    // lip sync: mouth openness per frame from each scene's voice
    const withMouth = audio.map((a, i) => ({ ...a, mouth: mouthFromWav(voices[i]!.wav16k) }));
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
    const assets: Record<string, string> = {};
    for (const s of script.scenes) {
      if (s.illustration) {
        const assetPath = join(dir, s.illustration.file);
        if (existsSync(assetPath)) assets[s.id] = readFileSync(assetPath, "utf8");
      }
    }
    const plan = buildPlan(script, channel.style, withMouth, musicSrc, assets, channel.channel.name);
    if (script.scenes.some(s => s.blender)) {
      const bRes = await renderBlenderScenes(script.scenes, plan, {
        videoDir: dir,
        publicDir: pub,
        heroSceneId: script.metadata.heroSceneId,
        run: deps.run,
        force,
        log,
      });
      log(`blender: ${bRes.rendered + bRes.reused} scenes (${bRes.reused} reused)`);
    }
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
    await deps.render(plan, { publicDir: pub, outMp4: rawMp4, outPng: thumb, log });

    // 6. finish
    const modeSuffix = `-${plan.visualMode}`;
    const mp4Name = script.slug.endsWith(modeSuffix) ? `${script.slug}.mp4` : `${script.slug}${modeSuffix}.mp4`;
    const final = join(dir, mp4Name);
    log("finish: loudness −14 LUFS");
    await loudnorm(deps.run, rawMp4, final, plan.durationFrames / plan.fps);
    const p = await probe(deps.run, final);
    const bad = checkOutput(p);
    if (bad.length) throw new RenderFailedError(`output check failed: ${bad.join("; ")}`);
    const upload = join(dir, "upload.txt");
    writeFileSync(upload, uploadText(script.metadata));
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
    const p = spawn("npx", ["remotion", "studio", "remotion/index.ts", `--props=${planPath}`, `--public-dir=${publicDir}`], { stdio: "inherit" });
    p.on("close", code => resolve(code ?? 0));
    p.on("error", () => resolve(2));
  });

const MUSIC_DIR = "assets/music";

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const ch = loadChannel();
  const lang = ch.channel.language;
  process.exitCode = await main(process.argv.slice(2), {
    log: console.log,
    err: console.error,
    channel: () => loadChannel(),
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
    sfx: () => ensureSfx(runCommand),
  });
}
