import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { applyPoseToSvg, evaluateStoryActorPose } from "../../remotion/lib/acting.js";
import type { IllustrationActorSpec } from "../script/scriptJson.js";

export type StickerOptions = {
  /** Die-cut white sticker border thickness in SVG viewBox units (default 5). Set 0 to disable. */
  borderPx?: number;
  /** Hex color for the die-cut sticker border (default "#FFFFFF"). */
  borderColor?: string;
  /** Output PNG pixel width (default 1024). */
  width?: number;
};

/**
 * Wraps an inline SVG's artwork with a crisp thin die-cut white sticker halo (Paper-Mario / Lumiveils style)
 * and expands the viewBox on all four sides so the border is never clipped.
 */
export function addStickerBorderToSvg(svg: string, borderPx = 5, borderColor = "#FFFFFF"): string {
  const trimmed = svg.trim().replace(/^<\?xml[\s\S]*?\?>\s*/i, "");
  if (borderPx <= 0) return trimmed;

  const openMatch = trimmed.match(/^<svg\b[^>]*>/i);
  const closeIdx = trimmed.lastIndexOf("</svg>");
  if (!openMatch || closeIdx === -1) return trimmed;

  let openTag = openMatch[0];
  const inner = trimmed.slice(openTag.length, closeIdx);
  const pad = Math.ceil(borderPx * 1.6);

  const vbMatch = openTag.match(/\bviewBox\s*=\s*["']\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s*["']/i);
  if (vbMatch) {
    const x = Number(vbMatch[1]) - pad;
    const y = Number(vbMatch[2]) - pad;
    const w = Number(vbMatch[3]) + pad * 2;
    const h = Number(vbMatch[4]) + pad * 2;
    openTag = openTag.replace(vbMatch[0], `viewBox="${x} ${y} ${w} ${h}"`);
  }

  // Separate existing <defs>...</defs> so gradients/masks remain outside the filtered group
  const defsBlocks: string[] = [];
  const body = inner.replace(/<defs\b[^>]*>[\s\S]*?<\/defs>/gi, m => {
    defsBlocks.push(m);
    return "";
  });

  const filterDef = `<defs><filter id="__sticker_border__" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB"><feMorphology in="SourceAlpha" operator="dilate" radius="${borderPx}" result="dilated"/><feFlood flood-color="${borderColor}" flood-opacity="1" result="flood"/><feComposite in="flood" in2="dilated" operator="in" result="outline"/><feMerge><feMergeNode in="outline"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;

  return `${openTag}\n${filterDef}\n${defsBlocks.join("\n")}\n<g filter="url(#__sticker_border__)">${body}</g>\n</svg>`;
}

/** Rasterizes a 2D character or prop SVG into a transparent PNG with an optional white die-cut sticker border. */
export function rasterizeStickerSvg(svg: string, opts: StickerOptions = {}): Buffer {
  const borderPx = opts.borderPx ?? 5;
  const borderColor = opts.borderColor ?? "#FFFFFF";
  const width = opts.width ?? 1024;
  const prepared = addStickerBorderToSvg(svg, borderPx, borderColor);
  const resvg = new Resvg(prepared, {
    fitTo: { mode: "width", value: width },
    background: "rgba(0, 0, 0, 0)",
  });
  return Buffer.from(resvg.render().asPng());
}

/**
 * Compiles every SVG in `<videoDir>/assets/stickers/*.svg` into cached transparent PNGs
 * under `<outDir>/<name>.png` for Blender 2.5D Paper-Diorama scenes.
 */
export function compileVideoStickers(
  videoDir: string,
  outDir: string,
  opts: StickerOptions & { force?: boolean; sceneDurations?: Record<string, number> } = {},
): { built: number; reused: number; map: Record<string, string> } {
  const srcDir = join(videoDir, "assets", "stickers");
  if (!existsSync(srcDir)) return { built: 0, reused: 0, map: {} };

  const files = readdirSync(srcDir).filter(f => f.toLowerCase().endsWith(".svg")).sort();
  if (!files.length) return { built: 0, reused: 0, map: {} };

  mkdirSync(outDir, { recursive: true });
  const borderPx = opts.borderPx ?? 5;
  const borderColor = opts.borderColor ?? "#FFFFFF";
  const width = opts.width ?? 1024;

  let built = 0;
  let reused = 0;
  const map: Record<string, string> = {};

  for (const file of files) {
    const name = basename(file, ".svg");
    const svgPath = join(srcDir, file);
    const svg = readFileSync(svgPath, "utf8");
    const key = createHash("sha256")
      .update(svg)
      .update(`\0${borderPx}\0${borderColor}\0${width}`)
      .digest("hex")
      .slice(0, 16);

    const pngPath = join(outDir, `${name}.png`);
    const keyPath = join(outDir, `${name}.key`);
    const hit = !opts.force && existsSync(pngPath) && existsSync(keyPath) && readFileSync(keyPath, "utf8").trim() === key;
    if (hit) {
      reused++;
    } else {
      const png = rasterizeStickerSvg(svg, { borderPx, borderColor, width });
      writeFileSync(pngPath, png);
      writeFileSync(keyPath, key);
      built++;
    }
    map[name] = pngPath;
  }

  // Optional animated 12fps sticker sequences declared in assets/stickers/animations.json
  const animManifest = join(srcDir, "animations.json");
  if (existsSync(animManifest)) {
    const defs = JSON.parse(readFileSync(animManifest, "utf8")) as Record<string, AnimatedStickerSpec>;
    for (const [seqName, spec] of Object.entries(defs)) {
      const svgFile = join(srcDir, spec.svg.endsWith(".svg") ? spec.svg : `${spec.svg}.svg`);
      if (!existsSync(svgFile)) continue;
      const syncedDuration = spec.sceneId && opts.sceneDurations?.[spec.sceneId]
        ? opts.sceneDurations[spec.sceneId]!
        : (spec.durationSeconds ?? 4);
      const res = compileAnimatedStickerSequence(readFileSync(svgFile, "utf8"), outDir, {
        stem: seqName,
        actor: {
          id: spec.actorId ?? "char-1",
          action: spec.action ?? "idle_alive",
          expression: spec.expression ?? "neutral",
          facing: spec.facing ?? "front",
          intensity: spec.intensity ?? 1,
          phaseOffset: spec.phaseOffset ?? 0,
          reactions: spec.reactions,
        },
        durationSeconds: syncedDuration,
        seqFps: spec.seqFps ?? 12,
        borderPx,
        borderColor,
        width: spec.width ?? 768,
        force: opts.force,
      });
      built += res.built;
      reused += res.reused;
      map[seqName] = res.firstFrame;
    }
  }

  return { built, reused, map };
}

export type AnimatedStickerSpec = {
  svg: string;
  /** Optional scene ID (e.g. "s2") to auto-sync sequence duration to the Whisper-measured scene duration. */
  sceneId?: string;
  actorId?: IllustrationActorSpec["id"];
  action?: IllustrationActorSpec["action"];
  expression?: IllustrationActorSpec["expression"];
  facing?: IllustrationActorSpec["facing"];
  intensity?: number;
  phaseOffset?: number;
  reactions?: IllustrationActorSpec["reactions"];
  durationSeconds?: number;
  seqFps?: number;
  width?: number;
};

/**
 * Compiles a rigged 2D character SVG into a cached 12fps animated PNG sequence
 * (`<outDir>/<stem>_seq/<stem>_0001.png` .. `_00NN.png`) driven by `acting.ts`
 * (body-part movement + facial reactions + thin white die-cut sticker border on every frame)
 * for 2.5D Paper-Diorama Blender scenes.
 */
export function compileAnimatedStickerSequence(
  svg: string,
  outDir: string,
  opts: {
    stem: string;
    actor: IllustrationActorSpec;
    durationSeconds: number;
    seqFps?: number;
    renderFps?: number;
    borderPx?: number;
    borderColor?: string;
    width?: number;
    force?: boolean;
  },
): { built: number; reused: number; seqDir: string; firstFrame: string; frameCount: number } {
  const seqFps = Math.max(4, Math.min(24, Math.round(opts.seqFps ?? 12)));
  const renderFps = Math.max(seqFps, Math.round(opts.renderFps ?? 30));
  const uniqueCount = Math.max(2, Math.round(opts.durationSeconds * seqFps));
  const frameCount = Math.max(2, Math.round(opts.durationSeconds * renderFps));
  const borderPx = opts.borderPx ?? 5;
  const borderColor = opts.borderColor ?? "#FFFFFF";
  const width = opts.width ?? 768;
  const seqDir = join(outDir, `${opts.stem}_seq`);
  mkdirSync(seqDir, { recursive: true });

  const key = createHash("sha256")
    .update(svg)
    .update(JSON.stringify({ actor: opts.actor, uniqueCount, frameCount, seqFps, renderFps, borderPx, borderColor, width }))
    .digest("hex")
    .slice(0, 16);

  const firstFrame = join(seqDir, `${opts.stem}_0001.png`);
  const keyPath = join(seqDir, `${opts.stem}.key`);
  const hit = !opts.force && existsSync(firstFrame) && existsSync(keyPath) && readFileSync(keyPath, "utf8").trim() === key;
  if (hit) {
    return { built: 0, reused: 1, seqDir, firstFrame, frameCount };
  }

  // Rasterize only at seqFps (12fps) for speed & snappy 2D-on-2s feel, then emit native renderFps (30fps) frames
  const uniquePngs: Buffer[] = [];
  for (let u = 0; u < uniqueCount; u++) {
    const pose = evaluateStoryActorPose(opts.actor, u, seqFps, 0, uniqueCount, false);
    const posedSvg = applyPoseToSvg(svg, pose, opts.actor.id);
    uniquePngs.push(rasterizeStickerSvg(posedSvg, { borderPx, borderColor, width }));
  }
  for (let i = 0; i < frameCount; i++) {
    const uIdx = Math.min(uniqueCount - 1, Math.floor((i * seqFps) / renderFps));
    const num = String(i + 1).padStart(4, "0");
    writeFileSync(join(seqDir, `${opts.stem}_${num}.png`), uniquePngs[uIdx]!);
  }
  writeFileSync(keyPath, key);
  return { built: 1, reused: 0, seqDir, firstFrame, frameCount };
}
