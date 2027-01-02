/**
 * Layered ground: a block of rock seen from its front face, x to the right and y up. Layers are stacked profiles,
 * so they cannot cross; a fault splits the block and one side moves as a whole. Pure; lengths in any one unit.
 */
export const ROCKS = ["soil", "sandstone", "limestone", "shale", "basalt", "granite", "mantle", "sediment", "ash", "magma"] as const;
export type Rock = (typeof ROCKS)[number];
/** Rock that water dissolves, so caves can form in it. */
export const DISSOLVES: readonly Rock[] = ["limestone"];

export type FaultKind = "normal" | "reverse" | "strike-slip";
export type Vec3 = [number, number, number];

/** How much a boundary is lifted by folding at `x`. */
export const foldAt = (x: number, height: number, length: number) => (height && length ? height * Math.sin((2 * Math.PI * x) / length) : 0);

/** Where the fault plane is at height `y`. It leans up to the right; at 90 degrees it is upright. */
export const faultX = (y: number, faultAt: number, dip: number) => faultAt + (dip >= 89.9 ? 0 : y / Math.tan((dip * Math.PI) / 180));

/**
 * The way the left side goes when the fault slips. It overlies the plane: it drops down it when the block is
 * pulled apart (normal), rides up it when squeezed (reverse), and slides toward the viewer past the right side
 * (strike-slip).
 */
export function slipDirection(kind: FaultKind, dip: number): Vec3 {
  if (kind === "strike-slip") return [0, 0, 1];
  const a = (dip * Math.PI) / 180;
  return kind === "normal" ? [-Math.cos(a), -Math.sin(a), 0] : [Math.cos(a), Math.sin(a), 0];
}

/**
 * How far a point of the moving side has moved. While the fault is locked the rock far from it moves and the rock
 * on it does not, so the ground bends (`strain` 0 to 1); at the break the rest catches up and every point on that
 * side has moved by the whole slip.
 */
export function slipped(distance: number, slip: number, strain: number, broken: number, width: number): number {
  const stuck = Math.exp(-Math.max(0, distance) / width);
  return slip * strain * (1 - stuck * (1 - broken));
}

/** Seconds for a wave at `speed` to cover `distance`. */
export const arrival = (distance: number, speed: number) => distance / speed;

/** How many times more energy an earthquake of magnitude `a` releases than one of magnitude `b`. */
export const energyRatio = (a: number, b: number) => 10 ** (1.5 * (a - b));

/** Layers listed bottom first must get younger upward: each age no greater than the one below. */
export function olderOnTop(layers: { name: string; age: number }[]): string | null {
  for (let i = 1; i < layers.length; i++) {
    if (layers[i]!.age > layers[i - 1]!.age) return `${layers[i]!.name} is older than ${layers[i - 1]!.name} below it`;
  }
  return null;
}

export type BoundaryKind = "apart" | "collide" | "sink";
export type PlateSide = "left" | "right";

/**
 * Where a point of a plate is once the two sides have closed or opened by `distance` in all. Apart, each side goes
 * half the way and the new crust between them stretches with them. Colliding, the crust near the join (`width` each
 * way) has nowhere to go but up, from its `base`. A sinking plate keeps its shape: it is its rock that travels.
 */
export function drifted(kind: BoundaryKind, side: PlateSide | "new", [x, y, z]: Vec3, distance: number, width: number, base: number): Vec3 {
  if (kind === "sink" || !distance) return [x, y, z];
  const half = distance / 2;
  const sign = side === "left" ? -1 : side === "right" ? 1 : Math.sign(x);
  if (kind === "apart") return [x + sign * half, y, z];
  const near = Math.max(0, 1 - Math.abs(x) / width);
  return [x - sign * half * Math.min(1, Math.abs(x) / width), y + Math.max(0, y - base) * (half / width) * near * 2, z];
}
