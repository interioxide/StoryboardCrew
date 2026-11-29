import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Card, Content, FitText, frameOf, hasVisual, INK, Pop, str, TopHeadline, type TemplateProps } from "./common";

/** Map pin template: when an accurate illustrated SVG map is provided, renders a bold top place headline over it. */
export const MapPin: React.FC<TemplateProps> = ({ scene, plan }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const at = scene.revealFrames[0]!;
  const place = str(scene.templateProps.place);
  const { boxes: b, s } = frameOf(scene, plan);

  if (hasVisual(scene)) return <TopHeadline text={place} at={at} plan={plan} max={96} lines={2} />;

  const drop = spring({ frame: frame - at - 6, fps, config: { damping: 8, stiffness: 140 } });
  return (
    <Content region={b.content}>
      <Pop at={at}>
        <Card style={{ width: 860, height: 470, padding: 0, overflow: "hidden", backgroundColor: "#BFE6FF" }}>
          <svg width={844} height={454} viewBox="0 0 844 454">
            <path d="M80,300 C60,200 160,120 260,140 C330,60 470,70 520,140 C620,110 760,160 740,260 C790,330 700,410 600,380 C520,430 380,420 320,380 C220,420 110,390 80,300 Z" fill="#9EE493" stroke={INK} strokeWidth={8} />
            <path d="M300,250 C340,230 380,270 420,250" stroke={INK} strokeWidth={5} fill="none" strokeDasharray="12 12" />
            <g style={{ translate: `0px ${(drop - 1) * 260}px`, opacity: frame < at + 6 ? 0 : 1 }}>
              <ellipse cx={422} cy={262} rx={26} ry={9} fill="rgba(0,0,0,0.25)" />
              <path d="M422,262 C392,212 372,192 372,162 A50,50 0 1 1 472,162 C472,192 452,212 422,262 Z" fill="#FF6B4A" stroke={INK} strokeWidth={8} />
              <circle cx={422} cy={160} r={18} fill="#fff" stroke={INK} strokeWidth={6} />
            </g>
          </svg>
        </Card>
      </Pop>
      <Pop at={at + 14}>
        <FitText text={place} width={860} max={96 * s} min={48 * s} lines={2} />
      </Pop>
    </Content>
  );
};
