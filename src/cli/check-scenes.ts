import { stagePeople } from "../people/crowds.js";
import { readMachineSheet } from "../script/engineeringChecks.js";
import { readModelFile } from "../script/modelChecks.js";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { loadVideoChannel, resolveChannelId } from "../config/channels.js";
import { parseTaggedNarration, stripScriptTags } from "../script/tags.js";
import { withStandInMetadata } from "../script/checks.js";
import { resolveAutoCameras } from "../script/autoCamera.js";
import { DEFAULT_OVERLAYS, ScriptJsonSchema, type ParsedScriptJson, type ScriptJson } from "../script/scriptJson.js";
import { checkEraAndTime } from "../script/era.js";
import { worldErrors } from "../script/worldChecks.js";
import { buildPlan } from "../render/plan.js";
import type { RenderPlan } from "../render/types.js";
import { tempBundle } from "../render/tempBundle.js";
import { stageShoutoutImages } from "../render/shoutoutAssets.js";
import { stagePhotoHeads } from "../render/photoHeadAssets.js";
import { reviewShots, type ReviewShot } from "../../remotion/lib/world/review.js";
import { runCommand, type Run } from "../render/ffmpeg.js";

export type CheckScenesDeps = {
  run: Run;
  log: (s: string) => void;
  err: (s: string) => void;
  /** `shots`: the moments of a living world, drawn in place of the fractions of each scene. */
  /** Draw in software with a new browser for each still, as the saved reference frames were: slower, but the same on every run. */
  softwareGl?: boolean;
  renderStills?: (script: ScriptJson, dir: string, stillsDir: string, fractions: number[], shots?: ReviewShot[]) => Promise<string[]>;
};

/** Frames to capture for one scene: startFrame + floor(durationFrames × fraction), per fraction. */
export function stillFrames(scene: { startFrame: number; durationFrames: number }, fractions: number[]): number[] {
  return fractions.map(f => scene.startFrame + Math.floor(scene.durationFrames * f));
}

const USAGE = "Usage: npm run check-scenes -- videos/<channel>/<slug>/script.json [--sheet] [--frames 0.15,0.85] [--out <dir>]";

/** The video's plan at reading speed, for stills made before there is a voice. */
function reviewPlan(script: ScriptJson, dir: string): RenderPlan {
  const b = loadVideoChannel(dir);
  const ch = b.channel;
  const audio = script.scenes.map(s => {
    const rawWords = parseTaggedNarration(s.narration).words;
    const audioSeconds = Math.max(2.5, rawWords.length / 2.8);
    const stepMs = rawWords.length > 0 ? (audioSeconds * 1000) / rawWords.length : 0;
    const words = rawWords.map((text, wi) => ({ text, startMs: Math.round(wi * stepMs), endMs: Math.round((wi + 1) * stepMs) }));
    return { id: s.id, audioSeconds, words };
  });
  return buildPlan({ ...script, overlays: script.overlays ?? DEFAULT_OVERLAYS, ending: script.ending ?? ch.ending, hideWatermark: script.hideWatermark ?? ch.hideWatermark, hideOutroLogo: script.hideOutroLogo ?? ch.hideOutroLogo }, ch.style, audio, null, {}, ch.channel.name, b.styleBible, { ...ch.outro, tagline: ch.channel.tagline }, { commentLabel: ch.cta.commentLabel }, { ...ch.sourceCredit, enabled: script.showSourceCredit ?? ch.sourceCredit.enabled }, { sheet: readMachineSheet(dir).sheet, models: readModelFile(dir).file, imperial: ch.units.imperial, notes: ch.engineeringNotes });
}

