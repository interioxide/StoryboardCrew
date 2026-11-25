import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { tint } from "./theme";

const BLOBS = [
  { x: 140, y: 260, r: 290, sx: 0.011, sy: 0.007, a: 0.32 },
  { x: 920, y: 760, r: 240, sx: 0.008, sy: 0.012, a: 0.25 },
  { x: 260, y: 1520, r: 320, sx: 0.006, sy: 0.009, a: 0.2 },
];

/** Studio infographic backdrop: radial spotlight, drifting subtle dot-grid, ambient shapes, and edge vignette. */
export const Background: React.FC<{ color: string }> = ({ color }) => {
  const frame = useCurrentFrame();
  const gridShift = (frame * 0.45) % 48;
  return (
    <AbsoluteFill
      style={{
        backgroundColor: color,
        backgroundImage: `radial-gradient(circle at 50% 42%, ${tint(color, 0.36)} 0%, ${color} 58%, rgba(18,22,33,0.22) 100%)`,
        overflow: "hidden",
      }}
    >
      {/* Subtle drifting infographic dot grid */}
      <div
        style={{
          position: "absolute",
          inset: -48,
          backgroundImage: "radial-gradient(rgba(29,29,31,0.12) 2.5px, transparent 2.5px)",
          backgroundSize: "48px 48px",
          transform: `translate(${gridShift.toFixed(1)}px, ${gridShift.toFixed(1)}px)`,
        }}
      />
      {BLOBS.map((b, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            width: b.r * 2,
            height: b.r * 2,
            borderRadius: "50%",
            backgroundColor: tint(color, b.a),
            left: b.x - b.r + Math.sin(frame * b.sx) * 36,
            top: b.y - b.r + Math.cos(frame * b.sy) * 36,
          }}
        />
      ))}
      {/* Soft studio vignette for foreground contrast */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "radial-gradient(circle at 50% 46%, transparent 48%, rgba(15,18,28,0.26) 100%)",
        }}
      />
    </AbsoluteFill>
  );
};
