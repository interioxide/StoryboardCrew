import React from "react";
import type { Callout3dSpec, Scene3dSpec } from "../../src/script/scriptJson.js";
import type { Camera3dPose } from "../lib/camera3d";
import { layoutCallouts3d } from "../lib/callouts3d";

/**
 * Crisp 2D SVG + HTML world-space callout pointer lines and organelle/anatomy badges
 * projected live from the Three.js camera pose.
 */
export const CalloutOverlay3D: React.FC<{
  callouts: readonly Callout3dSpec[];
  pose: Camera3dPose;
  width: number;
  height: number;
  scenePct: number;
  frame: number;
  setPieces?: Scene3dSpec["setPieces"];
  tSec?: number;
  worldPct?: number;
}> = ({ callouts, pose, width, height, scenePct, frame, setPieces, tSec = 0, worldPct = scenePct }) => {
  const items = layoutCallouts3d(callouts, pose, width, height, scenePct, setPieces, tSec, worldPct);
  if (!items.length) return null;

  const isPortrait = height > width;
  const labelFontSize = isPortrait ? 28 : 24;
  const subFontSize = isPortrait ? 19 : 16;
  const maxBoxWidth = isPortrait ? Math.round(width * 0.42) : Math.round(width * 0.28);

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {items.map(it => {
          const ease = 1 - Math.pow(1 - it.progress, 3);
          const pulse = 1 + Math.sin(frame * 0.14 + it.index * 1.5) * 0.18;
          // Animate leader line drawing from anchor -> knee -> box
          const midX = it.anchorX + (it.kneeX - it.anchorX) * Math.min(1, ease * 1.6);
          const midY = it.anchorY + (it.kneeY - it.anchorY) * Math.min(1, ease * 1.6);
          const stemT = Math.max(0, Math.min(1, (ease - 0.35) / 0.65));
          const endX = it.kneeX + (it.boxX - it.kneeX) * stemT;
          const points =
            stemT > 0.01
              ? `${it.anchorX.toFixed(1)},${it.anchorY.toFixed(1)} ${it.kneeX.toFixed(1)},${it.kneeY.toFixed(1)} ${endX.toFixed(1)},${it.boxY.toFixed(1)}`
              : `${it.anchorX.toFixed(1)},${it.anchorY.toFixed(1)} ${midX.toFixed(1)},${midY.toFixed(1)}`;
          return (
            <g key={it.index} opacity={ease}>
              {/* Dark ink casing for universal readability */}
              <polyline
                points={points}
                fill="none"
                stroke="#0F172A"
                strokeWidth={7}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.85}
              />
              {/* Bright accent leader core */}
              <polyline
                points={points}
                fill="none"
                stroke={it.color}
                strokeWidth={3.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Pulsing target reticle ring */}
              <circle
                cx={it.anchorX}
                cy={it.anchorY}
                r={12 * pulse}
                fill="none"
                stroke={it.color}
                strokeWidth={2.5}
                opacity={0.55}
              />
              {/* Crisp anchor dot */}
              <circle cx={it.anchorX} cy={it.anchorY} r={6.5} fill="#0F172A" />
              <circle cx={it.anchorX} cy={it.anchorY} r={4.2} fill={it.color} />
            </g>
          );
        })}
      </svg>

      {items.map(it => {
        const ease = 1 - Math.pow(1 - it.progress, 3);
        const pillOpacity = Math.max(0, Math.min(1, (ease - 0.3) / 0.7));
        const sc = 0.86 + pillOpacity * 0.14;
        const alignRight = it.side === "left";
        return (
          <div
            key={it.index}
            style={{
              position: "absolute",
              left: alignRight ? undefined : it.boxX,
              right: alignRight ? width - it.boxX : undefined,
              top: it.boxY,
              transform: `translateY(-50%) scale(${sc.toFixed(3)})`,
              transformOrigin: alignRight ? "right center" : "left center",
              opacity: pillOpacity,
              maxWidth: maxBoxWidth,
              backgroundColor: "rgba(15, 23, 42, 0.88)",
              border: `2.5px solid ${it.color}`,
              borderLeftWidth: alignRight ? 2.5 : 7,
              borderRightWidth: alignRight ? 7 : 2.5,
              borderRadius: 12,
              padding: isPortrait ? "8px 14px" : "6px 12px",
              boxShadow: "0 6px 20px rgba(0, 0, 0, 0.45)",
              fontFamily: "system-ui, -apple-system, sans-serif",
              textAlign: alignRight ? "right" : "left",
            }}
          >
            <div
              style={{
                color: "#F8FAFC",
                fontSize: labelFontSize,
                fontWeight: 800,
                lineHeight: 1.15,
                letterSpacing: "0.02em",
                whiteSpace: "nowrap",
              }}
            >
              {it.label}
            </div>
            {it.sublabel && (
              <div
                style={{
                  color: "#CBD5E1",
                  fontSize: subFontSize,
                  fontWeight: 500,
                  lineHeight: 1.2,
                  marginTop: 2,
                }}
              >
                {it.sublabel}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
