import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import type { SceneIllustrationPlan } from "../src/render/types.js";
import { actorAnimationCss } from "./lib/acting";
import { cameraTransform, layerAnimationCss, rootSvgSizeCss } from "./lib/illustration";

export type IllustrationProps = {
  sceneId: string;
  svg: string;
  motion: SceneIllustrationPlan["motion"];
  actors?: SceneIllustrationPlan["actors"];
  revealAt: number;
  durationFrames: number;
  /** The plan's frame size; a full-frame SVG has viewBox `0 0 ${frameWidth} ${frameHeight}`. */
  frameWidth: number;
  frameHeight: number;
  /** Static mode (e.g. Thumbnail) renders all layers fully visible at rest. */
  staticMode?: boolean;
  /** Full-bleed mode (cinematic presentation, or 16:9 full-frame art). */
  fullBleed?: boolean;
  /** True when the scene has a deliberate [freeze] beat (pauses actor movement). */
  frozen?: boolean;
  /** True while the narrator is actively speaking (gates 2D mouth animation). */
  talking?: boolean;
  /** True on Scene 1 (hook): renders all layers at full opacity from frame 0 with zero fade-in. */
  instantReveal?: boolean;
};

/** Full-canvas layered 2D SVG illustration with deterministic camera, 3-plane parallax, layer & actor animation. */
export const Illustration: React.FC<IllustrationProps> = ({
  sceneId, svg, motion, actors, revealAt, durationFrames, frameWidth, frameHeight, staticMode = false, fullBleed = false, frozen = false, talking = true, instantReveal = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const safe = sceneId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const progress = staticMode || durationFrames <= 1 ? 0 : frame / (durationFrames - 1);
  const effectiveReveal = instantReveal ? 0 : revealAt;
  const cam = staticMode ? { scale: 1, translateX: 0, translateY: 0 } : cameraTransform(motion, progress, frame, effectiveReveal);
  const css = staticMode
    ? rootSvgSizeCss(sceneId)
    : `${layerAnimationCss(sceneId, frame, fps, effectiveReveal, progress, instantReveal)}\n${actorAnimationCss(sceneId, actors, frame, fps, effectiveReveal, frozen, svg, durationFrames, talking)}`;
  const isFullSvg = new RegExp(`viewBox\\s*=\\s*["']0\\s+0\\s+${frameWidth}\\s+${frameHeight}["']`, "i").test(svg);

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
      <style>{css}</style>
      <div
        className={`illus-${safe}`}
        style={{
          width: frameWidth,
          height: fullBleed && isFullSvg ? frameHeight : 1200,
          transform: `translate(${cam.translateX.toFixed(2)}px, ${cam.translateY.toFixed(2)}px) scale(${(fullBleed && !isFullSvg ? cam.scale * 1.15 : cam.scale).toFixed(4)})`,
          transformOrigin: "center center",
        }}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    </div>
  );
};
