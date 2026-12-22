/**
 * comparison-split and then-vs-now: two cinematic cards (stacked in 9:16, side by side in 16:9). Each side lands
 * on its word; the VS / arrow badge pops between them. then-vs-now fades the past to sepia and wipes the present in.
 */
import React from "react";
import { enterProgress, springIn } from "../infographics/motion";
import { InfographicFrame, Sweep, depthShadow, rgba, type InfographicCtx } from "../infographics/stage";
import { fitFont, seriesColor } from "../infographics/ui";
import { FONT } from "../theme";
import { str, type TemplateProps } from "./common";

type Look = "versus" | "then-now";

export const SideCard: React.FC<{
  ctx: InfographicCtx; text: string; tag?: string; color: string; at: number; from: "left" | "right" | "top" | "bottom";
  box: { x: number; y: number; w: number; h: number }; wipe?: boolean; sepia?: number; strike?: number; children?: React.ReactNode;
}> = ({ ctx, text, tag, color, at, from, box, wipe, sepia = 0, strike = 0, children }) => {
  const { ig, s, frame, fps } = ctx;
  const sp = springIn(frame, at, fps, ig.spring.enter);
  if (sp <= 0) return null;
  const dx = from === "left" ? -1 : from === "right" ? 1 : 0;
  const dy = from === "top" ? -1 : from === "bottom" ? 1 : 0;
  const wp = wipe ? enterProgress(frame, at, ig.enter_frames + 4) : 1;
  const fs = fitFont(text, (box.w - 60 * s) * 1.9, 58 * s, 28 * s);
  const bg = ctx.overVisual ? rgba(ig.card.fill, 0.94) : ig.card.fill;
  return (
    <div
      style={{
        position: "absolute", left: box.x, top: box.y, width: box.w, height: box.h, borderRadius: ig.card.radius * s, background: bg,
        backdropFilter: ctx.overVisual ? "blur(10px)" : undefined, WebkitBackdropFilter: ctx.overVisual ? "blur(10px)" : undefined,
        border: `${Math.max(1.5, Math.round(2 * s))}px solid ${rgba(ig.card.ink, 0.10)}`,
        boxShadow: depthShadow(ig.depth), overflow: "hidden",
        transform: wipe ? undefined : `translate(${((1 - sp) * 90 * s * dx).toFixed(2)}px, ${((1 - sp) * 90 * s * dy).toFixed(2)}px) scale(${(0.92 + 0.08 * Math.min(1, sp)).toFixed(4)})`,
        opacity: wipe ? 1 : Math.min(1, sp * 2.2), clipPath: wipe ? `inset(0 ${((1 - wp) * 100).toFixed(2)}% 0 0 round ${ig.card.radius * s}px)` : undefined,
        filter: sepia > 0 ? `sepia(${(0.7 * sepia).toFixed(3)}) saturate(${(1 - 0.4 * sepia).toFixed(3)})` : undefined,
      }}
    >
      <div style={{ position: "absolute", left: 0, top: 0, right: 0, height: 10 * s, background: color }} />
      {tag && (
        <div style={{ position: "absolute", left: 24 * s, top: 22 * s, padding: `${5 * s}px ${16 * s}px`, borderRadius: 999, background: color, color: ig.card.fill, fontFamily: FONT, fontWeight: 900, fontSize: 22 * s, letterSpacing: "0.08em", boxShadow: "0 4px 10px rgba(0,0,0,0.18)" }}>
          {tag}
        </div>
      )}
      <div style={{ position: "absolute", inset: 0, padding: `${(tag ? 62 : 24) * s}px ${28 * s}px ${20 * s}px`, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontFamily: FONT, fontWeight: 900, fontSize: fs, lineHeight: 1.12, color: ig.card.ink }}>
        <div>
        <span
          style={{
            // Strike drawn per wrapped line (box-decoration-break: clone), growing left to right.
            backgroundImage: strike > 0 ? `linear-gradient(${ig.negative}, ${ig.negative})` : undefined,
            backgroundRepeat: "no-repeat", backgroundPosition: "0 58%", backgroundSize: `${(strike * 100).toFixed(2)}% ${Math.round(9 * s)}px`,
            boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone",
          }}
        >
          {text}
        </span>
        </div>
      </div>
      {children}
      <Sweep frame={frame} at={at} enabled={ig.sweep} />
    </div>
  );
};