/** Default Three.js / GeoMap review still renderer: bundles Remotion once and captures one still per scene per fraction. */
async function defaultRenderStills(script: ScriptJson, dir: string, stillsDir: string, fractions: number[], shots?: ReviewShot[], softwareGl = false): Promise<string[]> {
  const { ensureBrowser, openBrowser, renderStill, selectComposition } = await import("@remotion/renderer");
  await ensureBrowser();
  const plan = reviewPlan(script, dir);
  const b = loadVideoChannel(dir);
  const ch = b.channel;

  const pubDir = join(stillsDir, "_public");
  mkdirSync(pubDir, { recursive: true });
  if (!((script.hideWatermark ?? ch.hideWatermark) && (script.hideOutroLogo ?? ch.hideOutroLogo)) && b.logoPath && existsSync(b.logoPath)) {
    copyFileSync(b.logoPath, join(pubDir, "logo.png"));
    plan.channelLogo = "logo.png";
  }
  stageShoutoutImages(plan, dir, pubDir);
  stagePhotoHeads(plan, dir, pubDir);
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
    const src = resolve("assets/models", `${modelId}.glb`);
    if (existsSync(src)) {
      mkdirSync(join(pubDir, "models"), { recursive: true });
      copyFileSync(src, join(pubDir, "models", `${modelId}.glb`));
    }
  }
  for (const imgFile of screenImages) {
    const src = resolve("assets/images", imgFile);
    if (existsSync(src)) {
      mkdirSync(join(pubDir, "images"), { recursive: true });
      copyFileSync(src, join(pubDir, "images", imgFile));
    }
  }

  stagePeople(plan, pubDir);
  const { serveUrl, remove } = await tempBundle({ entryPoint: "remotion/index.ts", publicDir: pubDir });
  const inputProps = plan as unknown as Record<string, unknown>;
  // One browser for all the stills, drawing the way the render does: a new one for each loads the 3D people again and can time out.
  const chromiumOptions = { gl: "angle" as const };
  let browser: Awaited<ReturnType<typeof openBrowser>> | undefined;
  try {
    if (!softwareGl) browser = await openBrowser("chrome", { chromiumOptions });
    const shared = { serveUrl, inputProps, ...(browser ? { chromiumOptions, puppeteerInstance: browser } : { timeoutInMilliseconds: 180_000 }) };
    const comp = await selectComposition({ ...shared, id: "Short" });
    const outFiles: string[] = [];
    if (shots) {
      for (const [k, s] of shots.entries()) {
        const outPng = join(stillsDir, `${String(k + 1).padStart(2, "0")}_${s.scene}_${s.frame}.png`);
        await renderStill({ ...shared, composition: comp, frame: s.frame, output: outPng, scale: 0.5 });
        outFiles.push(outPng);
      }
      return outFiles;
    }
    for (const s of plan.scenes) {
      const frames = stillFrames(s, fractions);
      for (let k = 0; k < frames.length; k++) {
        const outPng = join(stillsDir, fractions.length === 1 && fractions[0] === 0.5 ? `${s.id}_mid.png` : `${s.id}_${Math.round(fractions[k]! * 100)}.png`);
        await renderStill({ ...shared, composition: comp, frame: frames[k]!, output: outPng, scale: 0.5 });
        outFiles.push(outPng);
      }
    }
    return outFiles;
  } finally {
    await browser?.close({ silent: true });
    remove();
  }
}

/**
 * Audit every scene in a Three.js / GeoMap video (exit 0 OK, 1 failed, 3 bad input).
 * With --sheet, builds render/review/sheet.png + index.md for scene-reviewer visual QA.
 */
