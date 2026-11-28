import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { StyleBible } from "../../src/config/styleBibleTypes.js";
import type { ScenePlan, PlanStyle } from "../../src/render/types.js";
import { DEFAULT_STYLE_BIBLE } from "../lib/styleBible";
import { CAPTION_FONT, FONT, LAYOUT } from "../theme";

/** Word-by-word captions driven by the channel's style_bible.yaml (channels/<id>/) (Montserrat Black, safe-zoned, *keyword* highlight). */
export const Captions: React.FC<{
  scene: ScenePlan;
  style: PlanStyle;
  presentation?: "cinematic" | "infographic";
  styleBible?: StyleBible;
}> = ({ scene, style, presentation = "infographic", styleBible = DEFAULT_STYLE_BIBLE }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ms = (frame / fps) * 1000;
  const pageIdx = scene.pages.findIndex(p => ms >= p.startMs && ms < p.endMs);
  if (pageIdx < 0) return null;
  const page = scene.pages[pageIdx]!;
  const pageFrame = Math.round(((ms - page.startMs) / 1000) * fps);
  const pop = spring({ frame: pageFrame, fps, config: { damping: 14, stiffness: 320, mass: 0.65 } });

  const emphSet = new Set(scene.emphasisWordIndices ?? []);
  let baseWordIdx = 0;
  for (let p = 0; p < pageIdx; p++) baseWordIdx += scene.pages[p]!.words.length;

  if (presentation === "cinematic") {
    const capCfg = styleBible.captions;
    const canvasH = styleBible.canvas.height;
    const canvasW = styleBible.canvas.width;
    const topPx = Math.round(canvasH * capCfg.position_y_pct);
    const maxBottomPx = Math.round(canvasH * (1 - styleBible.safe_zones.bottom)) - 12;
    const boxHeight = Math.max(140, Math.min(240, maxBottomPx - topPx));
    const rightSafePx = Math.max(70, Math.round(canvasW * styleBible.safe_zones.right) + 12);
    const strokePx = capCfg.stroke_px;

    return (
      <div
        style={{
          position: "absolute",
          top: topPx,
          left: 64,
          right: rightSafePx,
          height: boxHeight,
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          alignContent: "center",
          gap: "10px 26px",
          fontFamily: CAPTION_FONT,
          fontWeight: 900,
          fontSize: 56,
          lineHeight: 1.2,
          textAlign: "center",
          scale: String(0.92 + 0.08 * pop),
          pointerEvents: "none",
        }}
      >
        {page.words.map((w, i) => {
          const nextStart = page.words[i + 1]?.startMs ?? page.endMs;
          const active = ms >= w.startMs && ms < Math.max(w.endMs, nextStart);
          const spoken = ms >= w.startMs;
          const isEmph = emphSet.has(baseWordIdx + i);
          const highlighted = active || isEmph;
          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                padding: "0 2px",
                color: highlighted ? capCfg.highlight_color : capCfg.text_color,
                opacity: active ? 1 : spoken ? 0.96 : 0.88,
                WebkitTextStroke: `${active ? strokePx + 1 : strokePx}px ${capCfg.stroke_color}`,
                paintOrder: "stroke fill",
                textShadow: highlighted
                  ? "0 4px 16px rgba(0,0,0,0.82), 0 0 18px rgba(255,225,77,0.45)"
                  : "0 4px 14px rgba(0,0,0,0.68)",
                transform: active ? "translateY(-3px) scale(1.06)" : isEmph ? "scale(1.03)" : "scale(1)",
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
