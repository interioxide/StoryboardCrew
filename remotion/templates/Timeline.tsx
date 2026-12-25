/** timeline: an axis line draws on through 2–5 dated events; each marker pops as the line reaches it (or on its word). */
import React from "react";
import { springIn } from "../infographics/motion";
import { InfographicFrame, depthShadow, rgba } from "../infographics/stage";
import { fitFont, seriesColor } from "../infographics/ui";
import { FONT } from "../theme";
import { type TemplateProps } from "./common";
import { timelineReach } from "../infographics/templateMath";


export const Timeline: React.FC<TemplateProps> = ({ scene, plan }) => {
  const events = (Array.isArray(scene.templateProps.events) ? scene.templateProps.events : []) as { date: string; label: string }[];
  return (
    <InfographicFrame scene={scene} plan={plan} bare>
      {ctx => {
        const { ig, s, frame, fps, w, h, wide } = ctx;
        const n = Math.max(1, events.length);
        const ef = events.map((_, i) => ctx.at(`event:${i}`));
        const reach = timelineReach(frame, ctx.timing.reveal, ef, ig.enter_frames + 6);
        const lineW = 8 * s;
        const vStep = Math.min(200 * s, (h - 24 * s) / n);
        const vSpan = vStep * n;
        const vY0 = (h - vSpan) / 2 + 12 * s;
        const axis = wide ? { x0: 30 * s, x1: w - 30 * s, y: h / 2 } : { x: 66 * s, y0: vY0, y1: vY0 + vSpan - 24 * s };
        return (
          <>
            {wide ? (
              <>
                <div style={{ position: "absolute", left: axis.x0, top: (axis.y as number) - lineW / 2, height: lineW, width: (axis.x1 as number) - (axis.x0 as number), borderRadius: lineW, background: "rgba(255,255,255,0.22)" }} />
                <div style={{ position: "absolute", left: axis.x0, top: (axis.y as number) - lineW / 2, height: lineW, width: ((axis.x1 as number) - (axis.x0 as number)) * reach, borderRadius: lineW, background: ig.card.fill, boxShadow: "0 0 18px rgba(255,255,255,0.4)" }} />
              </>
            ) : (
              <>
                <div style={{ position: "absolute", left: (axis.x as number) - lineW / 2, top: axis.y0, width: lineW, height: (axis.y1 as number) - (axis.y0 as number), borderRadius: lineW, background: "rgba(255,255,255,0.22)" }} />
                <div style={{ position: "absolute", left: (axis.x as number) - lineW / 2, top: axis.y0, width: lineW, height: ((axis.y1 as number) - (axis.y0 as number)) * reach, borderRadius: lineW, background: ig.card.fill, boxShadow: "0 0 18px rgba(255,255,255,0.4)" }} />
              </>
            )}
            {events.map((ev, i) => {
              const sp = springIn(frame, ef[i]!, fps, ig.spring.pop);
              const cp = springIn(frame, ef[i]! + 3, fps, ig.spring.enter);
              const color = seriesColor(ig, i);
              const pos = (i + 0.5) / n;
              const dot = 36 * s;
              if (wide) {
                const x = (axis.x0 as number) + ((axis.x1 as number) - (axis.x0 as number)) * pos;
                const up = i % 2 === 0;
                const cardW = Math.min(((axis.x1 as number) - (axis.x0 as number)) / n - 16 * s, 340 * s);
                const cardH = Math.min(h / 2 - 56 * s, 180 * s);
                return (
                  <React.Fragment key={i}>
                    <div style={{ position: "absolute", left: x - dot / 2, top: (axis.y as number) - dot / 2, width: dot, height: dot, borderRadius: "50%", background: color, border: `${5 * s}px solid ${ig.card.fill}`, boxSizing: "border-box", boxShadow: `0 0 0 ${6 * s}px ${rgba(color, 0.25)}`, transform: `scale(${sp.toFixed(4)})` }} />
                    <EventCard ev={ev} color={color} ctx={{ ig, s, overVisual: ctx.overVisual }} p={cp} style={{ left: x - cardW / 2, top: up ? (axis.y as number) - 34 * s - cardH : (axis.y as number) + 34 * s, width: cardW, height: cardH, justifyContent: up ? "flex-end" : "flex-start" }} dir={up ? 1 : -1} />
                  </React.Fragment>
                );
              }
              const y = (axis.y0 as number) + ((axis.y1 as number) - (axis.y0 as number)) * pos;
              const cardH = Math.min(vStep - 20 * s, 156 * s);
              const cardX = (axis.x as number) + 46 * s;
              return (
                <React.Fragment key={i}>
                  <div style={{ position: "absolute", left: (axis.x as number) - dot / 2, top: y - dot / 2, width: dot, height: dot, borderRadius: "50%", background: color, border: `${5 * s}px solid ${ig.card.fill}`, boxSizing: "border-box", boxShadow: `0 0 0 ${6 * s}px ${rgba(color, 0.25)}`, transform: `scale(${sp.toFixed(4)})` }} />
                  <EventCard ev={ev} color={color} ctx={{ ig, s, overVisual: ctx.overVisual }} p={cp} style={{ left: cardX, top: y - cardH / 2, width: w - cardX, height: cardH, justifyContent: "center" }} dir={0} />
                </React.Fragment>
              );
            })}
          </>
        );
      }}
    </InfographicFrame>
  );
};

const EventCard: React.FC<{
  ev: { date: string; label: string };
  color: string;
  ctx: { ig: import("../../src/config/styleBibleTypes.js").InfographicsStyle; s: number; overVisual?: boolean };
  p: number;
  style: React.CSSProperties;
  dir: number;
}> = ({ ev, color, ctx: { ig, s, overVisual }, p, style, dir }) => {
  if (p <= 0) return null;
  const width = Number(style.width);
  return (
    <div style={{ position: "absolute", display: "flex", flexDirection: "column", ...style }}>
      <div
        style={{
          background: overVisual ? rgba(ig.card.fill, 0.94) : ig.card.fill,
          backdropFilter: overVisual ? "blur(10px)" : undefined, WebkitBackdropFilter: overVisual ? "blur(10px)" : undefined,
          borderRadius: 20 * s, padding: `${12 * s}px ${20 * s}px`, boxShadow: depthShadow(ig.depth * 0.7),
          border: `${Math.max(1.5, Math.round(2 * s))}px solid ${rgba(ig.card.ink, 0.08)}`,
          transform: dir === 0 ? `translateX(${((1 - p) * 44 * s).toFixed(2)}px)` : `translateY(${((1 - p) * 36 * s * dir).toFixed(2)}px)`,
          opacity: Math.min(1, p * 2.2), borderLeft: dir === 0 ? `${8 * s}px solid ${color}` : undefined, borderTop: dir !== 0 ? `${8 * s}px solid ${color}` : undefined,
        }}
      >
        <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: fitFont(ev.date, width - 48 * s, 48 * s, 26 * s), color, lineHeight: 1.05 }}>{ev.date}</div>
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: Math.min(38 * s, fitFont(ev.label, (width - 48 * s) * 2, 38 * s, 22 * s)), color: ig.card.ink, lineHeight: 1.15, marginTop: 4 * s }}>{ev.label}</div>
      </div>
    </div>
  );
};
