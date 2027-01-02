import React from "react";
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { DEFAULT_STYLE_BIBLE } from "../lib/styleBible";
import {
  followLabel,
  outroBackdropOpacity,
  outroTapState,
  outroVfxParticles,
  resolveOutroStyle,
  type OutroTapState,
} from "../lib/outro";
import { CAPTION_FONT, layoutOf } from "../theme";
import type { Region } from "../../src/render/types.js";
import { abs, Card, Content, FitText, frameOf, hasVisual, INK, Pop, str, type TemplateProps } from "./common";
import { ctaTextRegion } from "./boxes";

export type Colors = { offWhite: string; highlight: string; strokeCol: string; accentBtn: string };
/** The frame the outro lays out in: its template boxes, whether it is 16:9, and the text scale. */
type Frame = { b: Record<string, Region>; wide: boolean; s: number };

/** Convert a 6-digit hex color to `rgba(r, g, b, a)` for radial glow gradients. */
function hexAlpha(hex: string, alpha: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return `rgba(255,220,130,${alpha})`;
  const n = parseInt(m[1]!, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/**
 * Smooth dark opacity backdrop (~72% peak dim) with deep edge vignette and warm radial spotlight
 * so the closing CTA and channel logo pop cleanly over any 3D or 2D background.
 */
export const OutroBackdrop: React.FC<{ at: number; c: Colors }> = ({ at, c }) => {
  const frame = useCurrentFrame();
  const dimAlpha = outroBackdropOpacity(frame, at);
  const norm = Math.min(1, dimAlpha / 0.72);
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {/* Smooth dark opacity wash */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundColor: `rgba(10, 14, 24, ${dimAlpha.toFixed(3)})`,
        }}
      />
      {/* Deep edge vignette framing the centerpiece */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: norm,
          background: "radial-gradient(ellipse at 50% 48%, rgba(10,14,24,0) 30%, rgba(5,8,16,0.52) 100%)",
        }}
      />
      {/* Soft warm spotlight behind the CTA and channel logo */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: norm,
          background: `radial-gradient(circle at 50% 48%, ${hexAlpha(c.highlight, 0.22)} 0%, ${hexAlpha(c.accentBtn, 0.14)} 30%, rgba(10,14,24,0) 64%)`,
        }}
      />
    </div>
  );
};

/**
 * Deterministic festive kinetic VFX behind and around the CTA:
 * subtle rotating radial light rays, twinkling 4-point sparkles, and drifting bokeh/confetti motes.
 */
