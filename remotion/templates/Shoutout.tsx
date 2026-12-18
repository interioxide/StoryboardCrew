import React from "react";
import { Img, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { DEFAULT_STYLE_BIBLE } from "../lib/styleBible";
import { resolveShoutoutImages, shoutoutSlideState } from "../lib/shoutout";
import { OutlinedText, OutroBackdrop, OutroVfxLayer, type Colors } from "./CallToAction";
import { frameOf, INK, str, type TemplateProps } from "./common";

/**
 * Manual-only shoutout scene: reuses the outro's dark spotlight + festive VFX backdrop
 * (without channel logo, Follow button, social badges, or captions) to showcase one or more
 * user-provided social media profile screenshots in sequence.
 */
export const Shoutout: React.FC<TemplateProps> = ({ scene, plan }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const bible = plan.styleBible ?? DEFAULT_STYLE_BIBLE;
  const at = scene.revealFrames[0] ?? 3;
  const { wide } = frameOf(scene, plan);
  const c: Colors = {
    offWhite: bible.character.palette.off_white,
    highlight: bible.captions.highlight_color,
    strokeCol: bible.captions.stroke_color,
    accentBtn: bible.character.palette.accent,
  };

  const images = resolveShoutoutImages(scene.templateProps);
  const title = str(scene.templateProps.title, "").trim();
  const slide = shoutoutSlideState(frame, scene.durationFrames, images.length, at);
  const currentImg = images[slide.index];

  const pop = spring({
    frame: slide.localFrame,
    fps,
    config: { damping: 12, stiffness: 280, mass: 0.7 },
  });
  const cardOpacity = frame < at ? 0 : Math.min(1, pop * 2.5);
  const cardScale = 0.84 + 0.16 * pop;
  const titleOpacity = frame < at ? 0 : Math.min(1, Math.max(0, (frame - at) / 6));

  // Keep the screenshot large, centered, and cleanly inside safe bounds for both 9:16 and 16:9.
  const cardMaxW = wide ? 1120 : 860;
  const cardMaxH = wide ? (title ? 660 : 760) : (title ? 1080 : 1240);

  return (
    <>
      <OutroBackdrop at={at} c={c} />
      <OutroVfxLayer at={at} wide={wide} c={c} />
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: wide ? 24 : 32,
          padding: wide ? "64px 120px" : "180px 72px 220px",
          pointerEvents: "none",
        }}
      >
        {title && (
          <OutlinedText
            text={title}
            size={wide ? 58 : 66}
            c={c}
            opacity={titleOpacity}
            scale={0.94 + 0.06 * titleOpacity}
          />
        )}
        {currentImg && (
          <div
            style={{
              position: "relative",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              maxWidth: cardMaxW,
              maxHeight: cardMaxH,
              opacity: cardOpacity,
              transform: `scale(${cardScale.toFixed(4)})`,
            }}
          >
            {/* Soft warm glow behind the screenshot frame */}
            <div
              style={{
                position: "absolute",
                inset: -34,
                borderRadius: 48,
                background: `radial-gradient(circle, rgba(255,255,255,0.22) 0%, rgba(255,220,130,0.14) 45%, rgba(0,0,0,0) 74%)`,
                pointerEvents: "none",
              }}
            />
            <div
              style={{
                position: "relative",
                padding: 18,
                borderRadius: 36,
                backgroundColor: c.offWhite,
                border: `8px solid ${INK}`,
                boxShadow: `0 14px 0 ${INK}, 0 28px 54px rgba(0,0,0,0.62)`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
              }}
            >
              <Img
                src={staticFile(currentImg)}
                style={{
                  maxWidth: cardMaxW - 52,
                  maxHeight: cardMaxH - 52,
                  width: "auto",
                  height: "auto",
                  objectFit: "contain",
                  borderRadius: 20,
                  display: "block",
                }}
              />
            </div>
          </div>
        )}
        {images.length > 1 && (
          <div style={{ display: "flex", alignItems: "center", gap: 14, opacity: titleOpacity }}>
            {images.map((_, idx) => {
              const active = idx === slide.index;
              return (
                <div
                  key={idx}
                  style={{
                    width: active ? 32 : 14,
                    height: 14,
                    borderRadius: 999,
                    backgroundColor: active ? c.highlight : c.offWhite,
                    opacity: active ? 1 : 0.45,
                    border: `3px solid ${INK}`,
                    boxShadow: "0 4px 10px rgba(0,0,0,0.4)",
                  }}
                />
              );
            })}
          </div>
        )}
      </div>
    </>
  );
};
