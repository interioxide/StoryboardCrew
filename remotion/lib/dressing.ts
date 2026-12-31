import type { CharacterSpec, DressingItemSpec, DressingKind, Scene3dSpec } from "../../src/script/scriptJson.js";

/** Grounding & dimensional specs for sculpted vehicles (bottom of every tire sits exactly at y = 0). */
export const VEHICLE_SPECS = {
  sedan: { wheelRadius: 0.44, wheelCenterY: 0.44, length: 4.64, height: 1.96, width: 2.24 },
  motorcycle: { wheelRadius: 0.42, wheelCenterY: 0.42, length: 2.55, height: 1.42, width: 0.86 },
} as const;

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
  flowers: [1.6, 0.72, 1.1],
  car: [4.64, 1.96, 2.24],
  motorcycle: [2.55, 1.42, 0.86],
  streetlight: [0.4, 6.0, 0.4],
  "trash-can": [0.7, 1.3, 0.7],
  crate: [1.0, 1.0, 1.0],
  "electric-fan": [0.78, 1.88, 0.65],
  chandelier: [1.85, 2.8, 1.85],
};

/** Wall-mounted or ceiling-hung kinds: `pos` is their anchor height, not a floor base. */
export const WALL_DRESSING = new Set<DressingKind>(["poster", "calendar", "wall-phone", "clock", "window", "sticky-note", "chandelier"]);

/** Items on or against a room's back wall, as [x, y, half width, half height], so windows are not cut behind them. */
export function hungOnBackWall(items: Pick<DressingItemSpec, "kind" | "pos" | "scale">[]): [number, number, number, number][] {
  const tall = new Set<DressingKind>(["door", "bookshelf", "fridge"]);
  return items.filter(d => d.pos[2] < -7.4 && d.kind !== "chandelier" && (WALL_DRESSING.has(d.kind) || tall.has(d.kind))).map(d => {
    const [w, h] = DRESSING_FOOTPRINT[d.kind];
    const sc = d.scale ?? 1;
    return [d.pos[0], d.pos[1] + (tall.has(d.kind) ? (h * sc) / 2 : 0), (w * sc) / 2, (h * sc) / 2];
  });
}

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

/** Exact Desk3D tabletop dimensions (matches remotion/three/Desk3D.tsx top slab at y = 1.32). */
const DESK_PROP_SIZE: readonly [number, number, number] = [2.86, 1.32, 1.34];
const TABLETOP_DRESSING = new Set<DressingKind>(["desk", "counter", "nightstand"]);

/**
 * Returns the highest tabletop surface Y covering ground point (x, z) across both `scene3d.props`
 * (`type === "desk"`, top at `1.32 * scale`) and tabletop `scene3d.dressing` (`desk`, `table`,
 * `counter`, `nightstand`), or `0` if none covers (x, z).
 */
export function tabletopSurfaceAt(
  props: ReadonlyArray<{ type: string; x: number; y?: number; z: number; rotY?: number; scale?: number }>,
  dressing: ReadonlyArray<Pick<DressingItemSpec, "kind" | "pos" | "rotY" | "scale">>,
  x: number,
  z: number,
): number {
  let top = 0;
  for (const p of props) {
    if (p.type !== "desk") continue;
    const [w, h, dd] = DESK_PROP_SIZE;
    const sc = p.scale ?? 1;
    const a = -(p.rotY ?? 0);
    const rx = x - p.x;
    const rz = z - p.z;
    const lx = rx * Math.cos(a) + rz * Math.sin(a);
    const lz = -rx * Math.sin(a) + rz * Math.cos(a);
    if (Math.abs(lx) <= (w * sc) / 2 && Math.abs(lz) <= (dd * sc) / 2) {
      top = Math.max(top, (p.y ?? 0) + h * sc);
    }
  }
  for (const d of dressing) {
    if (!TABLETOP_DRESSING.has(d.kind)) continue;
    const [w, h, dd] = DRESSING_FOOTPRINT[d.kind];
    const sc = d.scale ?? 1;
    const a = -(d.rotY ?? 0);
    const rx = x - d.pos[0];
    const rz = z - d.pos[2];
    const lx = rx * Math.cos(a) + rz * Math.sin(a);
    const lz = -rx * Math.sin(a) + rz * Math.cos(a);
    if (Math.abs(lx) <= (w * sc) / 2 && Math.abs(lz) <= (dd * sc) / 2) {
      top = Math.max(top, d.pos[1] + h * sc);
    }
  }
  return top;
}

/**
 * Prevents tabletop objects (monitors, lamps, cash stacks, mugs, etc.) from sinking into a desk/table.
 * Floor-level items (`y <= 0.35`, e.g. chairs tucked beneath a desk) stay on the floor.
 */