export const OutroVfxLayer: React.FC<{ at: number; wide: boolean; c: Colors; calm?: boolean }> = ({ at, wide, c, calm = false }) => {
  const frame = useCurrentFrame();
  const vfx = outroVfxParticles(frame, at, wide, calm);
  const raySize = wide ? 1500 : 1400;

  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" }}>
      {/* Subtle rotating radial light rays */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "48%",
          width: raySize,
          height: raySize,
          marginLeft: -raySize / 2,
          marginTop: -raySize / 2,
          opacity: vfx.rayOpacity,
          transform: `rotate(${vfx.rayAngleDeg.toFixed(2)}deg)`,
          WebkitMaskImage: "radial-gradient(circle, rgba(0,0,0,1) 0%, rgba(0,0,0,0.6) 42%, rgba(0,0,0,0) 70%)",
          maskImage: "radial-gradient(circle, rgba(0,0,0,1) 0%, rgba(0,0,0,0.6) 42%, rgba(0,0,0,0) 70%)",
        }}
      >
        <svg viewBox="-100 -100 200 200" width="100%" height="100%">
          {Array.from({ length: 12 }, (_, idx) => {
            const a0 = (idx / 12) * Math.PI * 2;
            const a1 = a0 + Math.PI / 18;
            const x0 = Math.cos(a0) * 100;
            const y0 = Math.sin(a0) * 100;
            const x1 = Math.cos(a1) * 100;
            const y1 = Math.sin(a1) * 100;
            return <polygon key={idx} points={`0,0 ${x0.toFixed(2)},${y0.toFixed(2)} ${x1.toFixed(2)},${y1.toFixed(2)}`} fill={idx % 2 === 0 ? c.highlight : c.offWhite} />;
          })}
        </svg>
      </div>

      {/* Drifting bokeh & confetti motes */}
      {vfx.motes.map((m, idx) => {
        const fill = m.tone === "highlight" ? c.highlight : m.tone === "accent" ? c.accentBtn : c.offWhite;
        return (
          <div
            key={`m-${idx}`}
            style={{
              position: "absolute",
              left: `${m.xPct.toFixed(2)}%`,
              top: `${m.yPct.toFixed(2)}%`,
              width: m.shape === "pill" ? m.sizePx * 1.7 : m.sizePx,
              height: m.shape === "pill" ? m.sizePx * 0.68 : m.sizePx,
              borderRadius: 999,
              backgroundColor: fill,
              opacity: m.opacity,
              transform: `translate(-50%, -50%) rotate(${m.rotDeg.toFixed(1)}deg)`,
              boxShadow: `0 0 ${Math.round(m.sizePx * 0.9)}px ${hexAlpha(fill, 0.55)}`,
            }}
          />
        );
      })}

      {/* Twinkling 4-point SVG sparkles */}
      {vfx.sparkles.map((sp, idx) => {
        const fill = sp.tone === "highlight" ? c.highlight : c.offWhite;
        return (
          <svg
            key={`s-${idx}`}
            viewBox="-24 -24 48 48"
            width={sp.sizePx}
            height={sp.sizePx}
            style={{
              position: "absolute",
              left: `${sp.xPct.toFixed(2)}%`,
              top: `${sp.yPct.toFixed(2)}%`,
              opacity: sp.opacity,
              transform: `translate(-50%, -50%) scale(${sp.scale.toFixed(3)}) rotate(${sp.rotDeg.toFixed(1)}deg)`,
              filter: `drop-shadow(0 0 8px ${hexAlpha(fill, 0.7)})`,
            }}
          >
            <path d="M 0 -22 Q 3 -3 22 0 Q 3 3 0 22 Q -3 3 -22 0 Q -3 -3 0 -22 Z" fill={fill} />
          </svg>
        );
      })}
    </div>
  );
};

/** Illustrated vector cursor hand that glides onto the Follow pill and taps it. */
const PointerTap: React.FC<{ tap: OutroTapState; c: Colors }> = ({ tap, c }) => {
  if (!tap.pointerVisible || tap.pointerOpacity <= 0.01) return null;
  return (
    <div
      style={{
        position: "absolute",
        right: -14,
        bottom: -44,
        opacity: tap.pointerOpacity,
        transform: `translate(${tap.pointerX.toFixed(1)}px, ${tap.pointerY.toFixed(1)}px) scale(${tap.pointerScale.toFixed(3)}) rotate(${tap.pointerRotDeg.toFixed(1)}deg)`,
        transformOrigin: "26% 18%",
        filter: "drop-shadow(0 10px 14px rgba(0,0,0,0.48))",
        pointerEvents: "none",
        zIndex: 6,
      }}
    >
      <svg width="78" height="86" viewBox="0 0 78 86" fill="none">
        {/* Tap impact sparkle lines right around fingertip */}
        {tap.burstOpacity > 0.05 && (
          <g opacity={tap.burstOpacity} stroke={c.highlight} strokeWidth="4.5" strokeLinecap="round">
            <line x1="22" y1="2" x2="18" y2="-8" />
            <line x1="8" y1="10" x2="-2" y2="5" />
            <line x1="36" y1="8" x2="45" y2="1" />
          </g>
        )}
        {/* Stylized bold-ink pointing hand */}
        <path
          d="M24 10 C24 5.5 31 5.5 31 10 L31 35 L35 33 C39 31.5 43 34 43 38 L47 36.5 C51 35 55 37.5 55 41.5 L58.5 40.5 C62 39.5 65 42 65 46 L65 56 C65 69 54 78 41 78 L34 78 C24 78 18 71 14 61 L7.5 47 C5.5 42.8 8.5 38.5 12.8 39.5 C15.8 40.2 18.2 42.5 20.5 46 L24 50 Z"
          fill={c.offWhite}
          stroke={INK}
          strokeWidth="5.5"
          strokeLinejoin="round"
        />
        <line x1="34" y1="49" x2="34" y2="63" stroke={INK} strokeWidth="3.5" strokeLinecap="round" opacity="0.32" />
        <line x1="44" y1="50" x2="44" y2="63" stroke={INK} strokeWidth="3.5" strokeLinecap="round" opacity="0.32" />
        <line x1="54" y1="52" x2="54" y2="62" stroke={INK} strokeWidth="3.5" strokeLinecap="round" opacity="0.32" />
      </svg>
    </div>
  );
};

