/**
 * pictogram and size_comparison: an auto-fit grid of icons (up to 100). Empty icons cascade in, then
 * `count` icons fill one by one in the positive color; an optional highlight group fills after them.
 */
import React from "react";
import type { InfographicsStyle } from "../../src/config/styleBibleTypes.js";
import { InfoIcon } from "../infographics/icons";
import { fitGrid } from "../infographics/layout";
import { countUp, enterProgress, formatCount, springIn } from "../infographics/motion";
import { InfographicFrame, type InfographicCtx } from "../infographics/stage";
import { fitFont } from "../infographics/ui";
import { FONT } from "../theme";
import { str, type TemplateProps } from "./common";
import { fillFrame, type GridSpec } from "../infographics/templateMath";


export const PictogramGrid: React.FC<{ g: GridSpec; ctx: InfographicCtx; box: { x: number; y: number; w: number; h: number } }> = ({ g, ctx, box }) => {
  const { ig, frame, fps } = ctx;
  const { cols, rows, cell } = fitGrid(g.total, box.w, box.h);
  const size = cell * 0.8;
  const gridW = cols * cell;
  const gridH = rows * cell;
  const ox = box.x + (box.w - gridW) / 2;
  const oy = box.y + (box.h - gridH) / 2;
  const hiColor = ig.negative;
  return (
    <>
      {Array.from({ length: g.total }, (_, i) => {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const appear = enterProgress(frame, ctx.timing.reveal + Math.round((r + c) * 0.9), ig.enter_frames);
        const fAt = fillFrame(i, g, ig.count_up_frames);
        const fill = fAt === null ? 0 : springIn(frame, fAt, fps, ig.spring.pop);
        const isHi = i >= g.count;
        const name = isHi && g.highlightIcon ? g.highlightIcon : g.icon;
        const color = fill > 0.02 ? (isHi ? hiColor : ig.positive) : ig.card.muted;
        const sc = (0.5 + 0.5 * appear) * (fill > 0 ? 1 + 0.18 * Math.sin(Math.min(1, fill) * Math.PI) : 1);
        return (
          <div
            key={i}
            style={{
              position: "absolute", left: ox + c * cell + (cell - size) / 2, top: oy + r * cell + (cell - size) / 2, width: size, height: size,
              opacity: appear * (fill > 0.02 ? 1 : 0.6), transform: `scale(${sc.toFixed(4)})`,
              filter: fill > 0.02 ? `drop-shadow(0 ${Math.round(size * 0.08)}px ${Math.round(size * 0.12)}px rgba(0,0,0,0.25))` : undefined,
            }}
          >
            <InfoIcon name={name} size={size} color={color} weight="fill" />
          </div>
        );
      })}
    </>
  );
};

const Legend: React.FC<{ items: { color: string; text: string; at: number }[]; ctx: InfographicCtx; y: number; ig: InfographicsStyle }> = ({ items, ctx, y, ig }) => (
  <div style={{ position: "absolute", left: 0, top: y, width: ctx.w, display: "flex", justifyContent: "center", gap: 36 * ctx.s }}>
    {items.map((it, k) => {
      const p = enterProgress(ctx.frame, it.at, ig.enter_frames);
      return (
        <div key={k} style={{ display: "flex", alignItems: "center", gap: 12 * ctx.s, opacity: p, transform: `translateY(${((1 - p) * 16 * ctx.s).toFixed(2)}px)` }}>
          <div style={{ width: 24 * ctx.s, height: 24 * ctx.s, borderRadius: 7 * ctx.s, background: it.color }} />
          <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: fitFont(it.text, ctx.w / items.length - 60 * ctx.s, 30 * ctx.s, 18 * ctx.s), color: ig.card.ink }}>{it.text}</div>
        </div>
      );
    })}
  </div>
);

