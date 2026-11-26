import React from "react";
import { Card, Content, FitText, hasVisual, INK, Pop, str, type TemplateProps } from "./common";
import { FONT, LAYOUT } from "../theme";

/** Two cards side by side with a divider badge (VS for head-to-head comparisons, → for then-vs-now). */
export const Split: React.FC<TemplateProps & { tags?: [string, string]; badgeText?: string }> = ({
  scene, tags, badgeText = "VS",
}) => {
  const at = scene.revealFrames[0]!;
  const leftText = str(scene.templateProps.left);
  const rightText = str(scene.templateProps.right);

  if (hasVisual(scene)) {
    const badge = (text: string, tag: string | undefined, delay: number) => (
      <Pop at={at + delay} style={{ width: 410, display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
        {tag && <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 34, color: "#FFF", WebkitTextStroke: `8px ${INK}`, paintOrder: "stroke fill", letterSpacing: 3 }}>{tag}</div>}
        <div style={{ width: "100%", boxSizing: "border-box", backgroundColor: "rgba(255,255,255,0.95)", borderRadius: 28, border: `6px solid ${INK}`, boxShadow: `0 8px 0 ${INK}`, padding: "16px 20px" }}>
          <FitText text={text} width={356} max={46} min={26} lines={2} />
        </div>
      </Pop>
    );
    return (
      <div style={{ position: "absolute", top: LAYOUT.headline.top, left: 40, width: 1000, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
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
    <Content>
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