/** Illustrated Like / Share / Bell micro-badges with staggered spring pop-in and celebratory bell ring. */
const SocialActionRow: React.FC<{ at: number; scale?: number; c: Colors }> = ({ at, scale = 1, c }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tap = outroTapState(frame, at);

  const items = [
    {
      key: "like",
      delay: 7,
      bg: c.highlight,
      fg: INK,
      icon: (
        <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
          <path
            d="M11 14.5 L15.8 5.8 C16.6 4.4 18.8 4.8 19.1 6.4 L19.6 11.5 L25.5 11.5 C27.4 11.5 28.7 13.3 28.2 15.1 L26.2 23.4 C25.8 25 24.4 26 22.8 26 L11 26 Z"
            fill={c.offWhite}
            stroke={INK}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <rect x="4" y="13.5" width="7" height="12.5" rx="2" fill={c.accentBtn} stroke={INK} strokeWidth="2.8" />
        </svg>
      ),
    },
    {
      key: "share",
      delay: 11,
      bg: c.offWhite,
      fg: INK,
      icon: (
        <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
          <path
            d="M17.5 6.5 L28 15.5 L17.5 24.5 L17.5 19 C11.2 19 7.2 21.3 4.5 26 C5.2 18.2 9.4 12.2 17.5 12 Z"
            fill={c.accentBtn}
            stroke={INK}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
        </svg>
      ),
    },
    {
      key: "bell",
      delay: 15,
      bg: c.accentBtn,
      fg: c.offWhite,
      rotDeg: tap.bellWobbleDeg,
      icon: (
        <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
          <path
            d="M16 5 C11 5 8.5 8.8 8.5 13.5 L8.5 19.5 L5.5 22.8 L26.5 22.8 L23.5 19.5 L23.5 13.5 C23.5 8.8 21 5 16 5 Z"
            fill={c.highlight}
            stroke={INK}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path d="M13 23.5 C13.5 26 14.6 27.2 16 27.2 C17.4 27.2 18.5 26 19 23.5" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      ),
    },
  ];

  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 20 * scale, pointerEvents: "none" }}>
      {items.map((item, idx) => {
        const pop = spring({ frame: Math.max(0, frame - (at + item.delay)), fps, config: { damping: 12, stiffness: 320, mass: 0.6 } });
        const floatY = Math.sin((frame - at) * 0.14 + idx * 1.4) * 3.5;
        const badgeSize = Math.round(64 * scale);
        return (
          <div
            key={item.key}
            style={{
              width: badgeSize,
              height: badgeSize,
              borderRadius: 999,
              backgroundColor: item.bg,
              border: `${Math.max(4, Math.round(5 * scale))}px solid ${INK}`,
              boxShadow: `0 ${Math.round(7 * scale)}px 0 ${INK}, 0 12px 24px rgba(0,0,0,0.45)`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              opacity: frame < at + item.delay ? 0 : Math.min(1, pop * 3),
              transform: `translateY(${floatY.toFixed(1)}px) scale(${(0.5 + 0.5 * pop).toFixed(3)}) rotate(${(item.rotDeg ?? 0).toFixed(1)}deg)`,
            }}
          >
            <div style={{ transform: `scale(${scale.toFixed(3)})`, display: "flex" }}>{item.icon}</div>
          </div>
        );
      })}
    </div>
  );
};

