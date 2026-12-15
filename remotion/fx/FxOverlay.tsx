import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { easeOut } from "../lib/easing";
import { closure, crackEdges, heartbeatPulse, inkBlotPoints, tearBands } from "../lib/transitions";

export type FxName =
  | "smoke_puff"
  | "dust_cloud"
  | "speed_lines"
  | "impact_stars"
  | "bonk"
  | "sparkle"
  | "sweat"
  | "heart_pop"
  | "explosion"
  | "splash"
  | "smear_frame"
  | "impact_flash"
  | "lightning"
  | "sparks"
  | "comic_burst";

export type TransitionName =
  | "quick_dissolve"
  | "camera_carry"
  | "match_cut"
  | "match_dissolve"
  | "speed_zoom"
  | "character_wipe"
  | "zoom_through"
  | "micro_dive"
  | "shape_morph"
  | "iris"
  | "dissolve"
  | "fade"
  | "smash_cut"
  | "whip_pan"
  | "whip_swoop"
  | "sky_vault"
  | "object_wipe"
  | "light_leak"
  | "luma_fade"
  | "cut_on_action"
  | "slide_left"
  | "slide_right"
  | "slide_up"
  | "slide_down"
  | "memory_fade"
  | "color_drain"
  | "eyelid_close"
  | "shadow_creep"
  | "dawn_rise"
  | "heartbeat"
  | "ink_bleed"
  | "fracture"
  | "time_sweep"
  | "glitch_tear";

const INK = "#1D1D1F";

/** Pure helper used by QA validator to enforce accessibility max_flashes_per_second (<= 3). */
export function maxFlashesInAnySecond(flashFrames: number[], fps: number): number {
  if (flashFrames.length === 0) return 0;
  const sorted = [...flashFrames].sort((a, b) => a - b);
  let maxCount = 0;
  let left = 0;
  for (let right = 0; right < sorted.length; right++) {
    while (sorted[right]! - sorted[left]! >= fps) left++;
    maxCount = Math.max(maxCount, right - left + 1);
  }
  return maxCount;
}

/** Frame size in px (the plan's width/height). */
type FrameSize = { width: number; height: number };

