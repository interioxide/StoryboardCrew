import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { loadVideoChannel, resolveChannelId } from "../config/channels.js";
import { ScriptJsonSchema, type ScriptJson } from "../script/scriptJson.js";
import { buildPlan } from "../render/plan.js";
import { runCommand, type Run } from "../render/ffmpeg.js";

export type CheckScenesDeps = {
  run: Run;
  log: (s: string) => void;
  err: (s: string) => void;
  renderStills?: (script: ScriptJson, dir: string, stillsDir: string) => Promise<string[]>;
};

const USAGE = "Usage: npm run check-scenes -- videos/<channel>/<slug>/script.json [--sheet]";

/** Default Three.js / GeoMap review still renderer: bundles Remotion once and captures one midpoint still per scene. */
async function defaultRenderStills(script: ScriptJson, dir: string, stillsDir: string): Promise<string[]> {
  const { bundle } = await import("@remotion/bundler");
  const { ensureBrowser, renderStill, selectComposition } = await import("@remotion/renderer");
  await ensureBrowser();
  const b = loadVideoChannel(dir);
  const ch = b.channel;
  const audio = script.scenes.map(s => ({ id: s.id, audioSeconds: 2.5, words: [] }));
  const plan = buildPlan(script, ch.style, audio, null, {}, ch.channel.name, b.styleBible, b.host, { ...ch.outro, tagline: ch.channel.tagline });

  const pubDir = join(stillsDir, "_public");
  mkdirSync(pubDir, { recursive: true });
  if (b.logoPath && existsSync(b.logoPath)) {
    copyFileSync(b.logoPath, join(pubDir, "logo.png"));
    plan.channelLogo = "logo.png";
  }
  for (const s of script.scenes) {
    for (const prop of s.scene3d?.props ?? []) {
      if (prop.type === "model" && prop.model) {
        const src = resolve("assets/models", `${prop.model}.glb`);
        if (existsSync(src)) {
          mkdirSync(join(pubDir, "models"), { recursive: true });
          copyFileSync(src, join(pubDir, "models", `${prop.model}.glb`));
        }
      }
    }
  }

  const serveUrl = await bundle({ entryPoint: "remotion/index.ts", publicDir: pubDir });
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
 * Audit every scene in a Three.js / GeoMap video (exit 0 OK, 1 failed, 3 bad input).
 * With --sheet, builds render/review/sheet.png + index.md for scene-reviewer visual QA.
 */
export async function main(argv: string[], deps: CheckScenesDeps): Promise<number> {
  const path = argv.find(a => !a.startsWith("--"));
  const sheet = argv.includes("--sheet");
  if (!path || !path.endsWith(".json")) { deps.err(USAGE); return 3; }
  if (!existsSync(path)) { deps.err(`cannot read ${path}`); return 3; }
  let script: ScriptJson;
  try {
    const raw = JSON.parse(readFileSync(path, "utf8"));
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

  let failed = 0;
  for (const s of script.scenes) {
    if (s.role !== "outro" && !s.scene3d && !s.geoMap) {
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
  if (failed) return 1;

  if (sheet) {
    const reviewDir = resolve(dir, "render/review");
    const stillsDir = join(reviewDir, "stills");
    mkdirSync(stillsDir, { recursive: true });
    const stills = await (deps.renderStills ?? defaultRenderStills)(script, dir, stillsDir);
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
    const lines = ["# Scene review sheet", "", "`sheet.png`: one tile per scene (left-to-right, top-to-bottom), midpoint frame.", ""];
    script.scenes.forEach((s, i) => lines.push(`- Tile ${i + 1}: ${s.id} — "${s.narration}"`));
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
