import React from "react";
import { AbsoluteFill, Img, staticFile, useVideoConfig } from "remotion";
import { measureText } from "@remotion/layout-utils";
import type { RenderPlan } from "../src/render/types.js";
import { Background } from "./Background";
import { GeoMap } from "./maps/GeoMap";
import { Globe3D } from "./maps/Globe3D";
import { Scene3D } from "./three/Scene3D";
import { WorldView } from "./three/world/WorldView";
import { heroShot } from "./lib/world/review";
import { worldClear } from "./lib/world/views";
import { DEFAULT_STYLE_BIBLE, finishOf, peopleOf } from "./lib/styleBible";
import { DEFAULT_RENDER_STYLE } from "./three/RenderStyleContext";
import { fitFontSize } from "./lib/fit";
import {
  getThumbnailLinePlan,
  pickThumbnailAccentIndices,
  splitThumbnailLines,
} from "./lib/thumbnail";
import { THUMBNAIL_FONT, THUMBNAIL_FONT_FAMILY } from "./theme";

const THUMB_ACCENT = "#FFE84D";
/** Where a world's subject sits, as parts of the height: below the headline, above the buttons. */
const THUMB_CLEAR = { top: 0.3, bottom: 0.78 };

/** The cover of a video that is cinematic or has 3D people is drawn as the video is; others keep the drawing covers have always had. */
const cinematicThumb = (plan: RenderPlan) => { const own = { ...finishOf(plan), ...peopleOf(plan) }; return own.finish || own.people ? { renderStyle: { ...DEFAULT_RENDER_STYLE, look: "realistic" as const, ...own } } : {}; };

/** Bold 1–3 line thumbnail headline with 3D extruded ink contour, multi-word accent pop & two-tier typography hierarchy. */
const ThumbnailHeadline: React.FC<{ text: string; color: string; outline: string; maxWidth: number; isWide: boolean }> = ({
  text,
  color,
  outline,
  maxWidth,
  isWide,
}) => {
  const lines = splitThumbnailLines(text.toUpperCase());
  const flatWords = lines.flat();
  const accentIndices = pickThumbnailAccentIndices(flatWords);
  const linePlan = getThumbnailLinePlan(lines, accentIndices);

  const maxLineHeight = isWide
    ? (lines.length === 1 ? 132 : lines.length === 2 ? 98 : 74)
    : (lines.length === 1 ? 185 : lines.length === 2 ? 128 : 96);

  const widthOf = (line: string, size: number) =>
    measureText({ text: line, fontFamily: THUMBNAIL_FONT_FAMILY, fontSize: size, fontWeight: "700" }).width;

  const measure = (size: number) =>
    Math.max(
      0,
      ...lines.map((words, li) => {
        const plan = linePlan[li];
        const boost = plan?.scaleBoost ?? 1;
        return widthOf(words.join(" "), size * boost) * 1.08;
      }),
    );

  const { size: baseSize } = fitFontSize(measure, maxWidth, maxLineHeight, isWide ? 42 : 54);

  let wordCursor = 0;
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: isWide ? 8 : 12,
        width: maxWidth,
        fontFamily: THUMBNAIL_FONT,
        fontWeight: 700,
        lineHeight: 1.02,
        textAlign: "center",
        letterSpacing: "0.015em",
      }}
    >
      {lines.map((words, li) => {
        const plan = linePlan[li] ?? { role: "body", scaleBoost: 1, badge: null };
        const lineSize = Math.round(baseSize * plan.scaleBoost);
        const strokeWidth = Math.max(7, Math.round(lineSize * 0.125));

        const wordNodes = words.map(w => {
          const idx = wordCursor++;
          const isAccent = accentIndices.has(idx);
          return (
            <span
              key={idx}
              style={{
                color: isAccent ? THUMB_ACCENT : color,
                WebkitTextStroke: `${strokeWidth}px ${outline}`,
                paintOrder: "stroke fill",
                textShadow: "0 4px 0 #121318, 0 8px 0 #121318, 0 12px 0 #090A0E",
                filter: isAccent
                  ? "drop-shadow(0 0 14px rgba(255,232,77,0.4)) drop-shadow(0 14px 20px rgba(0,0,0,0.85))"
                  : "drop-shadow(0 14px 22px rgba(0,0,0,0.85))",
              }}
            >
              {w}
            </span>
          );
        });

        return (
          <div
            key={li}
            style={{
              display: "flex",
              justifyContent: "center",
              alignItems: "baseline",
              gap: Math.round(lineSize * 0.24),
              fontSize: lineSize,
              whiteSpace: "nowrap",
            }}
          >
            {wordNodes}
          </div>
        );
      })}
    </div>
  );
};

/** Full-canvas Three.js / GeoMap thumbnail (9:16 Shorts cover or 16:9 long-form): hero scene + top scrim + bold headline. */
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
  const headlineTop = isWide ? 40 : 156;
  const headlineHeight = isWide ? 225 : 292;
  const headlineLeft = Math.round((width - headlineWidth) / 2);

  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ filter: "contrast(1.09) saturate(1.18) brightness(1.03)" }}>
        {plan.world ? (
          <WorldView {...heroShot(plan.world, plan.worldHeroScene)} width={width} height={height} clear={{ ...worldClear(plan.styleBible ?? DEFAULT_STYLE_BIBLE, plan), ...THUMB_CLEAR }} {...finishOf(plan)} {...peopleOf(plan)} />
        ) : hero3d && thumbScene3d ? (
          <Scene3D
            scene3d={thumbScene3d}
            characters={hero3d.characters}
            places={hero3d.places}
            globalFrame={30}
            revealAt={3}
            durationFrames={90}
            width={width}
            height={height}
            staticMode
            {...cinematicThumb(plan)}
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
          // 9:16: the headline ends at 23% of the height, so the scrim clears soon after and leaves the face bright.
          background: isWide
            ? "linear-gradient(180deg, rgba(6,9,16,0.92) 0%, rgba(6,9,16,0.72) 22%, rgba(6,9,16,0.34) 38%, rgba(6,9,16,0) 56%, rgba(6,9,16,0.48) 100%)"
            : "linear-gradient(180deg, rgba(6,9,16,0.88) 0%, rgba(6,9,16,0.66) 17%, rgba(6,9,16,0.24) 26%, rgba(6,9,16,0) 34%, rgba(6,9,16,0) 72%, rgba(6,9,16,0.4) 100%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(ellipse 94% ${isWide ? "68% at 50% 22%" : "20% at 50% 15%"}, rgba(6,9,16,0.74) 0%, rgba(6,9,16,0.34) 55%, rgba(6,9,16,0) 100%)`,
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
          transform: "rotate(-1.8deg)",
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
