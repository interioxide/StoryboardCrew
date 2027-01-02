import React from "react";
import { AbsoluteFill } from "remotion";
import type { StyleBible } from "../../src/config/styleBibleTypes.js";
import type { Veil } from "../lib/passage";

/** How much of the new place shows while a passage is under way. */
export function veilClip(v: Veil): React.CSSProperties {
  if (v.kind === "doorway") return { clipPath: `polygon(${v.shape.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(", ")})`, opacity: v.lit };
  if (v.kind === "past") {
    const mid = Math.max(0, Math.min(1, (v.left + v.right) / 2)) * 100;
    return { clipPath: v.side === "right" ? `inset(0 0 0 ${mid.toFixed(2)}%)` : `inset(0 ${(100 - mid).toFixed(2)}% 0 0)` };
  }
  return { opacity: v.shown ? 1 : 0 };
}

const PUFFS = [[18, 30, 60], [78, 22, 70], [50, 58, 85], [12, 82, 65], [88, 76, 60]] as const;

/** What the camera goes past or through, out of focus close to the lens. */
export const PassageVeil: React.FC<{ veil: Veil; look: StyleBible["passages"] }> = ({ veil: v, look }) => {
  if (v.kind === "doorway") return null;
  if (v.kind === "past") {
    const c = look.near_color;
    return <div style={{ position: "absolute", top: 0, bottom: 0, left: `${v.left * 100}%`, width: `${(v.right - v.left) * 100}%`, background: `linear-gradient(90deg, ${c}00 0%, ${c} 14%, ${c} 86%, ${c}00 100%)` }} />;
  }
  if (v.kind === "dark") return <AbsoluteFill style={{ background: look.dark_color, opacity: v.amount }} />;
  const c = look.cloud_color, grow = 0.8 + v.k * 0.9;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ opacity: Math.min(1, v.amount * 1.6), background: PUFFS.map(([x, y, r]) => `radial-gradient(circle at ${x}% ${y}%, ${c} 0%, ${c}00 ${(r * grow * v.amount).toFixed(1)}%)`).join(", ") }} />
      <AbsoluteFill style={{ background: c, opacity: v.amount ** 2 }} />
    </AbsoluteFill>
  );
};
