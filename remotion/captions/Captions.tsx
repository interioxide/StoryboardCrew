import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { ScenePlan, PlanStyle } from "../../src/render/types.js";
import { FONT, LAYOUT } from "../theme";

/** Word-by-word captions for one scene (frame is scene-local). */
export const Captions: React.FC<{ scene: ScenePlan; style: PlanStyle }> = ({ scene, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ms = (frame / fps) * 1000;
  const page = scene.pages.find(p => ms >= p.startMs && ms < p.endMs);
  if (!page) return null;
  const pageFrame = Math.round(((ms - page.startMs) / 1000) * fps);
  const pop = spring({ frame: pageFrame, fps, config: { damping: 12, stiffness: 220 } });
  const { top, left, right, height } = LAYOUT.captions;
  return (
    <div
      style={{
        position: "absolute", top, left, right, height,
        display: "flex", flexWrap: "wrap", justifyContent: "center", alignContent: "center", gap: "6px 18px",
        fontFamily: FONT, fontWeight: 900, fontSize: 92, lineHeight: 1.15, textAlign: "center",
        scale: String(0.9 + 0.1 * pop),
      }}
    >
      {page.words.map((w, i) => {
        const active = ms >= w.startMs && ms <= w.endMs;
        return (
          <span
            key={i}
            style={{
              padding: "2px 16px",
              borderRadius: 22,
              backgroundColor: active ? style.textOutline : "transparent",
              color: active ? scene.bgColor : style.textColor,
              WebkitTextStroke: active ? "0px" : `12px ${style.textOutline}`,
              paintOrder: "stroke fill",
            }}
          >
            {w.text}
          </span>
        );
      })}
    </div>
  );
};
