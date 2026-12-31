/** The ground of a living world: banks, river bed and the holes dug in it. Metres. Pure. */
import type { Pit, Place } from "./types.ts";

export const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Water's usual height. */
export const usualWater = (p: Place): number => -p.depth * 0.25;
export const rockTop = (p: Place): number => -(p.depth + p.soil);
/** The river's middle: straight where the bridge is, winding away from it. */
export const riverMiddle = (z: number): number => 6 * (1 - Math.cos(z / 26)) * Math.sign(z || 1);

const FRONT = 80;
/** Where land and water end toward the viewer: far off, or drawn back to the bridge line by a slice. */
export const frontEdge = (slice: number): number => FRONT * (1 - slice) ** 2;
/** How open a slice is when its edge passes z. */
export const sliceAt = (z: number): number => 1 - Math.sqrt(Math.min(1, Math.max(0, z / FRONT)));

/** Ground before any digging. */
export function wildGround(p: Place, x: number, z: number): number {
  const off = Math.abs(x - riverMiddle(z));
  const bank = p.width / 2;
  const slope = Math.min(bank * 0.6, p.depth * 0.9);
  const land = -p.depth * (1 - smooth(bank - slope, bank, off));
  const far = smooth(bank + 16, bank + 70, off) * 14 + smooth(45, 140, -z) * 10;
  return land + far * (0.75 + 0.25 * Math.sin(x * 0.07 + z * 0.05));
}

/** Width of a pile of soil against its hole. */
export const PILE = 0.95;

/** Ground with its holes and the soil out of them; none goes into the rock. */
export function groundAt(p: Place, pits: readonly Pit[], x: number, z: number): number {
  let hole = 0, pile = 0;
  for (const pit of pits) {
    const [dx, dz] = [x - pit.x, z - pit.z];
    const turn = Math.atan2(dz, dx);
    // The rim wanders inward only, so a hole never reaches past its radius.
    const d = Math.hypot(dx, dz) / pit.radius / (0.92 + 0.045 * Math.sin(turn * 3 + pit.x) + 0.035 * Math.sin(turn * 7 + pit.z));
    if (d < 1) hole = Math.max(hole, pit.depth * pit.amount * (1 - smooth(0.66, 1, d)));
    if (pit.pile) {
      const [px, pz] = [x - pit.pile.x, z - pit.pile.z];
      const r = Math.hypot(px, pz) / (pit.radius * PILE) / (0.94 + 0.06 * Math.sin(Math.atan2(pz, px) * 5));
      if (r < 1) pile = Math.max(pile, pit.depth * pit.amount * 0.85 * (1 - smooth(0, 1, r)));
    }
  }
  const wild = wildGround(p, x, z);
  return hole === 0 ? wild + pile : Math.max(Math.min(wild, rockTop(p)), wild - hole, rockTop(p));
}
