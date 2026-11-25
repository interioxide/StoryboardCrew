import React from "react";
import { spring, useVideoConfig } from "remotion";
import { isBlinking, mouthOpen } from "../lib/motion";
import type { DrawablePose } from "./poses";

const INK = "#1D1D1F";

type Arm = { d: string };
const ARMS: Record<DrawablePose, [Arm, Arm]> = {
  idle: [{ d: "M42,140 Q22,165 26,192" }, { d: "M158,140 Q178,165 174,192" }],
  talking: [{ d: "M42,140 Q22,165 26,192" }, { d: "M158,138 Q192,128 196,100" }],
  pointing: [{ d: "M44,128 Q14,96 0,52" }, { d: "M158,140 Q178,165 174,192" }],
  surprised: [{ d: "M44,128 Q16,104 14,68" }, { d: "M156,128 Q184,104 186,68" }],
};

export type MascotProps = {
  pose: string;
  talking: boolean;
  /** Mouth openness 0..1 for this frame (lip sync). Without it, the mouth follows `talking`. */
  mouth?: number;
  /** Global frame: drives blinking, mouth and bob. */
  frame: number;
  /** Frames since this pose started: drives the pose-change spring. */
  poseFrame?: number;
  color: string;
  size: number;
};

/** The channel mascot, drawn in code. Replace this one component to use owner art. */
export const Mascot: React.FC<MascotProps> = ({ pose, talking, mouth: mouthProp, frame, poseFrame = 999, color, size }) => {
  const { fps } = useVideoConfig();
  const p = (pose in ARMS ? pose : "idle") as DrawablePose;
  const pop = spring({ frame: poseFrame, fps, config: { damping: 9, stiffness: 180 } });
  const bob = Math.sin(frame / 9) * 4;
  const blink = isBlinking(frame);
  const mouth = p === "surprised" && !talking ? 0.9 : (mouthProp ?? mouthOpen(frame, talking));
  const eyeR = p === "surprised" ? 21 : 18;
  const wiggle = p === "talking" ? Math.sin(frame / 4) * 6 : 0;
  const [left, right] = ARMS[p];

  return (
    <svg
      width={size}
      height={size * 1.1}
      viewBox="-20 -10 240 230"
      style={{ overflow: "visible", translate: `0px ${bob}px`, scale: String(0.85 + 0.15 * pop) }}
    >
      <ellipse cx={100} cy={214} rx={62} ry={9} fill="rgba(0,0,0,0.15)" />
      <g stroke={color} strokeWidth={16} strokeLinecap="round" fill="none">
        <path d={left.d} />
        <path d={right.d} style={{ rotate: `${wiggle}deg`, transformOrigin: "158px 138px" }} />
      </g>
      <path d="M30,110 C30,30 170,30 170,110 L170,170 C170,210 30,210 30,170 Z" fill={color} />
      <ellipse cx={100} cy={150} rx={48} ry={26} fill="rgba(255,255,255,0.18)" />
      {[72, 128].map(cx => (
        <g key={cx}>
          <ellipse cx={cx} cy={98} rx={eyeR} ry={blink ? 2 : eyeR} fill="#fff" />
          {!blink && <circle cx={cx + (p === "pointing" ? -5 : 0)} cy={p === "pointing" ? 93 : 98} r={eyeR * 0.45} fill={INK} />}
        </g>
      ))}
      {mouth > 0.06 ? (
        // wide and flat when barely open, rounder as it opens
        <ellipse cx={100} cy={140} rx={(p === "surprised" ? 12 : 17) - 4 * mouth} ry={2 + 11 * mouth} fill={INK} />
      ) : (
        <path d="M84,138 Q100,152 116,138" stroke={INK} strokeWidth={6} fill="none" strokeLinecap="round" />
      )}
    </svg>
  );
};
