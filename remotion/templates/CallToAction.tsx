import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { DEFAULT_STYLE_BIBLE } from "../lib/styleBible";
import { pickThumbnailAccentIndex, splitThumbnailLines } from "../lib/thumbnail";
import { CAPTION_FONT } from "../theme";
import { Card, Content, FitText, hasVisual, INK, Pop, str, type TemplateProps } from "./common";

/** Cinematic 9:16 "Follow for more" closing scene styled from config/style_bible.yaml. */
export const CallToAction: React.FC<TemplateProps> = ({ scene, plan }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const bible = plan.styleBible ?? DEFAULT_STYLE_BIBLE;
  const at = scene.revealFrames[0] ?? 3;
  const rawText = str(scene.templateProps.text, "Follow for more.").replace(/\.$/, "");
  const lines = splitThumbnailLines(rawText.toUpperCase());
  const flatWords = lines.flat();
  const accentIdx = pickThumbnailAccentIndex(flatWords);

  const headPop = spring({ frame: Math.max(0, frame - at), fps, config: { damping: 14, stiffness: 360, mass: 0.6 } });
  const btnPop = spring({ frame: Math.max(0, frame - (at + 4)), fps, config: { damping: 13, stiffness: 340, mass: 0.6 } });
  const pulse = 1 + 0.045 * Math.sin((frame - at) / 5);
  const sheenX = interpolate((frame - at) % 36, [0, 20, 36], [-260, 560, 560], { extrapolateRight: "clamp" });
  const ringP = ((frame - at) % 24) / 24;
  const ringScale = 1 + ringP * 0.28;
  const ringOpacity = frame < at + 5 ? 0 : (1 - ringP) * 0.55;

  const offWhite = bible.character.palette.off_white;
  const highlight = bible.captions.highlight_color;
  const strokeCol = bible.captions.stroke_color;
  const accentBtn = bible.character.palette.accent;
  const rightMargin = Math.round(bible.canvas.width * bible.safe_zones.right);

  if (hasVisual(scene)) {
    let cursor = 0;
    return (
      <>
        {/* Light top/bottom framing scrim leaving center y:520..1080 clear for the closing emblem */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            background:
              "linear-gradient(180deg, rgba(15,18,28,0.58) 0%, rgba(15,18,28,0.14) 30%, rgba(15,18,28,0.06) 58%, rgba(15,18,28,0.62) 100%)",
          }}
        />

        {/* Top 1-2 line bold accented headline inside top/right safe zones */}
        <div
          style={{
            position: "absolute",
            top: 230,
            left: 56,
            right: rightMargin,
            height: 270,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            opacity: frame < at ? 0 : Math.min(1, headPop * 3),
            transform: `scale(${(0.84 + 0.16 * headPop).toFixed(4)})`,
            pointerEvents: "none",
          }}
        >
          {lines.map((words, li) => (
            <div
              key={li}
              style={{
                display: "flex",
                justifyContent: "center",
                alignItems: "baseline",
                gap: 24,
                fontFamily: CAPTION_FONT,
                fontWeight: 900,
                fontSize: lines.length === 1 ? 104 : 92,
                lineHeight: 1.04,
                whiteSpace: "nowrap",
              }}
            >
              {words.map(w => {
                const idx = cursor++;
                const isAccent = idx === accentIdx;
                return (
                  <span
                    key={idx}
                    style={{
                      color: isAccent ? highlight : offWhite,
                      WebkitTextStroke: `13px ${strokeCol}`,
                      paintOrder: "stroke fill",
                      filter: "drop-shadow(0 10px 18px rgba(0,0,0,0.55))",
                    }}
                  >
                    {w}
                  </span>
                );
              })}
            </div>
          ))}
        </div>

        {/* Animated + FOLLOW CTA pill cleanly positioned above bottom 20% safe zone */}
        <div
          style={{
            position: "absolute",
            top: 1140,
            left: 56,
            right: rightMargin,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 22,
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              position: "relative",
              opacity: frame < at + 4 ? 0 : Math.min(1, btnPop * 3),
              transform: `scale(${((0.78 + 0.22 * btnPop) * pulse).toFixed(4)})`,
            }}
          >
            {/* Expanding energy ring */}
            <div
              style={{
                position: "absolute",
                inset: -10,
                borderRadius: 999,
                border: `6px solid ${highlight}`,
                opacity: ringOpacity,
                transform: `scale(${ringScale.toFixed(3)})`,
              }}
            />

            {/* Main pill button */}
            <div
              style={{
                position: "relative",
                overflow: "hidden",
                display: "flex",
                alignItems: "center",
                gap: 22,
                padding: "20px 58px 20px 26px",
                borderRadius: 999,
                background: `linear-gradient(135deg, ${accentBtn} 0%, #E04736 100%)`,
                color: offWhite,
                fontFamily: CAPTION_FONT,
                fontWeight: 900,
                fontSize: 58,
                letterSpacing: "0.03em",
                border: `7px solid ${INK}`,
                boxShadow: `0 12px 0 ${INK}, 0 20px 36px rgba(0,0,0,0.45)`,
              }}
            >
              {/* Animated sheen sweep */}
              <div
                style={{
                  position: "absolute",
                  top: -40,
                  left: sheenX,
                  width: 90,
                  height: 220,
                  background: "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(247,244,236,0.38) 50%, rgba(255,255,255,0) 100%)",
                  transform: "rotate(22deg)",
                }}
              />
              <span
                style={{
                  width: 68,
                  height: 68,
                  borderRadius: 999,
                  backgroundColor: highlight,
                  color: INK,
                  border: `5px solid ${INK}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 54,
                  lineHeight: 1,
                }}
              >
                +
              </span>
              <span>FOLLOW</span>
            </div>
          </div>

          {/* Crisp subtitle pill */}
          <div
            style={{
              opacity: frame < at + 7 ? 0 : Math.min(1, btnPop * 2.5),
              padding: "10px 30px",
              borderRadius: 999,
              backgroundColor: "rgba(29,29,31,0.88)",
              border: `4px solid ${highlight}`,
              color: offWhite,
              fontFamily: CAPTION_FONT,
              fontWeight: 800,
              fontSize: 30,
              letterSpacing: "0.06em",
            }}
          >
            MORE STORIES NEXT
          </div>
        </div>
      </>
    );
  }

  return (
    <Content>
      <Pop at={at}>
        <Card style={{ width: 860, minHeight: 300 }}>
          <FitText text={rawText} width={760} max={100} min={52} lines={3} />
        </Card>
      </Pop>
      <Pop at={at + 6}>
        <div style={{ scale: String(pulse), backgroundColor: accentBtn, color: offWhite, fontFamily: CAPTION_FONT, fontWeight: 900, fontSize: 72, padding: "22px 70px", borderRadius: 999, border: `8px solid ${INK}`, boxShadow: `0 10px 0 ${INK}` }}>
          + FOLLOW
        </div>
      </Pop>
    </Content>
  );
};
