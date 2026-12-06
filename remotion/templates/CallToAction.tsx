import React from "react";
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { DEFAULT_STYLE_BIBLE } from "../lib/styleBible";
import { followLabel, resolveOutroStyle } from "../lib/outro";
import { CAPTION_FONT, layoutOf } from "../theme";
import type { Region } from "../../src/render/types.js";
import { abs, Card, Content, FitText, frameOf, hasVisual, INK, Pop, str, type TemplateProps } from "./common";
import { ctaTextRegion } from "./boxes";

export type Colors = { offWhite: string; highlight: string; strokeCol: string; accentBtn: string };
/** The frame the outro lays out in: its template boxes, whether it is 16:9, and the text scale. */
type Frame = { b: Record<string, Region>; wide: boolean; s: number };

/** Light top/bottom framing scrim so closing text stays readable over any scene. */
const Scrim: React.FC<{ strength?: number }> = ({ strength = 1 }) => (
  <div
    style={{
      position: "absolute",
      inset: 0,
      pointerEvents: "none",
      background: `linear-gradient(180deg, rgba(15,18,28,${0.42 * strength}) 0%, rgba(15,18,28,${0.1 * strength}) 30%, rgba(15,18,28,${0.06 * strength}) 58%, rgba(15,18,28,${0.62 * strength}) 100%)`,
    }}
  />
);

/** Even dim over the scene so a branded outro reads as its own end card. */
const Dim: React.FC<{ at: number }> = ({ at }) => {
  const frame = useCurrentFrame();
  return <div style={{ position: "absolute", inset: 0, pointerEvents: "none", backgroundColor: "rgba(15,18,28,0.72)", opacity: Math.min(1, Math.max(0, (frame - at + 4) / 6)) }} />;
};

/** The "+ <label>" follow button with pop-in, pulse, expanding ring and sheen sweep. */
export const FollowPill: React.FC<{ label: string; at: number; scale?: number; c: Colors }> = ({ label, at, scale = 1, c }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const btnPop = spring({ frame: Math.max(0, frame - (at + 4)), fps, config: { damping: 13, stiffness: 340, mass: 0.6 } });
  const pulse = 1 + 0.045 * Math.sin((frame - at) / 5);
  const sheenX = interpolate((frame - at) % 36, [0, 20, 36], [-260, 560, 560], { extrapolateRight: "clamp" });
  const ringP = ((frame - at) % 24) / 24;
  const ringOpacity = frame < at + 5 ? 0 : (1 - ringP) * 0.55;
  return (
    <div
      style={{
        position: "relative",
        opacity: frame < at + 4 ? 0 : Math.min(1, btnPop * 3),
        transform: `scale(${((0.78 + 0.22 * btnPop) * pulse * scale).toFixed(4)})`,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: -10,
          borderRadius: 999,
          border: `6px solid ${c.highlight}`,
          opacity: ringOpacity,
          transform: `scale(${(1 + ringP * 0.28).toFixed(3)})`,
        }}
      />
      <div
        style={{
          position: "relative",
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          gap: 22,
          padding: "20px 58px 20px 26px",
          borderRadius: 999,
          background: `linear-gradient(135deg, ${c.accentBtn} 0%, #E04736 100%)`,
          color: c.offWhite,
          fontFamily: CAPTION_FONT,
          fontWeight: 900,
          fontSize: 58,
          letterSpacing: "0.03em",
          border: `7px solid ${INK}`,
          boxShadow: `0 12px 0 ${INK}, 0 20px 36px rgba(0,0,0,0.45)`,
        }}
      >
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
            backgroundColor: c.highlight,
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
        <span>{label}</span>
      </div>
    </div>
  );
};

/** Outlined bold text used for the channel name and tagline. */
const OutlinedText: React.FC<{ text: string; size: number; c: Colors; opacity: number; scale?: number }> = ({ text, size, c, opacity, scale = 1 }) => (
  <div
    style={{
      opacity,
      transform: `scale(${scale.toFixed(4)})`,
      fontFamily: CAPTION_FONT,
      fontWeight: 900,
      fontSize: size,
      letterSpacing: "0.02em",
      color: c.offWhite,
      WebkitTextStroke: `${Math.round(size / 6)}px ${c.strokeCol}`,
      paintOrder: "stroke fill",
      filter: "drop-shadow(0 8px 16px rgba(0,0,0,0.55))",
      textAlign: "center",
      maxWidth: 900,
    }}
  >
    {text}
  </div>
);

/** The channel logo under the follow pill: half the width of its column, fully opaque once it pops in. */
const ChannelLogo: React.FC<{ src: string; visible: boolean; scale: number }> = ({ src, visible, scale }) => (
  <Img
    src={staticFile(src)}
    style={{ width: "50%", height: "auto", opacity: visible ? 1 : 0, transform: `scale(${scale.toFixed(4)})`, objectFit: "contain" }}
  />
);