/** The upgraded 3D-gloss "+ <label>" follow button with animated pointer tap, press squash, dual shockwave burst, and sheen sweep. */
export const FollowPill: React.FC<{ label: string; at: number; scale?: number; c: Colors }> = ({ label, at, scale = 1, c }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const btnPop = spring({ frame: Math.max(0, frame - (at + 4)), fps, config: { damping: 13, stiffness: 340, mass: 0.6 } });
  const tap = outroTapState(frame, at);
  const pulse = 1 + 0.032 * Math.sin((frame - at) / 5.5);
  const sheenX = interpolate((frame - at) % 34, [0, 18, 34], [-260, 620, 620], { extrapolateRight: "clamp" });
  const ringP = ((frame - at) % 24) / 24;
  const ringOpacity = frame < at + 5 ? 0 : (1 - ringP) * 0.48;
  const isPressed = tap.pillScale < 0.985;
  const shadowDrop = isPressed ? 5 : 12;

  return (
    <div
      style={{
        position: "relative",
        opacity: frame < at + 4 ? 0 : Math.min(1, btnPop * 3),
        transform: `scale(${((0.76 + 0.24 * btnPop) * pulse * tap.pillScale * scale).toFixed(4)}) translateY(${isPressed ? 6 : 0}px)`,
      }}
    >
      {/* Ambient pulsing halo ring */}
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
      {/* Dual tap-burst shockwave rings */}
      {tap.burstOpacity > 0.01 && (
        <>
          <div
            style={{
              position: "absolute",
              inset: -12,
              borderRadius: 999,
              border: `7px solid ${c.highlight}`,
              opacity: tap.burstOpacity,
              transform: `scale(${(1 + tap.burstProgress * 0.44).toFixed(3)})`,
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: -6,
              borderRadius: 999,
              border: `4px solid ${c.offWhite}`,
              opacity: tap.burstOpacity * 0.8,
              transform: `scale(${(1 + tap.burstProgress * 0.62).toFixed(3)})`,
            }}
          />
        </>
      )}
      <div
        style={{
          position: "relative",
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          gap: 22,
          padding: "20px 60px 20px 24px",
          borderRadius: 999,
          background: `linear-gradient(180deg, ${c.accentBtn} 0%, #D93E2E 100%)`,
          color: c.offWhite,
          fontFamily: CAPTION_FONT,
          fontWeight: 900,
          fontSize: 58,
          letterSpacing: "0.03em",
          border: `7px solid ${INK}`,
          boxShadow: `0 ${shadowDrop}px 0 ${INK}, 0 22px 42px rgba(0,0,0,0.58), 0 0 36px ${hexAlpha(c.accentBtn, 0.45)}`,
        }}
      >
        {/* Top 3D specular gloss highlight */}
        <div
          style={{
            position: "absolute",
            top: 5,
            left: 26,
            right: 26,
            height: 22,
            borderRadius: 999,
            background: "linear-gradient(180deg, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0) 100%)",
            pointerEvents: "none",
          }}
        />
        {/* Animated diagonal light sheen */}
        <div
          style={{
            position: "absolute",
            top: -40,
            left: sheenX,
            width: 96,
            height: 230,
            background: "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(247,244,236,0.44) 50%, rgba(255,255,255,0) 100%)",
            transform: "rotate(22deg)",
          }}
        />
        {/* Crisp illustrated + / checkmark badge */}
        <span
          style={{
            position: "relative",
            width: 70,
            height: 70,
            borderRadius: 999,
            backgroundColor: c.highlight,
            color: INK,
            border: `5px solid ${INK}`,
            boxShadow: "inset 0 4px 0 rgba(255,255,255,0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {tap.tapped ? (
            <svg width="38" height="38" viewBox="0 0 38 38" fill="none">
              <path d="M8 20 L15.5 27.5 L30.5 11.5" stroke={INK} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : (
            <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
              <line x1="18" y1="6" x2="18" y2="30" stroke={INK} strokeWidth="6" strokeLinecap="round" />
              <line x1="6" y1="18" x2="30" y2="18" stroke={INK} strokeWidth="6" strokeLinecap="round" />
            </svg>
          )}
        </span>
        <span style={{ position: "relative", textShadow: "0 4px 0 rgba(0,0,0,0.3)" }}>{label}</span>
      </div>
      <PointerTap tap={tap} c={c} />
    </div>
  );
};

/** Outlined bold text used for the channel name and tagline. */
export const OutlinedText: React.FC<{ text: string; size: number; c: Colors; opacity: number; scale?: number }> = ({ text, size, c, opacity, scale = 1 }) => (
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
      filter: "drop-shadow(0 8px 18px rgba(0,0,0,0.65))",
      textAlign: "center",
      maxWidth: 900,
    }}
  >
    {text}
  </div>
);