/** The two card boxes and the badge centre for the frame's orientation (tight editorial height, never huge blank slabs). */
export function splitBoxes(ctx: InfographicCtx) {
  const gap = (ctx.wide ? 88 : 54) * ctx.s;
  if (ctx.wide) {
    const cw = (ctx.w - gap) / 2;
    const ch = Math.min(ctx.h, 340 * ctx.s);
    const y = (ctx.h - ch) / 2;
    return { a: { x: 0, y, w: cw, h: ch }, b: { x: cw + gap, y, w: cw, h: ch }, badge: { x: ctx.w / 2, y: ctx.h / 2 }, from: ["left", "right"] as const };
  }
  const ch = Math.min((ctx.h - gap) / 2, 235 * ctx.s);
  const totalH = ch * 2 + gap;
  const y0 = (ctx.h - totalH) / 2;
  return { a: { x: 0, y: y0, w: ctx.w, h: ch }, b: { x: 0, y: y0 + ch + gap, w: ctx.w, h: ch }, badge: { x: ctx.w / 2, y: y0 + ch + gap / 2 }, from: ["top", "bottom"] as const };
}

export const Badge: React.FC<{ ctx: InfographicCtx; at: number; text: string; x: number; y: number; color?: string }> = ({ ctx, at, text, x, y, color }) => {
  const sp = springIn(ctx.frame, at, ctx.fps, ctx.ig.spring.pop);
  const d = 96 * ctx.s;
  if (sp <= 0) return null;
  return (
    <div
      style={{
        position: "absolute", left: x - d / 2, top: y - d / 2, width: d, height: d, borderRadius: "50%", background: color ?? ctx.ig.card.ink,
        color: ctx.ig.card.fill, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT, fontWeight: 900, fontSize: 38 * ctx.s,
        border: `${5 * ctx.s}px solid ${ctx.ig.card.fill}`, boxShadow: depthShadow(ctx.ig.depth),
        transform: `scale(${sp.toFixed(4)}) rotate(${((1 - Math.min(1, sp)) * -90).toFixed(2)}deg)`, zIndex: 2,
      }}
    >
      {text}
    </div>
  );
};

const SplitTemplate: React.FC<TemplateProps & { look: Look }> = ({ scene, plan, look }) => {
  const left = str(scene.templateProps.left);
  const right = str(scene.templateProps.right);
  return (
    <InfographicFrame scene={scene} plan={plan} bare>
      {ctx => {
        const b = splitBoxes(ctx);
        const la = ctx.at("side:left"), ra = ctx.at("side:right");
        const thenNow = look === "then-now";
        const sepia = thenNow ? enterProgress(ctx.frame, ra, ctx.ig.enter_frames * 2) : 0;
        return (
          <>
            <SideCard ctx={ctx} text={left} tag={thenNow ? "THEN" : undefined} color={seriesColor(ctx.ig, 0)} at={la} from={b.from[0]} box={b.a} sepia={sepia} />
            <SideCard ctx={ctx} text={right} tag={thenNow ? "NOW" : undefined} color={seriesColor(ctx.ig, 1)} at={ra} from={b.from[1]} box={b.b} wipe={thenNow} />
            <Badge ctx={ctx} at={ra} text={thenNow ? (ctx.wide ? "→" : "↓") : "VS"} x={b.badge.x} y={b.badge.y} />
          </>
        );
      }}
    </InfographicFrame>
  );
};

export const ComparisonSplit: React.FC<TemplateProps> = p => <SplitTemplate {...p} look="versus" />;
export const ThenVsNow: React.FC<TemplateProps> = p => <SplitTemplate {...p} look="then-now" />;
