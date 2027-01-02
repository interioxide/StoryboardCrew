/** Degrees above the ground a camera starts at after a map: all but straight down. */
const FROM_ABOVE = 80;
/** Share of the scene spent tilting down to the block's own view. */
const OPENING = 0.3;

/**
 * The camera of a block that follows a north-up map: it opens looking down with north up, as the map did, then
 * tilts and turns to its own view. `t` is the share of the scene gone by.
 */
export function handOff(t: number, azimuth: number, elevation: number): { azimuth: number; elevation: number } {
  const open = Math.min(1, Math.max(0, t / OPENING));
  const settled = open * open * (3 - 2 * open);
  return { azimuth: azimuth * settled, elevation: elevation * settled + FROM_ABOVE * (1 - settled) };
}
