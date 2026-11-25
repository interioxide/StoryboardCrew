import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { tint } from "./theme";

const BLOBS = [
  { x: 120, y: 260, r: 260, sx: 0.011, sy: 0.007, a: 0.35 },
  { x: 930, y: 760, r: 200, sx: 0.008, sy: 0.012, a: 0.28 },
  { x: 260, y: 1500, r: 300, sx: 0.006, sy: 0.009, a: 0.22 },
];

export const Background: React.FC<{ color: string }> = ({ color }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ backgroundColor: color, overflow: "hidden" }}>
      {BLOBS.map((b, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            width: b.r * 2,
            height: b.r * 2,
            borderRadius: "50%",
            backgroundColor: tint(color, b.a),
            left: b.x - b.r + Math.sin(frame * b.sx) * 40,
            top: b.y - b.r + Math.cos(frame * b.sy) * 40,
          }}
        />
      ))}
    </AbsoluteFill>
  );
};