export function snapToTabletopY(y: number, surfaceY: number): number {
  if (surfaceY > 0 && y > 0.35 && y < surfaceY) return surfaceY;
  return y;
}

/** Ground footprint of an immovable obstacle (set-piece part, built-in prop) the layout keeps dressing out of. */
export type FixedFootprint = { name: string; cx: number; cz: number; hx: number; hz: number; rotY: number };

/** One automatic layout correction (reported by validation so the author can fix the script). */
export type DressingMove = { index: number; kind: DressingKind; dx: number; dy: number; dz: number; reason: string };

/** Items lower than this off the floor stand on it; higher non-wall items rest on furniture. */
const FLOOR_Y = 0.3;
/** Clear space left between two pieces of furniture after separating them. */
const FURNITURE_GAP = 0.06;
/** Furniture with a top that small things rest on. */
const SURFACES = new Set<DressingKind>(["desk", "counter", "nightstand", "crate", "bed", "bookshelf", "fridge", "trash-can"]);
/** Wall-type items that may also stand propped on a surface (a note on a desk); other wall items stay on walls. */
const PROPPABLE_WALL = new Set<DressingKind>(["sticky-note"]);
/** Flat floor coverings: furniture stands on them, they never collide. */
const FLAT = new Set<DressingKind>(["rug"]);

type Box = { cx: number; cz: number; hx: number; hz: number; rotY: number };

function boxOf(d: Pick<DressingItemSpec, "kind" | "pos" | "rotY" | "scale">): Box {
  const [w, , dd] = DRESSING_FOOTPRINT[d.kind];
  const sc = d.scale ?? 1;
  return { cx: d.pos[0], cz: d.pos[2], hx: (w * sc) / 2, hz: (dd * sc) / 2, rotY: d.rotY ?? 0 };
}

/** Local X and Z axes of a footprint in world XZ (Three.js Y rotation). */
function axesOf(b: Box): [[number, number], [number, number]] {
  const c = Math.cos(b.rotY), s = Math.sin(b.rotY);
  return [[c, -s], [s, c]];
}

/**
 * Separating-axis test of two oriented footprints. Returns the shortest push [x, z] that moves `b` clear of `a`
 * (plus `gap`), or null when they do not overlap.
 */
export function footprintPush(a: Box, b: Box, gap = FURNITURE_GAP): [number, number] | null {
  const axes = [...axesOf(a), ...axesOf(b)];
  const [ax, az] = axesOf(a);
  const [bx, bz] = axesOf(b);
  const d: [number, number] = [b.cx - a.cx, b.cz - a.cz];
  let best = Infinity;
  let push: [number, number] = [0, 0];
  for (const n of axes) {
    const dot = (v: [number, number]) => v[0] * n[0] + v[1] * n[1];
    const ra = a.hx * Math.abs(dot(ax)) + a.hz * Math.abs(dot(az));
    const rb = b.hx * Math.abs(dot(bx)) + b.hz * Math.abs(dot(bz));
    const sep = dot(d);
    const overlap = ra + rb - Math.abs(sep);
    if (overlap <= 0) return null;
    if (overlap < best) {
      best = overlap;
      const sign = sep >= 0 ? 1 : -1;
      push = [n[0] * sign * (overlap + gap), n[1] * sign * (overlap + gap)];
    }
  }
  return push;
}

/** True when ground point (x, z) lies inside footprint `b` (shrunk by `inset`). */
function inside(b: Box, x: number, z: number, inset = 0): boolean {
  const a = -b.rotY;
  const rx = x - b.cx, rz = z - b.cz;
  const lx = rx * Math.cos(a) + rz * Math.sin(a);
  const lz = -rx * Math.sin(a) + rz * Math.cos(a);
  return Math.abs(lx) <= b.hx - inset && Math.abs(lz) <= b.hz - inset;
}

/** True when ground point (x, z) is on floor furniture item `d` (a character sitting or standing on it). */
export function dressingCovers(d: Pick<DressingItemSpec, "kind" | "pos" | "rotY" | "scale">, x: number, z: number): boolean {
  return isFloorFurniture(d) && inside(boxOf(d), x, z);
}

/** Furniture standing on the floor (collides), as opposed to wall items, rugs and things resting on furniture. */
function isFloorFurniture(d: Pick<DressingItemSpec, "kind" | "pos">): boolean {
  return !WALL_DRESSING.has(d.kind) && !FLAT.has(d.kind) && d.pos[1] < FLOOR_Y;
}

/**
 * Physical layout pass for set dressing (pure, idempotent):
 * 1. Floor furniture never interpenetrates: overlapping pairs are pushed apart along the shortest axis (the smaller
 *    piece moves; later items move on ties), and furniture is pushed out of fixed obstacles (set pieces, props).
 * 2. Items resting on furniture (a mug, a table lamp, a note propped on a desk) travel with it, then sit exactly on
 *    its top instead of floating above it or sinking into it.
 */
