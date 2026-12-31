/** The ground of a described place: landforms added together, the layers under it and what covers it. Metres. Pure. */
import { smooth } from "./smooth.ts";

export const FORM_KINDS = ["plain", "shelf", "slope", "cliff", "channel", "basin", "hill", "ridge"] as const;
export type FormKind = (typeof FORM_KINDS)[number];
/** What can cover the ground, and what can lie under it. */
export const SURFACES = ["grass", "dry-grass", "sand", "snow", "rock", "mud", "asphalt", "concrete"] as const;
export type SurfaceKind = (typeof SURFACES)[number];
export const LAYERS = ["topsoil", "sand", "clay", "gravel", "rock", "basalt"] as const;
export type LayerKind = (typeof LAYERS)[number];
export const WATERS = ["sea", "river", "lake"] as const;
export const AROUND = ["trees", "palms", "pines", "rocks", "houses", "buildings", "mountains"] as const;
export type AroundKind = (typeof AROUND)[number];

type XZ = readonly [number, number];
export type Form = { id: string; kind: FormKind; /** Middle, as x and z. */ at: XZ; /** Along its own length, and across. */ size: XZ; /** Metres up, or down when negative. */ height: number; /** Degrees about the upright. */ turn?: number };
export type Layer = { material: LayerKind; thick: number };
export type WaterBody = { id: string; kind: (typeof WATERS)[number]; level: number; /** Everywhere below its level when absent. */ area?: { at: XZ; size: XZ }; flow?: { toward: XZ; speed: number }; rough?: number };
export type SurfacePatch = { material: SurfaceKind; at?: XZ; size?: XZ; turn?: number; above?: number; below?: number };
export type Around = { kind: AroundKind; at?: XZ; size?: XZ; density: number };
export type LandPlace = {
  kind: "land"; size: XZ; /** Height of the ground where no landform reaches. */ base: number;
  forms: readonly Form[]; layers: readonly Layer[]; water: readonly WaterBody[]; surfaces: readonly SurfacePatch[]; around: readonly Around[];
};

/** A spot seen from a turned rectangle's own middle: along it, then across. */
export function within(at: XZ, turn: number | undefined, x: number, z: number): [number, number] {
  const [dx, dz] = [x - at[0], z - at[1]];
  if (!turn) return [dx, dz];
  const a = (turn * Math.PI) / 180;
  return [dx * Math.cos(a) + dz * Math.sin(a), dz * Math.cos(a) - dx * Math.sin(a)];
}

/** An uneven line, -1 to 1, so that no edge is ruled. */
const wander = (n: number, seed: number) => 0.5 * Math.sin(n * 0.23 + seed) + 0.3 * Math.sin(n * 0.61 + seed * 2.7) + 0.2 * Math.sin(n * 1.37 + seed * 5.1);
/** 1 inside a rectangle, 0 outside, blended over `edge` metres inside its border. */
const flat = (u: number, v: number, size: XZ, edge: number) => smooth(0, edge, size[0] / 2 - Math.abs(u)) * smooth(0, edge, size[1] / 2 - Math.abs(v));

/** What one landform adds to the ground at a spot. */
export function formHeight(f: Form, x: number, z: number): number {
  const [u, v] = within(f.at, f.turn, x, z);
  const [long, wide] = f.size, seed = f.at[0] * 0.7 + f.at[1] * 1.3;
  switch (f.kind) {
    case "plain": return f.height * flat(u, v, f.size, Math.min(long, wide) * 0.25);
    case "shelf": return f.height * flat(u, v, f.size, Math.min(long, wide) * 0.1);
    // These two rise along their length and stay up beyond it.
    case "slope": {
      const run = u + wander(v, seed) * Math.min(1.5, long * 0.06), t = Math.min(1, Math.max(0, run / long + 0.5));
      return f.height * (0.45 * t + 0.55 * smooth(0, 1, t));
    }
    case "cliff": {
      const run = u + wander(v, seed) * Math.min(3, long * 0.35);
      return f.height * (0.82 * smooth(-long * 0.22, long * 0.22, run) + 0.18 * smooth(-long / 2, long / 2, run));
    }
    case "channel": {
      const middle = wander(u * 0.35, seed) * wide * 0.12;
      return f.height * (1 - smooth(wide * 0.2, wide * 0.5, Math.abs(v - middle))) * smooth(0, wide * 0.6, long / 2 - Math.abs(u));
    }
    case "basin": return f.height * (1 - smooth(0.45, 1, Math.hypot(u / (long / 2), v / (wide / 2)) * (1 + 0.05 * wander(Math.atan2(v, u) * 9, seed))));
    case "hill": return f.height * (1 - smooth(0, 1, Math.hypot(u / (long / 2), v / (wide / 2)) * (1 + 0.07 * wander(Math.atan2(v, u) * 7, seed))));
    case "ridge": {
      const across = Math.abs(v + wander(u, seed) * wide * 0.08) / (wide / 2);
      const top = 1 + 0.16 * wander(u * 1.6, seed) + 0.07 * wander(v * 2.3 + u, seed + 2);
      return across >= 1 ? 0 : f.height * (0.6 * (1 - across) + 0.4 * (1 - smooth(0, 1, across))) * top * smooth(0, long * 0.3, long / 2 - Math.abs(u));
    }
  }
}

