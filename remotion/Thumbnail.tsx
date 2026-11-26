import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import type { RenderPlan } from "../src/render/types.js";
import { Background } from "./Background";
import { Illustration } from "./Illustration";
import { Scene3D } from "./three/Scene3D";
import { FitText } from "./templates/common";

/** Full-canvas Moobly TV / 3D Diorama thumbnail: hero 2D SVG or 3D scene + dark top scrim + bold headline. */
export const Thumbnail: React.FC<RenderPlan> = plan => {
  const hero = plan.heroIllustration;
  const hero3d = plan.heroScene3d;
  const heroBlender = plan.heroBlenderStill;
  return (
    <AbsoluteFill>
      {heroBlender ? (
        <Img
          src={staticFile(heroBlender)}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : hero3d ? (
        <Scene3D
          scene3d={hero3d.scene3d}
          characters={hero3d.characters}
          globalFrame={30}
          revealAt={3}
          durationFrames={90}
          staticMode
        />
      ) : (
        <>
          <Background color={hero?.bgColor ?? plan.style.palette[0] ?? "#1B263B"} />
          {hero && (
            <div
              style={
                (plan.presentation ?? "cinematic") === "cinematic"
                  ? { position: "absolute", inset: 0, width: 1080, height: 1920 }
                  : { position: "absolute", top: 380, left: 0, width: 1080, height: 1400 }
              }
            >
              <Illustration
                sceneId="thumb"
                svg={hero.svg}
                motion="none"
                revealAt={0}
                durationFrames={1}
                staticMode
                fullBleed={(plan.presentation ?? "cinematic") === "cinematic"}
              />
            </div>
          )}
        </>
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
          top: 250,
          left: 60,
          width: 960,
          height: 500,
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