/** Reusable 6–12 frame lightweight vector FX overlay (CPU-friendly). */
export const FxOverlay: React.FC<FrameSize & {
  name: FxName;
  startFrame?: number;
  durationFrames?: number;
  x?: number;
  y?: number;
}> = ({ name, width, height, startFrame = 0, durationFrames = 10, x = width / 2, y = 860 }) => {
  const frame = useCurrentFrame();
  const f = frame - startFrame;
  if (f < 0 || f >= durationFrames) return null;
  const p = f / Math.max(1, durationFrames - 1);
  const e = easeOut(p);
  const fade = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;

  if (name === "impact_flash") {
    return <AbsoluteFill style={{ backgroundColor: "#F7F4EC", opacity: (1 - p) * 0.55, pointerEvents: "none" }} />;
  }

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity: fade }}
    >
      <g transform={`translate(${x}, ${y})`}>
        {(name === "smoke_puff" || name === "dust_cloud") && (
          <g fill={name === "smoke_puff" ? "#E8E3D9" : "#D4BC96"} stroke={INK} strokeWidth={5}>
            <circle cx={-30 - e * 45} cy={-e * 30} r={28 + e * 24} />
            <circle cx={28 + e * 45} cy={-e * 22} r={24 + e * 22} />
            <circle cx={0} cy={-16 - e * 38} r={32 + e * 26} />
          </g>
        )}
        {name === "speed_lines" && (
          <g stroke={INK} strokeWidth={5.5} strokeLinecap="round" opacity={0.45}>
            {Array.from({ length: 20 }, (_, i) => {
              const step = Math.floor((f * 24) / 30);
              const ang = (((i * 18 + step * 7) % 360) * Math.PI) / 180;
              const r1 = 250 + ((i * 29 + step * 19) % 120);
              const r2 = 620;
              return <line key={i} x1={Math.cos(ang) * r1} y1={Math.sin(ang) * r1} x2={Math.cos(ang) * r2} y2={Math.sin(ang) * r2} />;
            })}
          </g>
        )}
        {name === "comic_burst" && (
          <g strokeLinecap="round">
            {Array.from({ length: 12 }, (_, i) => {
              const ang = (i / 12) * Math.PI * 2 + 0.15;
              const r0 = 42 + e * 64;
              const r1 = 84 + e * 110 + (i % 2) * 26;
              return (
                <g key={i}>
                  <line
                    x1={Math.cos(ang) * r0}
                    y1={Math.sin(ang) * r0}
                    x2={Math.cos(ang) * r1}
                    y2={Math.sin(ang) * r1}
                    stroke={INK}
                    strokeWidth={11 * (1 - p * 0.45)}
                  />
                  <line
                    x1={Math.cos(ang) * r0}
                    y1={Math.sin(ang) * r0}
                    x2={Math.cos(ang) * r1}
                    y2={Math.sin(ang) * r1}
                    stroke="#FFD54F"
                    strokeWidth={6 * (1 - p * 0.45)}
                  />
                </g>
              );
            })}
          </g>
        )}
        {(name === "impact_stars" || name === "sparkle") && (
          <g fill="#FFE14D" stroke={INK} strokeWidth={4}>
            {[0, 1, 2, 3].map(i => {
              const ang = (i * Math.PI) / 2 + 0.4;
              const dist = 30 + e * 110;
              return (
                <path
                  key={i}
                  transform={`translate(${Math.cos(ang) * dist}, ${Math.sin(ang) * dist}) scale(${1.1 - p * 0.4})`}
                  d="M0,-22 L6,-6 L22,0 L6,6 L0,22 L-6,6 L-22,0 L-6,-6 Z"
                />
              );
            })}
          </g>
        )}
        {name === "bonk" && (
          <g transform={`scale(${0.6 + e * 0.7})`}>
            <polygon points="0,-70 18,-24 68,-34 32,4 60,48 10,28 -22,68 -24,18 -72,4 -28,-22" fill="#FF6B4A" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
            <circle cx={0} cy={0} r={18} fill="#FFE14D" stroke={INK} strokeWidth={4} />
          </g>
        )}
        {name === "sweat" && (
          <path transform={`translate(0, ${e * 48})`} d="M0,-28 C16,-4 18,18 0,24 C-18,18 -16,-4 0,-28 Z" fill="#67C8FF" stroke={INK} strokeWidth={5} />
        )}
        {name === "heart_pop" && (
          <path transform={`translate(0, ${-e * 70}) scale(${0.7 + e * 0.5})`} d="M0,26 C-34,-2 -42,-34 -18,-36 C-4,-38 0,-22 0,-22 C0,-22 4,-38 18,-36 C42,-34 34,-2 0,26 Z" fill="#FF5A79" stroke={INK} strokeWidth={5} />
        )}
        {name === "explosion" && (
          <g transform={`scale(${0.5 + e * 1.1})`}>
            <polygon points="0,-110 26,-42 96,-72 52,-12 114,22 44,36 66,104 6,54 -48,102 -36,34 -110,20 -52,-16 -92,-76 -26,-42" fill="#FF6B4A" stroke={INK} strokeWidth={7} strokeLinejoin="round" />
            <circle cx={0} cy={0} r={42} fill="#FFE14D" />
          </g>
        )}
        {name === "splash" && (
          <g fill="#5CB8FF" stroke={INK} strokeWidth={4}>
            {[-70, -35, 0, 35, 70].map((dx, i) => (
              <ellipse key={i} cx={dx * (0.5 + e)} cy={-Math.abs(70 - Math.abs(dx)) * e} rx={12} ry={22} />
            ))}
          </g>
        )}
        {name === "smear_frame" && (
          <g fill="#F7F4EC" opacity={0.45}>
            <ellipse cx={-40 + e * 80} cy={0} rx={140} ry={28} />
            <ellipse cx={-20 + e * 80} cy={36} rx={100} ry={18} />
          </g>
        )}
        {name === "lightning" && (
          <g transform={`scale(${0.85 + e * 0.25})`}>
            <polygon
              points="18,-260 -42,-52 8,-52 -56,170 62,-82 8,-82 72,-260"
              fill="#FFE14D"
              stroke={INK}
              strokeWidth={7}
              strokeLinejoin="round"
            />
            <polygon
              points="14,-230 -26,-62 12,-62 -30,112 42,-74 4,-74 48,-230"
              fill="#F8FAFC"
            />
          </g>
        )}
        {name === "sparks" && (
          <g stroke={INK} strokeWidth={4} strokeLinecap="round">
            {Array.from({ length: 8 }, (_, i) => {
              const ang = (i / 8) * Math.PI * 2 + 0.25;
              const r1 = 22 + e * 90;
              const r2 = r1 + 38 * (1 - p * 0.4);
              return (
                <line
                  key={i}
                  x1={Math.cos(ang) * r1}
                  y1={Math.sin(ang) * r1}
                  x2={Math.cos(ang) * r2}
                  y2={Math.sin(ang) * r2}
                  stroke={i % 2 === 0 ? "#FFE14D" : "#FF8C42"}
                  strokeWidth={8}
                />
              );
            })}
          </g>
        )}
      </g>
    </svg>
  );
};

