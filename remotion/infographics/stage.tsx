/**
 * The cinematic infographic stage: backdrop + soft mid layer + floating card with depth shadow, a slow
 * forward creep and parallax sway, a light sweep on reveal, and an exit before the cut. Every infographic
 * template renders its body inside `InfographicFrame`.
 */
import React, { useMemo } from "react";
import { Img, useCurrentFrame, useVideoConfig } from "remotion";
import { noise2D } from "@remotion/noise";
import type { InfographicsStyle } from "../../src/config/styleBibleTypes.js";
import type { RenderPlan, ScenePlan } from "../../src/render/types.js";
import { resolveInfographicTiming, type InfographicTiming } from "../lib/infographicTimeline";
import { DEFAULT_STYLE_BIBLE } from "../lib/styleBible";
import { FitText } from "../templates/common";
import { layoutOf } from "../theme";
import { clearWatermark, contentRegion, maxDriftScale, safeRegion, stageMotion, titleAndBody, type Box } from "./layout";
import { exitProgress, lightSweep, springIn } from "./motion";

export type InfographicCtx = {
  frame: number;
  fps: number;
  ig: InfographicsStyle;
  timing: InfographicTiming;
  /** Start frame of an element (falls back to the reveal). */
  at: (key: string) => number;
  /** 0..1 exit progress. */
  exit: number;
  /** Inner body size in px (draw in local coordinates 0..w, 0..h). */
  w: number;
  h: number;
  wide: boolean;
  /** Type scale (1 at 1080 short side). */
  s: number;
  /** True when the scene has a 3D/map picture behind the card. */
  overVisual: boolean;
};

/** Element timing for a scene: the planner's, else resolved here (Studio samples, legacy plans). */
export function timingOf(scene: ScenePlan, plan: RenderPlan): InfographicTiming {
  if (scene.infographicTiming) return scene.infographicTiming;
  const ig = (plan.styleBible ?? DEFAULT_STYLE_BIBLE).infographics;
  const fps = plan.fps || 30;
  return resolveInfographicTiming({
    template: scene.template,
    props: scene.templateProps,
    revealFrame: scene.role === "hook" || scene.startFrame === 0 ? 0 : (scene.revealFrames[0] ?? 3),
    audioFrames: scene.audioFrames,
    durationFrames: scene.durationFrames,
    wordFrame: i => {
      const w = scene.words[i];
      return w ? Math.round((w.startMs / 1000) * fps) : null;
    },
    staggerFrames: ig.stagger_frames,
    enterFrames: ig.enter_frames,
    countUpFrames: ig.count_up_frames,
    exitFrames: ig.exit_frames,
  });
}

const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

/** Paints the static backdrop (gradient, dot grid, vignette) or the soft mid-layer glows once, as a bitmap. */
function paintLayer(kind: "base" | "mid", ig: InfographicsStyle, w: number, h: number): string {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (!g) return "";
  if (kind === "base") {
    const lin = g.createLinearGradient(0, 0, 0, h);
    lin.addColorStop(0, ig.backdrop[0]);
    lin.addColorStop(1, ig.backdrop[1]);
    g.fillStyle = lin;
    g.fillRect(0, 0, w, h);
    g.fillStyle = rgba(ig.card.muted, 0.09);
    for (let y = 22; y < h; y += 44) for (let x = 22; x < w; x += 44) g.fillRect(x - 2, y - 2, 4, 4);
    const v = g.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.35, w / 2, h * 0.45, Math.hypot(w, h) * 0.6);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,0.45)");
    g.fillStyle = v;
    g.fillRect(0, 0, w, h);
  } else {
    ig.series_palette.slice(0, 3).forEach((col, i) => {
      const r = Math.max(w, h) * (0.3 - 0.04 * i);
      const x = w * (0.2 + 0.3 * i), y = h * (0.25 + 0.22 * i);
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, rgba(col, 0.2));
      rg.addColorStop(0.7, rgba(col, 0));
      g.fillStyle = rg;
      g.fillRect(0, 0, w, h);
    });
  }
  return c.toDataURL("image/png");
}

/**
 * Full-frame backdrop: gradient + dot grid + vignette, and a soft-glow mid layer, each painted once per scene as a
 * bitmap (full-frame CSS gradients cost too much to repaint every frame on CPU) and moved by parallax transforms.
 * Skipped over a 3D/map picture.
 */
