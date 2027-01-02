/** stat-pop: one big number that counts up (when it is numeric) with a label pill and a light sweep. */
import React from "react";
import { countUp, formatCount, isYearStat, parseStat, springIn } from "../infographics/motion";
import { InfographicFrame, Sweep, rgba } from "../infographics/stage";
import { fitFont } from "../infographics/ui";
import { FONT } from "../theme";
import { str, type TemplateProps } from "./common";

export const StatPop: React.FC<TemplateProps> = ({ scene, plan }) => {
  const value = str(scene.templateProps.value);
  const label = str(scene.templateProps.label);
  return (
    <InfographicFrame scene={scene} plan={plan} bare>
      {ctx => {
        const { ig, s, frame, fps, w, h, wide } = ctx;
        const at = ctx.at("value");
        const stat = isYearStat(value) ? null : parseStat(value);
        const shown = stat
          ? formatCount(countUp(frame, at, ig.count_up_frames, 0, stat.value), stat.value, { decimals: stat.decimals, prefix: stat.prefix, suffix: stat.suffix })
          : value;
        const pop = springIn(frame, at, fps, ig.spring.pop);
        const labelIn = springIn(frame, at + ig.stagger_frames * 2, fps, ig.spring.enter);
        const numSize = fitFont(value, (wide ? w * 0.5 : w * 0.85), (wide ? 210 : 210) * s, 72 * s);
        const discR = Math.min(Math.min(wide ? h : w, h) * (wide ? 0.34 : 0.25), 195 * s);
        const layoutStyle: React.CSSProperties = wide
          ? { flexDirection: "row", gap: 48 * s }
          : { flexDirection: "column", gap: 30 * s };
        return (
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", ...layoutStyle }}>
            <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center", minWidth: discR * 2, minHeight: discR * 2 }}>
              <div
                style={{
                  position: "absolute", width: discR * 2 + 28 * s, height: discR * 2 + 28 * s, borderRadius: "50%",
                  border: `${3 * s}px solid ${rgba(ig.series_palette[0], 0.45)}`,
                  transform: `scale(${(0.7 + 0.3 * pop).toFixed(4)})`, opacity: Math.min(1, pop * 1.4),
                }}
              />
              <div
                style={{
                  position: "absolute", width: discR * 2, height: discR * 2, borderRadius: "50%",
                  background: `radial-gradient(circle at 35% 30%, ${ig.series_palette[0]}, ${ig.backdrop[1]})`,
                  boxShadow: `0 20px 38px rgba(0,0,0,0.38), inset 0 0 0 ${6 * s}px rgba(255,255,255,0.18)`,
                  transform: `scale(${(0.55 + 0.45 * pop).toFixed(4)})`, opacity: Math.min(1, pop * 2), overflow: "hidden",
                }}
              >
                <Sweep frame={frame} at={at} enabled={ig.sweep} />
              </div>
              <div
                style={{
                  position: "relative", fontFamily: FONT, fontWeight: 900, fontSize: numSize, color: ig.card.fill, lineHeight: 1,
                  WebkitTextStroke: `${Math.round(10 * s)}px ${ig.card.ink}`, paintOrder: "stroke fill", whiteSpace: "nowrap",
                  fontVariantNumeric: "tabular-nums", textShadow: "0 8px 14px rgba(0,0,0,0.38)",
                  transform: `scale(${(0.75 + 0.25 * pop).toFixed(4)})`, opacity: Math.min(1, pop * 2.5),
                }}
              >
                {shown}
              </div>
            </div>
            <div
              style={{
                maxWidth: wide ? w * 0.42 : w * 0.9, padding: `${12 * s}px ${32 * s}px`, borderRadius: 999,
                background: ctx.overVisual ? rgba(ig.card.fill, 0.95) : ig.card.fill, color: ig.card.ink,
                backdropFilter: ctx.overVisual ? "blur(10px)" : undefined, WebkitBackdropFilter: ctx.overVisual ? "blur(10px)" : undefined,
                border: `${Math.max(1.5, Math.round(2 * s))}px solid ${rgba(ig.card.ink, 0.10)}`,
                fontFamily: FONT, fontWeight: 900, fontSize: fitFont(label, (wide ? w * 0.4 : w * 0.88) - 64 * s, 46 * s, 26 * s), textAlign: "center",
                boxShadow: "0 12px 26px rgba(0,0,0,0.28)", opacity: Math.min(1, labelIn * 2),
                transform: `translateY(${((1 - labelIn) * 32 * s).toFixed(2)}px)`,
              }}
            >
              {label}
            </div>
          </div>
        );
      }}
    </InfographicFrame>
  );
};
