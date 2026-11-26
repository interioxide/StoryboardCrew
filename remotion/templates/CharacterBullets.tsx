import React from "react";
import { measureText } from "@remotion/layout-utils";
import { Card, Content, hasVisual, INK, Pop, type TemplateProps } from "./common";
import { fitStack } from "../lib/fit";
import { FONT, FONT_FAMILY, LAYOUT } from "../theme";

const TEXT_WIDTH = 700, GAP = 36, LINE = 1.12, EXTRA = 44 + 16 + 8;

export const CharacterBullets: React.FC<TemplateProps> = ({ scene }) => {
  const bullets = (Array.isArray(scene.templateProps.bullets) ? scene.templateProps.bullets : []).map(String);

  if (hasVisual(scene)) {
    const compact = bullets.length >= 4;
    const fontSize = compact ? 28 : 34;
    const badgeSize = compact ? 38 : 44;
    return (
      <div style={{ position: "absolute", top: LAYOUT.headline.top, left: 60, width: 960, display: "flex", flexDirection: "column", alignItems: "center", gap: compact ? 10 : 14 }}>
        {bullets.map((b, i) => (
          <Pop key={i} at={scene.revealFrames[i] ?? scene.revealFrames[0]!}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, boxSizing: "border-box", backgroundColor: "rgba(29,29,31,0.92)", color: "#FFF", padding: compact ? "10px 24px" : "13px 26px", borderRadius: 26, border: "5px solid #FFF", boxShadow: "0 6px 0 rgba(0,0,0,0.28)", maxWidth: 920 }}>
              <div style={{ flex: "none", width: badgeSize, height: badgeSize, borderRadius: "50%", backgroundColor: scene.bgColor, border: `4px solid ${INK}`, fontFamily: FONT, fontWeight: 900, fontSize: fontSize * 0.78, color: INK, display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</div>
              <div style={{ fontFamily: FONT, fontWeight: 900, fontSize, lineHeight: 1.12, color: "#FFF", textAlign: "left" }}>{b}</div>
            </div>
          </Pop>
        ))}
      </div>
    );
  }

  const size = fitStack(
    bullets.map(b => (s: number) => measureText({ text: b, fontFamily: FONT_FAMILY, fontSize: s, fontWeight: "900" }).width * 1.08),
    { width: TEXT_WIDTH, maxHeight: LAYOUT.content.height, maxSize: 70, minSize: 30, lineHeight: LINE, itemExtra: EXTRA, gap: GAP },
  );
  const badge = Math.round(size * 1.1);
  return (
    <Content justify="flex-start">
      {bullets.map((b, i) => (
        <Pop key={i} at={scene.revealFrames[i] ?? scene.revealFrames[0]!}>
          <Card style={{ width: 880, flexDirection: "row", justifyContent: "flex-start", gap: 28, padding: "22px 34px", rotate: i % 2 ? "1.5deg" : "-1.5deg" }}>
            <div style={{ flex: "none", width: badge, height: badge, borderRadius: "50%", backgroundColor: scene.bgColor, border: `6px solid ${INK}`, fontFamily: FONT, fontWeight: 900, fontSize: size * 0.66, color: INK, display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</div>
            <div style={{ width: TEXT_WIDTH, fontFamily: FONT, fontWeight: 900, fontSize: size, lineHeight: LINE, color: INK, textAlign: "left" }}>{b}</div>
          </Card>
        </Pop>
      ))}
    </Content>
  );
};