const Backdrop: React.FC<{ ig: InfographicsStyle; frame: number; fps: number; bg: { x: number; y: number }; mid: { x: number; y: number } }> = ({ ig, frame, fps, bg, mid }) => {
  const { width, height } = useVideoConfig();
  const pad = 80;
  const base = useMemo(() => paintLayer("base", ig, width + 2 * pad, height + 2 * pad), [ig, width, height]);
  const glow = useMemo(() => (ig.mid_layer ? paintLayer("mid", ig, width, height) : ""), [ig, width, height]);
  const t = frame / fps;
  const wanderX = noise2D("ig-x", t * 0.05, 0) * width * 0.06;
  const wanderY = noise2D("ig-y", 0, t * 0.05) * height * 0.04;
  return (
    <>
      {base && <Img src={base} style={{ position: "absolute", left: -pad, top: -pad, width: width + 2 * pad, height: height + 2 * pad, transform: `translate(${Math.round(bg.x)}px, ${Math.round(bg.y)}px)` }} />}
      {glow && <Img src={glow} style={{ position: "absolute", left: 0, top: 0, width, height, transform: `translate(${(mid.x + wanderX).toFixed(2)}px, ${(mid.y + wanderY).toFixed(2)}px) scale(1.15)` }} />}
    </>
  );
};

/** A diagonal sheen that crosses a card once on its reveal. */
export const Sweep: React.FC<{ frame: number; at: number; enabled: boolean }> = ({ frame, at, enabled }) => {
  const p = enabled ? lightSweep(frame, at + 4, 20) : null;
  if (p === null) return null;
  return (
    <div
      style={{
        position: "absolute", inset: 0, pointerEvents: "none", mixBlendMode: "screen",
        background: `linear-gradient(105deg, rgba(255,255,255,0) ${(p * 100 - 18).toFixed(1)}%, rgba(255,255,255,0.45) ${(p * 100).toFixed(1)}%, rgba(255,255,255,0) ${(p * 100 + 18).toFixed(1)}%)`,
      }}
    />
  );
};

/** Card depth shadow: a tight contact shadow plus a wide soft one. */
export const depthShadow = (depth: number) =>
  `0 ${Math.round(5 + 6 * depth)}px ${Math.round(12 + 8 * depth)}px rgba(0,0,0,0.22), 0 ${Math.round(14 + 18 * depth)}px ${Math.round(28 + 20 * depth)}px rgba(0,0,0,${(0.16 + 0.14 * depth).toFixed(2)})`;

/** Clamps a card box inside `outer`, centering it cleanly along `alignY` (default middle). */
function fitCardBox(outer: Box, maxH: number | undefined, alignY: "top" | "center" | "bottom" = "center"): Box {
  if (!maxH || maxH >= outer.height) return outer;
  const h = Math.max(120, Math.round(maxH));
  const top = alignY === "top"
    ? outer.top
    : alignY === "bottom"
      ? outer.top + outer.height - h
      : Math.round(outer.top + (outer.height - h) / 2);
  return { ...outer, top, height: h };
}

