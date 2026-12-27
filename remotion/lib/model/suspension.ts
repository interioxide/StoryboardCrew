/**
 * A suspension bridge's main cables under an even deck load: the cable hangs in a parabola, and the sideways part of
 * its pull follows from load, span and sag. Pure; metres, newtons. A vehicle is small beside the deck's weight, so
 * the cable's shape stays fixed and it only loads the hangers near it.
 */
export const GRAVITY = 9.81;

/** The sideways part of the pull in all the cables together: w·L²/(8d). */
export const horizontalTension = (loadPerMetre: number, span: number, sag: number) => (loadPerMetre * span * span) / (8 * sag);

/** How far a cable hangs below the straight line between its ends, `u` of the way along. */
export const sagAt = (u: number, sag: number) => 4 * sag * u * (1 - u);

/** The pull in a cable where it is steepest, at its higher support. */
export function peakTension(horizontal: number, span: number, sag: number, rise = 0): number {
  const slope = (4 * sag + Math.abs(rise)) / span;
  return horizontal * Math.hypot(1, slope);
}

/** How much of a vehicle's weight a hanger takes, the stiff deck spreading it over its neighbours. Illustrative spread. */
export function hangerShare(distance: number, reach: number): number {
  return Math.max(0, 1 - Math.abs(distance) / reach);
}
