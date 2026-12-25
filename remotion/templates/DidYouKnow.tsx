/** did-you-know: a question / fact card on the cinematic stage; a "?" badge pops and the words rise in one by one. */
import React from "react";
import { springIn } from "../infographics/motion";
import { InfographicFrame } from "../infographics/stage";
import { fitFont } from "../infographics/ui";
import { FONT } from "../theme";
import { str, type TemplateProps } from "./common";

export const DidYouKnow: React.FC<TemplateProps> = ({ scene, plan }) => {
  const text = str(scene.templateProps.text);
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <InfographicFrame scene={scene} plan={plan} maxBodyHeight={480}>
      {ctx => {
        const { ig, s, frame, fps, w, h } = ctx;
        const at = ctx.at("card");
        const badge = springIn(frame, at, fps, ig.spring.pop);
        const fs = fitFont(text, (w - 40 * s) * 3.0, 68 * s, 36 * s);
        const d = 112 * s;
        return (
          <>
            <div
              style={{
                position: "absolute", left: w / 2 - d / 2, top: 8 * s, width: d, height: d, borderRadius: "50%", background: ig.series_palette[1],
                color: ig.card.fill, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT, fontWeight: 900, fontSize: 78 * s,
                transform: `scale(${badge.toFixed(4)}) rotate(${((1 - Math.min(1, badge)) * -35 - 6).toFixed(2)}deg)`, boxShadow: "0 10px 22px rgba(0,0,0,0.24)",
              }}
            >
              ?
            </div>
            <div style={{ position: "absolute", left: 0, top: d + 20 * s, width: w, height: h - d - 24 * s, display: "flex", flexWrap: "wrap", alignContent: "center", justifyContent: "center", gap: `${8 * s}px ${14 * s}px` }}>
              {words.map((word, i) => {
                const p = springIn(frame, at + 4 + i * 2, fps, ig.spring.enter);
                return (
                  <span key={i} style={{ fontFamily: FONT, fontWeight: 900, fontSize: fs, lineHeight: 1.14, color: ig.card.ink, display: "inline-block", opacity: Math.min(1, p * 2.2), transform: `translateY(${((1 - p) * 24 * s).toFixed(2)}px)` }}>
                    {word}
                  </span>
                );
              })}
            </div>
          </>
        );
      }}
    </InfographicFrame>
  );
};
