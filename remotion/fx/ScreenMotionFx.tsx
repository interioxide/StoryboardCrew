import React from "react";
import type { Scene3dSpec } from "../../src/script/scriptJson.js";
import { screenImpactFlashOpacity, screenSpeedLinesIntensity } from "../lib/screenMotion";
import { objectDiveTiming } from "../lib/camera3d";

/**
 * Zero-GPU-overhead SVG/CSS screen-space kinetic overlay:
 * - Tapered anime/comic radial speed lines around the frame perimeter during high-velocity camera moves or impacts
 * - Crisp 2-frame warm white impact flash on explosions, lightning strikes, shockwaves, and mushroom clouds
 */
export const ScreenMotionFx: React.FC<{
  width: number;
  height: number;
  frame: number;
  camera: Scene3dSpec["camera"];
  shotProgress: number;
  impactJolt: number;
  staticMode?: boolean;
}> = ({ width, height, frame, camera, shotProgress, impactJolt, staticMode = false }) => {
  if (staticMode) return null;

  const diveSpeed = camera === "object-dive" ? objectDiveTiming(shotProgress).speed : 0;
  const speedIntensity = screenSpeedLinesIntensity(camera, shotProgress, impactJolt, diveSpeed);
  const flashOpacity = screenImpactFlashOpacity(impactJolt);

  if (speedIntensity <= 0.02 && flashOpacity <= 0.01) return null;

  const cx = width / 2;
  const cy = height / 2;
  const diag = Math.hypot(cx, cy);
  const lineCount = 24;

  return (
    <>
      {speedIntensity > 0.02 && (
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            opacity: speedIntensity * 0.62,
          }}
        >
          {Array.from({ length: lineCount }, (_, i) => {
            const jitter = ((i * 37 + frame * 13) % 11) / 11;
            const ang = (i / lineCount) * Math.PI * 2 + (jitter - 0.5) * 0.08;
            const innerR = diag * (0.52 + ((i * 19 + frame * 7) % 10) * 0.024);
            const outerR = diag * 1.08;
            const halfW = 3.5 + (i % 3) * 2.2;
            const perpX = -Math.sin(ang);
            const perpY = Math.cos(ang);
            const ix = cx + Math.cos(ang) * innerR;
            const iy = cy + Math.sin(ang) * innerR;
            const ox = cx + Math.cos(ang) * outerR;
            const oy = cy + Math.sin(ang) * outerR;
            const d = `M ${ix.toFixed(1)} ${iy.toFixed(1)} L ${(ox + perpX * halfW).toFixed(1)} ${(oy + perpY * halfW).toFixed(1)} L ${(ox - perpX * halfW).toFixed(1)} ${(oy - perpY * halfW).toFixed(1)} Z`;
            return <path key={i} d={d} fill={i % 4 === 0 ? "#1D1D1F" : "#FFFFFF"} fillOpacity={i % 4 === 0 ? 0.35 : 0.75} />;
          })}
        </svg>
      )}
      {flashOpacity > 0.01 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            backgroundColor: "#FFFDF5",
            opacity: flashOpacity,
            mixBlendMode: "screen",
          }}
        />
      )}
    </>
  );
};
