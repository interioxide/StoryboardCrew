import React from "react";
import { Card, Content, FitText, hasVisual, INK, Pop, str, TopHeadline, type TemplateProps } from "./common";
import { FONT } from "../theme";

export const DidYouKnow: React.FC<TemplateProps> = ({ scene, plan }) => {
  const text = str(scene.templateProps.text);
  if (hasVisual(scene)) return <TopHeadline text={text} at={scene.revealFrames[0]!} plan={plan} max={92} lines={2} />;
  return (
    <Content>
      <Pop at={scene.revealFrames[0]!} style={{ position: "relative" }}>
        <Card style={{ width: 860, minHeight: 420, rotate: "-2deg" }}>
          <FitText text={text} width={760} max={110} min={56} lines={4} />
        </Card>
        <div style={{ position: "absolute", top: -60, left: -30, width: 140, height: 140, borderRadius: "50%", backgroundColor: scene.bgColor, border: `8px solid ${INK}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT, fontWeight: 900, fontSize: 96, color: INK, rotate: "-10deg" }}>?</div>
      </Pop>
    </Content>
  );
};
