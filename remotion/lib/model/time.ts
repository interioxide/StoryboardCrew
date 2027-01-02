/** How shown time relates to real time, and curves computed once by the planner. Pure. */

/** The fastest a part is shown turning, so it can still be followed. */
export const SHOWN_RPM = 20;

/** How many times slower than real the model is shown; 1 when the real speed is already readable. */
export function slowdown(rpms: readonly number[], shownRpm = SHOWN_RPM): number {
  const fastest = Math.max(0, ...rpms.map(Math.abs));
  return fastest > shownRpm ? fastest / shownRpm : 1;
}

/** A process of `realS` seconds shown in `shownS`: how many times faster (above 1) or slower (below 1). */
export const speedUp = (realS: number, shownS: number) => realS / shownS;

export type Curve = { stepS: number; values: number[] };

export const CURVE_LIMIT_BYTES = 2 * 1024 * 1024;

/** Samples a time-stepped result once, so drawing a frame never has to replay the steps before it. */
export function sampleCurve(fn: (tS: number) => number, seconds: number, fps: number): Curve {
  const n = Math.ceil(seconds * fps) + 1;
  return { stepS: 1 / fps, values: Array.from({ length: n }, (_, i) => Number(fn(i / fps).toPrecision(6))) };
}

export function curveAt({ stepS, values }: Curve, tS: number): number {
  const x = Math.min(values.length - 1, Math.max(0, tS / stepS));
  const i = Math.floor(x);
  const a = values[i]!;
  return a + ((values[i + 1] ?? a) - a) * (x - i);
}

export const curveBytes = (curves: Record<string, Curve>) => JSON.stringify(curves).length;
