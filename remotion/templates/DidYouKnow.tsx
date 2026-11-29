import React from "react";
import { Card, Content, FitText, frameOf, hasVisual, INK, Pop, str, TopHeadline, type TemplateProps } from "./common";
import { FONT } from "../theme";

export const DidYouKnow: React.FC<TemplateProps> = ({ scene, plan }) => {
  const text = str(scene.templateProps.text);
  const { boxes: b, wide, s } = frameOf(scene, plan);
  const card = wide ? Math.round(b.content!.width * 0.6) : 860;
  if (hasVisual(scene)) return <TopHeadline text={text} at={scene.revealFrames[0]!} plan={plan} max={92} lines={2} />;
  return (
    <Content region={b.content}>
      <Pop at={scene.revealFrames[0]!} style={{ position: "relative" }}>
        <Card style={{ width: card, minHeight: 420 * s, rotate: "-2deg" }}>
          <FitText text={text} width={card - 100} max={110 * s} min={56 * s} lines={4} />
        </Card>
        <div style={{ position: "absolute", top: -60 * s, left: -30 * s, width: 140 * s, height: 140 * s, borderRadius: "50%", backgroundColor: scene.bgColor, border: `${8 * s}px solid ${INK}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT, fontWeight: 900, fontSize: 96 * s, color: INK, rotate: "-10deg" }}>?</div>
      </Pop>
    </Content>
  );
};
