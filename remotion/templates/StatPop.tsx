/** stat-pop: one big number that counts up (when it is numeric) with a label pill and a light sweep. */
import React from "react";
import { countUp, formatCount, parseStat, springIn } from "../infographics/motion";
import { InfographicFrame, Sweep } from "../infographics/stage";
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
        const stat = parseStat(value);
        const shown = stat
          ? formatCount(countUp(frame, at, ig.count_up_frames, 0, stat.value), stat.value, { decimals: stat.decimals, prefix: stat.prefix, suffix: stat.suffix })
          : value;
        const pop = springIn(frame, at, fps, ig.spring.pop);
        const labelIn = springIn(frame, at + ig.stagger_frames * 2, fps, ig.spring.enter);
        const numSize = fitFont(value, (wide ? w * 0.55 : w) * 0.92, (wide ? 260 : 300) * s, 90 * s);
        const discR = Math.min(wide ? h : w, h) * (wide ? 0.42 : 0.36);
        const layoutStyle: React.CSSProperties = wide
          ? { flexDirection: "row", gap: 60 * s }
          : { flexDirection: "column", gap: 44 * s };
        return (
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", ...layoutStyle }}>
            <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center", minWidth: discR * 2, minHeight: discR * 2 }}>
              <div
                style={{
                  position: "absolute", width: discR * 2, height: discR * 2, borderRadius: "50%",
                  background: `radial-gradient(circle at 35% 30%, ${ig.series_palette[0]}, ${ig.backdrop[1]})`,
                  boxShadow: `0 24px 44px rgba(0,0,0,0.42), inset 0 0 0 ${8 * s}px rgba(255,255,255,0.14)`,
                  transform: `scale(${(0.5 + 0.5 * pop).toFixed(4)})`, opacity: Math.min(1, pop * 2), overflow: "hidden",
                }}
              >
                <Sweep frame={frame} at={at} enabled={ig.sweep} />
              </div>
              <div
                style={{
                  position: "relative", fontFamily: FONT, fontWeight: 900, fontSize: numSize, color: ig.card.fill, lineHeight: 1,
                  WebkitTextStroke: `${Math.round(12 * s)}px ${ig.card.ink}`, paintOrder: "stroke fill", whiteSpace: "nowrap",
                  fontVariantNumeric: "tabular-nums", textShadow: "0 8px 12px rgba(0,0,0,0.4)",
                  transform: `scale(${(0.7 + 0.3 * pop).toFixed(4)})`, opacity: Math.min(1, pop * 2.5),
                }}
              >
                {shown}
              </div>
            </div>
            <div
              style={{
                maxWidth: wide ? w * 0.4 : w, padding: `${16 * s}px ${36 * s}px`, borderRadius: 999, background: ig.card.fill, color: ig.card.ink,
                fontFamily: FONT, fontWeight: 900, fontSize: fitFont(label, (wide ? w * 0.4 : w) - 72 * s, 54 * s, 28 * s) , textAlign: "center",
                boxShadow: "0 14px 30px rgba(0,0,0,0.35)", opacity: Math.min(1, labelIn * 2),
                transform: `translateY(${((1 - labelIn) * 40 * s).toFixed(2)}px)`,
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