export const Pictogram: React.FC<TemplateProps> = ({ scene, plan }) => {
  const p = scene.templateProps;
  const total = Math.max(2, Math.min(100, Number(p.total ?? 10)));
  const count = Math.max(0, Math.min(total, Number(p.count ?? 1)));
  const highlightCount = typeof p.highlightCount === "number" ? Math.min(total - count, p.highlightCount) : undefined;
  return (
    <InfographicFrame scene={scene} plan={plan} title={str(p.label, "")} maxBodyHeight={680}>
      {ctx => {
        const { ig, s, frame } = ctx;
        const g: GridSpec = {
          total, count, icon: str(p.icon) || undefined, highlightCount, highlightIcon: str(p.highlightIcon) || undefined,
          gridAt: ctx.at("grid"), highlightAt: ctx.at("highlight"),
        };
        const valueText = str(p.valueText) || `${count} in ${total}`;
        const headH = 120 * s;
        const legendH = (p.countLabel || p.highlightLabel) ? 60 * s : 0;
        const vp = springIn(frame, g.gridAt, ctx.fps, ig.spring.pop);
        const legend = [
          ...(p.countLabel ? [{ color: ig.positive, text: str(p.countLabel), at: g.gridAt }] : []),
          ...(p.highlightLabel && highlightCount ? [{ color: ig.negative, text: str(p.highlightLabel), at: g.highlightAt }] : []),
        ];
        return (
          <>
            <div
              style={{
                position: "absolute", left: 0, top: 0, width: ctx.w, height: headH, display: "flex", alignItems: "center", justifyContent: "center",
                fontFamily: FONT, fontWeight: 900, fontSize: fitFont(valueText, ctx.w, 100 * s, 44 * s), color: ig.positive,
                transform: `scale(${(0.7 + 0.3 * vp).toFixed(4)})`, opacity: Math.min(1, vp * 2),
              }}
            >
              {valueText}
            </div>
            <PictogramGrid g={g} ctx={ctx} box={{ x: 0, y: headH + 10 * s, w: ctx.w, h: ctx.h - headH - legendH - 20 * s }} />
            {legend.length > 0 && <Legend items={legend} ctx={ctx} y={ctx.h - legendH + 10 * s} ig={ig} />}
          </>
        );
      }}
    </InfographicFrame>
  );
};

/** size_comparison: a big counting number over a filling icon grid (legacy props keep working). */
export const SizeComparison: React.FC<TemplateProps> = ({ scene, plan }) => {
  const p = scene.templateProps;
  const total = Math.max(1, Math.min(100, Number(p.total ?? 10)));
  const count = Math.max(0, Math.min(total, Number(p.count ?? 8)));
  const value = Number(p.value ?? count);
  const suffix = typeof p.suffix === "string" ? p.suffix : "";
  return (
    <InfographicFrame scene={scene} plan={plan} title={str(p.label, "Scale")} maxBodyHeight={680}>
      {ctx => {
        const { ig, s, frame } = ctx;
        const at = ctx.at("value");
        const g: GridSpec = { total, count, icon: str(p.icon) || undefined, gridAt: at, highlightAt: at };
        const headH = 150 * s;
        const shown = formatCount(countUp(frame, at, ig.count_up_frames, 0, value), value, { suffix });
        const vp = springIn(frame, at, ctx.fps, ig.spring.pop);
        return (
          <>
            <div
              style={{
                position: "absolute", left: 0, top: 0, width: ctx.w, height: headH, display: "flex", alignItems: "center", justifyContent: "center",
                fontFamily: FONT, fontWeight: 900, fontSize: fitFont(formatCount(value, value, { suffix }), ctx.w, 130 * s, 50 * s), color: ig.positive,
                fontVariantNumeric: "tabular-nums", transform: `scale(${(0.7 + 0.3 * vp).toFixed(4)})`, opacity: Math.min(1, vp * 2),
              }}
            >
              {shown}
            </div>
            <PictogramGrid g={g} ctx={ctx} box={{ x: 0, y: headH + 10 * s, w: ctx.w, h: ctx.h - headH - 20 * s }} />
          </>
        );
      }}
    </InfographicFrame>
  );
};