/** Fast transition overlay capped at style_bible.timing_frames.transition_max. */
export const TransitionOverlay: React.FC<FrameSize & {
  kind: TransitionName;
  durationFrames: number;
  color?: string;
  sceneId?: string;
}> = ({ kind, width, height, durationFrames, color = "#1D1D1F", sceneId = "scene" }) => {
  const frame = useCurrentFrame();
  if (frame >= durationFrames) return null;
  const p = frame / Math.max(1, durationFrames);

  const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

  if (kind === "eyelid_close") {
    // Two soft black lids meet over the swap, then open on the next scene
    const gap = (1 - closure(p)) * height * 0.78;
    const rx = width * 0.95;
    const cx = width / 2;
    const cy = height / 2;
    const lens = `M ${cx - rx} ${cy} A ${rx} ${Math.max(0.01, gap)} 0 0 1 ${cx + rx} ${cy} A ${rx} ${Math.max(0.01, gap)} 0 0 1 ${cx - rx} ${cy} Z`;
    return (
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "visible", filter: "blur(14px)" }}>
        <path d={`M ${-width} ${-height} H ${2 * width} V ${2 * height} H ${-width} Z ${lens}`} fillRule="evenodd" fill="#050608" />
      </svg>
    );
  }
  if (kind === "shadow_creep") {
    // Darkness closes in from the edges, then backs off the next scene
    const clear = (1 - closure(p)) * 135 - 30;
    return <AbsoluteFill style={{ pointerEvents: "none", background: `radial-gradient(circle at 50% 46%, rgba(6,7,11,0) ${clear}%, rgba(6,7,11,1) ${clear + 35}%)` }} />;
  }
  if (kind === "heartbeat") {
    // A dark red edge throbs with the two beats (edges only: never a full-frame flash)
    return <AbsoluteFill style={{ pointerEvents: "none", background: "radial-gradient(circle, rgba(90,8,14,0) 45%, rgba(90,8,14,0.85) 110%)", opacity: Math.min(1, heartbeatPulse(p)) * 0.65 }} />;
  }
  if (kind === "ink_bleed") {
    const pts = inkBlotPoints(p, width, height).map(pt => pt.join(",")).join(" ");
    return (
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <polygon points={pts} fill="none" stroke="#0B0C12" strokeWidth={26} strokeLinejoin="round" opacity={0.94} />
      </svg>
    );
  }
  if (kind === "fracture") {
    const { left, right } = crackEdges(p, width, height);
    return (
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {[left, right].map((edge, i) => {
          const pts = edge.map(pt => pt.join(",")).join(" ");
          return (
            <g key={i} fill="none" strokeLinejoin="miter">
              <polyline points={pts} stroke="#0B0E14" strokeWidth={12} opacity={0.85} />
              <polyline points={pts} stroke="#DCE6EE" strokeWidth={4} opacity={0.9} />
            </g>
          );
        })}
      </svg>
    );
  }
  if (kind === "time_sweep") {
    // A clock hand rides the sweeping edge
    const a = ((e * 376 - 8) * Math.PI) / 180;
    const r = Math.hypot(width, height) / 2;
    return (
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <line x1={width / 2} y1={height / 2} x2={width / 2 + Math.sin(a) * r} y2={height / 2 - Math.cos(a) * r} stroke="#F7F4EC" strokeWidth={5} opacity={Math.sin(p * Math.PI) * 0.7} />
      </svg>
    );
  }
  if (kind === "glitch_tear") {
    // Thin cyan and red fringes on each tearing strip
    return (
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {tearBands(p, width, height).map((b, i) => b.w > 0 && b.w < width ? (
          <g key={i}>
            <rect x={b.w - 10} y={b.y} width={10} height={b.h} fill="#22D3EE" opacity={0.7} />
            <rect x={b.w} y={b.y} width={10} height={b.h} fill="#E11D48" opacity={0.7} />
          </g>
        ) : null)}
      </svg>
    );
  }

  if (kind === "match_cut") {
    // Crisp 4-frame brightness settle pulse across the cut (never a no-op)
    const op = Math.max(0, (1 - p) * 0.22);
    return <AbsoluteFill style={{ backgroundColor: "#FFFDF7", opacity: op, pointerEvents: "none" }} />;
  }

  if (kind === "character_wipe" || kind === "shape_morph") {
    // Crisp 14 px ink seam bar riding the exact left-to-right clip-path reveal edge
    const x = e * width - 7;
    const op = Math.sin(Math.min(1, p) * Math.PI);
    return (
      <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden" }}>
        <div style={{ position: "absolute", top: 0, left: x, width: 14, height, backgroundColor: color, opacity: op * 0.92 }} />
      </AbsoluteFill>
    );
  }
  if (kind === "iris") {
    // Crisp bold-ink ring riding the exact expanding circular clip-path reveal over live Scene A
    const maxDim = Math.max(width, height);
    const r = e * 1.25 * maxDim;
    const op = Math.sin(Math.min(1, p) * Math.PI);
    return (
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity: op }}>
        <circle cx={width / 2} cy={height / 2} r={r} fill="none" stroke={color} strokeWidth={10} />
      </svg>
    );
  }
  if (kind === "micro_dive") {
    // Expanding microscope aperture ring + radial lens vignette during macro-to-micro dive
    const maxDim = Math.max(width, height);
    const r = Math.pow(p, 0.72) * 1.15 * maxDim;
    const op = Math.sin(Math.min(1, p) * Math.PI);
    return (
      <AbsoluteFill style={{ pointerEvents: "none", opacity: op }}>
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "radial-gradient(circle, rgba(56,189,248,0) 32%, rgba(15,23,42,0.45) 100%)",
          }}
        />
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", inset: 0 }}>
          <circle cx={width / 2} cy={height / 2} r={r} fill="none" stroke="#38BDF8" strokeWidth={6} opacity={0.85} />
          <circle cx={width / 2} cy={height / 2} r={r * 0.96} fill="none" stroke="#F8FAFC" strokeWidth={2} strokeDasharray="16 14" opacity={0.65} />
        </svg>
      </AbsoluteFill>
    );
  }
  if (kind === "zoom_through") {
    // Subtle lens vignette accent synchronized with the physical outgoing/incoming zoom
    return (
      <AbsoluteFill
        style={{
          pointerEvents: "none",
          background: "radial-gradient(circle, rgba(247,244,236,0) 35%, rgba(29,29,31,0.32) 100%)",
          opacity: Math.sin(Math.min(1, p) * Math.PI),
        }}
      />
    );
  }
  if (kind === "fade") {
    const op = Math.max(0, 1 - easeOut(p));
    return <AbsoluteFill style={{ backgroundColor: "#0B0E14", opacity: op, pointerEvents: "none" }} />;
  }
  if (kind === "smash_cut") {
    // High-impact 3-frame hard contrast flash + punch
    const op = frame < 3 ? (1 - frame / 3) * 0.45 : 0;
    return <AbsoluteFill style={{ backgroundColor: "#FFF7ED", opacity: op, pointerEvents: "none" }} />;
  }
  if (kind === "whip_pan") {
    // Subtle directional speed-streak highlight riding the physical horizontal whip-pan seam
    const seamX = (1 - e) * width - width * 0.14;
    const op = Math.sin(Math.min(1, p) * Math.PI) * 0.36;
    return (
      <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden" }}>
        <div
          style={{
            position: "absolute",
            top: 0,
            left: seamX,
            width: width * 0.28,
            height,
            background: "linear-gradient(90deg, rgba(248,250,252,0) 0%, rgba(248,250,252,0.7) 50%, rgba(248,250,252,0) 100%)",
            opacity: op,
          }}
        />
      </AbsoluteFill>
    );
  }
  if (kind === "object_wipe") {
    // Crisp 26 px dark edge bar riding the exact right-to-left clip-path reveal seam
    const x = (1 - e) * width - 13;
    const op = Math.sin(Math.min(1, p) * Math.PI);
    return (
      <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden" }}>
        <div style={{ position: "absolute", top: 0, left: x, width: 26, height, backgroundColor: "#0F172A", opacity: op * 0.94 }} />
      </AbsoluteFill>
    );
  }
  if (kind === "light_leak") {
    // Warm anamorphic amber/gold cinema film light leak bloom
    const op = Math.sin(Math.min(1, p) * Math.PI) * 0.62;
    return (
      <AbsoluteFill
        style={{
          pointerEvents: "none",
          background: "radial-gradient(ellipse at 25% 40%, rgba(251,191,36,0.92) 0%, rgba(249,115,22,0.48) 45%, rgba(15,23,42,0) 80%)",
          mixBlendMode: "screen",
          opacity: op,
        }}
      />
    );
  }
  if (kind === "luma_fade") {
    // Highlight-to-shadow luminance gradient reveal
    const stop = Math.round(easeOut(p) * 140);
    return (
      <AbsoluteFill
        style={{
          pointerEvents: "none",
          background: `linear-gradient(180deg, rgba(11,14,20,0) ${Math.max(0, stop - 40)}%, rgba(11,14,20,0.92) ${stop}%)`,
          opacity: 1 - p * 0.85,
        }}
      />
    );
  }
  if (kind === "cut_on_action") {
    const op = Math.max(0, (1 - p * 1.5) * 0.16);
    return <AbsoluteFill style={{ backgroundColor: "#F8FAFC", opacity: op, pointerEvents: "none" }} />;
  }
  return null;
};

