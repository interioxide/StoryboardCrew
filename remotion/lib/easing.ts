/**
 * Studio Motion & Easing Library (Phase 2.5).
 * Linear motion is banned unless explicitly flagged `{ mechanical: true }`.
 */

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

export type EasingName = "ease_in" | "ease_out" | "ease_in_out" | "back" | "elastic" | "bounce" | "linear";

export const easeIn = (t: number): number => {
  const x = clamp01(t);
  return x * x * x;
};

export const easeOut = (t: number): number => {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
};

export const easeInOut = (t: number): number => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

export const easeBack = (t: number, overshoot = 1.70158): number => {
  const x = clamp01(t);
  const c3 = overshoot + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + overshoot * Math.pow(x - 1, 2);
};

export const easeElastic = (t: number): number => {
  const x = clamp01(t);
  if (x === 0 || x === 1) return x;
  const c4 = (2 * Math.PI) / 3;
  return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
};

export const easeBounce = (t: number): number => {
  let x = clamp01(t);
  const n1 = 7.5625;
  const d1 = 2.75;
  if (x < 1 / d1) return n1 * x * x;
  if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75;
  if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375;
  return n1 * (x -= 2.625 / d1) * x + 0.984375;
};

/** Evaluates a named easing curve; throws if "linear" is used without `{ mechanical: true }`. */
export function evaluateEasing(name: EasingName, t: number, opts: { mechanical?: boolean } = {}): number {
  const x = clamp01(t);
  switch (name) {
    case "linear":
      if (!opts.mechanical) throw new Error('Linear easing is banned by the style bible unless flagged { mechanical: true }');
      return x;
    case "ease_in": return easeIn(x);
    case "ease_out": return easeOut(x);
    case "ease_in_out": return easeInOut(x);
    case "back": return easeBack(x);
    case "elastic": return easeElastic(x);
    case "bounce": return easeBounce(x);
  }
}

/** Smooth parabolic arc trajectory for heads, hands, and props (avoids robotic straight lines). */
export function arcPoint(
  from: [number, number],
  to: [number, number],
  t: number,
  arcHeight = -40,
): { x: number; y: number } {
  const u = easeInOut(t);
  const x = from[0] + (to[0] - from[0]) * u;
  const y = from[1] + (to[1] - from[1]) * u + 4 * arcHeight * u * (1 - u);
  return { x, y };
}

/** Pulls back briefly during anticipation (0..0.25), then surges with overshoot settle. */
export function anticipateThenMove(t: number, distance: number, anticipateRatio = 0.22): number {
  const x = clamp01(t);
  if (x < anticipateRatio) {
    const p = x / anticipateRatio;
    return -distance * 0.14 * Math.sin(p * Math.PI * 0.5);
  }
  const p = (x - anticipateRatio) / (1 - anticipateRatio);
  return -distance * 0.14 * (1 - p) + distance * easeBack(p, 1.4);
}

/** Strictly volume-preserving squash & stretch: scaleX * scaleY === 1 at every frame. */
export function squashStretch(t: number, maxAmount = 0.18): { scaleX: number; scaleY: number } {
  const x = clamp01(t);
  const wave = Math.sin(x * Math.PI * 2) * Math.exp(-3.2 * x) * maxAmount;
  const scaleY = Math.max(0.5, 1 + wave);
  const scaleX = 1 / scaleY;
  return { scaleX, scaleY };
}

/** Text/badge pop: 0 -> 1.10 -> 1.00 over normalized progress 0..1. */
export function popIn(t: number): { scale: number; opacity: number } {
  const x = clamp01(t);
  const scale = x < 0.7
    ? 1.1 * easeOut(x / 0.7)
    : 1.1 - 0.1 * easeInOut((x - 0.7) / 0.3);
  return { scale, opacity: clamp01(x * 3.5) };
}

/** Fast slide-in with decaying directional motion blur (px). */
export function slideInBlur(t: number, fromX = 240): { translateX: number; blurPx: number; opacity: number } {
  const x = clamp01(t);
  const e = easeOut(x);
  return {
    translateX: fromX * (1 - e),
    blurPx: Math.max(0, (1 - e) * 10),
    opacity: clamp01(x * 4),
  };
}

/** Heavy stamp slam from above with brief impact bounce. */
export function stampSlam(t: number): { scale: number; opacity: number; shakeY: number } {
  const x = clamp01(t);
  if (x < 0.55) {
    const p = easeIn(x / 0.55);
    return { scale: 2.0 - 1.0 * p, opacity: clamp01(p * 3), shakeY: 0 };
  }
  const p = (x - 0.55) / 0.45;
  return { scale: 1 + Math.sin(p * Math.PI) * 0.05, opacity: 1, shakeY: Math.sin(p * Math.PI * 3) * (1 - p) * 10 };
}

export function typewriter(text: string, t: number): string {
  const x = clamp01(t);
  return text.slice(0, Math.round(text.length * x));
}

export function highlightSweep(t: number): number {
  return easeOut(t);
}

export function counterUp(from: number, to: number, t: number): number {
  return Math.round(from + (to - from) * easeOut(t));
}

export function drawOnArrow(pathLength: number, t: number): number {
  return pathLength * (1 - easeInOut(t));
}

export function drawOnCircle(circumference: number, t: number): number {
  return circumference * (1 - easeOut(t));
}
