import React from "react";
import { AbsoluteFill } from "remotion";
export { crtSyncTwitchPx } from "../lib/crt";

/**
 * Lightweight, CPU-friendly retro CRT broadcast overlay (scanlines, curved bezel vignette, subtle chromatic edge tint).
 * Always composited BELOW captions in Short.tsx so text legibility is never degraded.
 */
export const CrtOverlay: React.FC<{ width: number; height: number; intensity?: number }> = ({
  width,
  height,
  intensity = 0.55,
}) => {
  const k = Math.max(0, Math.min(1, intensity));
  if (k <= 0) return null;
  const rx = Math.round(Math.min(width, height) * 0.032);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* Subtle 2px horizontal scanlines */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: `repeating-linear-gradient(to bottom, rgba(0,0,0,0) 0px, rgba(0,0,0,0) 2px, rgba(0,0,0,${(0.11 * k).toFixed(3)}) 2px, rgba(0,0,0,${(0.11 * k).toFixed(3)}) 4px)`,
        }}
      />
      {/* Mild radial vignette + subtle RGB chromatic edge tint */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 56%, rgba(4,6,10,${(0.42 * k).toFixed(3)}) 100%)`,
          boxShadow: `inset 2px 0 0 rgba(255,60,60,${(0.16 * k).toFixed(3)}), inset -2px 0 0 rgba(60,140,255,${(0.16 * k).toFixed(3)})`,
        }}
      />
      {/* Curved CRT bezel frame */}
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", inset: 0 }}>
        <rect
          x={6}
          y={6}
          width={width - 12}
          height={height - 12}
          rx={rx}
          ry={rx}
          fill="none"
          stroke={`rgba(22,28,36,${(0.75 * k).toFixed(3)})`}
          strokeWidth={12}
        />
      </svg>
    </AbsoluteFill>
  );
};