/** The channel logo under the follow pill: framed with a luminous radial halo so it pops cleanly over dark backdrops. */
const ChannelLogo: React.FC<{ src: string; visible: boolean; scale: number; c: Colors }> = ({ src, visible, scale, c }) => (
  <div
    style={{
      position: "relative",
      width: "52%",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      opacity: visible ? 1 : 0,
      transform: `scale(${scale.toFixed(4)})`,
    }}
  >
    {/* Soft radial spotlight halo behind the logo */}
    <div
      style={{
        position: "absolute",
        inset: "-22% -16%",
        borderRadius: 999,
        background: `radial-gradient(circle, ${hexAlpha(c.offWhite, 0.24)} 0%, ${hexAlpha(c.highlight, 0.16)} 38%, rgba(0,0,0,0) 72%)`,
        pointerEvents: "none",
      }}
    />
    <Img
      src={staticFile(src)}
      style={{
        position: "relative",
        width: "100%",
        height: "auto",
        objectFit: "contain",
        filter: `drop-shadow(0 10px 22px rgba(0,0,0,0.65)) drop-shadow(0 0 14px ${hexAlpha(c.offWhite, 0.25)})`,
      }}
    />
  </div>
);

/** "logo" style: the channel logo bursts in at center over the dark spotlight backdrop, then name, tagline, badges and follow pill. */
const LogoOutro: React.FC<TemplateProps & { at: number; label: string; c: Colors; f: Frame }> = ({ scene, plan, at, label, c, f }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const logoPop = spring({ frame: Math.max(0, frame - at), fps, config: { damping: 11, stiffness: 260, mass: 0.7 } });
  const burst = Math.min(1, Math.max(0, (frame - at) / 14));
  const textIn = (d: number) => Math.min(1, Math.max(0, (frame - (at + d)) / 6));
  const text = (
    <>
      {plan.channelName && <OutlinedText text={plan.channelName} size={66} c={c} opacity={textIn(8)} scale={0.92 + 0.08 * textIn(8)} />}
      {plan.outro?.tagline && <OutlinedText text={plan.outro.tagline} size={40} c={c} opacity={textIn(13)} />}
      <div style={{ marginTop: 10 }}>
        <SocialActionRow at={at + 4} scale={0.88} c={c} />
      </div>
      <div style={{ marginTop: 14 }}>
        <FollowPill label={label} at={at + 10} scale={0.84} c={c} />
      </div>
    </>
  );
  // 16:9: logo on the left, name / tagline / badges / pill in a column on its right, centred in the content box.
  const box: React.CSSProperties = f.wide
    ? { ...abs(f.b.content!), display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 70 * f.s, pointerEvents: "none" }
    : { position: "absolute", top: 260, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 22, pointerEvents: "none" };
  return (
    <>
      <OutroBackdrop at={at} c={c} />
      <OutroVfxLayer at={at} wide={f.wide} c={c} calm={scene.templateProps.calm === true} />
      <div style={box}>
        <div style={{ position: "relative", width: 460, height: 460 }}>
          {/* Luminous aura behind logo card */}
          <div
            style={{
              position: "absolute",
              inset: -56,
              borderRadius: 999,
              background: `radial-gradient(circle, ${hexAlpha(c.highlight, 0.32)} 0%, ${hexAlpha(c.accentBtn, 0.14)} 45%, rgba(0,0,0,0) 74%)`,
              opacity: Math.min(1, logoPop * 1.5),
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: -30,
              borderRadius: 72,
              border: `10px solid ${c.highlight}`,
              opacity: (1 - burst) * 0.85,
              transform: `scale(${(0.8 + burst * 0.6).toFixed(3)})`,
            }}
          />
          <div
            style={{
              position: "relative",
              width: 460,
              height: 460,
              boxSizing: "border-box",
              padding: 44,
              borderRadius: 56,
              background: c.offWhite,
              border: `8px solid ${INK}`,
              boxShadow: `0 14px 0 ${INK}, 0 28px 48px rgba(0,0,0,0.6)`,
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
        {f.wide ? <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>{text}</div> : text}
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
    const logoPop = spring({ frame: Math.max(0, frame - (at + 7)), fps, config: { damping: 12, stiffness: 300, mass: 0.65 } });
    return (
      <>
        <OutroBackdrop at={at} c={c} />
        <OutroVfxLayer at={at} wide={wide} c={c} calm={scene.templateProps.calm === true} />
        {/* The spoken outro line as a headline (captions are off in the outro), 9:16 in the y 220..500 band */}
        {!wide && showLine && (
          <div style={{ position: "absolute", top: 230, left: 60, right: 60, display: "flex", justifyContent: "center", pointerEvents: "none" }}>
            <OutlinedText text={rawText} size={68} c={c} opacity={Math.min(1, Math.max(0, (frame - at) / 5))} />
          </div>
        )}
        {/* Illustrated SocialActionRow + upgraded 3D-gloss FollowPill + glowing ChannelLogo, centered */}
        <div
          style={{
            ...(wide ? abs(ctaTextRegion(layoutOf(plan), scene.characters.length > 0)) : { position: "absolute", top: 0, bottom: 0, left: 0, right: 0 }),
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: wide ? 24 : 30,
            pointerEvents: "none",
          }}
        >
          {wide && showLine && <OutlinedText text={rawText} size={56} c={c} opacity={Math.min(1, Math.max(0, (frame - at) / 5))} />}
          <SocialActionRow at={at} scale={wide ? 0.92 : 1.0} c={c} />
          <FollowPill label={label} at={at} scale={wide ? 0.95 : 1.0} c={c} />
          {!plan.hideOutroLogo && (plan.channelLogo ? (
            <ChannelLogo src={plan.channelLogo} visible={frame >= at + 7} scale={0.86 + 0.14 * logoPop} c={c} />
          ) : (
            plan.channelName && <OutlinedText text={plan.channelName} size={52} c={c} opacity={frame < at + 7 ? 0 : Math.min(1, logoPop * 2.5)} scale={0.9 + 0.1 * logoPop} />
          ))}
        </div>
      </>
    );
  }

  return (
    <>
      <OutroBackdrop at={at} c={c} />
      <OutroVfxLayer at={at} wide={wide} c={c} calm={scene.templateProps.calm === true} />
      <Content region={wide ? ctaTextRegion(layoutOf(plan), scene.characters.length > 0) : boxes.content}>
        {showLine && (
          <Pop at={at}>
            <Card style={{ width: 860, minHeight: 280 }}>
              <FitText text={rawText} width={760} max={96} min={52} lines={3} />
            </Card>
          </Pop>
        )}
        <SocialActionRow at={at} scale={0.95} c={c} />
        <FollowPill label={label} at={at + 2} c={c} />
      </Content>
    </>
  );
};
