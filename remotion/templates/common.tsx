import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { measureText } from "@remotion/layout-utils";
import type { Region, RenderPlan, ScenePlan } from "../../src/render/types.js";
import { fitFontSize } from "../lib/fit";
import { FONT, FONT_FAMILY, LAYOUT, layoutOf } from "../theme";
import { templateBoxes, textScale } from "./boxes";

export { castRegion, templateBoxes, textScale } from "./boxes";

export type TemplateProps = { scene: ScenePlan; plan: RenderPlan };
export const INK = "#1D1D1F";
export const str = (v: unknown, fallback = "") => (typeof v === "string" ? v : fallback);
export const hasVisual = (scene: ScenePlan) =>
  Boolean(scene.illustration) || Boolean(scene.geoMap) || Boolean(scene.scene3d) || Boolean(scene.blenderClip) || scene.characters.length > 0;

/** The template's regions for this plan's frame, whether it is wide, and its text scale (1 for 1080×1920 and 1920×1080). */
export function frameOf(scene: ScenePlan, plan: RenderPlan, count?: number) {
  const layout = layoutOf(plan);
  return { boxes: templateBoxes(scene.template, layout, count), wide: layout.orientation === "landscape", s: textScale(plan) };
}

/** Absolute position of a region. */
export const abs = (r: Region): React.CSSProperties => ({ position: "absolute", top: r.top, left: r.left, width: r.width, height: r.height });

/** Bold Moobly TV–style top headline positioned above the full-canvas illustration stage. */
export const TopHeadline: React.FC<{ text: string; at: number; plan: RenderPlan; max?: number; lines?: number }> = ({
  text, at, plan, max = 96, lines = 2,
}) => {
  const h = layoutOf(plan).headline;
  return (
    <div
      style={{
        position: "absolute",
        top: h.top,
        left: h.left,
        width: h.width,
        height: h.height,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Pop at={at}>
        <FitText
          text={text}
          width={h.width - 20}
          max={max}
          min={44}
          lines={lines}
          color={plan.style.textColor}
          style={{
            WebkitTextStroke: `12px ${plan.style.textOutline}`,
            paintOrder: "stroke fill",
            filter: "drop-shadow(0 8px 14px rgba(0,0,0,0.32))",
          }}
        />
      </Pop>
    </div>
  );
};

/** Content pops in at `at` (scene-local frame) with a slight overshoot. */
export const Pop: React.FC<{ at: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ at, children, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - at, fps, config: { damping: 14, stiffness: 360, mass: 0.6 } });
  return (
    <div style={{ ...style, opacity: frame < at ? 0 : interpolate(s, [0, 0.25], [0, 1], { extrapolateRight: "clamp" }), scale: String(0.76 + 0.24 * s) }}>
      {children}
    </div>
  );
};

/** Text that shrinks to fit `width` × `lines` lines, down to `min`, then wraps. */
export const FitText: React.FC<{ text: string; width: number; max: number; min: number; lines?: number; weight?: 800 | 900; color?: string; style?: React.CSSProperties }> = ({
  text, width, max, min, lines = 2, weight = 900, color = INK, style,
}) => {
  const words = text.split(/\s+/).filter(Boolean);
  const width_ = (t: string, size: number) => measureText({ text: t, fontFamily: FONT_FAMILY, fontSize: size, fontWeight: String(weight) }).width;
  // The widest single word must fit on its own line, and the whole text must fit in `lines` lines.
  const measure = (size: number) => Math.max((width_(text, size) / lines) * 1.12, ...words.map(w => width_(w, size) * 1.04));
  const { size } = fitFontSize(measure, width, max, min);
  return (
    <div style={{ fontFamily: FONT, fontWeight: weight, fontSize: size, lineHeight: 1.08, color, width, textAlign: "center", overflowWrap: "anywhere", ...style }}>
      {text}
    </div>
  );
};

export const Card: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ backgroundColor: "#fff", borderRadius: 48, border: `8px solid ${INK}`, boxShadow: `0 14px 0 ${INK}`, padding: "40px 44px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", ...style }}>
    {children}
  </div>
);

/** The content area: upper part of the frame, leaving room for the mascot and captions. */
export const Content: React.FC<{ children: React.ReactNode; justify?: React.CSSProperties["justifyContent"]; region?: Region }> = ({ children, justify = "center", region }) => {
  const c = region ?? LAYOUT.content;
  return (
    <div style={{ position: "absolute", top: c.top, left: c.left, width: c.width, height: c.height, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: justify, gap: 36 }}>
      {children}
    </div>
  );
};