export const landGround = (p: LandPlace, x: number, z: number): number => p.forms.reduce((y, f) => y + formHeight(f, x, z), p.base);

/** How far below the untouched ground each layer ends; the last has no end. */
export function layerEnds(p: LandPlace): { material: LayerKind; to: number }[] {
  let down = 0;
  return p.layers.map((l, i) => ({ material: l.material, to: i === p.layers.length - 1 ? Infinity : (down += l.thick) }));
}
const HARD: ReadonlySet<LayerKind> = new Set(["rock", "basalt"]);
/** How deep a hole can go before it meets rock. */
export function digLimit(p: LandPlace): number {
  let down = 0;
  for (const l of p.layers) { if (HARD.has(l.material)) return down; down += l.thick; }
  return Infinity;
}

/** How much of each surface shows at a spot on the ground; the shares add up to 1. Later patches lie on top. */
export function surfaceAtSpot(p: LandPlace, x: number, y: number, z: number): Record<SurfaceKind, number> {
  const out = Object.fromEntries(SURFACES.map(s => [s, 0])) as Record<SurfaceKind, number>;
  p.surfaces.forEach((s, i) => {
    let k = 1;
    if (s.size) {
      const [u, v] = within(s.at ?? [0, 0], s.turn, x, z), made = s.material === "asphalt" || s.material === "concrete";
      const edge = made ? 0.3 : Math.min(3, Math.min(...s.size) * 0.2);
      k *= flat(u + (made ? 0 : wander(v, i)), v + (made ? 0 : wander(u, i + 3)), s.size, edge);
    }
    const ragged = y + 0.35 * wander(x + z * 0.7, i) * wander(z - x * 0.4, i + 1);
    if (s.above !== undefined) k *= smooth(s.above - 0.3, s.above + 0.3, ragged);
    if (s.below !== undefined) k *= 1 - smooth(s.below - 0.3, s.below + 0.3, ragged);
    if (i === 0) k = 1;
    for (const m of SURFACES) out[m] *= 1 - k;
    out[s.material] += k;
  });
  return out;
}

/** Metres between two of a kind at full density, how tall each is, and whether it would hide what is behind it. */
export const AROUND_SIZE: Record<AroundKind, { apart: number; tall: readonly [number, number]; hides: boolean }> = {
  trees: { apart: 5, tall: [4, 8], hides: true }, palms: { apart: 6, tall: [5, 9], hides: true }, pines: { apart: 4.5, tall: [6, 12], hides: true },
  rocks: { apart: 6, tall: [0.4, 1.8], hides: false }, houses: { apart: 14, tall: [4, 5.5], hides: true }, buildings: { apart: 22, tall: [12, 34], hides: true },
  mountains: { apart: 90, tall: [35, 80], hides: true },
};
export type AroundSpot = { kind: AroundKind; at: [number, number, number]; tall: number; /** 0 to 1, for small differences. */ own: number };

