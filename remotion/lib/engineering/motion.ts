/** How the crank angle advances on screen: word-timed start, smooth ramps, and a hold that lands on an exact angle. */
export interface MotionSpec {
  startDeg: number;
  shownRpm: number;
  startS: number;
  /** When the engine begins to settle; it rests at `holdAtDeg`, or simply stops. */
  holdS?: number;
  holdAtDeg?: number;
}

/** Seconds to reach full speed, and to come to rest. */
const RAMP_S = 0.6;

/** Teeth on the crankshaft sprocket: the finest repeating feature that turns at crank speed. */
export const CRANK_SPROCKET_TEETH = 14;

const degPerSec = (m: MotionSpec) => m.shownRpm * 6;

/** Angle while spinning up and running, before any hold. */
function running(m: MotionSpec, t: number): number {
  const speed = degPerSec(m);
  const s = t - m.startS;
  if (s <= 0) return m.startDeg;
  const u = s / RAMP_S;
  return u < 1
    ? m.startDeg + speed * RAMP_S * (u ** 3 - u ** 4 / 2)
    : m.startDeg + (speed * RAMP_S) / 2 + speed * (s - RAMP_S);
}

/** When braking starts: as asked, or a little later so the engine comes to rest exactly on the hold angle. */
function brakeAtS(m: MotionSpec): number {
  const speed = degPerSec(m);
  const asked = Math.max(m.holdS!, m.startS + RAMP_S);
  if (m.holdAtDeg === undefined) return asked;
  const earliest = running(m, asked) + (speed * RAMP_S) / 2;
  const target = m.holdAtDeg + 720 * Math.ceil((earliest - m.holdAtDeg) / 720);
  return asked + (target - earliest) / speed;
}

/** When the machine stands still after a hold; 0 when it never moves, Infinity when it never holds. */
export function settledAtS(m: MotionSpec): number {
  if (degPerSec(m) <= 0) return 0;
  return m.holdS === undefined ? Infinity : brakeAtS(m) + RAMP_S;
}

export function crankAngleAt(m: MotionSpec, tSec: number): number {
  const speed = degPerSec(m);
  if (speed <= 0) return m.startDeg;
  if (m.holdS === undefined) return running(m, tSec);
  const brakeAt = brakeAtS(m);
  if (tSec <= brakeAt) return running(m, tSec);
  const u = Math.min(1, (tSec - brakeAt) / RAMP_S);
  return running(m, brakeAt) + speed * RAMP_S * (u - u ** 3 + u ** 4 / 2);
}

/** How many times slower than the real machine the shown motion is; null when held still. */
export function slowedFactor(realRpm: number, shownRpm: number): number | null {
  return shownRpm > 0 ? Number((realRpm / shownRpm).toPrecision(2)) : null;
}

/** Fastest speed at which the sprocket teeth still read: at most a third of their spacing per frame. */
export function maxShownRpm(fps: number): number {
  return Math.floor(((360 / CRANK_SPROCKET_TEETH / 3) * fps) / 6);
}
