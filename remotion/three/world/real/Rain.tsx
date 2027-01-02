/** Rain through the space in front of the camera. Drops keep their place in the world while the camera moves past. */
import React from "react";
import { UNMIRRORED } from "../../finish/mirror";
import { hash2i } from "../../../lib/noise";
import type { P3 } from "../../../lib/world/types";
import { Streaks, type Streak } from "../../realistic/particles";

const wrap = (x: number, size: number) => x - Math.floor(x / size + 0.5) * size;
const BOX: P3 = [26, 18, 26];

export const RealRain: React.FC<{ amount: number; eye: P3; look: P3; t: number }> = ({ amount, eye, look, t }) => {
  const d = Math.hypot(look[0] - eye[0], look[1] - eye[1], look[2] - eye[2]) || 1;
  const mid = [0, 1, 2].map(k => eye[k]! + ((look[k]! - eye[k]!) / d) * 12) as [number, number, number];
  const drops = Array.from({ length: Math.round(4200 * amount) }, (_, i): Streak => {
    const speed = 10 + 2 * hash2i(i, 6, 3);
    const at = [0, 1, 2].map(k => mid[k]! + wrap(hash2i(i, k + 1, 3) * BOX[k]! + [t * 1.6, -t * speed, 0][k]! - mid[k]!, BOX[k]!)) as [number, number, number];
    const near = Math.hypot(at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]);
    return { from: [at[0] - 0.08, at[1] + 0.55, at[2]], to: at, width: 0.004, alpha: 0.5 * Math.min(1, Math.max(0, (near - 1.5) / 2)), color: "#DCE6EE" };
  });
  return <group userData={UNMIRRORED}><Streaks streaks={drops} glow={false} /></group>;
};
