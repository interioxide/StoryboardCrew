import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { ScenePlan, PlanStyle } from "../../src/render/types.js";
import { FONT, LAYOUT } from "../theme";

/** Word-by-word captions for one scene (frame is scene-local). */
export const Captions: React.FC<{
  scene: ScenePlan;
  style: PlanStyle;
  presentation?: "cinematic" | "infographic";
}> = ({ scene, style, presentation = "infographic" }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ms = (frame / fps) * 1000;
  const page = scene.pages.find(p => ms >= p.startMs && ms < p.endMs);
  if (!page) return null;
  const pageFrame = Math.round(((ms - page.startMs) / 1000) * fps);
  const pop = spring({ frame: pageFrame, fps, config: { damping: 14, stiffness: 240 } });

  if (presentation === "cinematic") {
    return (
      <div
        style={{
          position: "absolute",
          top: 1360,
          left: 70,
          right: 70,
          height: 220,
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          alignContent: "center",
          gap: "10px 26px",
          fontFamily: FONT,
          fontWeight: 800,
          fontSize: 56,
          lineHeight: 1.22,
          textAlign: "center",
          scale: String(0.95 + 0.05 * pop),
          pointerEvents: "none",
        }}
      >
        {page.words.map((w, i) => {
          const nextStart = page.words[i + 1]?.startMs ?? page.endMs;
          const active = ms >= w.startMs && ms < Math.max(w.endMs, nextStart);
          const spoken = ms >= w.startMs;
          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                padding: "0 2px",
                color: active ? "#FFE14D" : "#FFFFFF",
                opacity: active ? 1 : spoken ? 0.96 : 0.88,
                WebkitTextStroke: active ? "9px #0A0A0D" : "8px #0A0A0D",
                paintOrder: "stroke fill",
                textShadow: active
                  ? "0 4px 16px rgba(0,0,0,0.82), 0 0 18px rgba(255,225,77,0.45)"
                  : "0 4px 14px rgba(0,0,0,0.68)",
                transform: active ? "translateY(-3px) scale(1.06)" : "scale(1)",
              }}
            >
              {w.text}
            </span>
          );
        })}
      </div>
    );
  }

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
