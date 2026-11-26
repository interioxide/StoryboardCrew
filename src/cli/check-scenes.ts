import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { ScriptJsonSchema } from "../script/scriptJson.js";
import { auditLines, blenderArgs, resolveBlenderBin } from "../render/blender.js";
import { runCommand, type Run } from "../render/ffmpeg.js";

export type CheckScenesDeps = { run: Run; log: (s: string) => void; err: (s: string) => void; blenderBin?: string };

const USAGE = "Usage: npm run check-scenes -- videos/<slug>/script.json [--sheet]";
const DEFAULT_FRAMES = 90;

/**
 * Audit every Blender scene without rendering it (exit 0 OK, 1 audit failed, 2 Blender missing, 3 bad input).
 * With --sheet, also renders 3 small stills per scene into render/review/sheet.png for the visual review.
 */
export async function main(argv: string[], deps: CheckScenesDeps): Promise<number> {
  const path = argv.find(a => !a.startsWith("--"));
  const sheet = argv.includes("--sheet");
  if (!path || !path.endsWith(".json")) { deps.err(USAGE); return 3; }
  if (!existsSync(path)) { deps.err(`cannot read ${path}`); return 3; }
  let script;
  try {
    script = ScriptJsonSchema.parse(JSON.parse(readFileSync(path, "utf8")));
  } catch (e) {
    deps.err(`${path}: not a valid script.json (${(e as Error).message.split("\n")[0]})`);
    return 3;
  }
  const dir = dirname(path);
  const scenes = script.scenes.filter(s => s.blender);
  if (!scenes.length) { deps.err(`${path}: no scenes have a blender script`); return 3; }

  // Use the real scene lengths when a plan exists, so the camera moves are checked as they will render.
  const planPath = join(dir, "render/plan.json");
  const frames = new Map<string, number>();
  if (existsSync(planPath)) {
    try {
      for (const s of JSON.parse(readFileSync(planPath, "utf8")).scenes ?? []) frames.set(s.id, s.durationFrames);
    } catch { /* stale plan: use the default length */ }
  }

  const bin = deps.blenderBin ?? resolveBlenderBin();
  const reviewDir = resolve(dir, "render/review");
  const stillsDir = join(reviewDir, "stills");
  if (sheet) mkdirSync(stillsDir, { recursive: true });
  let failed = 0;
  for (const s of scenes) {
    const spec = s.blender!;
    const base = {
      scriptPath: resolve(dir, spec.file), frames: frames.get(s.id) ?? DEFAULT_FRAMES, fps: 30,
      engine: spec.engine, samples: spec.samples, out: join(reviewDir, "audit", `${s.id}.mp4`),
    };
    if (!existsSync(base.scriptPath)) { deps.log(`blender (scene ${s.id}): missing file ${spec.file}`); failed++; continue; }
    let res;
    try {
      res = await deps.run(bin, blenderArgs({ ...base, extra: sheet ? ["--review-dir", stillsDir] : ["--audit-only"] }));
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
    // One row per scene: first, middle and last frame side by side (270x480 each).
    const inputs: string[] = [], layout: string[] = [];
    scenes.forEach((s, row) => {
      for (let i = 0; i < 3; i++) {
        inputs.push("-i", join(stillsDir, `${s.id}_${i}.png`));
        layout.push(`${i * 270}_${row * 480}`);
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
