import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { loadDotEnv } from "../config/env.js";
import type { Scene } from "../script/scriptJson.js";
import type { RenderPlan } from "./types.js";
import type { Run } from "./ffmpeg.js";
import { RenderFailedError, ToolUnavailableError } from "./errors.js";
import { compileVideoStickers } from "./sticker.js";

const STUDIO_HELPER_DIR = resolve("assets/blender");
const STUDIO_HELPER_FILE = join(STUDIO_HELPER_DIR, "studio.py");

export function resolveBlenderBin(): string {
  loadDotEnv();
  if (process.env.BLENDER_BIN) return process.env.BLENDER_BIN;
  if (process.platform === "darwin" && existsSync("/Applications/Blender.app/Contents/MacOS/Blender")) {
    return "/Applications/Blender.app/Contents/MacOS/Blender";
  }
  if (process.platform === "win32") {
    const roots = [process.env.ProgramFiles, "C:\\Program Files"].filter((x): x is string => Boolean(x));
    for (const root of new Set(roots)) {
      const base = join(root, "Blender Foundation");
      if (!existsSync(base)) continue;
      const dirs = readdirSync(base).filter(d => /^Blender\b/i.test(d)).sort().reverse();
      for (const d of dirs) {
        const exe = join(base, d, "blender.exe");
        if (existsSync(exe)) return exe;
      }
    }
  }
  return "blender";
}

function hashKey(parts: string[]): string {
  const h = createHash("sha256");
  for (const p of parts) h.update(p).update("\0");
  return h.digest("hex").slice(0, 16);
}

/** Command-line arguments for running one scene script in headless Blender. */
export function blenderArgs(o: {
  scriptPath: string; frames: number; fps: number; engine: string; samples: number; out: string;
  resolution?: "720p" | "1080p"; still?: string; extra?: string[];
  /** Full frame size from the video format (frameFor): 1080x1920 for 9:16, 1920x1080 for 16:9. */
  width: number; height: number;
}): string[] {
  const sceneDir = dirname(resolve(o.scriptPath));
  return [
    "--background", "--factory-startup", "--python-exit-code", "1",
    "--python-expr",
    `import sys; sys.path.insert(0, ${JSON.stringify(sceneDir)}); sys.path.insert(0, ${JSON.stringify(STUDIO_HELPER_DIR)})`,
    "--python", o.scriptPath, "--",
    "--frames", String(o.frames), "--fps", String(o.fps), "--engine", o.engine, "--samples", String(o.samples),
    "--resolution", o.resolution ?? "720p",
    "--width", String(o.width), "--height", String(o.height),
    "--out", o.out,
    ...(o.still ? ["--still", o.still] : []),
    ...(o.extra ?? []),
  ];
}

/** The audit's findings in Blender's stderr: errors ("AUDIT FAILED <id>: …") and warnings. */
export function auditLines(stderr: string): { errors: string[]; warnings: string[] } {
  const pick = (tag: string) =>
    stderr.split("\n").filter(l => l.startsWith(tag)).map(l => l.slice(l.indexOf(": ") + 2).trim());
  return { errors: pick("AUDIT FAILED "), warnings: pick("AUDIT WARNING ") };
}

export type BlenderRenderOpts = {
  videoDir: string;
  publicDir: string;
  heroSceneId?: string;
  run: Run;
  force: boolean;
  log: (s: string) => void;
};

/**
 * Render any scenes that specify a headless Blender Python script into
 * `<publicDir>/blender/<id>.mp4` (and `<id>.png` for the hero thumbnail scene).
 * Cached by SHA-256 of (studio.py + scene.py + durationFrames + engine + samples).
 */
