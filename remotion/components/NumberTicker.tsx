import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import type { PlanLayout, RenderPlan, ScenePlan } from "../../src/render/types.js";
import { evaluateNumberTicker, type TickerPart } from "../lib/numberTicker";
import { DEFAULT_STYLE_BIBLE } from "../lib/styleBible";
import { CAPTION_FONT, layoutOf } from "../theme";

const DIGIT_MASK = "linear-gradient(to bottom, transparent 0%, black 12%, black 88%, transparent 100%)";
const CELL_H_EM = 1.15;

const DigitColumn: React.FC<{ part: Extract<TickerPart, { kind: "digit" }> }> = ({ part }) => {
  const { digit, nextDigit, fraction, direction } = part;
  const topDigit = direction === 1 ? digit : nextDigit;
  const bottomDigit = direction === 1 ? nextDigit : digit;
  const shiftEm = direction === 1 ? -fraction * CELL_H_EM : -(1 - fraction) * CELL_H_EM;
  const isRolling = fraction > 0.001 && fraction < 0.999;

  return (
    <span
      style={{
        display: "inline-block",
        height: `${CELL_H_EM}em`,
        lineHeight: `${CELL_H_EM}em`,
        overflow: "hidden",
        maskImage: isRolling ? DIGIT_MASK : undefined,
        WebkitMaskImage: isRolling ? DIGIT_MASK : undefined,
      }}
    >
      <span
        style={{
          display: "flex",
          flexDirection: "column",
          transform: `translateY(${shiftEm.toFixed(4)}em)`,
          willChange: "transform",
        }}
      >
        <span style={{ height: `${CELL_H_EM}em`, lineHeight: `${CELL_H_EM}em` }}>{topDigit}</span>
        <span style={{ height: `${CELL_H_EM}em`, lineHeight: `${CELL_H_EM}em` }}>{bottomDigit}</span>
      </span>
    </span>
  );
};

/**
 * Renders NumberFlow-style rolling-digit numeric callouts over the stage.
 * Intentionally runs in both `full` and `captions-only` overlay modes whenever `scene.numberTickers` is set.
 */
export const NumberTickerLayer: React.FC<{ scene: ScenePlan; plan: RenderPlan }> = ({ scene, plan }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const tickers = scene.numberTickers;
  if (!tickers?.length) return null;

  const bible = plan.styleBible ?? DEFAULT_STYLE_BIBLE;
  const layout: PlanLayout = layoutOf(plan);
  const wide = layout.orientation === "landscape";
  const s = wide ? 0.85 : 1;

  const offWhite = bible.character.palette.off_white;
  const defaultAccent = bible.captions.highlight_color;
  const strokeCol = bible.captions.stroke_color;

  return (
    <>
      {tickers.map((ticker, idx) => {
        const ev = evaluateNumberTicker(ticker, frame, fps);
        if (!ev.visible || ev.opacity <= 0.005) return null;

        const digitColor = ticker.color ?? defaultAccent;
        const posStyle: React.CSSProperties =
          ticker.position === "top-left"
            ? {
                left: Math.round(width * (wide ? 0.04 : 0.03)),
                top: Math.round(height * (wide ? 0.07 : 0.1)),
              }
            : ticker.position === "above-captions"
              ? {
                  left: "50%",
                  top: Math.max(Math.round(height * 0.12), layout.captions.top - Math.round(156 * s)),
                }
              : {
                  left: "50%",
                  top: Math.round(height * (wide ? 0.08 : 0.14)),
                };

        const centered = ticker.position !== "top-left";
        const transform = centered
          ? `translateX(-50%) scale(${ev.scale.toFixed(4)})`
          : `scale(${ev.scale.toFixed(4)})`;

        return (
          <div
            key={`${scene.id}-nt-${idx}`}
            style={{
              position: "absolute",
              ...posStyle,
              transform,
              transformOrigin: centered ? "top center" : "top left",
              opacity: ev.opacity,
              pointerEvents: "none",
              padding: `${12 * s}px ${26 * s}px`,
              borderRadius: Math.round(18 * s),
              background: "rgba(18, 22, 28, 0.86)",
              border: `${Math.max(3, Math.round(4 * s))}px solid ${strokeCol}`,
              boxShadow: "0 10px 26px rgba(0, 0, 0, 0.45)",
              display: "flex",
              flexDirection: "column",
              alignItems: centered ? "center" : "flex-start",
              gap: Math.round(4 * s),
            }}
          >
            {ticker.label && (
              <div
                style={{
                  fontFamily: CAPTION_FONT,
                  fontWeight: 800,
                  fontSize: Math.round(24 * s),
                  lineHeight: 1.1,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  color: offWhite,
                  opacity: 0.92,
                }}
              >
                {ticker.label}
              </div>
            )}
            <div
              style={{
                fontFamily: CAPTION_FONT,
                fontWeight: 900,
                fontSize: Math.round(72 * s),
                lineHeight: `${CELL_H_EM}em`,
                fontVariantNumeric: "tabular-nums",
                color: digitColor,
                WebkitTextStroke: `${Math.max(3, Math.round(5 * s))}px ${strokeCol}`,
                paintOrder: "stroke fill",
                display: "inline-flex",
                alignItems: "center",
                whiteSpace: "pre",
              }}
            >
              {ticker.prefix && (
                <span style={{ display: "inline-block", height: `${CELL_H_EM}em`, lineHeight: `${CELL_H_EM}em`, whiteSpace: "pre" }}>
                  {ticker.prefix}
                </span>
              )}
              {ev.parts.map((part, pi) =>
                part.kind === "digit" ? (
                  <DigitColumn key={`d-${part.place}`} part={part} />
                ) : (
                  <span
                    key={`s-${part.kind}-${pi}`}
                    style={{ display: "inline-block", height: `${CELL_H_EM}em`, lineHeight: `${CELL_H_EM}em` }}
                  >
                    {part.char}
                  </span>
                ),
              )}
              {ticker.suffix && (
                <span style={{ display: "inline-block", height: `${CELL_H_EM}em`, lineHeight: `${CELL_H_EM}em`, whiteSpace: "pre" }}>
                  {ticker.suffix}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </>
  );
};
