import React from "react";
import { Content, FitText, hasVisual, INK, Pop, str, type TemplateProps } from "./common";
import { FONT, LAYOUT } from "../theme";

export const StatPop: React.FC<TemplateProps> = ({ scene, plan }) => {
  const at = scene.revealFrames[0]!;
  const value = str(scene.templateProps.value);
  const label = str(scene.templateProps.label);

  if (hasVisual(scene)) {
    return (
      <div style={{ position: "absolute", top: LAYOUT.headline.top, left: 60, width: 960, display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
        <Pop at={at}>
          <FitText text={value} width={920} max={170} min={88} lines={1} color={plan.style.textColor}
            style={{ WebkitTextStroke: `16px ${plan.style.textOutline}`, paintOrder: "stroke fill", filter: "drop-shadow(0 8px 14px rgba(0,0,0,0.32))" }} />
        </Pop>
        <Pop at={at + 7}>
          <div style={{ backgroundColor: INK, color: "#FFF", padding: "10px 30px", borderRadius: 999, border: "5px solid #FFF", fontFamily: FONT, fontWeight: 900, fontSize: 40, boxShadow: "0 8px 0 rgba(0,0,0,0.28)" }}>
            {label}
          </div>
        </Pop>
      </div>
    );
  }

  return (
    <Content>
      <Pop at={at}>
        <FitText text={value} width={920} max={330} min={120} lines={1} color={plan.style.textColor}
          style={{ WebkitTextStroke: `18px ${plan.style.textOutline}`, paintOrder: "stroke fill" }} />
      </Pop>
      <Pop at={at + 8}>
        <FitText text={label} width={860} max={84} min={48} lines={2} weight={800} />
      </Pop>
    </Content>
  );
};
