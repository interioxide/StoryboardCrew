import React from "react";
import type { ThrowObject } from "../../src/script/scriptJson";
import { OutlinePart } from "./ProfileParts";

type Pt = [number, number];
const round = (cx: number, cy: number, rx: number, ry: number, n = 18): Pt[] =>
  Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * rx, cy + Math.sin((i / n) * Math.PI * 2) * ry]);

type Part = { pts: Pt[]; color: string; ink?: number };
const art = (kind: Exclude<ThrowObject["kind"], "none">, color?: string): Part[] => {
  switch (kind) {
    case "pouch":
      return [
        { color: color ?? "#C9962E", pts: [[-0.04, 0.06], [-0.11, 0.02], [-0.13, -0.06], [-0.08, -0.11], [0.08, -0.11], [0.13, -0.06], [0.11, 0.02], [0.04, 0.06], [0.08, 0.12], [0, 0.1], [-0.08, 0.12]] },
        { color: "#8A2E2A", ink: 0.008, pts: [[-0.055, 0.045], [0.055, 0.045], [0.055, 0.07], [-0.055, 0.07]] },
        { color: "#F6D77A", ink: 0, pts: round(-0.055, -0.035, 0.022, 0.04, 10) },
      ];
    case "coin":
      return [{ color: color ?? "#E6B332", pts: round(0, 0, 0.07, 0.07) }, { color: "#F9E08A", ink: 0, pts: round(-0.01, 0.01, 0.042, 0.042) }];
    case "ball":
      return [{ color: color ?? "#C8322F", pts: round(0, 0, 0.1, 0.1) }, { color: "#FFFFFF", ink: 0, pts: round(-0.035, 0.035, 0.022, 0.028, 10) }];
    case "bottle":
      return [
        { color: color ?? "#3F7A55", pts: [[-0.05, -0.13], [0.05, -0.13], [0.055, 0.03], [0.02, 0.07], [0.02, 0.15], [-0.02, 0.15], [-0.02, 0.07], [-0.055, 0.03]] },
        { color: "#E8DCC0", ink: 0, pts: [[-0.046, -0.08], [0.046, -0.08], [0.048, -0.01], [-0.048, -0.01]] },
      ];
    case "stone":
      return [
        { color: color ?? "#8D8A84", pts: [[-0.1, -0.02], [-0.06, 0.07], [0.04, 0.09], [0.11, 0.02], [0.08, -0.07], [-0.03, -0.08]] },
        { color: "#B5B2AB", ink: 0, pts: [[-0.06, 0.04], [0.02, 0.065], [-0.01, 0.015]] },
      ];
  }
};

/** One thrown (or about to be thrown) object, centred on its own middle. */
export const ThrownObject2D: React.FC<{ kind: Exclude<ThrowObject["kind"], "none">; color?: string; position: [number, number, number]; spin?: number }> = ({ kind, color, position, spin = 0 }) => (
  <group position={position} rotation={[0, 0, spin]}>
    {art(kind, color).map((p, i) => (
      <OutlinePart key={i} pts={p.pts} color={p.color} position={[0, 0, i * 0.004]} {...(p.ink !== undefined ? { ink: p.ink } : {})} />
    ))}
  </group>
);