/** "logo" style: the channel logo bursts in at center, then the name, tagline and a smaller follow pill. */
const LogoOutro: React.FC<TemplateProps & { at: number; label: string; c: Colors; f: Frame }> = ({ plan, at, label, c, f }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const logoPop = spring({ frame: Math.max(0, frame - at), fps, config: { damping: 11, stiffness: 260, mass: 0.7 } });
  const burst = Math.min(1, Math.max(0, (frame - at) / 14));
  const textIn = (d: number) => Math.min(1, Math.max(0, (frame - (at + d)) / 6));
  const text = (
    <>
      {plan.channelName && <OutlinedText text={plan.channelName} size={66} c={c} opacity={textIn(8)} scale={0.92 + 0.08 * textIn(8)} />}
      {plan.outro?.tagline && <OutlinedText text={plan.outro.tagline} size={40} c={c} opacity={textIn(13)} />}
      <div style={{ marginTop: 18 }}>
        <FollowPill label={label} at={at + 14} scale={0.82} c={c} />
      </div>
    </>
  );
  // 16:9: logo on the left, name / tagline / pill in a column on its right, centred in the content box.
  const box: React.CSSProperties = f.wide
    ? { ...abs(f.b.content!), display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 70 * f.s, pointerEvents: "none" }
    : { position: "absolute", top: 300, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 26, pointerEvents: "none" };
  return (
    <>
      <Dim at={at} />
      <div style={box}>
        <div style={{ position: "relative", width: 460, height: 460 }}>
          <div
            style={{
              position: "absolute",
              inset: -30,
              borderRadius: 72,
              border: `10px solid ${c.highlight}`,
              opacity: (1 - burst) * 0.8,
              transform: `scale(${(0.8 + burst * 0.6).toFixed(3)})`,
            }}
          />
          <div
            style={{
              width: 460,
              height: 460,
              boxSizing: "border-box",
              padding: 44,
              borderRadius: 56,
              background: c.offWhite,
              border: `8px solid ${INK}`,
              boxShadow: `0 14px 0 ${INK}, 0 24px 40px rgba(0,0,0,0.5)`,
              opacity: Math.min(1, logoPop * 2),
              transform: `scale(${(0.4 + 0.6 * logoPop).toFixed(4)}) rotate(${((1 - logoPop) * -8).toFixed(2)}deg)`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Img src={staticFile(plan.channelLogo!)} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
          </div>
        </div>
        {f.wide ? <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 26 }}>{text}</div> : text}
      </div>
    </>
  );
};

/** Cinematic closing scene (9:16, or rearranged for 16:9) styled from the channel's style_bible.yaml (channels/<id>/); layout from channel.json `outro.style`. */
export const CallToAction: React.FC<TemplateProps> = ({ scene, plan }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const bible = plan.styleBible ?? DEFAULT_STYLE_BIBLE;
  const at = scene.revealFrames[0] ?? 3;
  const rawText = str(scene.templateProps.text, "Follow for more.").replace(/\.$/, "");
  const showLine = plan.outro?.showLine !== false;
  const label = followLabel(plan).toUpperCase();
  const c: Colors = {
    offWhite: bible.character.palette.off_white,
    highlight: bible.captions.highlight_color,
    strokeCol: bible.captions.stroke_color,
    accentBtn: bible.character.palette.accent,
  };
  const { boxes, wide, s } = frameOf(scene, plan);
  const f: Frame = { b: boxes, wide, s };
  const style = resolveOutroStyle(plan);
  if (style === "logo") return <LogoOutro scene={scene} plan={plan} at={at} label={label} c={c} f={f} />;

  if (hasVisual(scene)) {
    const btnPop = spring({ frame: Math.max(0, frame - (at + 4)), fps, config: { damping: 13, stiffness: 340, mass: 0.6 } });
    return (
      <>
        <Scrim />
        {/* The spoken outro line as a headline (captions are off in the outro), 9:16 in the y 220..500 band */}
        {!wide && showLine && (
          <div style={{ position: "absolute", top: 240, left: 60, right: 60, display: "flex", justifyContent: "center", pointerEvents: "none" }}>
            <OutlinedText text={rawText} size={68} c={c} opacity={Math.min(1, Math.max(0, (frame - at) / 5))} />
          </div>
        )}
        {/* Animated + FOLLOW CTA pill with the channel logo below it, centered horizontally and vertically */}
        <div style={{ ...(wide ? abs(ctaTextRegion(layoutOf(plan), scene.characters.length > 0)) : { position: "absolute", top: 0, bottom: 0, left: 0, right: 0 }), display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 22, pointerEvents: "none" }}>
          {wide && showLine && <OutlinedText text={rawText} size={56} c={c} opacity={Math.min(1, Math.max(0, (frame - at) / 5))} />}
          <FollowPill label={label} at={at} c={c} />
          {!plan.hideOutroLogo && (plan.channelLogo ? (
            <ChannelLogo src={plan.channelLogo} visible={frame >= at + 7} scale={0.9 + 0.1 * btnPop} />
          ) : (
            plan.channelName && <OutlinedText text={plan.channelName} size={52} c={c} opacity={frame < at + 7 ? 0 : Math.min(1, btnPop * 2.5)} scale={0.9 + 0.1 * btnPop} />
          ))}
        </div>
      </>
    );
  }

  const pulse = 1 + 0.045 * Math.sin((frame - at) / 5);
  return (
    <Content region={wide ? ctaTextRegion(layoutOf(plan), scene.characters.length > 0) : boxes.content}>
        {showLine && (
          <Pop at={at}>
            <Card style={{ width: 860, minHeight: 300 }}>
              <FitText text={rawText} width={760} max={100} min={52} lines={3} />
            </Card>
          </Pop>
        )}
      <Pop at={at + 6}>
        <div style={{ scale: String(pulse), backgroundColor: c.accentBtn, color: c.offWhite, fontFamily: CAPTION_FONT, fontWeight: 900, fontSize: 72, padding: "22px 70px", borderRadius: 999, border: `8px solid ${INK}`, boxShadow: `0 10px 0 ${INK}` }}>
          + {label}
        </div>
      </Pop>
    </Content>
  );
};
