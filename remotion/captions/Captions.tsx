import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { StyleBible } from "../../src/config/styleBibleTypes.js";
import type { PlanLayout, ScenePlan, PlanStyle } from "../../src/render/types.js";
import { DEFAULT_STYLE_BIBLE } from "../lib/styleBible";
import { CAPTION_FONT, FONT, layoutOf, rgba } from "../theme";
import { CAPTION_TYPE, scrimTop } from "../templates/boxes";

/** Max opacity of the 16:9 caption scrim. */
const SCRIM_MAX_OPACITY = 0.55;

/**
 * Soft bottom gradient behind the caption band (16:9 text over full-frame art), in the captions' ink color.
 * Drawn once per scene by `Short` (not per caption page) so it stays on between pages; `opacity` fades it in at video start.
 */
export const CaptionScrim: React.FC<{ band: PlanLayout["captions"]; ink: string; opacity?: number }> = ({ band, ink, opacity = 1 }) => (
  <div
    style={{
      opacity,
      position: "absolute",
      top: Math.max(0, scrimTop(band)),
      left: 0,
      right: 0,
      bottom: 0,
      pointerEvents: "none",
      background: `linear-gradient(180deg, ${rgba(ink, 0)} 0%, ${rgba(ink, SCRIM_MAX_OPACITY)} 40%, ${rgba(ink, SCRIM_MAX_OPACITY)} 100%)`,
    }}
  />
);

/**
 * Soft top gradient behind the 16:9 headline band (infographic presentation), the mirror of `CaptionScrim`:
 * solid ink down to the headline's bottom edge, then fading out over half a headline height.
 */
export const HeadlineScrim: React.FC<{ band: PlanLayout["headline"]; ink: string; opacity?: number }> = ({ band, ink, opacity = 1 }) => {
  const solid = band.top + band.height;
  const height = solid + Math.ceil(band.height / 2);
  return (
    <div
      style={{
        opacity,
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        height,
        pointerEvents: "none",
        background: `linear-gradient(180deg, ${rgba(ink, SCRIM_MAX_OPACITY)} 0%, ${rgba(ink, SCRIM_MAX_OPACITY)} ${((solid / height) * 100).toFixed(2)}%, ${rgba(ink, 0)} 100%)`,
      }}
    />
  );
};

/** Word-by-word captions driven by the channel's style_bible.yaml (channels/<id>/) (Poppins Black, safe-zoned, *keyword* highlight). */
export const Captions: React.FC<{
  scene: ScenePlan;
  style: PlanStyle;
  presentation?: "cinematic" | "infographic";
  styleBible?: StyleBible;
  /** The plan's frame regions (`layoutOf(plan)`); defaults to the 9:16 layout. */
  layout?: PlanLayout;
}> = ({ scene, style, presentation = "infographic", styleBible = DEFAULT_STYLE_BIBLE, layout = layoutOf({}) }) => {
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

  const landscape = layout.orientation === "landscape";

  if (presentation === "cinematic") {
    const capCfg = styleBible.captions;
    const canvasH = styleBible.canvas.height;
    const canvasW = styleBible.canvas.width;
    const topPx = landscape ? layout.captions.top : Math.round(canvasH * capCfg.position_y_pct);
    const maxBottomPx = Math.round(canvasH * (1 - styleBible.safe_zones.bottom)) - 12;
    const boxHeight = landscape ? layout.captions.height : Math.max(140, Math.min(240, maxBottomPx - topPx));
    const leftPx = landscape ? layout.captions.left : 64;
    const rightSafePx = landscape ? layout.captions.right : Math.max(70, Math.round(canvasW * styleBible.safe_zones.right) + 12);
    const strokePx = capCfg.stroke_px;

    return (
      <>
        <div
          style={{
            position: "absolute",
            top: topPx,
            left: leftPx,
            right: rightSafePx,
            height: boxHeight,
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            alignContent: "center",
            gap: "10px 26px",
            fontFamily: CAPTION_FONT,
            fontWeight: 900,
            fontSize: CAPTION_TYPE.cinematic.fontSize,
            lineHeight: CAPTION_TYPE.cinematic.lineHeight,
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
            // In a one-take video a colour always means something, so the word being spoken only lifts.
            const meaning = scene.wordMeanings?.[baseWordIdx + i];
            const highlighted = scene.wordMeanings ? meaning !== undefined : active || isEmph;
            const color = meaning === "danger" ? capCfg.danger_color : meaning === "water" ? capCfg.water_color : capCfg.highlight_color;
            return (
              <span
                key={i}
                style={{
                  display: "inline-block",
                  padding: "0 2px",
                  color: highlighted ? color : capCfg.text_color,
                  opacity: active ? 1 : spoken ? 0.96 : 0.88,
                  WebkitTextStroke: `${active ? strokePx + 1 : strokePx}px ${capCfg.stroke_color}`,
                  paintOrder: "stroke fill",
                  textShadow: highlighted && !scene.wordMeanings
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
      </>
    );
  }

  const { top, left, right, height } = layout.captions;
  return (
    <>
      <div
        style={{
          position: "absolute", top, left, right, height,
          display: "flex", flexWrap: "wrap", justifyContent: "center", alignContent: "center", gap: "6px 18px",
          fontFamily: FONT, fontWeight: 900, fontSize: CAPTION_TYPE.infographic.fontSize, lineHeight: CAPTION_TYPE.infographic.lineHeight, textAlign: "center",
          scale: String(0.9 + 0.1 * pop),
        }}
      >
        {page.words.map((w, i) => {
          const active = ms >= w.startMs && ms <= w.endMs;
          return (
            <span
              key={i}
              style={{
                padding: `${CAPTION_TYPE.infographic.padY}px 16px`,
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
    </>
  );
};
