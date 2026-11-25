import React from "react";
import { measureText } from "@remotion/layout-utils";
import { Card, Content, INK, Pop, type TemplateProps } from "./common";
import { fitStack } from "../lib/fit";
import { FONT, FONT_FAMILY, LAYOUT } from "../theme";

const TEXT_WIDTH = 700, GAP = 36, LINE = 1.12, EXTRA = 44 + 16 + 8; // padding + border + slack

export const CharacterBullets: React.FC<TemplateProps> = ({ scene }) => {
  const bullets = (Array.isArray(scene.templateProps.bullets) ? scene.templateProps.bullets : []).map(String);
  // One size for every bullet, so the whole list fits above the mascot.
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
