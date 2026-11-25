import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import type { SceneIllustrationPlan } from "../src/render/types.js";
import { cameraTransform, layerAnimationCss } from "./lib/illustration";

export type IllustrationProps = {
  sceneId: string;
  svg: string;
  motion: SceneIllustrationPlan["motion"];
  revealAt: number;
  durationFrames: number;
  /** Static mode (e.g. Thumbnail) renders all layers fully visible at rest. */
  staticMode?: boolean;
};

/** Full-canvas layered 2D SVG illustration with deterministic camera & layer animation. */
export const Illustration: React.FC<IllustrationProps> = ({
  sceneId, svg, motion, revealAt, durationFrames, staticMode = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const progress = staticMode || durationFrames <= 1 ? 0 : frame / (durationFrames - 1);
  const cam = staticMode ? { scale: 1, translateX: 0 } : cameraTransform(motion, progress);
  const css = staticMode ? "" : layerAnimationCss(sceneId, frame, fps, revealAt);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        pointerEvents: "none",
      }}
    >
      {css && <style>{css}</style>}
      <div
        style={{
          width: 1080,
          height: 1200,
          transform: `translateX(${cam.translateX.toFixed(2)}px) scale(${cam.scale.toFixed(4)})`,
          transformOrigin: "center center",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    </div>
  );
};