export async function renderBlenderScenes(
  scenes: Scene[],
  plan: RenderPlan,
  opts: BlenderRenderOpts,
): Promise<{ rendered: number; reused: number }> {
  const blenderScenes = scenes.filter(s => s.blender);
  if (!blenderScenes.length) return { rendered: 0, reused: 0 };

  const bin = resolveBlenderBin();
  const studioSrc = existsSync(STUDIO_HELPER_FILE) ? readFileSync(STUDIO_HELPER_FILE, "utf8") : "";
  const worldFile = resolve(opts.videoDir, "scenes/world.py");
  const worldSrc = existsSync(worldFile) ? readFileSync(worldFile, "utf8") : "";
  const stickerDir = resolve(opts.videoDir, "render", "stickers");
  const sceneDurations = Object.fromEntries(plan.scenes.map(s => [s.id, s.durationFrames / Math.max(1, plan.fps)]));
  const stickers = compileVideoStickers(opts.videoDir, stickerDir, { force: opts.force, sceneDurations });
  const stickerKey = Object.entries(stickers.map)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, p]) => `${k}:${existsSync(p.replace(/\.png$/, ".key")) ? readFileSync(p.replace(/\.png$/, ".key"), "utf8").trim() : ""}`)
    .join("|");
  if (stickers.built + stickers.reused > 0) {
    opts.log(`stickers: ${stickers.built + stickers.reused} compiled (${stickers.reused} reused)`);
  }
  const outDir = join(opts.publicDir, "blender");
  mkdirSync(outDir, { recursive: true });

  const planById = new Map(plan.scenes.map(s => [s.id, s]));
  const heroId =
    opts.heroSceneId && blenderScenes.some(s => s.id === opts.heroSceneId)
      ? opts.heroSceneId
      : (blenderScenes.find(s => s.role === "body") ?? blenderScenes[0])?.id;

  let rendered = 0;
  let reused = 0;

  for (const s of blenderScenes) {
    const spec = s.blender!;
    const scenePlan = planById.get(s.id);
    if (!scenePlan) continue;
    const scriptPath = resolve(opts.videoDir, spec.file);
    if (!existsSync(scriptPath)) {
      throw new RenderFailedError(`Blender script missing for scene ${s.id}: ${spec.file}`);
    }
    const scriptSrc = readFileSync(scriptPath, "utf8");
    const wantStill = s.id === heroId;
    const key = hashKey([
      studioSrc,
      worldSrc,
      stickerKey,
      scriptSrc,
      String(scenePlan.durationFrames),
      String(plan.fps),
      spec.engine,
      String(spec.samples),
      spec.resolution ?? "720p",
      `${plan.width}x${plan.height}`,
      wantStill ? "still" : "nostill",
    ]);

    const mp4Path = join(outDir, `${s.id}.mp4`);
    const pngPath = join(outDir, `${s.id}.png`);
    const keyPath = join(outDir, `${s.id}.key`);

    const cacheHit =
      !opts.force &&
      existsSync(mp4Path) &&
      (!wantStill || existsSync(pngPath)) &&
      existsSync(keyPath) &&
      readFileSync(keyPath, "utf8").trim() === key;

    if (cacheHit) {
      reused++;
    } else {
      opts.log(`blender: rendering ${s.id} (${scenePlan.durationFrames} frames, ${spec.engine})…`);
      const args = blenderArgs({
        scriptPath, frames: scenePlan.durationFrames, fps: plan.fps, engine: spec.engine, samples: spec.samples,
        resolution: spec.resolution ?? "720p", width: plan.width, height: plan.height,
        out: mp4Path, still: wantStill ? pngPath : undefined,
        extra: stickers.built + stickers.reused > 0 ? ["--stickers", stickerDir] : undefined,
      });
      try {
        const res = await opts.run(bin, args);
        const audit = auditLines(res.stderr);
        if (res.code !== 0 && audit.errors.length) {
          throw new RenderFailedError(
            `Blender scene ${s.id} failed its pre-render audit (fix videos/<channel>/<slug>/${spec.file}):\n` +
              audit.errors.map(e => `  - ${e}`).join("\n"),
          );
        }
        if (res.code !== 0) {
          throw new RenderFailedError(
            `Blender failed on scene ${s.id} (exit ${res.code}): ${res.stderr.slice(-600)}`,
          );
        }
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") {
          throw new ToolUnavailableError(
            `Blender not found (${bin}). Install with: brew install --cask blender`,
          );
        }
        throw e;
      }
      if (!existsSync(mp4Path)) {
        throw new RenderFailedError(`Blender did not produce ${mp4Path} for scene ${s.id}`);
      }
      writeFileSync(keyPath, key + "\n");
      rendered++;
    }

    scenePlan.blenderClip = `blender/${s.id}.mp4`;
    if (wantStill && existsSync(pngPath)) {
      plan.heroBlenderStill = `blender/${s.id}.png`;
    }
  }

  return { rendered, reused };
}
