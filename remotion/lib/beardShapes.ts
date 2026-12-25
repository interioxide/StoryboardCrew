/**
 * Front-view beard geometry, in the facial-hair group's space (head units minus FACIAL_HAIR_Y):
 * the nose sits near y = 0.02, the mouth near y = -0.07 and the chin near y = -0.30.
 */
import type { Pt } from "./profileShapes.js";

export const FACIAL_HAIR_Y = 0.28;

export type FrontBeardStyle = "beard" | "full-beard" | "long-beard" | "goatee";

export type BeardShape = {
  /** Inked silhouette: control points for a smoothed closed outline. */
  outline: Pt[];
  /** Darker locks that give the hair volume (closed polygons, no ink). */
  shadows: Pt[][];
  /** Lighter locks where the light catches (closed polygons, no ink). */
  lights: Pt[][];
};

/** A tapered, curved lock of hair from root to tip. `bend` bows it sideways. */
export function lock(from: Pt, to: Pt, bend: number, width: number, steps = 8): Pt[] {
  const [x0, y0] = from;
  const [x1, y1] = to;
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = -(y1 - y0) / len;
  const ny = (x1 - x0) / len;
  const side = (w: number): Pt[] =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps;
      const off = 4 * t * (1 - t) * (bend + w);
      return [x0 + (x1 - x0) * t + nx * off, y0 + (y1 - y0) * t + ny * off];
    });
  return [...side(width / 2), ...side(-width / 2).slice(1, -1).reverse()];
}

const mirrorPt = ([x, y]: Pt): Pt => [-x, y];

/**
 * A symmetric outline from its right half: `edge` runs from the right sideburn tip down to the
 * centre of the chin (x = 0 last), `cheek` runs from under the nose out and up to the sideburn.
 */
function symmetric(edge: Pt[], cheek: Pt[]): Pt[] {
  const leftEdge = edge.slice(0, -1).reverse().map(mirrorPt);
  const leftCheek = cheek.slice(1).reverse().map(mirrorPt);
  return [...edge, ...leftEdge, ...leftCheek, ...cheek];
}

/** Locks placed on the right half and mirrored, plus a slight left/right difference from `bend`. */
function pairs(right: ReadonlyArray<readonly [Pt, Pt, number, number]>): Pt[][] {
  return right.flatMap(([a, b, bend, w]) => [lock(a, b, bend, w), lock(mirrorPt(a), mirrorPt(b), -bend * 0.8, w)]);
}

/** Cheek line: below the nose, round the mouth, up into a tapered sideburn. */
const CHEEK: Pt[] = [[0, 0.012], [0.09, 0.02], [0.19, -0.004], [0.27, 0.012], [0.322, 0.075], [0.345, 0.17], [0.362, 0.27]];

export const FRONT_BEARDS: Record<FrontBeardStyle, BeardShape> = {
  beard: {
    outline: symmetric(
      [[0.398, 0.3], [0.425, 0.17], [0.418, 0.02], [0.392, -0.1], [0.33, -0.2], [0.3, -0.21], [0.245, -0.29], [0.19, -0.29], [0.135, -0.345], [0.07, -0.33], [0, -0.37]],
      CHEEK,
    ),
    shadows: pairs([
      [[0.34, 0.05], [0.29, -0.17], 0.025, 0.026],
      [[0.22, -0.08], [0.17, -0.27], 0.02, 0.024],
      [[0.09, -0.15], [0.05, -0.32], 0.012, 0.022],
    ]),
    lights: pairs([
      [[0.37, 0.12], [0.35, -0.07], 0.018, 0.018],
      [[0.15, -0.13], [0.11, -0.28], 0.015, 0.02],
    ]),
  },
  "full-beard": {
    outline: symmetric(
      [[0.402, 0.31], [0.445, 0.17], [0.452, 0.01], [0.425, -0.11], [0.445, -0.18], [0.37, -0.23], [0.36, -0.33], [0.28, -0.34], [0.235, -0.44], [0.155, -0.415], [0.09, -0.495], [0.035, -0.455], [0, -0.515]],
      CHEEK,
    ),
    shadows: pairs([
      [[0.36, 0.08], [0.37, -0.2], 0.04, 0.032],
      [[0.27, -0.04], [0.25, -0.34], 0.035, 0.034],
      [[0.16, -0.14], [0.13, -0.42], 0.025, 0.03],
      [[0.055, -0.17], [0.075, -0.45], -0.02, 0.026],
    ]),
    lights: pairs([
      [[0.395, 0.14], [0.415, -0.07], 0.022, 0.02],
      [[0.215, -0.1], [0.185, -0.36], 0.028, 0.026],
      [[0.1, -0.2], [0.035, -0.42], 0.015, 0.022],
    ]),
  },
  "long-beard": {
    outline: symmetric(
      [[0.398, 0.3], [0.43, 0.15], [0.425, -0.02], [0.37, -0.17], [0.31, -0.22], [0.29, -0.32], [0.22, -0.34], [0.205, -0.47], [0.13, -0.47], [0.11, -0.62], [0.045, -0.6], [0, -0.72]],
      CHEEK,
    ),
    shadows: pairs([
      [[0.33, 0.03], [0.26, -0.3], 0.035, 0.028],
      [[0.19, -0.1], [0.14, -0.45], 0.035, 0.032],
      [[0.07, -0.16], [0.045, -0.6], -0.025, 0.028],
    ]),
    lights: pairs([
      [[0.37, 0.12], [0.355, -0.1], 0.02, 0.018],
      [[0.13, -0.17], [0.085, -0.54], 0.02, 0.024],
    ]),
  },
  goatee: {
    outline: symmetric(
      [[0.135, 0], [0.165, -0.09], [0.15, -0.2], [0.155, -0.27], [0.095, -0.3], [0.07, -0.385], [0.03, -0.365], [0, -0.43]],
      [[0, 0.012], [0.07, 0.016]],
    ),
    shadows: pairs([
      [[0.11, -0.1], [0.09, -0.29], 0.015, 0.022],
      [[0.04, -0.15], [0.035, -0.36], -0.01, 0.02],
    ]),
    lights: pairs([[[0.075, -0.13], [0.06, -0.3], 0.012, 0.016]]),
  },
};

export type BeardPlacement = {
  /** Local X offset inside the faceShift facial-features group. */
  x: number;
  /** Horizontal foreshortening scale in 3/4 views. */
  scaleX: number;
};

/**
 * Compute horizontal placement and foreshortening for a front/3/4 beard inside
 * the `faceShift`-translated facial-features group.
 *
 * - Mouth-centered styles (`goatee`) stay aligned with the mouth and mustache
 *   (`x = tqMouthShiftX`, `scaleX = tqMouthScaleX`) so they never detach onto
 *   the near cheek in 3/4 views.
 * - Full jaw-wrapping styles (`beard`, `full-beard`, `long-beard`) anchor back
 *   to head center (`-faceShift - 0.01`) so sideburns stay inside the head contour.
 */
export function frontBeardPlacement(
  style: FrontBeardStyle,
  isThreeQuarter: boolean,
  faceShift: number,
  tqMouthShiftX = 0,
  tqMouthScaleX = 1,
): BeardPlacement {
  if (!isThreeQuarter) return { x: 0, scaleX: 1 };
  if (style === "goatee") {
    return { x: tqMouthShiftX, scaleX: tqMouthScaleX };
  }
  return { x: -faceShift - 0.01, scaleX: 0.95 };
}