export function resolveDressingLayout<T extends Pick<DressingItemSpec, "kind" | "pos" | "rotY" | "scale">>(
  items: readonly T[],
  fixed: readonly FixedFootprint[] = [],
): { items: T[]; moves: DressingMove[] } {
  const out = items.map(d => ({ ...d, pos: [...d.pos] as [number, number, number] }));
  const moved = new Map<number, { dx: number; dy: number; dz: number; reason: string }>();
  const note = (i: number, dx: number, dy: number, dz: number, reason: string) => {
    const m = moved.get(i) ?? { dx: 0, dy: 0, dz: 0, reason };
    moved.set(i, { dx: m.dx + dx, dy: m.dy + dy, dz: m.dz + dz, reason: m.reason });
  };
  const floor = out.map((d, i) => (isFloorFurniture(d) ? i : -1)).filter(i => i >= 0);
  // What rests on each piece of furniture (decided once, from the authored layout).
  const restsOn = new Map<number, number>();
  out.forEach((d, i) => {
    if (isFloorFurniture(d) || FLAT.has(d.kind) || d.pos[1] < FLOOR_Y) return;
    if (WALL_DRESSING.has(d.kind) && !PROPPABLE_WALL.has(d.kind)) return;
    // The surface it sits on is the one whose top is nearest its base (within 0.35).
    let best = -1, bestGap = 0.35;
    for (const f of floor) {
      const fd = out[f]!;
      if (!SURFACES.has(fd.kind)) continue;
      const top = fd.pos[1] + DRESSING_FOOTPRINT[fd.kind][1] * (fd.scale ?? 1);
      const bottom = WALL_DRESSING.has(d.kind) ? d.pos[1] - (DRESSING_FOOTPRINT[d.kind][1] * (d.scale ?? 1)) / 2 : d.pos[1];
      const gap = Math.abs(bottom - top);
      if (inside(boxOf(fd), d.pos[0], d.pos[2]) && gap < bestGap) {
        best = f;
        bestGap = gap;
      }
    }
    if (best >= 0) restsOn.set(i, best);
  });
  const shift = (i: number, dx: number, dz: number, reason: string) => {
    out[i]!.pos = [out[i]!.pos[0] + dx, out[i]!.pos[1], out[i]!.pos[2] + dz];
    note(i, dx, 0, dz, reason);
    for (const [child, parent] of restsOn) {
      if (parent !== i) continue;
      out[child]!.pos = [out[child]!.pos[0] + dx, out[child]!.pos[1], out[child]!.pos[2] + dz];
      note(child, dx, 0, dz, `carried with the ${out[i]!.kind}`);
    }
  };
  const area = (i: number) => { const b = boxOf(out[i]!); return b.hx * b.hz; };
  for (let pass = 0; pass < 12; pass++) {
    let changed = false;
    for (const i of floor) {
      for (const f of fixed) {
        const p = footprintPush(f, boxOf(out[i]!));
        if (p) {
          shift(i, p[0], p[1], `overlapped ${f.name}`);
          changed = true;
        }
      }
    }
    for (let x = 0; x < floor.length; x++) {
      for (let y = x + 1; y < floor.length; y++) {
        const i = floor[x]!, j = floor[y]!;
        // The smaller piece moves (a chair off a desk, not the desk off the chair); on a tie the later one.
        const [still, mover] = area(j) <= area(i) ? [i, j] : [j, i];
        const p = footprintPush(boxOf(out[still]!), boxOf(out[mover]!));
        if (p) {
          shift(mover, p[0], p[1], `overlapped the ${out[still]!.kind}`);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }
  // Seat resting items exactly on their furniture's top.
  for (const [child, parent] of restsOn) {
    const fd = out[parent]!;
    const d = out[child]!;
    const top = fd.pos[1] + DRESSING_FOOTPRINT[fd.kind][1] * (fd.scale ?? 1);
    const y = WALL_DRESSING.has(d.kind) ? top + (DRESSING_FOOTPRINT[d.kind][1] * (d.scale ?? 1)) / 2 : top;
    if (Math.abs(y - d.pos[1]) > 0.005) {
      note(child, 0, y - d.pos[1], 0, `set on the ${fd.kind}'s top`);
      d.pos = [d.pos[0], y, d.pos[2]];
    }
  }
  const moves = [...moved.entries()]
    .filter(([, m]) => Math.hypot(m.dx, m.dy, m.dz) > 0.005)
    .map(([index, m]) => ({ index, kind: out[index]!.kind, ...m }));
  return { items: out as T[], moves };
}

/**
 * A scene with its dressing laid out physically (resolveDressingLayout against `fixed` set pieces/props), and each
 * character standing or sitting on a piece that moved carried with it. Returns the same objects when nothing collides.
 */
export function layoutDressing(
  scene3d: Scene3dSpec,
  characters: CharacterSpec[],
  fixed: readonly FixedFootprint[],
): { scene3d: Scene3dSpec; characters: CharacterSpec[] } {
  const authored = scene3d.dressing ?? [];
  if (!authored.length) return { scene3d, characters };
  const { items, moves } = resolveDressingLayout(authored, fixed);
  if (!moves.length) return { scene3d, characters };
  const carried = characters.map(c => {
    if (c.x === undefined || c.choreography?.length) return c;
    const z = c.z ?? 2.2;
    const hit = moves.find(m => m.dy === 0 && dressingCovers(authored[m.index]!, c.x!, z));
    return hit ? { ...c, x: c.x + hit.dx, z: z + hit.dz } : c;
  });
  return { scene3d: { ...scene3d, dressing: items }, characters: carried };
}

/**
 * True when a non-flat dressing item's 3D bounding box intersects the camera-to-target sightline
 * corridor `camPos -> lookAt` (for `t` in `[0, maxT]`, expanded by `pad` around the ray).
 * Used to keep foreground obstacles (trash cans, plants, chairs, etc.) from blocking object showcase shots.
 */
export function dressingBlocksSightline(
  d: Pick<DressingItemSpec, "kind" | "pos" | "rotY" | "scale">,
  camPos: readonly [number, number, number],
  lookAt: readonly [number, number, number],
  pad = 0.42,
  maxT = 0.88,
): boolean {
  if (FLAT.has(d.kind)) return false;
  const [w, h, dd] = DRESSING_FOOTPRINT[d.kind];
  const sc = d.scale ?? 1;
  const rotY = d.rotY ?? 0;
  const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY));
  const rx = ((c * w + s * dd) * sc) / 2 + pad;
  const rz = ((s * w + c * dd) * sc) / 2 + pad;
  const minX = d.pos[0] - rx, maxX = d.pos[0] + rx;
  const minZ = d.pos[2] - rz, maxZ = d.pos[2] + rz;
  const minY = (WALL_DRESSING.has(d.kind) ? d.pos[1] - (h * sc) / 2 : d.pos[1]) - pad * 0.5;
  const maxY = (WALL_DRESSING.has(d.kind) ? d.pos[1] + (h * sc) / 2 : d.pos[1] + h * sc) + pad * 0.5;

  let tMin = 0;
  let tMax = maxT;
  const mins = [minX, minY, minZ];
  const maxs = [maxX, maxY, maxZ];
  for (let axis = 0; axis < 3; axis++) {
    const o = camPos[axis]!;
    const dir = lookAt[axis]! - o;
    const lo = mins[axis]!, hi = maxs[axis]!;
    if (Math.abs(dir) < 1e-6) {
      if (o < lo || o > hi) return false;
    } else {
      let t1 = (lo - o) / dir;
      let t2 = (hi - o) / dir;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return false;
    }
  }
  return tMax >= 0 && tMin <= maxT;
}

/**
 * Indices of dressing items that block any camera sightline during an object-showcase shot.
 * Never hides the showcased `focusDressing` item itself or flat floor coverings (`rug`).
 */
export function hiddenShowcaseDressingIndices(
  items: readonly Pick<DressingItemSpec, "kind" | "pos" | "rotY" | "scale">[],
  sightlines: readonly { pos: readonly [number, number, number]; lookAt: readonly [number, number, number] }[],
  focusDressing?: number,
): Set<number> {
  const hidden = new Set<number>();
  if (!items.length || !sightlines.length) return hidden;
  items.forEach((d, i) => {
    if (i === focusDressing) return;
    if (sightlines.some(s => dressingBlocksSightline(d, s.pos, s.lookAt))) hidden.add(i);
  });
  return hidden;
}

/**
 * Which pieces can be drawn together: the same thing in the same colour, two or more of it. `variant` tells apart those
 * whose shape differs. Answers lists of indices; whatever is in none is drawn on its own.
 */
export function repeats(items: readonly DressingItemSpec[], hidden: ReadonlySet<number> | undefined, variant: (index: number) => string | null): number[][] {
  const same = new Map<string, number[]>();
  items.forEach((d, i) => {
    const v = hidden?.has(i) || d.text || d.screenMotif || d.screenSubject || d.screenLines?.length ? null : variant(i);
    if (v !== null) same.set(`${d.kind}|${d.color ?? ""}|${v}`, [...(same.get(`${d.kind}|${d.color ?? ""}|${v}`) ?? []), i]);
  });
  return [...same.values()].filter(own => own.length > 1);
}
