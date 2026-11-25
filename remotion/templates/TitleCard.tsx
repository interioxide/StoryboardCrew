import React from "react";
import { Content, FitText, Pop, str, type TemplateProps } from "./common";

export const TitleCard: React.FC<TemplateProps> = ({ scene, plan }) => (
  <Content>
    <Pop at={scene.revealFrames[0]!}>
      <FitText text={str(scene.templateProps.title)} width={900} max={170} min={80} lines={3} color={plan.style.textColor}
        style={{ WebkitTextStroke: `14px ${plan.style.textOutline}`, paintOrder: "stroke fill" }} />
    </Pop>
  </Content>
);
