import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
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

/** Compact 1–3 line thumbnail headline with accent-colored punch word that stays clear of the hero subject. */
const ThumbnailHeadline: React.FC<{ text: string; color: string; outline: string }> = ({ text, color, outline }) => {
  const lines = splitThumbnailLines(text.toUpperCase());
  const flatWords = lines.flat();
  const accentIdx = pickThumbnailAccentIndex(flatWords);
  const maxWidth = 960;
  const maxLineHeight = lines.length === 1 ? 185 : lines.length === 2 ? 132 : 98;

  const widthOf = (line: string, size: number) =>
    measureText({ text: line, fontFamily: FONT_FAMILY, fontSize: size, fontWeight: "900" }).width;

  const measure = (size: number) =>
    Math.max(0, ...lines.map(words => widthOf(words.join(" "), size) * 1.06));
  const { size } = fitFontSize(measure, maxWidth, maxLineHeight, 54);
  const strokeWidth = Math.max(10, Math.round(size * 0.12));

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
                  filter: "drop-shadow(0 10px 16px rgba(0,0,0,0.52))",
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

/** Full-canvas 2D/3D thumbnail: hero scene + light top scrim + crisp 1–2 line accented headline. */
export const Thumbnail: React.FC<RenderPlan> = plan => {
  const hero = plan.heroIllustration;
  const heroGeo = plan.heroGeoMap;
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
      ) : heroGeo ? (
        <GeoMap sceneId="thumb-map" spec={heroGeo} revealAt={0} durationFrames={1} staticMode />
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
            "linear-gradient(180deg, rgba(15,18,28,0.62) 0%, rgba(15,18,28,0.28) 28%, rgba(15,18,28,0) 50%)",
        }}
      />
      {plan.thumbnailLogo && (
        <div
          style={{
            position: "absolute",
            top: 520,
            left: 110,
            width: 860,
            height: 680,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background:
              "radial-gradient(ellipse 68% 62% at 50% 50%, rgba(22,16,38,0.92) 0%, rgba(22,16,38,0.68) 56%, rgba(22,16,38,0) 82%)",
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
          top: 175,
          left: 60,
          width: 960,
          height: 330,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ThumbnailHeadline
          text={plan.thumbnailText}
          color={plan.style.textColor}
          outline={plan.style.textOutline}
        />
      </div>
    </AbsoluteFill>
  );
};