/** CPU-fast subtle paper/grain texture overlay (3–5% opacity, gated by render_flags). */
export const FilmGrainOverlay: React.FC<FrameSize & { opacity?: number }> = ({ width, height, opacity = 0.035 }) => {
  const frame = useCurrentFrame();
  const offsetX = (frame * 37) % 120;
  const offsetY = (frame * 53) % 120;
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity, mixBlendMode: "overlay" }}
    >
      <defs>
        <pattern id="paper-grain" width="120" height="120" patternUnits="userSpaceOnUse" patternTransform={`translate(${offsetX} ${offsetY})`}>
          <circle cx="14" cy="22" r="1.4" fill="#1D1D1F" />
          <circle cx="58" cy="12" r="1.1" fill="#F7F4EC" />
          <circle cx="96" cy="40" r="1.5" fill="#1D1D1F" />
          <circle cx="34" cy="78" r="1.3" fill="#F7F4EC" />
          <circle cx="82" cy="94" r="1.4" fill="#1D1D1F" />
          <circle cx="18" cy="108" r="1.2" fill="#F7F4EC" />
          <circle cx="64" cy="60" r="1.1" fill="#1D1D1F" />
          <circle cx="108" cy="84" r="1.3" fill="#F7F4EC" />
        </pattern>
      </defs>
      <rect width={width} height={height} fill="url(#paper-grain)" />
    </svg>
  );
};
