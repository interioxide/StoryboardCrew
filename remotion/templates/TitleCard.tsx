import React from "react";
import { Content, FitText, frameOf, hasVisual, Pop, str, TopHeadline, type TemplateProps } from "./common";

export const TitleCard: React.FC<TemplateProps> = ({ scene, plan }) => {
  const title = str(scene.templateProps.title);
  const { boxes: b, wide, s } = frameOf(scene, plan);
  if (hasVisual(scene)) return <TopHeadline text={title} at={scene.revealFrames[0]!} plan={plan} max={104} lines={2} />;
  return (
    <Content region={b.content}>
      <Pop at={scene.revealFrames[0]!}>
        <FitText text={title} width={wide ? Math.round(b.content!.width * 0.8) : 900} max={170 * s} min={80 * s} lines={3} color={plan.style.textColor}
          style={{ WebkitTextStroke: `${14 * s}px ${plan.style.textOutline}`, paintOrder: "stroke fill" }} />
      </Pop>
    </Content>
  );
};