export const InfographicFrame: React.FC<{
  scene: ScenePlan;
  plan: RenderPlan;
  /** Headline over the card (omit for none). */
  title?: string;
  /** Card body. */
  children: (ctx: InfographicCtx) => React.ReactNode;
  /** Draw the body without a card (e.g. split cards that draw their own). */
  bare?: boolean;
  /** Optional max height (px) so compact cards hug content instead of filling the whole frame. */
  maxBodyHeight?: number;
  /** Vertical alignment when `maxBodyHeight` shrinks the card inside the safe region. */
  alignY?: "top" | "center" | "bottom";
}> = ({ scene, plan, title, children, bare, maxBodyHeight, alignY = "center" }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const bible = plan.styleBible ?? DEFAULT_STYLE_BIBLE;
  const ig = bible.infographics;
  const layout = layoutOf(plan);
  const wide = layout.orientation === "landscape";
  const s = Math.min(width, height) / 1080;
  const overVisual = Boolean(scene.scene3d) || Boolean(scene.geoMap);
  const timing = timingOf(scene, plan);
  const safe = safeRegion(layout, width, height, bible);
  const content = contentRegion(safe, maxDriftScale(scene.durationFrames, fps, bible), ig.depth);
  const motion = stageMotion(frame, fps, bible);
  const exit = exitProgress(frame, timing.exitStart, ig.exit_frames);
  const { title: titleBox, body: rawBody } = title
    ? titleAndBody(content, wide)
    : { title: null, body: clearWatermark(content, width, Boolean(plan.channelLogo) && !plan.hideWatermark, wide) };
  const body = fitCardBox(rawBody, maxBodyHeight ? maxBodyHeight * s : undefined, alignY);

  const enter = springIn(frame, timing.reveal, fps, ig.spring.enter);
  const titleIn = springIn(frame, timing.reveal, fps, ig.spring.pop);
  const pad = Math.round((bare ? 0 : 28) * s);
  const ctx: InfographicCtx = {
    frame, fps, ig, timing, exit, wide, s, overVisual,
    at: key => timing.elements[key] ?? timing.reveal,
    w: body.width - 2 * pad,
    h: body.height - 2 * pad,
  };
  const cx = content.left + content.width / 2;
  const cy = content.top + content.height / 2;
  const abs = (b: Box): React.CSSProperties => ({ position: "absolute", left: b.left, top: b.top, width: b.width, height: b.height });

  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      {!overVisual && <Backdrop ig={ig} frame={frame} fps={fps} bg={motion.bg} mid={motion.mid} />}
      {overVisual && <div style={{ position: "absolute", inset: 0, background: "rgba(10,16,24,0.20)", opacity: Math.min(1, enter) * (1 - exit) }} />}
      <div
        style={{
          position: "absolute", inset: 0,
          transformOrigin: `${cx}px ${cy}px`,
          transform: `translate(${motion.tx.toFixed(2)}px, ${motion.ty.toFixed(2)}px) scale(${motion.scale.toFixed(5)})`,
          perspective: 1600 * s, perspectiveOrigin: `${cx}px ${cy}px`,
          opacity: 1 - exit,
        }}
      >
        {titleBox && title && (
          <div
            style={{
              ...abs(titleBox), display: "flex", alignItems: "center", justifyContent: "center",
              opacity: Math.min(1, titleIn * 2), transform: `translateY(${((1 - titleIn) * 40 * s).toFixed(2)}px) scale(${(0.9 + 0.1 * titleIn).toFixed(4)})`,
            }}
          >
            <FitText
              text={title} width={titleBox.width - 20} max={Math.round((wide ? 72 : 84) * s)} min={Math.round(40 * s)} lines={2}
              color={ig.card.fill}
              style={{ WebkitTextStroke: `${Math.round(10 * s)}px ${ig.card.ink}`, paintOrder: "stroke fill", textShadow: "0 8px 16px rgba(0,0,0,0.45)" }}
            />
          </div>
        )}
        <div
          style={{
            ...abs(body),
            transformOrigin: "50% 60%",
            transform: `translateY(${((1 - enter) * 90 * s + exit * -30 * s).toFixed(2)}px) rotateX(${((1 - enter) * 14).toFixed(3)}deg) scale(${(0.92 + 0.08 * enter - exit * 0.06).toFixed(4)})`,
            opacity: Math.min(1, enter * 2.2),
          }}
        >
          {bare ? (
            <div style={{ position: "absolute", inset: 0 }}>{children(ctx)}</div>
          ) : (
            <div
              style={{
                position: "absolute", inset: 0, borderRadius: ig.card.radius * s,
                background: overVisual ? rgba(ig.card.fill, 0.94) : ig.card.fill,
                backdropFilter: overVisual ? "blur(10px)" : undefined,
                WebkitBackdropFilter: overVisual ? "blur(10px)" : undefined,
                boxShadow: depthShadow(ig.depth), overflow: "hidden",
                border: `${Math.max(1.5, Math.round(2 * s))}px solid ${rgba(ig.card.ink, 0.10)}`,
              }}
            >
              <div style={{ position: "absolute", left: 0, top: 0, right: 0, height: Math.max(5, Math.round(8 * s)), background: `linear-gradient(90deg, ${ig.series_palette[0]}, ${ig.series_palette[1] ?? ig.series_palette[0]})` }} />
              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(255,255,255,0.42), rgba(255,255,255,0) 34%)", pointerEvents: "none" }} />
              <div style={{ position: "absolute", left: pad, top: pad, width: ctx.w, height: ctx.h }}>{children(ctx)}</div>
              <Sweep frame={frame} at={timing.reveal} enabled={ig.sweep} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export { rgba };
