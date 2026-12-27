/** How a long wave crosses water and grows at the coast. Pure; depths and heights in any one length unit. */
export const GRAVITY = 9.81;

/** Metres a second over water `depth` metres deep. */
export const waveSpeed = (depth: number) => Math.sqrt(GRAVITY * Math.max(0, depth));

/** A wave's height over `depth`, having been `height` over `deep`: the same energy in shallower water stands taller. */
export const shoaled = (height: number, deep: number, depth: number) => height * (deep / depth) ** 0.25;

/** A seafloor seen from the side: deep, then a slope from `slopeAt` up to a shelf that ends at the beach. */
export type Coast = { left: number; right: number; deep: number; shelf: number; slopeAt: number; shelfAt: number; shoreAt: number; land: number };

/** Height of the ground at `x`, the sea's surface at 0. */
export function bed(c: Coast, x: number): number {
  const between = (from: number, to: number, a: number, b: number) => a + ((b - a) * Math.min(1, Math.max(0, (x - from) / (to - from))));
  if (x <= c.slopeAt) return -c.deep;
  if (x <= c.shelfAt) return between(c.slopeAt, c.shelfAt, -c.deep, -c.shelf);
  if (x <= c.shoreAt) return between(c.shelfAt, c.shoreAt, -c.shelf, 0);
  return between(c.shoreAt, c.right, 0, c.land);
}

/** Depth used for a wave: never less than a twentieth of the shelf, where this relation stops holding. */
export const depthAt = (c: Coast, x: number) => Math.max(c.shelf / 20, -bed(c, x));

/** Where the crest leaving `from` toward `way` (1 or -1) is after `seconds`. */
export function crestAt(c: Coast, from: number, way: number, seconds: number, perMetre = 1000): number {
  let x = from;
  let left = seconds;
  const step = (c.right - c.left) / 800;
  while (left > 0 && x >= c.left - step && x < c.shoreAt) {
    const v = waveSpeed(depthAt(c, x) / perMetre) * perMetre;
    const dt = Math.min(left, step / v);
    x += way * v * dt;
    left -= dt;
  }
  return x;
}
