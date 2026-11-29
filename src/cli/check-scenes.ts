import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { loadVideoChannel, resolveChannelId } from "../config/channels.js";
import { ScriptJsonSchema, type ScriptJson } from "../script/scriptJson.js";
import { validateIllustrationPath, validateSvg } from "../script/svg.js";
import { actorJointErrors } from "../script/rigJoints.js";
import { buildPlan } from "../render/plan.js";
import { frameFor } from "../render/format.js";
import { auditLines, blenderArgs, resolveBlenderBin } from "../render/blender.js";
import { compileVideoStickers } from "../render/sticker.js";
import { runCommand, type Run } from "../render/ffmpeg.js";

export type CheckScenesDeps = {
  run: Run;
  log: (s: string) => void;
  err: (s: string) => void;
  blenderBin?: string;
  render2dStills?: (script: ScriptJson, dir: string, stillsDir: string) => Promise<string[]>;
};

const USAGE = "Usage: npm run check-scenes -- videos/<channel>/<slug>/script.json [--sheet]";
const DEFAULT_FRAMES = 90;

/** Default 2D review still renderer: bundles Remotion once and captures one midpoint still per scene. */
async function defaultRender2dStills(script: ScriptJson, dir: string, stillsDir: string): Promise<string[]> {
  const { bundle } = await import("@remotion/bundler");
  const { ensureBrowser, renderStill, selectComposition } = await import("@remotion/renderer");
  await ensureBrowser();
  const assets: Record<string, string> = {};
  for (const s of script.scenes) {
    if (s.illustration) {
      const p = join(dir, s.illustration.file);
      if (existsSync(p)) assets[s.id] = readFileSync(p, "utf8");
    }
  }
  const b = loadVideoChannel(dir);
  const ch = b.channel;
  const audio = script.scenes.map(s => ({ id: s.id, audioSeconds: 2.5, words: [] }));
  const plan = buildPlan(script, ch.style, audio, null, assets, ch.channel.name, b.styleBible, b.host, { ...ch.outro, tagline: ch.channel.tagline });
  const hasLogo = b.logoPath !== null;
  if (hasLogo) plan.channelLogo = "logo.png";
  const serveUrl = await bundle({ entryPoint: "remotion/index.ts", ...(hasLogo ? { publicDir: resolve(b.dir) } : {}) });
  const inputProps = plan as unknown as Record<string, unknown>;
  const comp = await selectComposition({ serveUrl, id: "Short", inputProps });
  const outFiles: string[] = [];
  for (const s of plan.scenes) {
    const outPng = join(stillsDir, `${s.id}_mid.png`);
    const frame = s.startFrame + Math.floor(s.durationFrames / 2);
    await renderStill({ composition: comp, serveUrl, frame, output: outPng, inputProps, scale: 0.25 });
    outFiles.push(outPng);
  }
  return outFiles;
}

/**
 * Audit every scene in a 3D (Blender) or 2D (SVG) video (exit 0 OK, 1 audit failed, 2 tool missing, 3 bad input).
 * With --sheet, also builds render/review/sheet.png + index.md for scene-reviewer visual QA.
 */
