import React from "react";
import { AbsoluteFill, Img, staticFile, useVideoConfig } from "remotion";
import { measureText } from "@remotion/layout-utils";
import type { RenderPlan } from "../src/render/types.js";
import { Background } from "./Background";
import { GeoMap } from "./maps/GeoMap";
import { Globe3D } from "./maps/Globe3D";
import { Scene3D } from "./three/Scene3D";
import { fitFontSize } from "./lib/fit";
import { pickThumbnailAccentIndex, splitThumbnailLines } from "./lib/thumbnail";
import { THUMBNAIL_FONT, THUMBNAIL_FONT_FAMILY } from "./theme";

const THUMB_ACCENT = "#FFE14D";

/** Bold 1–3 line thumbnail headline (5–10 words) with thick outline + accent punch word. */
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
    measureText({ text: line, fontFamily: THUMBNAIL_FONT_FAMILY, fontSize: size, fontWeight: "700" }).width;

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
        fontFamily: THUMBNAIL_FONT,
        fontWeight: 700,
        fontSize: size,
        lineHeight: 1.04,
        textAlign: "center",
        letterSpacing: "0.01em",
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

/** Full-canvas Three.js / GeoMap thumbnail (9:16 Shorts cover or 16:9 long-form): hero scene + top scrim + bold 5–10 word headline. */
export const Thumbnail: React.FC<RenderPlan> = plan => {
  const { width, height } = useVideoConfig();
  const isWide = width > height;
  const heroGeo = plan.heroGeoMap;
  const hero3d = plan.heroScene3d;
  // Thumbnails must have a bold, readable focal point: tighten distant WIDE shots with characters to MS.
  const thumbScene3d = hero3d
    ? hero3d.characters.length > 0 && hero3d.scene3d.shot === "WIDE"
      ? { ...hero3d.scene3d, shot: "MS" as const }
      : hero3d.scene3d
    : undefined;
  const headlineWidth = isWide ? Math.round(width * 0.86) : 960;
  const headlineTop = isWide ? 42 : 175;
  const headlineHeight = isWide ? 220 : 330;
  const headlineLeft = Math.round((width - headlineWidth) / 2);

  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ filter: "contrast(1.09) saturate(1.18) brightness(1.03)" }}>
        {hero3d && thumbScene3d ? (
          <Scene3D
            scene3d={thumbScene3d}
            characters={hero3d.characters}
            globalFrame={30}
            revealAt={3}
            durationFrames={90}
            width={width}
            height={height}
            staticMode
          />
        ) : heroGeo ? (
          heroGeo.renderer === "globe3d"
            ? <Globe3D sceneId="thumb-map" spec={heroGeo} revealAt={0} durationFrames={1} staticMode />
            : <GeoMap sceneId="thumb-map" spec={heroGeo} revealAt={0} durationFrames={1} staticMode />
        ) : (
          <Background color={plan.style.palette[0] ?? "#1B263B"} />
        )}
      </AbsoluteFill>
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(180deg, rgba(10,14,26,0.74) 0%, rgba(10,14,26,0.28) 28%, rgba(10,14,26,0) 50%, rgba(10,14,26,0.42) 100%)",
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
          transform: "rotate(-2deg)",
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
