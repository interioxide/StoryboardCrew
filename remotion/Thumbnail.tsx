import React from "react";
import { AbsoluteFill, Img, staticFile, useVideoConfig } from "remotion";
import { measureText } from "@remotion/layout-utils";
import type { RenderPlan } from "../src/render/types.js";
import { Background } from "./Background";
import { Illustration } from "./Illustration";
import { GeoMap } from "./maps/GeoMap";
import { Scene3D } from "./three/Scene3D";
import { fitFontSize } from "./lib/fit";
import { pickThumbnailAccentIndex, splitThumbnailLines } from "./lib/thumbnail";
import { FONT, FONT_FAMILY } from "./theme";

const THUMB_ACCENT = "#FFE14D";

/** Compact 1–2 line thumbnail headline (2–5 words) with thick outline + accent punch word. */
const ThumbnailHeadline: React.FC<{ text: string; color: string; outline: string; maxWidth: number; isWide: boolean }> = ({
  text,
  color,
  outline,
  maxWidth,
  isWide,
}) => {
  const lines = splitThumbnailLines(text.toUpperCase());
  const flatWords = lines.flat();
  const accentIdx = pickThumbnailAccentIndex(flatWords);
  const maxLineHeight = isWide
    ? (lines.length === 1 ? 130 : lines.length === 2 ? 96 : 72)
    : (lines.length === 1 ? 195 : lines.length === 2 ? 140 : 102);

  const widthOf = (line: string, size: number) =>
    measureText({ text: line, fontFamily: FONT_FAMILY, fontSize: size, fontWeight: "900" }).width;

  const measure = (size: number) =>
    Math.max(0, ...lines.map(words => widthOf(words.join(" "), size) * 1.06));
  const { size } = fitFontSize(measure, maxWidth, maxLineHeight, isWide ? 44 : 58);
  const strokeWidth = Math.max(8, Math.round(size * 0.12));

  let wordCursor = 0;
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        width: maxWidth,
        fontFamily: FONT,
        fontWeight: 900,
        fontSize: size,
        lineHeight: 1.02,
        textAlign: "center",
        letterSpacing: "-0.01em",
      }}
    >
      {lines.map((words, li) => (
        <div
          key={li}
          style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "baseline",
            gap: Math.round(size * 0.24),
            whiteSpace: "nowrap",
          }}
        >
          {words.map(w => {
            const idx = wordCursor++;
            const isAccent = idx === accentIdx;
            return (
              <span
                key={idx}
                style={{
                  color: isAccent ? THUMB_ACCENT : color,
                  WebkitTextStroke: `${strokeWidth}px ${outline}`,
                  paintOrder: "stroke fill",
                  filter: "drop-shadow(0 10px 16px rgba(0,0,0,0.58))",
                }}
              >
                {w}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

/** Full-canvas 2D/3D thumbnail (9:16 Shorts cover or 16:9 long-form): hero scene + top scrim + bold 2–5 word headline. */
export const Thumbnail: React.FC<RenderPlan> = plan => {
  const { width, height } = useVideoConfig();
  const isWide = width > height;
  const hero = plan.heroIllustration;
  const heroGeo = plan.heroGeoMap;
  const hero3d = plan.heroScene3d;
  const heroBlender = plan.heroBlenderStill;
  const headlineWidth = isWide ? Math.round(width * 0.86) : 960;
  const headlineTop = isWide ? 42 : 175;
  const headlineHeight = isWide ? 220 : 330;
  const headlineLeft = Math.round((width - headlineWidth) / 2);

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
          width={width}
          height={height}
          staticMode
        />
      ) : heroGeo ? (
        <GeoMap sceneId="thumb-map" spec={heroGeo} revealAt={0} durationFrames={1} staticMode />
      ) : (
        <>
          <Background color={hero?.bgColor ?? plan.style.palette[0] ?? "#1B263B"} />
          {hero && (
            <div
              style={
                isWide
                  ? // lay the hero out at the plan frame (its SVG viewBox), then scale that frame onto the still
                    { position: "absolute", top: 0, left: 0, width: plan.width, height: plan.height, transform: `scale(${width / plan.width})`, transformOrigin: "0 0" }
                  : (plan.presentation ?? "cinematic") === "cinematic"
                  ? { position: "absolute", inset: 0, width: "100%", height: "100%" }
                  : { position: "absolute", top: 380, left: 0, width: plan.width, height: 1400 }
              }
            >
              <Illustration
                sceneId="thumb"
                svg={hero.svg}
                motion="none"
                revealAt={0}
                durationFrames={1}
                frameWidth={plan.width}
                frameHeight={plan.height}
                staticMode
                fullBleed={(plan.presentation ?? "cinematic") === "cinematic" || isWide}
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
            "linear-gradient(180deg, rgba(15,18,28,0.68) 0%, rgba(15,18,28,0.32) 30%, rgba(15,18,28,0) 54%)",
        }}
      />
      {plan.thumbnailLogo && (
        <div
          style={{
            position: "absolute",
            top: plan.thumbnailLogoPosition === "bottom" ? (isWide ? 320 : 1140) : isWide ? 240 : 520,
            left: isWide ? Math.round(width * 0.2) : 110,
            width: isWide ? Math.round(width * 0.6) : 860,
            height: plan.thumbnailLogoPosition === "bottom" ? (isWide ? 320 : 600) : isWide ? 360 : 680,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background:
              plan.thumbnailLogoPosition === "bottom"
                ? "none"
                : "radial-gradient(ellipse 68% 62% at 50% 50%, rgba(22,16,38,0.92) 0%, rgba(22,16,38,0.68) 56%, rgba(22,16,38,0) 82%)",
          }}
        >
          <Img
            src={staticFile(plan.thumbnailLogo)}
            style={{
              maxWidth: "88%",
              maxHeight: "88%",
              objectFit: "contain",
              filter:
                "drop-shadow(0 18px 28px rgba(0,0,0,0.75)) drop-shadow(0 0 26px rgba(255,79,123,0.45))",
            }}
          />
        </div>
      )}
      <div
        style={{
          position: "absolute",
          top: headlineTop,
          left: headlineLeft,
          width: headlineWidth,
          height: headlineHeight,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ThumbnailHeadline
          text={plan.thumbnailText}
          color={plan.style.textColor}
          outline={plan.style.textOutline}
          maxWidth={headlineWidth}
          isWide={isWide}
        />
      </div>
    </AbsoluteFill>
  );
};
