import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { extname, isAbsolute, join, resolve } from "node:path";
import { resolveShoutoutImages } from "../../remotion/lib/shoutout.js";
import type { RenderPlan } from "./types.js";

/**
 * Resolves a shoutout screenshot path from `templateProps.image` / `templateProps.images[]`.
 * Checks relative to the video folder (`videos/<channel>/<slug>/`) first, then absolute/cwd path.
 */
export function resolveShoutoutImagePath(videoDir: string, raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (isAbsolute(trimmed)) return existsSync(trimmed) ? trimmed : null;
  const inVideo = join(videoDir, trimmed);
  if (existsSync(inVideo)) return inVideo;
  const fromCwd = resolve(trimmed);
  if (existsSync(fromCwd)) return fromCwd;
  return null;
}

/**
 * Copies every screenshot referenced by `shoutout` scenes into `<publicDir>/shoutouts/`
 * and rewrites `scene.templateProps.images` to the staged `staticFile(...)` relative paths.
 */
export function stageShoutoutImages(plan: RenderPlan, videoDir: string, publicDir: string): void {
  for (const scene of plan.scenes) {
    if (scene.role !== "shoutout" && scene.template !== "shoutout") continue;
    const rawImages = resolveShoutoutImages(scene.templateProps);
    if (rawImages.length === 0) continue;
    const staged: string[] = [];
    for (let i = 0; i < rawImages.length; i++) {
      const raw = rawImages[i]!;
      const src = resolveShoutoutImagePath(videoDir, raw);
      if (!src) {
        staged.push(raw);
        continue;
      }
      const ext = extname(src) || ".png";
      const rel = `shoutouts/${scene.id}_${i}${ext}`;
      mkdirSync(join(publicDir, "shoutouts"), { recursive: true });
      copyFileSync(src, join(publicDir, rel));
      staged.push(rel);
    }
    const nextProps: Record<string, unknown> = { ...scene.templateProps, images: staged };
    delete nextProps.image;
    scene.templateProps = nextProps;
  }
}