export async function main(argv: string[], deps: CheckScenesDeps): Promise<number> {
  const path = argv.find(a => !a.startsWith("--"));
  const sheet = argv.includes("--sheet");
  if (!path || !path.endsWith(".json")) { deps.err(USAGE); return 3; }
  if (!existsSync(path)) { deps.err(`cannot read ${path}`); return 3; }
  let script: ScriptJson;
  try {
    const raw = JSON.parse(readFileSync(path, "utf8"));
    // make-video checks the scenes before the publisher (step 6) adds metadata: a placeholder is enough for the review sheet.
    if (raw && typeof raw === "object" && raw.metadata === undefined) {
      const topic = typeof raw.topic === "string" && raw.topic ? raw.topic : "review";
      raw.metadata = { title: topic, description: topic, hashtags: [], thumbnailText: topic };
    }
    script = ScriptJsonSchema.parse(raw);
  } catch (e) {
    deps.err(`${path}: not a valid script.json (${(e as Error).message.split("\n")[0]})`);
    return 3;
  }
  const dir = dirname(path);
  try {
    deps.log(`channel: ${resolveChannelId(dir)}`);
  } catch (e) {
    deps.err((e as Error).message);
    return 3;
  }
  const reviewDir = resolve(dir, "render/review");
  const stillsDir = join(reviewDir, "stills");
  const blenderScenes = script.scenes.filter(s => s.blender);
  const svgScenes = script.scenes.filter(s => s.illustration);

  // 2D mode audit + optional Remotion contact sheet
  if (!blenderScenes.length && svgScenes.length) {
    let failed = 0;
    for (const s of svgScenes) {
      const pathErr = validateIllustrationPath(s.illustration!.file);
      if (pathErr) { deps.log(`illustration (scene ${s.id}): ${pathErr}`); failed++; continue; }
      const full = join(dir, s.illustration!.file);
      if (!existsSync(full)) { deps.log(`illustration (scene ${s.id}): missing file ${s.illustration!.file}`); failed++; continue; }
      const svgText = readFileSync(full, "utf8");
      const errs = validateSvg(svgText);
      // Same joint check as validate: each head/arm must connect at its data-pivot, with no detached pieces
      for (const a of s.illustration!.actors ?? []) errs.push(...actorJointErrors(svgText, a.id));
      if (errs.length) { errs.forEach(e => deps.log(`illustration (scene ${s.id}): ${e}`)); failed++; }
    }
    if (failed) return 1;
    if (sheet) {
      mkdirSync(stillsDir, { recursive: true });
      const stills = await (deps.render2dStills ?? defaultRender2dStills)(script, dir, stillsDir);
      const wide = script.format === "landscape-16x9";
      const [tw, th] = wide ? [480, 270] : [270, 480];
      const cols = Math.min(4, stills.length);
      const inputs: string[] = [], layout: string[] = [];
      stills.forEach((f, idx) => {
        inputs.push("-i", f);
        layout.push(`${(idx % cols) * tw}_${Math.floor(idx / cols) * th}`);
      });
      const out = join(reviewDir, "sheet.png");
      const res = await deps.run("ffmpeg", [
        "-v", "error", "-y", ...inputs,
        ...(stills.length > 1
          ? ["-filter_complex", `xstack=inputs=${stills.length}:layout=${layout.join("|")}:fill=black`]
          : []),
        "-frames:v", "1", "-update", "1", out,
      ]);
      if (res.code !== 0) { deps.log(`sheet: ffmpeg failed: ${res.stderr.slice(-300)}`); return 1; }
      const lines = ["# Scene review sheet (2D)", "", "`sheet.png`: one tile per scene (left-to-right, top-to-bottom), midpoint frame.", ""];
      script.scenes.forEach((s, i) => lines.push(`- Tile ${i + 1}: ${s.id} — "${s.narration}"`));
      writeFileSync(join(reviewDir, "index.md"), lines.join("\n") + "\n");
      deps.log(`sheet: ${out}`);
    }
    deps.log("OK");
    return 0;
  }

  const scenes = blenderScenes;
  if (!scenes.length) { deps.err(`${path}: no scenes have a blender or illustration asset`); return 3; }

  // Use the real scene lengths when a plan exists, so the camera moves are checked as they will render.
  const planPath = join(dir, "render/plan.json");
  const frames = new Map<string, number>();
  if (existsSync(planPath)) {
    try {
      for (const s of JSON.parse(readFileSync(planPath, "utf8")).scenes ?? []) frames.set(s.id, s.durationFrames);
    } catch { /* stale plan: use the default length */ }
  }

  const bin = deps.blenderBin ?? resolveBlenderBin();
  const stickerDir = resolve(dir, "render", "stickers");
  const stickers = compileVideoStickers(dir, stickerDir);
  const stickerArgs = stickers.built + stickers.reused > 0 ? ["--stickers", stickerDir] : [];
  if (sheet) mkdirSync(stillsDir, { recursive: true });
  const frame = frameFor(script.format);
  let failed = 0;
  for (const s of scenes) {
    const spec = s.blender!;
    const base = {
      scriptPath: resolve(dir, spec.file), frames: frames.get(s.id) ?? DEFAULT_FRAMES, fps: frame.fps,
      engine: spec.engine, samples: spec.samples, resolution: spec.resolution ?? "720p",
      width: frame.width, height: frame.height,
      out: join(reviewDir, "audit", `${s.id}.mp4`),
    };
    if (!existsSync(base.scriptPath)) { deps.log(`blender (scene ${s.id}): missing file ${spec.file}`); failed++; continue; }
    let res;
    try {
      res = await deps.run(bin, blenderArgs({ ...base, extra: [...(sheet ? ["--review-dir", stillsDir] : ["--audit-only"]), ...stickerArgs] }));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") {
        deps.err(`Blender not found (${bin}). Install with: brew install --cask blender`);
        return 2;
      }
      throw e;
    }
    const a = auditLines(res.stderr);
    a.warnings.forEach(w => deps.log(`warning (scene ${s.id}): ${w}`));
    if (res.code !== 0) {
      failed++;
      if (a.errors.length) a.errors.forEach(e => deps.log(`blender (scene ${s.id}): ${e}`));
      else deps.log(`blender (scene ${s.id}): Blender failed (exit ${res.code}): ${res.stderr.trim().split("\n").slice(-3).join(" | ")}`);
    }
  }
  if (failed) return 1;

  if (sheet) {
    // One row per scene: first, middle and last frame side by side (270x480, or 480x270 for 16:9, each).
    const [tw, th] = script.format === "landscape-16x9" ? [480, 270] : [270, 480];
    const inputs: string[] = [], layout: string[] = [];
    scenes.forEach((s, row) => {
      for (let i = 0; i < 3; i++) {
        inputs.push("-i", join(stillsDir, `${s.id}_${i}.png`));
        layout.push(`${i * tw}_${row * th}`);
      }
    });
    const out = join(reviewDir, "sheet.png");
    const res = await deps.run("ffmpeg", [
      "-v", "error", "-y", ...inputs,
      "-filter_complex", `xstack=inputs=${scenes.length * 3}:layout=${layout.join("|")}:fill=black`,
      "-frames:v", "1", "-update", "1", out,
    ]);
    if (res.code !== 0) { deps.log(`sheet: ffmpeg failed: ${res.stderr.slice(-300)}`); return 1; }
    const lines = ["# Scene review sheet", "", "`sheet.png`: one row per scene, columns = first, middle, last frame.", ""];
    scenes.forEach((s, i) => lines.push(`- Row ${i + 1}: ${s.id} — "${s.narration}"`));
    writeFileSync(join(reviewDir, "index.md"), lines.join("\n") + "\n");
    deps.log(`sheet: ${out}`);
  }
  deps.log("OK");
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main(process.argv.slice(2), { run: runCommand, log: s => console.log(s), err: s => console.error(s) })
    .then(code => process.exit(code));
}
