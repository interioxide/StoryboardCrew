import type { DressingItemSpec, DressingKind } from "../../src/script/scriptJson.js";

/** [width, height, depth] in world units at character scale (1 m ≈ 1.5 units). */
export const DRESSING_FOOTPRINT: Record<DressingKind, [number, number, number]> = {
  sofa: [3.2, 1.3, 1.4],
  armchair: [1.4, 1.3, 1.3],
  lamp: [0.6, 0.9, 0.6],
  "floor-lamp": [0.7, 2.6, 0.7],
  plant: [0.9, 1.6, 0.9],
  poster: [1.0, 1.4, 0.05],
  calendar: [0.6, 0.9, 0.03],
  "wall-phone": [0.35, 0.5, 0.15],
  fridge: [1.1, 2.7, 1.0],
  counter: [2.4, 1.4, 1.0],
  bed: [2.4, 0.9, 3.2],
  nightstand: [0.8, 0.9, 0.7],
  clock: [0.5, 0.5, 0.1],
  rug: [3.0, 0.02, 2.0],
  window: [1.6, 1.8, 0.1],
  door: [1.35, 3.1, 0.12],
  desk: [2.4, 1.15, 1.1],
  chair: [0.8, 1.4, 0.8],
  bookshelf: [1.6, 2.7, 0.5],
  tv: [1.6, 1.0, 0.15],
  mug: [0.15, 0.17, 0.15],
  pumpkin: [0.5, 0.4, 0.5],
  "sticky-note": [0.25, 0.25, 0.01],
  sign: [1.4, 2.2, 0.15],
  fence: [3.0, 1.4, 0.1],
  bush: [1.5, 1.1, 1.2],
  car: [4.5, 2.1, 2.4],
  streetlight: [0.4, 6.0, 0.4],
  "trash-can": [0.7, 1.3, 0.7],
  crate: [1.0, 1.0, 1.0],
};

/** Wall-mounted kinds: `pos` is their centre on the wall, not a floor base. */
export const WALL_DRESSING = new Set<DressingKind>(["poster", "calendar", "wall-phone", "clock", "window", "sticky-note"]);

/** Top of the floor dressing item covering ground point (x, z) — e.g. a bed for a character lying in it — else 0. */
export function surfaceHeightAt(items: Pick<DressingItemSpec, "kind" | "pos" | "rotY" | "scale">[], x: number, z: number): number {
  let top = 0;
  for (const d of items) {
    if (WALL_DRESSING.has(d.kind)) continue;
    const [w, h, dd] = DRESSING_FOOTPRINT[d.kind];
    const sc = d.scale ?? 1;
    const a = -(d.rotY ?? 0);
    const rx = x - d.pos[0];
    const rz = z - d.pos[2];
    const lx = rx * Math.cos(a) + rz * Math.sin(a);
    const lz = -rx * Math.sin(a) + rz * Math.cos(a);
    if (Math.abs(lx) <= (w * sc) / 2 && Math.abs(lz) <= (dd * sc) / 2) top = Math.max(top, d.pos[1] + h * sc);
  }
  return top;
}