/** A steady number from 0 to 1. */
const chance = (a: number, b: number, c: number): number => {
  let h = Math.imul(a + 374761393, 668265263) ^ Math.imul(b + 1274126177, 2246822519) ^ Math.imul(c + 69069, 3266489917);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Nearer to the viewer than this, nothing tall is put down unless the script gives it an area. */
const OPEN = -7;
/** How far a mountain reaches from its middle, as a share of its height. */
export const MOUNTAIN_REACH = 1.15;

/** Sets a mountain's foot below the lowest ground (or open sea) round it, so that none hangs in the air, and keeps its peak where it was. */
function footed(p: LandPlace, x: number, z: number, tall: number): { y: number; tall: number } {
  const sea = Math.max(-Infinity, ...p.water.filter(b => !b.area).map(b => b.level)), middle = landGround(p, x, z);
  let low = middle;
  // A lower foot makes it wider, which can reach lower ground still.
  for (let n = 0; n < 4; n++) {
    const r = (tall + middle - low) * MOUNTAIN_REACH;
    for (let i = 0; i < 48; i++) { const a = (i * Math.PI) / 24; low = Math.min(low, Math.max(sea, landGround(p, x + Math.cos(a) * r, z + Math.sin(a) * r))); }
  }
  return { y: low - 3, tall: tall + middle - low };
}

/** Where the surroundings stand: on dry ground, off roads, clear of `taken` spots, and not between the viewer and the story. */
export function aroundSpots(p: LandPlace, taken: readonly { at: readonly [number, number, number]; size: readonly [number, number, number] }[] = []): AroundSpot[] {
  const out: AroundSpot[] = [];
  p.around.forEach((a, n) => {
    const { apart, tall, hides } = AROUND_SIZE[a.kind];
    if (a.density <= 0) return;
    // Mountains stand behind everything, round the edge of the place.
    if (a.kind === "mountains") {
      const count = Math.round(4 + 10 * a.density), far = Math.max(...p.size) / 2 + 110;
      for (let i = 0; i < count; i++) {
        const turn = -Math.PI * (0.04 + (0.92 * (i + 0.3 * chance(i, n, 1))) / count), r = far * (1 + 0.35 * chance(i, n, 2));
        const [x, z] = [Math.cos(turn) * r * 1.15, Math.sin(turn) * r], y = landGround(p, x, z);
        // None stands out at sea.
        if (p.water.some(b => !b.area && y < b.level)) continue;
        const foot = footed(p, x, z, tall[0] + (tall[1] - tall[0]) * chance(i, n, 3));
        out.push({ kind: a.kind, at: [x, foot.y, z], tall: foot.tall, own: chance(i, n, 4) });
      }
      return;
    }
    const [w, d] = a.size ?? [p.size[0] * 1.5, p.size[1] * 1.2], [cx, cz] = a.at ?? [0, a.size ? 0 : -p.size[1] * 0.3];
    const step = apart / Math.sqrt(a.density), [nx, nz] = [Math.max(1, Math.round(w / step)), Math.max(1, Math.round(d / step))];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const loose = a.kind === "houses" || a.kind === "buildings" ? 0.25 : 0.85, id = i * 977 + j;
      const x = cx - w / 2 + ((i + 0.5 + loose * (chance(id, n, 5) - 0.5)) * w) / nx, z = cz - d / 2 + ((j + 0.5 + loose * (chance(id, n, 6) - 0.5)) * d) / nz;
      if (hides && !a.size && z > OPEN) continue;
      const y = landGround(p, x, z);
      if (p.water.some(b => y < b.level + 0.5 && (!b.area || (Math.abs(x - b.area.at[0]) < b.area.size[0] / 2 && Math.abs(z - b.area.at[1]) < b.area.size[1] / 2)))) continue;
      const s = surfaceAtSpot(p, x, y, z);
      if (s.asphalt + s.concrete > 0.1) continue;
      if (taken.some(t => Math.abs(x - t.at[0]) < t.size[0] / 2 + apart * 0.4 && Math.abs(z - t.at[2]) < t.size[2] / 2 + apart * 0.4)) continue;
      out.push({ kind: a.kind, at: [x, y, z], tall: tall[0] + (tall[1] - tall[0]) * chance(id, n, 7), own: chance(id, n, 8) });
    }
  });
  return out;
}

type Sight = { pos: readonly [number, number, number]; lookAt: readonly [number, number, number] };
/** Leaves out whatever tall thing the camera would meet, or would have between it and what it shows, at any time in the video. */
export function outOfSight(spots: readonly AroundSpot[], sights: readonly Sight[]): AroundSpot[] {
  return spots.filter(s => {
    if (!AROUND_SIZE[s.kind].hides || s.kind === "mountains") return true;
    const [x, y, z] = s.at, wide = s.tall * (s.kind === "houses" ? 0.85 : s.kind === "palms" ? 0.36 : 0.3) + 1;
    return !sights.some(({ pos: a, lookAt: b }) => {
      const [dx, dz] = [b[0] - a[0], b[2] - a[2]], long = Math.hypot(dx, dz) || 1;
      const t = Math.max(0, Math.min(0.92, ((x - a[0]) * dx + (z - a[2]) * dz) / (long * long)));
      // What is seen spreads out from the eye, so the way is as wide as the picture there.
      const near = Math.hypot(a[0] + dx * t - x, a[2] + dz * t - z) < wide + 0.16 * long * t;
      return near && a[1] + (b[1] - a[1]) * t < y + s.tall * 1.15 + 0.5;
    });
  });
}
