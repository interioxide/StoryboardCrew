/** The ground of a living world: banks, river bed and the holes dug in it. Metres. Pure. */
import { digLimit, landGround, type AroundSpot, type LandPlace } from "./land.ts";
import { smooth } from "./smooth.ts";
import type { Pit, Place, RiverPlace } from "./types.ts";

export { smooth };

/** A river's usual height. */
export const usualWater = (p: RiverPlace): number => -p.depth * 0.25;
export const rockTop = (p: RiverPlace): number => -(p.depth + p.soil);
/** The river's middle: straight where the bridge is, winding away from it. */
export const riverMiddle = (z: number): number => 6 * (1 - Math.cos(z / 26)) * Math.sign(z || 1);

const FRONT = 80;
/** Where the ground ends toward the viewer when nothing is sliced: far enough to lie behind the camera. */
export const frontOf = (p: Place): number => (p.kind === "river" ? FRONT : Math.max(FRONT, p.size[0] * 1.3));
/** Where land and water end toward the viewer: far off, or drawn back to the bridge line by a slice. */
export const frontEdge = (slice: number, front = FRONT): number => front * (1 - slice) ** 2;
/** How open a slice is when its edge passes z. */
export const sliceAt = (z: number, front = FRONT): number => 1 - Math.sqrt(Math.min(1, Math.max(0, z / front)));

/** Ground before any digging. */
export function wildGround(p: Place, x: number, z: number): number {
  if (p.kind === "land") return landGround(p, x, z);
  const off = Math.abs(x - riverMiddle(z));
  const bank = p.width / 2;
  const slope = Math.min(bank * 0.6, p.depth * 0.9);
  const land = -p.depth * (1 - smooth(bank - slope, bank, off));
  const far = smooth(bank + 16, bank + 70, off) * 14 + smooth(45, 140, -z) * 10;
  return land + far * (0.75 + 0.25 * Math.sin(x * 0.07 + z * 0.05));
}

/** Width of a pile of soil against its hole. */
export const PILE = 0.95;

/** How far raised ground stands above where it was. A broken lift moves one side of its line and leaves the other. */
function lifted(pits: readonly Pit[], x: number, z: number): number {
  let up = 0;
  for (const { rise, amount, radius, ...at } of pits) {
    if (!rise) continue;
    const [dx, dz] = [x - at.x, z - at.z];
    const near = 1 - smooth(rise.broken === undefined ? 0 : 0.35, 1, Math.hypot(dx, dz) / radius);
    if (near <= 0) continue;
    const a = ((rise.broken ?? 0) * Math.PI) / 180;
    const side = rise.broken === undefined ? 1 : smooth(-0.15, 0.15, dx * Math.cos(a) - dz * Math.sin(a) + 0.25 * Math.sin((dx * Math.sin(a) + dz * Math.cos(a)) * 0.8));
    up += rise.height * amount * near * side;
  }
  return up;
}

/** Ground with its holes and the soil out of them; none goes into the rock. */
export function groundAt(p: Place, pits: readonly Pit[], x: number, z: number): number {
  let hole = 0, pile = 0;
  for (const pit of pits) {
    if (pit.rise) continue;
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
  if (p.kind === "land") {
    const wild = landGround(p, x, z) + lifted(pits, x, z);
    return hole === 0 ? wild + pile : wild - Math.min(hole, Math.max(0, digLimit(p)));
  }
  const wild = wildGround(p, x, z);
  return hole === 0 ? wild + pile : Math.max(Math.min(wild, rockTop(p)), wild - hole, rockTop(p));
}

/** Surroundings as they stand now: whatever the ground under them was dug from or lifted by, they go with it. */
export function onGround(p: LandPlace, pits: readonly Pit[], spots: readonly AroundSpot[]): readonly AroundSpot[] {
  if (pits.length === 0) return spots;
  return spots.map(s => {
    const [x, y, z] = s.at, moved = s.kind === "mountains" ? 0 : groundAt(p, pits, x, z) - landGround(p, x, z);
    return moved === 0 ? s : { ...s, at: [x, y + moved, z] };
  });
}
