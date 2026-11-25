import React from "react";
import { Card, Content, FitText, INK, Pop, type TemplateProps } from "./common";
import { FONT } from "../theme";

export const CharacterBullets: React.FC<TemplateProps> = ({ scene }) => {
  const bullets = (Array.isArray(scene.templateProps.bullets) ? scene.templateProps.bullets : []).map(String);
  return (
    <Content justify="flex-start">
      {bullets.map((b, i) => (
        <Pop key={i} at={scene.revealFrames[i] ?? scene.revealFrames[0]!}>
          <Card style={{ width: 880, flexDirection: "row", justifyContent: "flex-start", gap: 28, padding: "22px 34px", rotate: i % 2 ? "1.5deg" : "-1.5deg" }}>
            <div style={{ flex: "none", width: 76, height: 76, borderRadius: "50%", backgroundColor: scene.bgColor, border: `6px solid ${INK}`, fontFamily: FONT, fontWeight: 900, fontSize: 46, color: INK, display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</div>
            <FitText text={b} width={700} max={70} min={40} lines={2} style={{ textAlign: "left" }} />
          </Card>
        </Pop>
      ))}
    </Content>
  );
};
