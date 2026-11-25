import React from "react";
import { Content, FitText, Pop, str, type TemplateProps } from "./common";

export const StatPop: React.FC<TemplateProps> = ({ scene, plan }) => {
  const at = scene.revealFrames[0]!;
  return (
    <Content>
      <Pop at={at}>
        <FitText text={str(scene.templateProps.value)} width={920} max={330} min={120} lines={1} color={plan.style.textColor}
          style={{ WebkitTextStroke: `18px ${plan.style.textOutline}`, paintOrder: "stroke fill" }} />
      </Pop>
      <Pop at={at + 8}>
        <FitText text={str(scene.templateProps.label)} width={860} max={84} min={48} lines={2} weight={800} />
      </Pop>
    </Content>
  );
};
