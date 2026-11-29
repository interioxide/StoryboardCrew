import React from "react";
import { measureText } from "@remotion/layout-utils";
import { abs, Card, Content, frameOf, hasVisual, INK, Pop, type TemplateProps } from "./common";
import { fitStack } from "../lib/fit";
import { FONT, FONT_FAMILY } from "../theme";

const TEXT_WIDTH = 700, GAP = 36, LINE = 1.12, EXTRA = 44 + 16 + 8;

const measures = (bullets: string[]) =>
  bullets.map(b => (s: number) => measureText({ text: b, fontFamily: FONT_FAMILY, fontSize: s, fontWeight: "900" }).width * 1.08);

export const CharacterBullets: React.FC<TemplateProps> = ({ scene, plan }) => {
  const bullets = (Array.isArray(scene.templateProps.bullets) ? scene.templateProps.bullets : []).map(String);
  const { boxes: b, wide, s } = frameOf(scene, plan);

  if (wide && hasVisual(scene)) {
    // 16:9: the cast stands in the left third (castRegion); the bullets stack in the right two thirds.
    const list = b.list!;
    const pad = 26 * s, gap = 14 * s;
    const fontSize = fitStack(measures(bullets), { width: list.width - 2 * pad - 80 * s, maxHeight: list.height, maxSize: 52 * s, minSize: 28 * s, lineHeight: LINE, itemExtra: 2 * 13 * s + 10 * s, gap });
    const badgeSize = Math.round(fontSize * 1.3);
    return (
      <div style={{ ...abs(list), display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "center", gap }}>
        {bullets.map((t, i) => (
          <Pop key={i} at={scene.revealFrames[i] ?? scene.revealFrames[0]!}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 * s, boxSizing: "border-box", backgroundColor: "rgba(29,29,31,0.92)", color: "#FFF", padding: `${13 * s}px ${pad}px`, borderRadius: 26 * s, border: `${5 * s}px solid #FFF`, boxShadow: "0 6px 0 rgba(0,0,0,0.28)", maxWidth: list.width }}>
              <div style={{ flex: "none", width: badgeSize, height: badgeSize, borderRadius: "50%", backgroundColor: scene.bgColor, border: `${4 * s}px solid ${INK}`, fontFamily: FONT, fontWeight: 900, fontSize: fontSize * 0.78, color: INK, display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</div>
              <div style={{ fontFamily: FONT, fontWeight: 900, fontSize, lineHeight: LINE, color: "#FFF", textAlign: "left" }}>{t}</div>
            </div>
          </Pop>
        ))}
      </div>
    );
  }

  if (wide) {
    // 16:9 without a cast: wide cards centred in the content box.
    const card = Math.round(b.content!.width * 0.8), text = card - 180 * s;
    const size = fitStack(measures(bullets), { width: text, maxHeight: b.content!.height, maxSize: 70 * s, minSize: 30 * s, lineHeight: LINE, itemExtra: EXTRA * s, gap: GAP * s });
    const badge = Math.round(size * 1.1);
    return (
      <Content region={b.content}>
        {bullets.map((t, i) => (
          <Pop key={i} at={scene.revealFrames[i] ?? scene.revealFrames[0]!}>
            <Card style={{ width: card, flexDirection: "row", justifyContent: "flex-start", gap: 28 * s, padding: `${22 * s}px ${34 * s}px`, rotate: i % 2 ? "1deg" : "-1deg" }}>
              <div style={{ flex: "none", width: badge, height: badge, borderRadius: "50%", backgroundColor: scene.bgColor, border: `${6 * s}px solid ${INK}`, fontFamily: FONT, fontWeight: 900, fontSize: size * 0.66, color: INK, display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</div>
              <div style={{ width: text, fontFamily: FONT, fontWeight: 900, fontSize: size, lineHeight: LINE, color: INK, textAlign: "left" }}>{t}</div>
            </Card>
          </Pop>
        ))}
      </Content>
    );
  }

  if (hasVisual(scene)) {
    const compact = bullets.length >= 4;
    const fontSize = compact ? 28 : 34;
    const badgeSize = compact ? 38 : 44;
    const list = b.list!;
    return (
      <div style={{ position: "absolute", top: list.top, left: list.left, width: list.width, display: "flex", flexDirection: "column", alignItems: "center", gap: compact ? 10 : 14 }}>
        {bullets.map((t, i) => (
          <Pop key={i} at={scene.revealFrames[i] ?? scene.revealFrames[0]!}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, boxSizing: "border-box", backgroundColor: "rgba(29,29,31,0.92)", color: "#FFF", padding: compact ? "10px 24px" : "13px 26px", borderRadius: 26, border: "5px solid #FFF", boxShadow: "0 6px 0 rgba(0,0,0,0.28)", maxWidth: 920 }}>
              <div style={{ flex: "none", width: badgeSize, height: badgeSize, borderRadius: "50%", backgroundColor: scene.bgColor, border: `4px solid ${INK}`, fontFamily: FONT, fontWeight: 900, fontSize: fontSize * 0.78, color: INK, display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</div>
              <div style={{ fontFamily: FONT, fontWeight: 900, fontSize, lineHeight: 1.12, color: "#FFF", textAlign: "left" }}>{t}</div>
            </div>
          </Pop>
        ))}
      </div>
    );
  }

  const size = fitStack(measures(bullets), { width: TEXT_WIDTH, maxHeight: b.content!.height, maxSize: 70, minSize: 30, lineHeight: LINE, itemExtra: EXTRA, gap: GAP });
  const badge = Math.round(size * 1.1);
  return (
    <Content justify="flex-start" region={b.content}>
      {bullets.map((t, i) => (
        <Pop key={i} at={scene.revealFrames[i] ?? scene.revealFrames[0]!}>
          <Card style={{ width: 880, flexDirection: "row", justifyContent: "flex-start", gap: 28, padding: "22px 34px", rotate: i % 2 ? "1.5deg" : "-1.5deg" }}>
            <div style={{ flex: "none", width: badge, height: badge, borderRadius: "50%", backgroundColor: scene.bgColor, border: `6px solid ${INK}`, fontFamily: FONT, fontWeight: 900, fontSize: size * 0.66, color: INK, display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</div>
            <div style={{ width: TEXT_WIDTH, fontFamily: FONT, fontWeight: 900, fontSize: size, lineHeight: LINE, color: INK, textAlign: "left" }}>{t}</div>
          </Card>
        </Pop>
      ))}
    </Content>
  );
};
