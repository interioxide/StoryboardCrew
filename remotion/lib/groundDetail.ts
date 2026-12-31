/**
 * Small things that lie on natural ground: leaves, twigs, stones, shells and weeds. Pure. What lies in a patch of ground
 * follows from where that patch is, so it is the same in every frame and in every scene that shows it. Only nature is
 * listed here, so nothing can suit the wrong era.
 */
import { hash2i } from "./noise.ts";

export const BITS = ["leaf", "twig", "pebble", "stone", "shell", "weed"] as const;
export type Bit = (typeof BITS)[number];
/** What the ground is made of. Floors, roads and snow have no entry: nothing lies on them. */
export const SOILS = ["grass", "dirt", "sand", "shore", "rock"] as const;
export type Soil = (typeof SOILS)[number];
/** `trees` 1 where trees or palms stand near, 0 where none do. */
export type Ground = { soil: Soil; trees: number };

/** Share of patches that hold each thing, at full detail. A new soil needs one line here. */
const LIES: Record<Soil, (trees: number) => Partial<Record<Bit, number>>> = {
  grass: t => ({ leaf: 0.05 + 0.5 * t, twig: 0.015 + 0.1 * t, pebble: 0.06, stone: 0.012, weed: 0.05 }),
  dirt: t => ({ leaf: 0.02 + 0.22 * t, twig: 0.01 + 0.07 * t, pebble: 0.24, stone: 0.03, weed: 0.035 }),
  // Dry land: stones and tough weeds. Shells need a sea.
  sand: t => ({ leaf: 0.03 * t, twig: 0.02 * t, pebble: 0.11, stone: 0.02, weed: 0.02 }),
  shore: t => ({ leaf: 0.03 * t, twig: 0.02, pebble: 0.15, shell: 0.09 }),
  rock: () => ({ pebble: 0.24, stone: 0.05, weed: 0.02 }),
};
/** Smallest and largest, in metres. */
export const BIT_SIZE: Record<Bit, readonly [number, number]> = { leaf: [0.05, 0.11], twig: [0.1, 0.3], pebble: [0.012, 0.035], stone: [0.05, 0.12], shell: [0.02, 0.045], weed: [0.07, 0.16] };

/** A piece of ground to leave alone: `w` along x and `d` along z before it is turned. */
export type Block = { x: number; z: number; w: number; d: number; turn?: number };
export const blocked = (blocks: readonly Block[], x: number, z: number, margin = 0): boolean => blocks.some(b => {
  const dx = x - b.x, dz = z - b.z, reach = (b.w + b.d) / 2 + margin;
  if (Math.abs(dx) > reach || Math.abs(dz) > reach) return false;
  const c = Math.cos(b.turn ?? 0), s = Math.sin(b.turn ?? 0);
  return Math.abs(dx * c - dz * s) < b.w / 2 + margin && Math.abs(dx * s + dz * c) < b.d / 2 + margin;
});

export type Lying = { kind: Bit; x: number; z: number; size: number; /** Metres that grass holds it off the ground. */ up: number; /** Each 0 to 1. */ turn: number; tone: number };
/** Metres across a patch that holds at most one thing. */
const PATCH = 0.34;
const at = (i: number, j: number, seed: number) => hash2i(i, j, 5200 + seed);
/** Uneven over a metre or two, 0 to 1, so that things gather in places and leave others bare. */
function drift(x: number, z: number): number {
  const u = x / 1.7, v = z / 1.7, i = Math.floor(u), j = Math.floor(v), s = (t: number) => t * t * (3 - 2 * t), a = s(u - i), b = s(v - j);
  return (at(i, j, 1) * (1 - a) + at(i + 1, j, 1) * a) * (1 - b) + (at(i, j + 1, 1) * (1 - a) + at(i + 1, j + 1, 1) * a) * b;
}

export type DetailArea = {
  /** The middles of what is seen, and how far from them anything is laid. It thins out toward the edge. */
  round: readonly (readonly [x: number, z: number])[]; reach: number;
  /** 0 none to 1 thick. */
  amount: number;
  ground: (x: number, z: number) => Ground | null;
  /** True where nothing may lie. */
  keepClear: (x: number, z: number) => boolean;
};
export function groundDetail({ round, reach, amount, ground, keepClear }: DetailArea): Lying[] {
  if (amount <= 0 || round.length === 0) return [];
  const out: Lying[] = [], done = new Set<string>();
  for (const [mx, mz] of round) {
    const [i0, i1, j0, j1] = [Math.floor((mx - reach) / PATCH), Math.ceil((mx + reach) / PATCH), Math.floor((mz - reach) / PATCH), Math.ceil((mz + reach) / PATCH)];
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const x = (i + at(i, j, 2)) * PATCH, z = (j + at(i, j, 3)) * PATCH;
      if (Math.hypot(x - mx, z - mz) >= reach) continue;
      const key = `${i},${j}`;
      if (done.has(key)) continue;
      done.add(key);
      const far = Math.min(...round.map(([a, b]) => Math.hypot(x - a, z - b))) / reach;
      const chance = at(i, j, 4) / Math.max(1e-6, amount * (1 - far * far) * (0.25 + 1.5 * drift(x, z)));
      if (chance >= 1) continue;
      const g = ground(x, z);
      if (!g) continue;
      let sum = 0;
      const lies = LIES[g.soil](g.trees), kind = BITS.find(k => (sum += lies[k] ?? 0) > chance);
      if (!kind || keepClear(x, z)) continue;
      const [least, most] = BIT_SIZE[kind];
      // Small ones are commoner than large ones.
      out.push({ kind, x, z, size: least + (most - least) * at(i, j, 5) ** 1.6, up: g.soil === "grass" && (kind === "leaf" || kind === "twig") ? 0.02 + 0.04 * at(i, j, 8) : 0, turn: at(i, j, 6), tone: at(i, j, 7) });
    }
  }
  return out;
}

/** Nothing lies this near under a low camera, where a leaf would fill the picture. */
const LENS_SPACE = 1.7;
export const underLens = (eyes: readonly (readonly [number, number, number])[], x: number, z: number, floor = 0): boolean =>
  eyes.some(([ex, ey, ez]) => Math.hypot(ex - x, ey - floor, ez - z) < LENS_SPACE);
/** Points no nearer to each other than `gap`, in the order given. */
export function apart<T extends readonly number[]>(points: readonly T[], gap: number): T[] {
  const out: T[] = [];
  for (const p of points) if (!out.some(q => Math.hypot(...p.map((v, i) => v - q[i]!)) < gap)) out.push(p);
  return out;
}
