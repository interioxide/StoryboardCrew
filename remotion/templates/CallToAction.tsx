import React from "react";
import { useCurrentFrame } from "remotion";
import { Card, Content, FitText, hasVisual, INK, Pop, str, TopHeadline, type TemplateProps } from "./common";
import { FONT } from "../theme";

export const CallToAction: React.FC<TemplateProps> = ({ scene, plan }) => {
  const frame = useCurrentFrame();
  const at = scene.revealFrames[0]!;
  const text = str(scene.templateProps.text);
  const pulse = 1 + 0.05 * Math.sin(frame / 5);

  if (hasVisual(scene)) {
    const buttonTop = scene.characters.length > 0 ? 330 : 1140;
    return (
      <>
        <TopHeadline text={text} at={at} plan={plan} max={84} lines={2} />
        <div style={{ position: "absolute", top: buttonTop, left: 0, width: 1080, display: "flex", justifyContent: "center" }}>
          <Pop at={at + 8}>
            <div style={{ scale: String(pulse), backgroundColor: "#FF3B30", color: "#fff", fontFamily: FONT, fontWeight: 900, fontSize: 60, padding: "16px 60px", borderRadius: 999, border: `8px solid ${INK}`, boxShadow: `0 10px 0 ${INK}` }}>
              FOLLOW
            </div>
          </Pop>
        </div>
      </>
    );
  }

  return (
    <Content>
      <Pop at={at}>
        <Card style={{ width: 860, minHeight: 300 }}>
          <FitText text={text} width={760} max={100} min={52} lines={3} />
        </Card>
      </Pop>
      <Pop at={at + 10}>
        <div style={{ scale: String(pulse), backgroundColor: "#FF3B30", color: "#fff", fontFamily: FONT, fontWeight: 900, fontSize: 76, padding: "22px 70px", borderRadius: 999, border: `8px solid ${INK}`, boxShadow: `0 10px 0 ${INK}` }}>
          FOLLOW
        </div>
      </Pop>
    </Content>
  );
};
