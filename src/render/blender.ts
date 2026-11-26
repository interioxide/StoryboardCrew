import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Scene } from "../script/scriptJson.js";
import type { RenderPlan } from "./types.js";
import type { Run } from "./ffmpeg.js";
import { RenderFailedError, ToolUnavailableError } from "./errors.js";

const STUDIO_HELPER_DIR = resolve("assets/blender");
const STUDIO_HELPER_FILE = join(STUDIO_HELPER_DIR, "studio.py");

export function resolveBlenderBin(): string {
  if (process.env.BLENDER_BIN) return process.env.BLENDER_BIN;
  if (existsSync("/Applications/Blender.app/Contents/MacOS/Blender")) {
    return "/Applications/Blender.app/Contents/MacOS/Blender";
  }
  return "blender";
}

function hashKey(parts: string[]): string {
  const h = createHash("sha256");
  for (const p of parts) h.update(p).update("\0");
  return h.digest("hex").slice(0, 16);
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
      scriptSrc,
      String(scenePlan.durationFrames),
      String(plan.fps),
      spec.engine,
      String(spec.samples),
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
      const args = [
        "--background",
        "--factory-startup",
        "--python-exit-code",
        "1",
        "--python-expr",
        `import sys; sys.path.insert(0, ${JSON.stringify(STUDIO_HELPER_DIR)})`,
        "--python",
        scriptPath,
        "--",
        "--frames",
        String(scenePlan.durationFrames),
        "--fps",
        String(plan.fps),
        "--engine",
        spec.engine,
        "--samples",
        String(spec.samples),
        "--out",
        mp4Path,
        ...(wantStill ? ["--still", pngPath] : []),
      ];
      try {
        const res = await opts.run(bin, args);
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
