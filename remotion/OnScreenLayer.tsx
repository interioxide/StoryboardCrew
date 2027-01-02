import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { PlanLayout, RenderPlan, ScenePlan } from "../src/render/types.js";
import type { Colors } from "./templates/CallToAction";
import { DEFAULT_STYLE_BIBLE } from "./lib/styleBible";
import { CAPTION_FONT, layoutOf } from "./theme";

/** How long a keyword/number pop stays up before the next one (or the scene end) replaces it. */
const POP_HOLD_S = 2.2;

const colorsOf = (plan: RenderPlan): Colors => {
  const bible = plan.styleBible ?? DEFAULT_STYLE_BIBLE;
  return {
    offWhite: bible.character.palette.off_white,
    highlight: bible.captions.highlight_color,
    strokeCol: bible.captions.stroke_color,
    accentBtn: bible.character.palette.accent,
  };
};

const fadeIn = (frame: number, at: number) => interpolate(frame, [at, at + 5], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

const Outlined: React.FC<{ text: string; size: number; color: string; stroke: string; style?: React.CSSProperties }> = ({ text, size, color, stroke, style }) => (
  <div
    style={{
      fontFamily: CAPTION_FONT, fontWeight: 900, fontSize: size, lineHeight: 1.05, textAlign: "center", color,
      WebkitTextStroke: `${Math.max(4, Math.round(size / 7))}px ${stroke}`, paintOrder: "stroke fill",
      filter: "drop-shadow(0 8px 14px rgba(0,0,0,0.5))", ...style,
    }}
  >
    {text}
  </div>
);

/** The one pop shown at this frame: the latest that started, kept up for POP_HOLD_S. */
function activePop(items: NonNullable<ScenePlan["onScreen"]>, frame: number, holdFrames: number) {
  const pops = items.filter(o => o.kind === "pop" && o.frame <= frame).sort((a, b) => a.frame - b.frame);
  const last = pops.at(-1);
  return last && frame - last.frame < holdFrames ? last : undefined;
}

/**
 * Scripted on-screen text over the 3D stage (script.md `OnScreen:` lines) and mid-video call-to-action cards:
 * - label: small honesty/credit tag, top-left just inside the safe zone, the whole scene
 * - list / score: rank card or tally strip in the headline band, the whole scene
 * - pop: a big outlined keyword or number above the captions, held ~2 s
 * - cta: the follow pill or the comment card in the headline band
 * - sourceCredit: a small "Source: <publisher>" line under the label tag on scenes that show data
 * Colors come from the style bible; positions from the plan layout (both formats).
 */
export const OnScreenLayer: React.FC<{ scene: ScenePlan; plan: RenderPlan }> = ({ scene, plan }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const items = scene.onScreen ?? [];
  if (!items.length && !scene.cta && !scene.sourceCredit) return null;
  const c = colorsOf(plan);
  const layout: PlanLayout = layoutOf(plan);
  const wide = layout.orientation === "landscape";
  const band = layout.headline;
  const s = wide ? 0.8 : 1;
  const label = items.find(o => o.kind === "label");
  const tagTop = Math.round(height * (wide ? 0.05 : 0.085));
  const tagLeft = Math.round(width * (wide ? 0.04 : 0.03));
  const card = items.find(o => o.kind === "list" || o.kind === "score");
  const pop = activePop(items, frame, Math.round(POP_HOLD_S * fps));
  const popAge = pop ? frame - pop.frame : 0;
  const popScale = pop ? interpolate(popAge, [0, 4, 8], [0.6, 1.12, 1], { extrapolateRight: "clamp" }) : 1;

  return (
    <>
      {label && (
        <div
          style={{
            position: "absolute", top: tagTop, left: tagLeft, opacity: fadeIn(frame, label.frame),
            padding: `${8 * s}px ${18 * s}px`, borderRadius: 10, background: "rgba(0,0,0,0.55)", color: c.offWhite,
            fontFamily: CAPTION_FONT, fontWeight: 800, fontSize: 30 * s, letterSpacing: "0.04em", textTransform: "uppercase",
            border: `3px solid ${c.offWhite}`,
          }}
        >
          {label.text}
        </div>
      )}
      {scene.sourceCredit && (() => {
        const colon = scene.sourceCredit.indexOf(":");
        const prefix = colon >= 0 ? scene.sourceCredit.slice(0, colon + 1) : "";
        const rest = colon >= 0 ? scene.sourceCredit.slice(colon + 1) : scene.sourceCredit;
        return (
          <div
            style={{
              position: "absolute", top: tagTop + (label ? Math.round(62 * s) : 0), left: tagLeft, maxWidth: Math.round(width * 0.62),
              opacity: 0.9 * fadeIn(frame, 2), padding: `${6 * s}px ${14 * s}px`, borderRadius: 8, background: "rgba(0,0,0,0.5)",
              color: c.offWhite, fontFamily: CAPTION_FONT, fontWeight: 400, fontSize: 21 * s, lineHeight: 1.25,
              whiteSpace: "normal", overflowWrap: "break-word",
            }}
          >
            {prefix && <span style={{ fontWeight: 700 }}>{prefix}</span>}
            {rest}
          </div>
        );
      })()}
      {card && (
        <div style={{ position: "absolute", top: band.top, left: band.left, width: band.width, height: band.height, display: "flex", alignItems: "center", justifyContent: "center", opacity: fadeIn(frame, card.frame) }}>
          <div
            style={{
              padding: `${14 * s}px ${34 * s}px`, borderRadius: 18, background: card.kind === "list" ? c.highlight : c.strokeCol,
              border: `6px solid ${c.strokeCol}`, boxShadow: "0 10px 0 rgba(0,0,0,0.35)",
              transform: `rotate(${card.kind === "list" ? -2 : 0}deg) scale(${interpolate(frame - card.frame, [0, 6], [0.8, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })})`,
            }}
          >
            <Outlined text={card.text} size={64 * s} color={card.kind === "list" ? c.strokeCol : c.offWhite} stroke={card.kind === "list" ? c.highlight : c.strokeCol} />
          </div>
        </div>
      )}
      {pop && (
        <div style={{ position: "absolute", left: 40, right: 40, top: layout.captions.top - (wide ? 190 : 270), display: "flex", justifyContent: "center", transform: `scale(${popScale})` }}>
          <Outlined text={pop.text} size={wide ? 96 : 120} color={c.highlight} stroke={c.strokeCol} />
        </div>
      )}
      {scene.cta === "comment" && (
        <div style={{ position: "absolute", top: band.top, left: band.left, width: band.width, height: band.height, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div
            style={{
              position: "relative", opacity: fadeIn(frame, 4), padding: `${18 * s}px ${40 * s}px`, borderRadius: 28,
              background: c.offWhite, border: `6px solid ${c.strokeCol}`, boxShadow: "0 10px 0 rgba(0,0,0,0.35)",
              transform: `scale(${interpolate(frame, [4, 10], [0.7, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })})`,
            }}
          >
            <div style={{ fontFamily: CAPTION_FONT, fontWeight: 900, fontSize: 58 * s, color: c.strokeCol }}>{plan.commentLabel ?? "Comment below"}</div>
            {/* speech-bubble tail */}
            <div style={{ position: "absolute", bottom: -26, left: 60, width: 0, height: 0, borderLeft: "18px solid transparent", borderRight: "18px solid transparent", borderTop: `26px solid ${c.strokeCol}` }} />
          </div>
        </div>
      )}
    </>
  );
};
