import React from "react";
import { useCurrentFrame } from "remotion";
import { Card, Content, FitText, INK, Pop, str, type TemplateProps } from "./common";
import { FONT } from "../theme";

export const CallToAction: React.FC<TemplateProps> = ({ scene }) => {
  const frame = useCurrentFrame();
  const at = scene.revealFrames[0]!;
  return (
    <Content>
      <Pop at={at}>
        <Card style={{ width: 860, minHeight: 300 }}>
          <FitText text={str(scene.templateProps.text)} width={760} max={100} min={52} lines={3} />
        </Card>
      </Pop>
      <Pop at={at + 10}>
        <div style={{ scale: String(1 + 0.05 * Math.sin(frame / 5)), backgroundColor: "#FF3B30", color: "#fff", fontFamily: FONT, fontWeight: 900, fontSize: 76, padding: "22px 70px", borderRadius: 999, border: `8px solid ${INK}`, boxShadow: `0 10px 0 ${INK}` }}>
          FOLLOW
        </div>
      </Pop>
    </Content>
  );
};
