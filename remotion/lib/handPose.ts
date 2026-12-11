import type { HandShape } from "./actor3d.js";

/**
 * Hand shapes as matching parts, so one can turn into another. Units are the 160×160 hand drawing's: wrist at the
 * top, fingers pointing down, thumb on the left. The settled shapes themselves are drawn by hand in Character2D3D.
 */
export type HandPart = { x: number; y: number; w: number; h: number; rot: number };
export type HandDrawing = {
  /** Index to pinky. */
  fingers: HandPart[];
  thumb: HandPart;
  palm: HandPart;
  /** Curled fingers are drawn over the palm, open ones behind it. */
  curled: boolean;
};

const part = (x: number, y: number, w: number, h: number, rot = 0): HandPart => ({ x, y, w, h, rot });
const CURLED = [part(55, 86, 21, 30), part(74, 88, 21, 32), part(92, 87, 21, 30), part(109, 82, 19, 26, -0.08)];

const HANDS: Record<HandShape, Omit<HandDrawing, "curled">> = {
  open: {
    fingers: [part(58, 108, 22, 48, 0.12), part(78, 114, 22, 54, 0.02), part(97, 110, 21, 48, -0.08), part(114, 99, 19, 38, -0.2)],
    thumb: part(34, 68, 22, 42, 0.58),
    palm: part(83, 59, 78, 66),
  },
  point: {
    fingers: [part(62, 112, 23, 66, 0.04), ...CURLED.slice(1)],
    thumb: part(56, 72, 22, 42, 1.4),
    palm: part(82, 56, 76, 60),
  },
  fist: { fingers: CURLED, thumb: part(60, 68, 22, 44, 1.45), palm: part(82, 62, 80, 64) },
  thumbs_up: { fingers: CURLED, thumb: part(124, 62, 24, 54, 1.43), palm: part(80, 69, 68, 66) },
  thumbs_down: { fingers: CURLED, thumb: part(36, 62, 24, 54, 1.71), palm: part(80, 69, 68, 66) },
};

/** In-between drawings per change of shape. */
export const HAND_STEPS = 6;
/** Seconds the fingers take to change shape. */
export const HAND_CHANGE_SEC = 0.24;

/** Which in-between a changing hand is on: 0 = still the old shape, HAND_STEPS = fully the new one. */
export function handStep(secSinceChange: number): number {
  return Math.max(0, Math.min(HAND_STEPS, Math.round((secSinceChange / HAND_CHANGE_SEC) * HAND_STEPS)));
}

/** The hand `step` of the way from one shape to another. */
export function mixHands(from: HandShape, to: HandShape, step: number): HandDrawing {
  const k = step / HAND_STEPS;
  const m = (a: HandPart, b: HandPart): HandPart => {
    const n = (key: keyof HandPart) => a[key] + (b[key] - a[key]) * k;
    return { x: n("x"), y: n("y"), w: n("w"), h: n("h"), rot: n("rot") };
  };
  const a = HANDS[from];
  const b = HANDS[to];
  return {
    fingers: a.fingers.map((f, i) => m(f, b.fingers[i]!)),
    thumb: m(a.thumb, b.thumb),
    palm: m(a.palm, b.palm),
    curled: (k < 0.5 ? from : to) !== "open",
  };
}

/** The shape one hand is changing from. A hand holding a prop keeps its grip. */
export function changingFrom(
  hands: { left: HandShape; right: HandShape; step: number } | undefined,
  side: "left" | "right",
  holding: boolean,
): { shape: HandShape; step: number } | undefined {
  return hands && !holding ? { shape: hands[side], step: hands.step } : undefined;
}