export async function main(argv: string[], deps: CheckScenesDeps): Promise<number> {
  const valueOf = (flag: string) => {
    const i = argv.indexOf(flag);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const flagValues = new Set([valueOf("--frames"), valueOf("--out")].filter((v): v is string => v !== undefined));
  const path = argv.find(a => !a.startsWith("--") && !flagValues.has(a));
  const sheet = argv.includes("--sheet");
  const framesArg = valueOf("--frames");
  const fractions = framesArg ? framesArg.split(",").map(Number) : [0.5];
  if (fractions.some(f => !Number.isFinite(f) || f < 0 || f >= 1)) {
    deps.err(`--frames must be fractions in [0, 1), got "${framesArg}"`);
    return 3;
  }
  const outArg = valueOf("--out");
  if (!path || !path.endsWith(".json")) { deps.err(USAGE); return 3; }
  if (!existsSync(path)) { deps.err(`cannot read ${path}`); return 3; }
  let parsed: ParsedScriptJson;
  try {
    const raw = JSON.parse(readFileSync(path, "utf8"));
    parsed = ScriptJsonSchema.parse(withStandInMetadata(raw) ?? raw);
  } catch (e) {
    deps.err(`${path}: not a valid script.json (${(e as Error).message.split("\n")[0]})`);
    return 3;
  }
  const dir = dirname(path);
  let script: ScriptJson;
  try {
    deps.log(`channel: ${resolveChannelId(dir)}`);
    script = resolveAutoCameras(parsed, loadVideoChannel(dir).styleBible.camera).script;
  } catch (e) {
    deps.err((e as Error).message);
    return 3;
  }

  let failed = 0;
  for (const s of script.scenes) {
    if (s.role !== "outro" && !s.scene3d && !s.geoMap && !script.world) {
      deps.log(`scene ${s.id}: missing scene3d or geoMap`);
      failed++;
    }
    for (const prop of s.scene3d?.props ?? []) {
      if (prop.type === "model") {
        if (!prop.model) { deps.log(`scene ${s.id}: model prop missing model id`); failed++; }
        else if (!existsSync(resolve("assets/models", `${prop.model}.glb`))) {
          deps.log(`scene ${s.id}: missing 3D model assets/models/${prop.model}.glb`);
          failed++;
        }
      }
    }
  }
  for (const e of [...checkEraAndTime(script), ...worldErrors(script, loadVideoChannel(dir).styleBible)]) {
    deps.log(e);
    failed++;
  }
  if (failed) return 1;

  if (sheet) {
    const reviewDir = outArg ? resolve(outArg) : resolve(dir, "render/review");
    const stillsDir = join(reviewDir, "stills");
    const plan = script.world ? reviewPlan(script, dir) : undefined;
    const shots = plan?.world && !framesArg ? reviewShots(plan.world) : undefined;
    // A world's stills are named after their frames, so those of an earlier version would stay beside the new ones.
    mkdirSync(stillsDir, { recursive: true });
    if (shots) for (const f of readdirSync(stillsDir)) if (/^\d{2,}_.+_\d+\.png$/.test(f)) rmSync(join(stillsDir, f));
    const stills = deps.renderStills ? await deps.renderStills(script, dir, stillsDir, fractions, shots) : await defaultRenderStills(script, dir, stillsDir, fractions, shots, deps.softwareGl);
    const wide = script.format === "landscape-16x9";
    const [tw, th] = wide ? [480, 270] : [270, 480];
    const cols = Math.min(shots ? 6 : 4, stills.length);
    const inputs: string[] = [], layout: string[] = [];
    stills.forEach((f, idx) => {
      inputs.push("-i", f);
      layout.push(`${(idx % cols) * tw}_${Math.floor(idx / cols) * th}`);
    });
    const out = join(reviewDir, "sheet.png");
    const scaleFilters = stills.map((_, idx) => `[${idx}:v]scale=${tw}:${th}[s${idx}]`).join(";");
    const stackInputs = stills.map((_, idx) => `[s${idx}]`).join("");
    const res = await deps.run("ffmpeg", [
      "-v", "error", "-y", ...inputs,
      ...(stills.length > 1
        ? ["-filter_complex", `${scaleFilters};${stackInputs}xstack=inputs=${stills.length}:layout=${layout.join("|")}:fill=black`]
        : ["-vf", `scale=${tw}:${th}`]),
      "-frames:v", "1", "-update", "1", out,
    ]);
    if (res.code !== 0) { deps.log(`sheet: ffmpeg failed: ${res.stderr.slice(-300)}`); return 1; }
    const single = fractions.length === 1 && fractions[0] === 0.5;
    const lines = ["# Scene review sheet", "", shots
      ? "`sheet.png`: one tile per camera stop and per failure (left-to-right, top-to-bottom)."
      : single
      ? "`sheet.png`: one tile per scene (left-to-right, top-to-bottom), midpoint frame."
      : `\`sheet.png\`: ${fractions.length} tiles per scene at ${fractions.map(f => `${Math.round(f * 100)}%`).join(", ")} (left-to-right, top-to-bottom).`, ""];
    let tile = 0;
    if (shots) shots.forEach((s, k) => {
      const words = plan!.scenes.find(x => x.id === s.scene)!;
      const at = ((s.frame - words.startFrame) / plan!.fps) * 1000;
      const word = words.words.findLast(w => w.startMs <= at)?.text;
      lines.push(`- Tile ${k + 1}: ${s.scene} at ${(s.frame / plan!.fps).toFixed(1)} s, ${word ? `on "${word}"` : "before the first word"}: ${s.shows} — "${stripScriptTags(script.scenes.find(x => x.id === s.scene)!.narration)}"`);
    });
    else script.scenes.forEach(s => fractions.forEach(f => {
      tile += 1;
      lines.push(single ? `- Tile ${tile}: ${s.id} — "${s.narration}"` : `- Tile ${tile}: ${s.id} @ ${Math.round(f * 100)}% — "${s.narration}"`);
    }));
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
