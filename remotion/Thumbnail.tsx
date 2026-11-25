import React from "react";
import { AbsoluteFill } from "remotion";
import type { RenderPlan } from "../src/render/types.js";
import { Background } from "./Background";
import { Illustration } from "./Illustration";
import { FitText } from "./templates/common";

/** Full-canvas Moobly TV–style thumbnail: hero 2D illustration + dark top scrim + bold headline. */
export const Thumbnail: React.FC<RenderPlan> = plan => {
  const hero = plan.heroIllustration;
  return (
    <AbsoluteFill>
      <Background color={hero?.bgColor ?? plan.style.palette[0] ?? "#1B263B"} />
      {hero && (
        <div style={{ position: "absolute", top: 380, left: 0, width: 1080, height: 1400 }}>
          <Illustration sceneId="thumb" svg={hero.svg} motion="none" revealAt={0} durationFrames={1} staticMode />
        </div>
      )}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(180deg, rgba(15,18,28,0.84) 0%, rgba(15,18,28,0.42) 38%, rgba(15,18,28,0) 64%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 150,
          left: 60,
          width: 960,
          height: 540,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <FitText
          text={plan.thumbnailText}
          width={960}
          max={220}
          min={96}
          lines={2}
          color={plan.style.textColor}
          style={{
            WebkitTextStroke: `20px ${plan.style.textOutline}`,
            paintOrder: "stroke fill",
            filter: "drop-shadow(0 12px 18px rgba(0,0,0,0.45))",
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
