/**
 * Where blades of grass stand in an ordinary scene. Every blade has its own spot on the ground and never leaves it: as the
 * view moves on, blades far from its middle shrink away and others grow in on the far side. Pure.
 */
import { hash2i } from "./noise.ts";

/** Patches of grass that repeat every `every` metres, so that there is always one round the view. The small ones thicken the middle. */
const LAYERS = [{ every: 30, blades: 45000 }, { every: 18, blades: 15000 }, { every: 9, blades: 12000 }] as const;
export const BLADES = LAYERS.reduce((n, l) => n + l.blades, 0);
/** Share of a patch's reach at which its blades begin to shrink. */
const FULL = 0.65;
const at = (n: number, seed: number) => hash2i(n, seed, 977);

/** `i` names the blade, `far` is metres from the middle of the view, and `show` is 1 full-grown to 0 gone. */
export type Blade = { i: number; x: number; z: number; far: number; show: number };
export function grassBlades(middle: readonly [number, number], each: (b: Blade) => void): void {
  let i = 0;
  for (const { every, blades } of LAYERS) {
    const reach = every / 2, near = (own: number, mid: number) => own + every * Math.round((mid - own) / every);
    for (let k = 0; k < blades; k++, i++) {
      const x = near(at(i, 1) * every, middle[0]), z = near(at(i, 2) * every, middle[1]), far = Math.hypot(x - middle[0], z - middle[1]);
      if (far >= reach) continue;
      const u = Math.min(1, (1 - far / reach) / (1 - FULL));
      each({ i, x, z, far, show: u * u * (3 - 2 * u) });
    }
  }
}
