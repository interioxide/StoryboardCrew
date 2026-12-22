/**
 * Outlines of a royal crown seen from the front, side or back, in headwear units (y = 0 at the brow).
 * The crown is a ring: its points are placed round a circle, so the near ones stand in front of the velvet
 * cap, the far ones show behind it, and those at the edges are foreshortened.
 */
import { outline, type Pt } from "./profileShapes.ts";

export type CrownView = "front" | "side" | "rear";
export type CrownRole =
  | "gold" | "goldDark" | "goldLight" | "velvet" | "velvetLight"
  | "pearl" | "ruby" | "sapphire" | "emerald" | "glint";
export type CrownLayer = { pts: Pt[]; role: CrownRole; z: number; ink: boolean };

/** How far round the crown has turned from the front, in radians. */
const YAW: Record<CrownView, number> = { front: 0, side: Math.PI / 2, rear: Math.PI };
export const CROWN_RADIUS = 0.42;
const BAND = 0.13;

/** Height of the band's lower edge at `x` from the middle: the near side of the ring dips. */
export const bandBase = (x: number): number =>
  -0.035 + 0.035 * (1 - Math.sqrt(Math.max(0, 1 - (x / CROWN_RADIUS) ** 2)));

const oval = (cx: number, cy: number, rx: number, ry: number, n = 14): Pt[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  });

/** A strip following the ring between heights `lo` and `hi` above the band's lower edge, from `from` to `to`. */
function strip(lo: number, hi: number, from = -CROWN_RADIUS, to = CROWN_RADIUS): Pt[] {
  const n = 20;
  const xs = Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
  // The band flares a little toward its top.
  const flare = (x: number, y: number): Pt => [x * (1 + y * 0.25), bandBase(x) + y];
  return [...xs.map(x => flare(x, lo)), ...xs.reverse().map(x => flare(x, hi))];
}

/** A fleur-de-lis standing on (0, 0), one unit wide and tall. */
const FLEUR: Pt[] = [
  [0.14, 0], [0.13, 0.2], [0.3, 0.14], [0.5, 0.3], [0.48, 0.52], [0.33, 0.6], [0.34, 0.42], [0.18, 0.36], [0.11, 0.46],
  [0.22, 0.68], [0.12, 0.86], [0, 1],
  [-0.12, 0.86], [-0.22, 0.68], [-0.11, 0.46], [-0.18, 0.36], [-0.34, 0.42], [-0.33, 0.6], [-0.48, 0.52], [-0.5, 0.3], [-0.3, 0.14], [-0.13, 0.2], [-0.14, 0],
];
/** A slim leaf point that carries a pearl. */
const SPIKE: Pt[] = [[0.5, 0], [0.22, 0.35], [0.14, 0.75], [0, 1], [-0.14, 0.75], [-0.22, 0.35], [-0.5, 0]];

export function crownLayers(view: CrownView): CrownLayer[] {
  const layers: CrownLayer[] = [];
  const add = (role: CrownRole, z: number, pts: Pt[], ink = false) => layers.push({ pts, role, z, ink });

  // Velvet cap filling the ring, with a soft fold of light.
  add("velvet", 0.016, outline([[-0.37, 0.05], [-0.35, 0.2], [-0.2, 0.3], [0, 0.32], [0.2, 0.3], [0.35, 0.2], [0.37, 0.05]]), true);
  add("velvetLight", 0.018, outline([[-0.29, 0.14], [-0.22, 0.25], [-0.07, 0.29], [-0.16, 0.22], [-0.23, 0.14]]));

  // Eight points round the ring, fleurs and pearl spikes in turn.
  for (let k = 0; k < 8; k++) {
    const angle = (k / 8) * Math.PI * 2 + YAW[view];
    const depth = Math.cos(angle);
    const x = Math.sin(angle) * CROWN_RADIUS;
    const near = depth > -0.01;
    const fleur = k % 2 === 0;
    const h = (fleur ? 0.25 : 0.16) * (near ? 1 : 0.85);
    const w = (fleur ? 0.19 : 0.1) * Math.max(0.4, Math.abs(depth));
    const foot = bandBase(x) + BAND - 0.015 + (near ? 0 : 0.05);
    const cx = x * 1.03;
    const place = (shape: Pt[]): Pt[] => shape.map(([px, py]) => [cx + px * w, foot + py * h]);
    const role: CrownRole = near ? "gold" : "goldDark";
    const z = near ? 0.03 : 0.012;
    add(role, z, place(fleur ? FLEUR : SPIKE), true);
    add("pearl", z + 0.002, oval(cx, foot + h + 0.014, 0.024, 0.024), true);
    if (near && fleur) {
      add("goldLight", z + 0.001, place([[-0.02, 0.1], [-0.07, 0.6], [-0.01, 0.9], [0.01, 0.55], [0.03, 0.1]]));
      add("goldDark", z + 0.001, place([[-0.24, 0.2], [0.24, 0.2], [0.24, 0.29], [-0.24, 0.29]]));
    }
  }

  // Band: body, shaded foot and far side, raised rims and a gleam.
  add("gold", 0.022, strip(0, BAND), true);
  add("goldDark", 0.024, strip(0.012, 0.045));
  add("goldDark", 0.0245, strip(0.02, BAND - 0.01, CROWN_RADIUS * 0.66, CROWN_RADIUS * 0.98));
  add("goldLight", 0.026, strip(0, 0.022));
  add("goldLight", 0.026, strip(BAND - 0.022, BAND));
  add("goldLight", 0.027, strip(0.045, BAND - 0.03, -CROWN_RADIUS * 0.82, -CROWN_RADIUS * 0.66));

  // Set stones and the pearls between them, turning with the ring.
  const stones: CrownRole[] = ["ruby", "sapphire", "emerald", "sapphire", "ruby", "emerald", "sapphire", "emerald"];
  for (let k = 0; k < 16; k++) {
    const angle = (k / 16) * Math.PI * 2 + YAW[view];
    const depth = Math.cos(angle);
    if (depth < 0.2) continue;
    const x = Math.sin(angle) * CROWN_RADIUS * 1.01;
    const y = bandBase(x) + BAND * 0.52;
    if (k % 2 === 1) {
      add("pearl", 0.032, oval(x, y, 0.016 * depth, 0.016));
      continue;
    }
    const front = k === 0;
    const rx = (front ? 0.05 : 0.034) * depth;
    const ry = front ? 0.043 : 0.032;
    add("goldLight", 0.032, oval(x, y, rx + 0.014, ry + 0.012), true);
    add(stones[k / 2]!, 0.034, oval(x, y, rx, ry));
    add("glint", 0.036, oval(x - rx * 0.35, y + ry * 0.35, rx * 0.28, ry * 0.24, 8));
  }
  return layers;
}
