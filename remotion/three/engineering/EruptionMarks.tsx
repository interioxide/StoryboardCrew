/** The ash column and what comes down the near side of a volcano. Every motion is illustrative. */
import React from "react";
import type { Hazard, Style } from "../../lib/model/volcano";

/** The column is drawn no taller than this many base radii, so that it stays in the picture; a note gives its height. */
export const COLUMN_SHOWN = 0.75;

type Props = {
  style: Style;
  hazards: Hazard[];
  /** How high the column rises above the crater. */
  column: number;
  radius: number;
  crater: number;
  /** Ground height at a distance from the middle. */
  height: (r: number) => number;
  /** Seconds since the eruption began. */
  since: number;
  colors: { lava: string; ash: string; mud: string };
};

/** A fixed scatter from 0 to 1, the same every render. */
const scatter = (i: number, k: number) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const Ball = ({ at, r, color, opacity = 1 }: { at: [number, number, number]; r: number; color: string; opacity?: number }) => (
  <mesh position={at} renderOrder={1002}>
    <sphereGeometry args={[r, 12, 10]} />
    <meshStandardMaterial color={color} roughness={0.9} transparent={opacity < 1} opacity={opacity} />
  </mesh>
);

export function Eruption({ style, hazards, column, radius, crater, height, since, colors }: Props) {
  const rim = height(crater);
  /** A point on the cut edge of the surface, `reach` from 0 at the rim to 1 at the foot; `side` -1 is left, 1 right. */
  const slope = (reach: number, side: number, lift = 0): [number, number, number] => {
    const r = crater + (radius - crater) * reach;
    return [r * side, height(r) + lift, crater * 0.3];
  };
  const out: React.ReactElement[] = [];
  const rise = Math.min(1, since / 2.5);
  const tall = Math.min(column, radius * COLUMN_SHOWN);
  if (style === "explode") {
    for (let i = 0; i < 70; i++) {
      const up = (scatter(i, 1) + since * 0.25) % 1;
      if (up > rise) continue;
      const spread = crater * (0.6 + up * 4);
      out.push(<Ball key={`c${i}`} color={colors.ash} r={crater * (0.55 + up * 1.3)}
        at={[(scatter(i, 2) - 0.5) * spread, rim + up * tall, (scatter(i, 3) - 0.5) * spread]} />);
    }
  } else {
    for (let i = 0; i < 24; i++) {
      const t = (scatter(i, 1) + since * 0.8) % 1;
      out.push(<Ball key={`f${i}`} color={colors.lava} r={crater * 0.16}
        at={[(scatter(i, 2) - 0.5) * crater * 2.2 * t, rim + 4 * t * (1 - t) * crater * 2.5, (scatter(i, 3) - 0.5) * crater]} />);
    }
  }
  const reached = (speed: number) => Math.min(1, since * speed);
  /** A stream lying on the slope, as far as it has got. */
  const stream = (key: string, color: string, side: number, far: number, thick: (reach: number) => number) => {
    for (let i = 0; i <= Math.round(far * 60); i++) {
      const reach = i / 60;
      out.push(<Ball key={`${key}${i}`} color={color} r={thick(reach)} at={slope(reach, side, thick(reach) * 0.3)} />);
    }
  };
  if (hazards.includes("lava")) stream("lava", colors.lava, -1, reached(0.12), () => radius / 55);
  if (hazards.includes("mudflow")) stream("mud", colors.mud, 1, reached(0.22), reach => radius / 60 + (radius / 30) * reach);
  if (hazards.includes("pyroclastic")) {
    // A broad cloud that hugs the ground and outruns the lava.
    const front = reached(0.4);
    for (let i = 0; i < 110; i++) {
      const reach = front * (1 - scatter(i, 4) * 0.6);
      const size = (radius / 13) * (0.45 + reach * (0.6 + scatter(i, 9) * 0.5));
      out.push(<Ball key={`p${i}`} color={colors.ash} r={size} opacity={0.92} at={slope(reach, -1, size * (0.3 + scatter(i, 5) * 1.4))} />);
    }
  }
  if (hazards.includes("ash")) {
    // Fine ash drifting down on one side, downwind.
    for (let i = 0; i < 140; i++) {
      const fall = (scatter(i, 6) + since * 0.18) % 1;
      out.push(<Ball key={`a${i}`} color={colors.ash} r={radius / 110}
        at={[crater + scatter(i, 7) * radius, (rim + tall * 0.7) * (1 - fall), (scatter(i, 8) - 0.5) * radius * 0.7]} />);
    }
  }
  return <>{out}</>;
}
