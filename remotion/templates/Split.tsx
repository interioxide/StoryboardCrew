import React from "react";
import type { Region } from "../../src/render/types.js";
import { abs, Card, Content, FitText, frameOf, hasVisual, INK, Pop, str, type TemplateProps } from "./common";
import { FONT } from "../theme";

/** 16:9: the two sides fill the left and right halves, with a vertical divider line and the badge between them. */
const WideSplit: React.FC<{
  at: number; left: Region; right: Region; divider: Region; visual: boolean; s: number;
  texts: [string, string]; tags?: [string, string]; badgeText: string;
}> = ({ at, left, right, divider, visual, s, texts, tags, badgeText }) => {
  const side = (r: Region, text: string, tag: string | undefined, delay: number, tilt: string) => {
    const w = Math.round(r.width * (visual ? 0.8 : 0.86));
    return (
      <div style={{ ...abs(r), display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Pop at={at + delay} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: (visual ? 8 : 18) * s }}>
          {tag && <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: (visual ? 34 : 60) * s, color: visual ? "#FFF" : INK, WebkitTextStroke: visual ? `${8 * s}px ${INK}` : undefined, paintOrder: "stroke fill", letterSpacing: 4 * s }}>{tag}</div>}
          {visual ? (
            <div style={{ width: w, boxSizing: "border-box", backgroundColor: "rgba(255,255,255,0.95)", borderRadius: 28 * s, border: `${6 * s}px solid ${INK}`, boxShadow: `0 ${8 * s}px 0 ${INK}`, padding: `${16 * s}px ${20 * s}px` }}>
              <FitText text={text} width={w - 64 * s} max={52 * s} min={26 * s} lines={2} />
            </div>
          ) : (
            <Card style={{ width: w, height: Math.round(r.height * 0.66), rotate: tilt, padding: `${30 * s}px ${26 * s}px`, boxSizing: "border-box" }}>
              <FitText text={text} width={w - 110 * s} max={96 * s} min={40 * s} lines={4} />
            </Card>
          )}
        </Pop>
      </div>
    );
  };
  const badge = (visual ? 100 : 150) * s;
  return (
    <>
      {side(left, texts[0], tags?.[0], 0, "-2deg")}
      {side(right, texts[1], tags?.[1], visual ? 8 : 10, "2deg")}
      <div style={{ ...abs(divider), display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Pop at={at + (visual ? 4 : 6)} style={{ position: "absolute", top: divider.height * 0.08, bottom: divider.height * 0.08, width: (visual ? 6 : 10) * s, borderRadius: 5 * s, backgroundColor: INK, boxShadow: `0 0 0 ${3 * s}px #FFF` }}>{null}</Pop>
        <Pop at={at + (visual ? 12 : 18)}>
          <div style={{ width: badge, height: badge, borderRadius: "50%", backgroundColor: INK, color: "#FFF", border: `${5 * s}px solid #FFF`, fontFamily: FONT, fontWeight: 900, fontSize: badge * 0.42, display: "flex", alignItems: "center", justifyContent: "center" }}>{badgeText}</div>
        </Pop>
      </div>
    </>
  );
};

/** Two cards side by side with a divider badge (VS for head-to-head comparisons, → for then-vs-now). */
export const Split: React.FC<TemplateProps & { tags?: [string, string]; badgeText?: string }> = ({
  scene, plan, tags, badgeText = "VS",
}) => {
  const at = scene.revealFrames[0]!;
  const leftText = str(scene.templateProps.left);
  const rightText = str(scene.templateProps.right);
  const { boxes: b, wide, s } = frameOf(scene, plan);

  if (wide) {
    const visual = hasVisual(scene);
    return (
      <WideSplit at={at} visual={visual} s={s} texts={[leftText, rightText]} tags={tags} badgeText={badgeText}
        left={visual ? b.bandLeft! : b.left!} right={visual ? b.bandRight! : b.right!} divider={visual ? b.bandDivider! : b.divider!} />
    );
  }

  if (hasVisual(scene)) {
    const badge = (text: string, tag: string | undefined, delay: number) => (
      <Pop at={at + delay} style={{ width: b.left!.width, display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
        {tag && <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 34, color: "#FFF", WebkitTextStroke: `8px ${INK}`, paintOrder: "stroke fill", letterSpacing: 3 }}>{tag}</div>}
        <div style={{ width: "100%", boxSizing: "border-box", backgroundColor: "rgba(255,255,255,0.95)", borderRadius: 28, border: `6px solid ${INK}`, boxShadow: `0 8px 0 ${INK}`, padding: "16px 20px" }}>
          <FitText text={text} width={356} max={46} min={26} lines={2} />
        </div>
      </Pop>
    );
    const row = b.row!;
    return (
      <div style={{ position: "absolute", top: row.top, left: row.left, width: row.width, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        {badge(leftText, tags?.[0], 0)}
        <Pop at={at + 12}>
          <div style={{ width: 100, height: 100, borderRadius: "50%", backgroundColor: INK, color: "#FFF", border: "5px solid #FFF", fontFamily: FONT, fontWeight: 900, fontSize: 42, display: "flex", alignItems: "center", justifyContent: "center" }}>{badgeText}</div>
        </Pop>
        {badge(rightText, tags?.[1], 8)}
      </div>
    );
  }

  const side = (text: string, tag: string | undefined, delay: number, tilt: string) => (
    <Pop at={at + delay} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
      {tag && <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 60, color: INK, letterSpacing: 4 }}>{tag}</div>}
      <Card style={{ width: 420, height: 480, rotate: tilt, padding: "30px 26px" }}>
        <FitText text={text} width={330} max={96} min={40} lines={4} />
      </Card>
    </Pop>
  );
  return (
    <Content region={b.content}>
      <div style={{ display: "flex", gap: 60, alignItems: "flex-end", position: "relative" }}>
        {side(leftText, tags?.[0], 0, "-3deg")}
        {side(rightText, tags?.[1], 10, "3deg")}
        <Pop at={at + 18} style={{ position: "absolute", left: 450 - 75, bottom: -40 }}>
          <div style={{ width: 150, height: 150, borderRadius: "50%", backgroundColor: INK, color: "#fff", fontFamily: FONT, fontWeight: 900, fontSize: 64, display: "flex", alignItems: "center", justifyContent: "center" }}>{badgeText}</div>
        </Pop>
      </div>
    </Content>
  );
};

export const ComparisonSplit: React.FC<TemplateProps> = p => <Split {...p} badgeText="VS" />;
export const ThenVsNow: React.FC<TemplateProps> = p => <Split {...p} tags={["THEN", "NOW"]} badgeText="→" />;
