/** timeline: an axis line draws on through 2–5 dated events; each marker pops as the line reaches it (or on its word). */
import React from "react";
import { springIn } from "../infographics/motion";
import { InfographicFrame, depthShadow } from "../infographics/stage";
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
        const lineW = 10 * s;
        const axis = wide ? { x0: 30 * s, x1: w - 30 * s, y: h / 2 } : { x: 90 * s, y0: 10 * s, y1: h - 10 * s };
        return (
          <>
            {wide ? (
              <div style={{ position: "absolute", left: axis.x0, top: (axis.y as number) - lineW / 2, height: lineW, width: ((axis.x1 as number) - (axis.x0 as number)) * reach, borderRadius: lineW, background: ig.card.fill, boxShadow: "0 0 24px rgba(255,255,255,0.35)" }} />
            ) : (
              <div style={{ position: "absolute", left: (axis.x as number) - lineW / 2, top: axis.y0, width: lineW, height: ((axis.y1 as number) - (axis.y0 as number)) * reach, borderRadius: lineW, background: ig.card.fill, boxShadow: "0 0 24px rgba(255,255,255,0.35)" }} />
            )}
            {events.map((ev, i) => {
              const sp = springIn(frame, ef[i]!, fps, ig.spring.pop);
              const cp = springIn(frame, ef[i]! + 3, fps, ig.spring.enter);
              const color = seriesColor(ig, i);
              const pos = (i + 0.5) / n;
              const dot = 44 * s;
              if (wide) {
                const x = (axis.x0 as number) + ((axis.x1 as number) - (axis.x0 as number)) * pos;
                const up = i % 2 === 0;
                const cardW = Math.min(((axis.x1 as number) - (axis.x0 as number)) / n - 16 * s, 360 * s);
                const cardH = h / 2 - 70 * s;
                return (
                  <React.Fragment key={i}>
                    <div style={{ position: "absolute", left: x - dot / 2, top: (axis.y as number) - dot / 2, width: dot, height: dot, borderRadius: "50%", background: color, border: `${6 * s}px solid ${ig.card.fill}`, boxSizing: "border-box", transform: `scale(${sp.toFixed(4)})` }} />
                    <EventCard ev={ev} color={color} ctx={{ ig, s }} p={cp} style={{ left: x - cardW / 2, top: up ? (axis.y as number) - 40 * s - cardH : (axis.y as number) + 40 * s, width: cardW, height: cardH, justifyContent: up ? "flex-end" : "flex-start" }} dir={up ? 1 : -1} />
                  </React.Fragment>
                );
              }
              const y = (axis.y0 as number) + ((axis.y1 as number) - (axis.y0 as number)) * pos;
              const cardH = Math.min(((axis.y1 as number) - (axis.y0 as number)) / n - 18 * s, 210 * s);
              const cardX = (axis.x as number) + 60 * s;
              return (
                <React.Fragment key={i}>
                  <div style={{ position: "absolute", left: (axis.x as number) - dot / 2, top: y - dot / 2, width: dot, height: dot, borderRadius: "50%", background: color, border: `${6 * s}px solid ${ig.card.fill}`, boxSizing: "border-box", transform: `scale(${sp.toFixed(4)})` }} />
                  <EventCard ev={ev} color={color} ctx={{ ig, s }} p={cp} style={{ left: cardX, top: y - cardH / 2, width: w - cardX, height: cardH, justifyContent: "center" }} dir={0} />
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
  ctx: { ig: import("../../src/config/styleBibleTypes.js").InfographicsStyle; s: number };
  p: number;
  style: React.CSSProperties;
  dir: number;
}> = ({ ev, color, ctx: { ig, s }, p, style, dir }) => {
  if (p <= 0) return null;
  const width = Number(style.width);
  return (
    <div style={{ position: "absolute", display: "flex", flexDirection: "column", ...style }}>
      <div
        style={{
          background: ig.card.fill, borderRadius: 22 * s, padding: `${14 * s}px ${22 * s}px`, boxShadow: depthShadow(ig.depth * 0.7),
          transform: dir === 0 ? `translateX(${((1 - p) * 50 * s).toFixed(2)}px)` : `translateY(${((1 - p) * 40 * s * dir).toFixed(2)}px)`,
          opacity: Math.min(1, p * 2), borderLeft: dir === 0 ? `${10 * s}px solid ${color}` : undefined, borderTop: dir !== 0 ? `${10 * s}px solid ${color}` : undefined,
        }}
      >
        <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: fitFont(ev.date, width - 50 * s, 60 * s, 30 * s), color, lineHeight: 1.05 }}>{ev.date}</div>
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: Math.min(46 * s, fitFont(ev.label, (width - 50 * s) * 2, 46 * s, 24 * s)), color: ig.card.ink, lineHeight: 1.12, marginTop: 4 * s }}>{ev.label}</div>
      </div>
    </div>
  );
};
