import React from "react";
import { Content, FitText, hasVisual, Pop, str, TopHeadline, type TemplateProps } from "./common";

export const TitleCard: React.FC<TemplateProps> = ({ scene, plan }) => {
  const title = str(scene.templateProps.title);
  if (hasVisual(scene)) return <TopHeadline text={title} at={scene.revealFrames[0]!} plan={plan} max={104} lines={2} />;
  return (
    <Content>
      <Pop at={scene.revealFrames[0]!}>
        <FitText text={title} width={900} max={170} min={80} lines={3} color={plan.style.textColor}
          style={{ WebkitTextStroke: `14px ${plan.style.textOutline}`, paintOrder: "stroke fill" }} />
      </Pop>
    </Content>
  );
};
