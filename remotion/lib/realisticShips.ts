/**
 * Realistic boats and ships at the sizes, deck heights and places of `VEHICLE_SCALE_TABLE`, so people placed on a deck stand
 * on it. Hulls follow the shapes in `geo/hull.ts`, but go on below y = 0, where the water usually is: real ships sit in the
 * sea, not on it. Pure; the bow points to +x, starboard is +z.
 */
import * as THREE from "three";
import { type HullStyle, hullPoint } from "./geo/hull.ts";
import { CHROME, deck, facing, LAMP, loop, patch, type Skin, TAIL } from "./realisticBody.ts";
import { buildParts } from "./realisticFurniture.ts";
import { type Builder, type House, type Mat, shade, type V, v } from "./realisticHouse.ts";
import { bend, sheet, soft, tube as bar, turned } from "./realisticShapes.ts";
import { VEHICLE_SCALE_TABLE } from "./vehicleScale.ts";

const PI = Math.PI;
type Side = 1 | -1;
const SIDES: readonly Side[] = [-1, 1];
const ROPE: Mat = ["cloth", "#6E5B41"];
const TARRED: Mat = ["cloth", "#2E261D"];
const SAIL: Mat = ["canvas", "#D9CDB2"];
const BRONZE: Mat = ["iron", "#8A6B3A"];
const GILT: Mat = ["iron", "#C0943F"];
const BLACK: Mat = ["enamel", "#121416"];
const WHITE: Mat = ["enamel", "#E9EBEA"];
const GLASS: Mat = ["enamel", "#17212A"];

/** A bar whose wood grain runs along it. */
const tube: typeof bar = (b, m, path, radius, o = {}) => bar(b, m, path, radius, { grain: m[0] === "timber", ...o });

type Hull = {
  L: number; H: number; B: number;
  /** A point on the side: along from stern 0 to bow 1, up from keel 0 to gunwale 1. */
  at: (u: number, s: number, side: Side, out?: number) => THREE.Vector3;
  /** How far up the side the height `y` is. */
  upTo: (u: number, y: number) => number;
  along: (x: number) => number;
};
/** `deep`: how far the keel lies below y = 0. `rake`: how far the foot of the bow lies behind its top; `aft`: the same at the stern. */
const hullOf = (style: HullStyle, L: number, H: number, B: number, deep = 0, rake = 0, aft = 0): Hull => {
  const ease = (n: number) => { const t = Math.min(1, Math.max(0, n)); return t * t; };
  const point = (u: number, s: number): [number, number, number] => { const [x, y, z] = hullPoint(style, L, H, B, u, s); return [x + (aft * ease((0.25 - u) / 0.25) - rake * ease((u - 0.72) / 0.28)) * (1 - s) ** 1.3, y - deep * (1 - y / hullPoint(style, L, H, B, u, 1)[1]), s <= 0 ? 0 : z]; };
  return {
    L, H, B,
    at: (u, s, side, out = 0) => { const [x, y, z] = point(u, s); return new THREE.Vector3(x, y, side * Math.max(0, z + out)); },
    upTo: (u, y) => { let [a, c] = [0, 1]; for (let i = 0; i < 22; i++) { const m = (a + c) / 2; if (point(u, m)[1] < y) a = m; else c = m; } return (a + c) / 2; },
    along: x => x / L + 0.5,
  };
};
const HULL = {
  skiff: ["skiff", "wooden-skiff", 0.1, 0.34, 0.2], "fishing-boat": ["sampan", "fishing-boat", 0.2, 0.7, 0.3], galleon: ["galleon", "ship-historic", 1.2, 1.5, 0.3], "war-galleon": ["galleon", "warship", 1.2, 1.7, 0.3],
  liner: ["cargo", "ship-modern", 1, 1.6, 0.5], "container-ship": ["cargo", "ship-modern", 1, 1.6, 0.5], warship: ["warship", "warship", 1, 2.6, 0.5],
  "turtle-ship": ["junk", "turtle-ship", 1, 1.8, 0.9], panokseon: ["junk", "panokseon", 1, 1.8, 0.9], atakebune: ["galleon", "atakebune", 1, 1.8, 0.3],
} as const satisfies Record<string, readonly [HullStyle, keyof typeof VEHICLE_SCALE_TABLE, number, number, number]>;
export type ShipKind = keyof typeof HULL | "yacht";
const hullFor = (kind: ShipKind): Hull => {
  if (kind === "yacht") return hullOf("warship", 7.5, 1.25, 2.3, 0.35, 1.1, 0.2);
  const [style, size, deep, rake, aft] = HULL[kind];
  const { length, height, width, deckY } = VEHICLE_SCALE_TABLE[size];
  // A galleon is deep enough for its waist deck to lie where people are placed.
  return hullOf(style, length, style === "galleon" ? deckY / 0.492 : height, width, deep, rake, aft);
};
/** How far the side lies from the middle at `x` along and `y` up, for a ladder. */
export const hullEdge = (kind: ShipKind, x: number, y: number): number => { const h = hullFor(kind); return h.at(h.along(x), h.upTo(h.along(x), y), 1).z; };
/** Foam where the hull meets the sea, `level` above the keel; none when the ship is out of the water or far under it. */
export const buildFoam = (kind: ShipKind, level: number): House | null => {
  const at = Math.round(level * 20) / 20;
  const h = hullFor(kind);
  if (at < h.at(0.5, 0, 1).y + 0.05 || at > h.H * 0.7) return null;
  return buildParts(`foam|${kind}|${at}`, 71, b => {
    const wet = Array.from({ length: 121 }, (_, i) => i / 120).filter(u => h.at(u, 0, 1).y < at);
    const [u0, u1] = [wet[0]!, wet[wet.length - 1]!];
    const wide = 0.2 + h.B * 0.2;
    for (const side of SIDES) sheet(b, ["foam", "#EEF3F4"], 5, 90, (i, j) => { const u = u0 + ((u1 - u0) * (side > 0 ? j : 90 - j)) / 90; const p = h.at(u, h.upTo(u, at), side); return new THREE.Vector3(p.x - (i / 5) * wide * 0.4, at, p.z + side * (i / 5) * wide * (0.55 + 0.45 * u) - side * 0.04); }, (i, j) => [((side > 0 ? j : 90 - j) / 90) * h.L, i / 5], 1);
  });
};
/** Closer together at the bow and stern, where a hull bends most. */
const spread = (k: number) => k - (Math.sin(2 * PI * k) / (2 * PI)) * 0.8;

/** Both sides between two heights (or all the way), from `u0` to `u1`. */
function planking(b: Builder, m: Mat, h: Hull, o: { y?: readonly [number, number]; u?: readonly [number, number]; out?: number; rows?: number; cols?: number; tone?: number } = {}): void {
  const [rows, cols] = [o.rows ?? 18, o.cols ?? 90];
  const [u0, u1] = o.u ?? [0, 1];
  const girth = h.H + h.B * 0.35;
  for (const side of SIDES) {
    const u = (j: number) => u0 + (u1 - u0) * spread((side > 0 ? cols - j : j) / cols);
    const s = (i: number, j: number) => { const [a, c] = o.y ? [h.upTo(u(j), o.y[0]), h.upTo(u(j), o.y[1])] : [0, 1]; return a + ((c - a) * i) / rows; };
    sheet(b, m, rows, cols, (i, j) => h.at(u(j), s(i, j), side, o.out), (i, j) => [u(j) * h.L, s(i, j) * girth], o.tone ?? 1);
  }
}
/** The flat stern, and a blunt bow where there is one. */
function ends(b: Builder, m: Mat, h: Hull, y?: readonly [number, number], out = 0): void {
  for (const u of [0, 1]) {
    if (h.at(u, 0.9, 1).z < 0.02) continue;
    const [a, c] = y ? [h.upTo(u, y[0]), h.upTo(u, y[1])] : [0, 1];
    sheet(b, m, 10, 12, (i, j) => { const p = h.at(u, a + ((c - a) * j) / 12, 1); const k = (i / 5 - 1) * (u ? -1 : 1); return new THREE.Vector3(p.x + (u ? out : -out), p.y, p.z * k); }, (i, j) => [(i / 10) * h.B, (j / 12) * h.H], 0.95);
  }
}
/** The inside of the hull above a flat deck, the deck itself, and the cap along the top edge. */
function decked(b: Builder, wall: Mat, floor: Mat, cap: Mat, h: Hull, y: number, thick: number, [u0, u1]: readonly [number, number] = [0.005, 0.995]): void {
  const cols = 80;
  const u = (j: number) => u0 + (u1 - u0) * spread(j / cols);
  const inner = (n: number, s: number, side: Side) => { const p = h.at(n, s, side); p.z = side * Math.max(0, Math.abs(p.z) - thick); return p; };
  const foot = Array.from({ length: cols + 1 }, (_, j) => h.upTo(u(j), y));
  for (const side of SIDES) {
    sheet(b, wall, 5, cols, (i, j) => inner(u(side > 0 ? j : cols - j), foot[side > 0 ? j : cols - j]! + ((1 - foot[side > 0 ? j : cols - j]!) * i) / 5, side), (i, j) => [(j / cols) * h.L, i * 0.13], 0.85);
    sheet(b, cap, 2, cols, (i, j) => { const k = side > 0 ? i / 2 : 1 - i / 2; const [p, q] = [inner(u(j), 1, side), h.at(u(j), 1, side)]; return p.lerp(q, k); }, (i, j) => [(j / cols) * h.L, i * 0.1], 1);
  }
  sheet(b, floor, 8, cols, (i, j) => { const p = inner(u(j), foot[j]!, 1); return new THREE.Vector3(p.x, y, p.z * (i / 4 - 1)); }, (i, j) => { const p = inner(u(j), foot[j]!, 1); return [p.x, p.z * (i / 4 - 1)]; }, 1);
}
/** A line along the side, such as a wale or a rubbing strip. `up` is a height, or a share of the side. */
const strake = (b: Builder, m: Mat, h: Hull, up: { y: number } | { s: number }, r: number, [u0, u1]: readonly [number, number] = [0, 1]) => {
  for (const side of SIDES) tube(b, m, Array.from({ length: 61 }, (_, i) => { const u = u0 + ((u1 - u0) * i) / 60; return h.at(u, "s" in up ? up.s : h.upTo(u, up.y), side, r * 0.3); }), r, { cols: 8 });
};
const rope = (b: Builder, from: V | THREE.Vector3, to: V | THREE.Vector3, r = 0.014, m: Mat = TARRED, slack = 0) => {
  const [p, q] = [v(Array.isArray(from) ? from as V : (from as THREE.Vector3).toArray() as V), v(Array.isArray(to) ? to as V : (to as THREE.Vector3).toArray() as V)];
  const n = slack ? 8 : 1;
  tube(b, m, Array.from({ length: n + 1 }, (_, i) => { const at = p.clone().lerp(q, i / n); at.y -= slack * 4 * (i / n) * (1 - i / n); return at; }), r, { cols: 5 });
};
/** Posts and wires along a path. */
function railing(b: Builder, m: Mat, path: readonly THREE.Vector3[], tall: number, r: number, wires = 2, every = 1): void {
  path.forEach((p, i) => { if (i % every === 0) tube(b, m, [p, p.clone().setY(p.y + tall)], r, { cols: 5 }); });
  for (let n = 1; n <= wires; n++) tube(b, m, path.map(p => p.clone().setY(p.y + (tall * n) / wires)), n === wires ? r * 1.25 : r * 0.7, { cols: 5 });
}
const edge = (h: Hull, side: Side, [u0, u1]: readonly [number, number], n: number, y?: number, inset = 0.05) => Array.from({ length: n + 1 }, (_, i) => { const p = h.at(u0 + ((u1 - u0) * i) / n, 1, side, -inset); return y === undefined ? p : p.setY(y); });

/** A deckhouse: rounded or square seen from above, leaning in as it rises. `m` is laid in metres round it. */
function house(b: Builder, m: Mat, roof: Mat | null, o: { front: number; back: number; half: number; y: readonly [number, number]; round?: number; rake?: number; rakeBack?: number; lean?: number; bow?: number }): Skin {
  const plan = { front: o.front, back: o.back, half: o.half, round: o.round ?? 0.08, bow: o.bow ?? 0 };
  const [y0, y1] = o.y;
  const mid = (o.front + o.back) / 2;
  const skin: Skin = (s, t) => { const [x, z] = loop(s, plan); return new THREE.Vector3(x - (x > mid ? (o.rake ?? 0) * t * Math.min(1, (x - mid) / (o.front - mid)) : -(o.rakeBack ?? 0) * t * Math.min(1, (mid - x) / (mid - o.back))), y0 + (y1 - y0) * t, z * (1 - ((o.lean ?? 0) * t) / o.half)); };
  const cols = 100;
  const long = [0];
  for (let i = 1; i <= cols; i++) long.push(long[i - 1]! + skin((i / cols) * 10, 0).distanceTo(skin(((i - 1) / cols) * 10, 0)));
  sheet(b, m, cols, 6, (i, j) => skin((i / cols) * 10, j / 6), (i, j) => [long[i]!, ((y1 - y0) * j) / 6], 1);
  if (roof) deck(b, roof, skin, () => 0, { cols: 50 });
  return skin;
}
/** A row of separate windows round part of a house. */
const windows = (b: Builder, skin: Skin, [s0, s1]: readonly [number, number], n: number, [t0, t1]: readonly [number, number], m: Mat = GLASS, fill = 0.78) => {
  for (let i = 0; i < n; i++) { const [a, w] = [s0 + ((s1 - s0) * i) / n, (s1 - s0) / n]; patch(b, m, skin, [a + (w * (1 - fill)) / 2, a + (w * (1 + fill)) / 2], [t0, t1], { out: 0.008, cols: 3, rows: 2 }); }
};
/** A square sail hung from its yard, full of wind from astern. */
function squareSail(b: Builder, m: Mat, [x, y, z]: V, wide: number, tall: number, o: { turn?: number; belly?: number; spread?: number; yard?: number; band?: Mat } = {}): void {
  const turn = o.turn ?? -0.28;
  const to = new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(turn));
  const at = (a: number, d: number) => {
    const across = a * wide * (1 + ((o.spread ?? 1.12) - 1) * d);
    const full = (o.belly ?? 0.2) * tall * Math.sin(PI * (0.06 + 0.84 * d) ** 0.85) * (1 - (2 * a) ** 2 * 0.55);
    return new THREE.Vector3(0.12 + full, -d * tall + 0.09 * tall * (d ** 3) * (1 - (2 * a) ** 2), across).applyMatrix4(to);
  };
  sheet(b, m, 20, 18, (i, j) => at(i / 20 - 0.5, j / 18), (i, j) => [(i / 20) * wide, (j / 18) * tall], 1);
  if (o.band) sheet(b, o.band, 4, 18, (i, j) => at((i / 4 - 0.5) * 0.2, j / 18).add(new THREE.Vector3(0.012, 0, 0)), (i, j) => [i * 0.2, (j / 18) * tall], 1);
  for (const a of [-0.5, 0.5]) tube(b, ROPE, Array.from({ length: 13 }, (_, i) => at(a, i / 12)), 0.022, { cols: 5 });
  tube(b, ROPE, Array.from({ length: 17 }, (_, i) => at(i / 16 - 0.5, 1)), 0.022, { cols: 5 });
  const yard = o.yard ?? 0.09;
  tube(b, ["timber", "#5A3E25"], Array.from({ length: 13 }, (_, i) => new THREE.Vector3(0, 0.03, (i / 12 - 0.5) * wide * 1.16).applyMatrix4(to)), (_, k) => yard * (0.55 + 0.45 * Math.sin(PI * k)), { cols: 9 });
  for (let i = 0; i < 9; i++) { const p = new THREE.Vector3(0.02, 0, ((i + 0.5) / 9 - 0.5) * wide * 0.96).applyMatrix4(to); turned(b, ROPE, [[yard * 1.15, -0.03], [yard * 1.22, 0], [yard * 1.15, 0.03]], [0, 0, 0], 10, facing([p.x, p.y + 0.03, p.z], [Math.sin(turn), 0, Math.cos(turn)])); }
}
/** A long flag blowing forward from a masthead. */
const pennant = (b: Builder, m: Mat, [x, y, z]: V, long: number, tall: number) => sheet(b, m, 4, 24, (i, j) => { const k = j / 24; return new THREE.Vector3(x + long * k, y + (i / 4 - 0.5) * tall * (1 - 0.72 * k) - 0.12 * long * k * k, z + 0.09 * long * Math.sin(k * 8) * k); }, (i, j) => [j * 0.1, i * 0.1], 1);
const mast = (b: Builder, m: Mat, x: number, y0: number, y1: number, r: number, rake = 0) => tube(b, m, Array.from({ length: 15 }, (_, i) => new THREE.Vector3(x - rake * (i / 14), y0 + ((y1 - y0) * i) / 14, 0)), (_, k) => r * (1 - 0.45 * k), { cols: 14 });
/** Shrouds from a mast down to both sides, with rope steps across them. */
function shrouds(b: Builder, h: Hull, x: number, top: number, n = 5, back = 1.5): void {
  for (const side of SIDES) {
    const low = Array.from({ length: n }, (_, i) => { const px = x + 0.25 - (back * i) / (n - 1); return h.at(h.along(px), 1, side, 0.05); });
    const high = new THREE.Vector3(x, top, side * 0.12);
    low.forEach(p => { rope(b, p, high, 0.018); turned(b, ["timber", "#2C2118"], [[0.001, -0.03], [0.06, -0.02], [0.06, 0.02], [0.001, 0.03]], [0, 0, 0], 10, facing([p.x, p.y + 0.1, p.z], [0, 0, side])); });
    const steps = Math.floor((top - low[0]!.y) / 0.36);
    for (let i = 1; i < steps - 1; i++) { const k = i / steps; rope(b, low[0]!.clone().lerp(high, k), low[n - 1]!.clone().lerp(high, k), 0.009); }
  }
}
const cannon = (b: Builder, [x, y, z]: V, side: Side, r = 0.1, long = 0.62) => {
  soft(b, BLACK, [r * 4.6, r * 4.2, 0.06], [x, y, z - side * 0.012], { round: 0.01 });
  turned(b, BRONZE, [[r, 0], [r * 0.82, long * 0.62], [r * 0.8, long * 0.86], [r * 1.05, long * 0.9], [r * 1.05, long], [r * 0.55, long], [r * 0.5, long * 0.8]], [0, 0, 0], 18, facing([x, y, z - side * 0.05], [0, 0.03, side]));
  turned(b, BLACK, [[r * 0.55, long * 0.86], [0, long * 0.86]], [0, 0, 0], 12, facing([x, y, z - side * 0.05], [0, 0.03, side]));
};
/** An oar through the side, its blade in the water. */
function oar(b: Builder, from: V, to: V, r: number, m: Mat = ["timber", "#96744B"], blade = 0.9): void {
  const [p, q] = [v(from), v(to)];
  const way = q.clone().sub(p).normalize();
  tube(b, m, [p, q], (_, k) => r * (1 - 0.25 * k), { cols: 8 });
  const flat = new THREE.Vector3(1, 0, 0);
  const thick = new THREE.Vector3().crossVectors(way, flat).normalize();
  for (const face of [1, -1]) sheet(b, m, 2, 6, (i, j) => q.clone().addScaledVector(way, (j / 6 - 0.75) * blade).addScaledVector(flat, (i - 1) * face * r * 2.3 * Math.min(1, 0.45 + j * 0.2)).addScaledVector(thick, face * r * 0.28 * (i === 1 ? 1 : 0.4)), (i, j) => [j * 0.1, i * 0.05], 1);
}
/** Stern first; ends of ropes, boxes and barrels a working deck has. */
const barrel = (b: Builder, [x, y, z]: V, k = 1) => { turned(b, ["timber", "#7A5836"], [[0.2 * k, 0], [0.25 * k, 0.2 * k], [0.26 * k, 0.32 * k], [0.25 * k, 0.44 * k], [0.2 * k, 0.64 * k], [0.18 * k, 0.64 * k], [0.18 * k, 0.61 * k], [0, 0.61 * k]], [x, y, z], 22); for (const h of [0.09, 0.2, 0.44, 0.55]) turned(b, ["iron", "#3E3A36"], [[0.262 * k - Math.abs(h - 0.32) * 0.13 * k, h * k - 0.02 * k], [0.27 * k - Math.abs(h - 0.32) * 0.13 * k, h * k], [0.262 * k - Math.abs(h - 0.32) * 0.13 * k, h * k + 0.02 * k]], [x, y, z], 22); };
const coil = (b: Builder, [x, y, z]: V, r: number) => { for (let n = 0; n < 3; n++) tube(b, ROPE, Array.from({ length: 25 }, (_, i) => new THREE.Vector3(x + Math.cos((i / 12) * PI) * (r - n * 0.012), y + 0.03 + n * 0.05, z + Math.sin((i / 12) * PI) * (r - n * 0.012))), 0.028, { cols: 6 }); };

// ─────────────────────────── Small boats ───────────────────────────
export const buildSkiff = (color: string): House => buildParts(`skiff|${color}`, 61, b => {
  const h = hullFor("skiff");
  const [side, inside, trim]: Mat[] = [["boatwood", color], ["boards", shade(color, 1.25)], ["timber", shade(color, 0.7)]] as Mat[];
  planking(b, side!, h, { rows: 20 });
  decked(b, inside!, inside!, trim!, h, 0.14, 0.035, [0.05, 0.95]);
  strake(b, trim!, h, { s: 0.99 }, 0.024);
  // Overlapping planks catch the light along their lower edges.
  for (const s of [0.4, 0.55, 0.7, 0.85]) strake(b, side!, h, { s }, 0.009, [0.03, 0.97]);
  tube(b, trim!, Array.from({ length: 41 }, (_, i) => h.at(i / 40, 0, 1)), 0.028, { cols: 8 });
  const wide = (x: number, y: number) => h.at(h.along(x), h.upTo(h.along(x), y), 1).z - 0.035;
  for (const x of [-1.2, -0.85, -0.5, -0.15, 0.2, 0.55, 0.9, 1.25]) for (const k of SIDES) tube(b, trim!, Array.from({ length: 9 }, (_, i) => { const u = h.along(x); const s = h.upTo(u, 0.14) + (0.97 - h.upTo(u, 0.14)) * (i / 8); return h.at(u, s, k, -0.045); }), 0.016, { cols: 6 });
  for (const x of [-1.15, 0, 1.05]) soft(b, ["timber", shade(color, 1.15)], [0.24, 0.032, 2 * wide(x, 0.3) + 0.02], [x, 0.3, 0], { round: 0.008 });
  for (const k of SIDES) {
    const z = h.at(h.along(0.35), 1, k).z;
    turned(b, ["iron", "#6B6256"], [[0.012, 0], [0.012, 0.05]], [0.35, 0.37, z - k * 0.02], 8);
    tube(b, ["iron", "#6B6256"], Array.from({ length: 11 }, (_, i) => new THREE.Vector3(0.35 + Math.cos(PI + (i / 10) * PI) * 0.036, 0.46 + Math.sin(PI + (i / 10) * PI) * 0.036, z - k * 0.02)), 0.008, { cols: 6 });
    oar(b, [1.2, 0.345, k * 0.2], [-1.15, 0.36, k * 0.34], 0.02, ["timber", "#B08B5C"], 0.6);
  }
  coil(b, [1.42, 0.15, 0], 0.09);
  rope(b, [1.5, 0.2, 0], [1.86, 0.5, 0], 0.012, ROPE, 0.03);
});

export const buildFishingBoat = (color: string): House => buildParts(`fishing-boat|${color}`, 62, b => {
  const { deckY } = VEHICLE_SCALE_TABLE["fishing-boat"];
  const h = hullFor("fishing-boat");
  const [side, inside, trim]: Mat[] = [["boatwood", color], ["boards", shade(color, 1.3)], ["timber", shade(color, 0.6)]] as Mat[];
  planking(b, side!, h, { rows: 20 });
  // A painted band under the gunwale.
  for (const k of SIDES) sheet(b, ["paint", "#2F6A6E"], 2, 60, (i, j) => { const n = k > 0 ? 60 - j : j; return h.at(0.02 + 0.95 * (n / 60), 0.8 + 0.07 * i, k, 0.004); }, (i, j) => [j * 0.1, i * 0.06], 1);
  ends(b, side!, h);
  decked(b, inside!, inside!, trim!, h, deckY, 0.05, [0.01, 0.96]);
  strake(b, trim!, h, { s: 0.985 }, 0.042);
  tube(b, trim!, Array.from({ length: 41 }, (_, i) => h.at(i / 40, 0, 1)), 0.04, { cols: 8 });
  tube(b, trim!, bend([[3.1, 0.62, 0], [3.42, 0.86, 0], [3.56, 1.12, 0]], 10), (_, k) => 0.055 - 0.02 * k);
  for (const x of [-2.55, 1.0, 2.1]) { const z = h.at(h.along(x), 0.85, 1).z - 0.05; soft(b, ["timber", shade(color, 1.1)], [0.28, 0.05, 2 * z], [x, 0.52, 0], { round: 0.012 }); }
  // An arched shelter of woven bamboo.
  const arch = (a: number, x: number, r = 0) => new THREE.Vector3(x, 0.5 + (0.98 + r) * Math.sin(a), (0.94 + r) * Math.cos(a) * (0.93 + 0.07 * Math.sin(a)));
  for (const face of [1, -1]) sheet(b, ["sawali", "#B99A63"], 26, 16, (i, j) => arch(((face > 0 ? i : 26 - i) / 26) * PI, 0.55 - 2.3 * (1 - j / 16), face * 0.012), (i, j) => [(j / 16) * 2.3, (i / 26) * 3], face > 0 ? 1 : 0.7);
  for (const x of [-1.75, -1.17, -0.6, -0.02, 0.55]) tube(b, ["bamboo", "#A5884F"], Array.from({ length: 25 }, (_, i) => arch((i / 24) * PI, x, 0.03)), 0.026, { cols: 7 });
  for (const a of [0.35, 1.0, PI / 2, PI - 1.0, PI - 0.35]) tube(b, ["bamboo", "#A5884F"], [arch(a, -1.8, 0.05), arch(a, 0.6, 0.05)], 0.02, { cols: 7 });
  // A mast with its sail rolled up on the yard.
  mast(b, ["timber", "#7B5B38"], 1.55, deckY, 2.35 + deckY * 0.0 + 0.95, 0.065);
  const yard = (k: number) => new THREE.Vector3(1.6 - 1.25 * (0.5 - k), 2.55 + 0.5 * (k - 0.5), 0.08);
  tube(b, ["bamboo", "#A5884F"], [yard(-0.35), yard(1.35)], 0.032);
  tube(b, SAIL, Array.from({ length: 31 }, (_, i) => yard(-0.2 + 1.4 * (i / 30)).add(new THREE.Vector3(0, -0.09, 0))), (r, k) => 0.085 * (0.6 + 0.4 * Math.sin(PI * k)) * (1 + 0.14 * Math.sin(k * 60 + r * 9)), { cols: 12 });
  for (let i = 0; i < 7; i++) { const p = yard(-0.1 + i * 0.2); turned(b, ROPE, [[0.1, -0.015], [0.107, 0], [0.1, 0.015]], [0, 0, 0], 12, facing([p.x, p.y - 0.07, p.z], [1, 0.4, 0])); }
  for (const [x, z] of [[3.4, 0], [0.7, 0.85], [0.7, -0.85]] as const) rope(b, [1.55, 3.2, 0], [x, x > 3 ? 1.0 : 0.72, z], 0.012, ROPE);
  // Rudder, tiller, a net with floats, baskets and a pole.
  soft(b, trim!, [0.36, 0.78, 0.05], [-3.52, 0.36, 0], { round: 0.02 });
  tube(b, trim!, bend([[-3.46, 0.78, 0], [-3.0, 0.92, 0], [-2.6, 1.0, 0]], 10), 0.03);
  for (let n = 0; n < 7; n++) tube(b, ["cloth", "#4E7F7A"], Array.from({ length: 21 }, (_, i) => new THREE.Vector3(1.55 + Math.cos((i / 10) * PI + n) * (0.3 - n * 0.02) + 0.1 * Math.sin(n * 3), deckY + 0.04 + n * 0.035 + 0.02 * Math.sin(i * 2.2 + n), Math.sin((i / 10) * PI + n) * (0.36 - n * 0.03))), 0.032, { cols: 6 });
  for (let i = 0; i < 6; i++) turned(b, ["enamel", "#C96A2C"], [[0.001, -0.05], [0.045, -0.03], [0.05, 0], [0.045, 0.03], [0.001, 0.05]], [1.3 + 0.12 * i, deckY + 0.27 + 0.03 * Math.sin(i * 4), 0.24 * Math.sin(i * 2.1)], 12);
  turned(b, ["sawali", "#B4935A"], [[0.16, 0], [0.22, 0.26], [0.235, 0.28], [0.2, 0.28], [0.15, 0.04], [0, 0.04]], [-2.2, deckY, 0.25], 20);
  b.pole(["bamboo", "#A5884F"], [-2.6, 0.74, -0.6], [2.4, 0.86, -0.55], 0.022);
});

// ─────────────────────────── Wooden sailing ships ───────────────────────────
export type Boarding = { side: Side; x: number } | null;
/** A three-masted galleon. `war` gives the longer warship with more guns. `gap`: where a gangplank meets the rail. */
export const buildGalleon = (color: string, war = false, gap: Boarding = null): House => buildParts(`galleon|${color}|${war}|${gap?.side}|${gap?.x}`, 63, b => {
  const { length: L, deckY } = VEHICLE_SCALE_TABLE[war ? "warship" : "ship-historic"];
  const h = hullFor(war ? "war-galleon" : "galleon");
  const k = L / 16.5;
  const [side, planks, trim, oak]: Mat[] = [["hullwood", color], ["boards", "#A08258"], ["timber", shade(color, 0.55)], ["timber", shade(color, 1.05)]] as Mat[];
  const [aft, fore] = [-5.5 * k, 5.5 * k];
  const [poop, castle] = [h.H * 0.9, h.H * 0.665];
  planking(b, side!, h, { rows: 26, cols: 130 });
  ends(b, side!, h);
  decked(b, oak!, planks!, trim!, h, deckY, 0.13, [h.along(aft), h.along(fore)]);
  decked(b, oak!, planks!, trim!, h, poop, 0.13, [0.005, h.along(aft)]);
  decked(b, oak!, planks!, trim!, h, castle, 0.13, [h.along(fore), 0.985]);
  // Bulkheads with doors under the raised decks.
  for (const [x, top, out] of [[aft, poop, 1], [fore, castle, -1]] as const) {
    const wide = h.at(h.along(x), h.upTo(h.along(x), deckY + 0.3), 1).z - 0.1;
    b.wall(oak!, { from: v([x, deckY, out > 0 ? wide : -wide]), x: v([0, 0, -out]), out: v([out, 0, 0]), w: wide * 2, h: top - deckY + 0.06 }, [], 0.08);
    if (top - deckY > 0.9) for (const z of [-0.95, 0.95]) { soft(b, trim!, [0.06, Math.min(1.35, top - deckY - 0.1), 0.72], [x + out * 0.02, deckY + Math.min(1.35, top - deckY - 0.1) / 2, z], { round: 0.02 }); soft(b, GILT, [0.03, 0.07, 0.07], [x + out * 0.07, deckY + 0.6, z + 0.24], { round: 0.03 }); }
    const beam = Array.from({ length: 13 }, (_, i) => new THREE.Vector3(x + out * 0.05, top, (i / 6 - 1) * wide));
    tube(b, trim!, beam, 0.07);
    railing(b, oak!, beam, 0.62, 0.035, 1, 1);
  }
  // Waist rail on carved posts, open where a gangplank lands.
  for (const s of SIDES) {
    const path = edge(h, s, [h.along(aft + 0.7), h.along(fore - 0.1)], 26).map(p => p.setY(Math.max(p.y, deckY + 0.3)));
    const kept = path.filter(p => !(gap && gap.side === s && Math.abs(p.x - gap.x) < 0.72));
    for (const run of [kept.filter(p => !gap || p.x < gap.x), gap ? kept.filter(p => p.x >= gap.x) : []]) {
      if (run.length < 2) continue;
      for (const p of run) turned(b, oak!, [[0.05, 0], [0.05, 0.08], [0.03, 0.14], [0.055, 0.26], [0.03, 0.4], [0.05, 0.46]], [p.x, p.y, p.z], 8);
      tube(b, trim!, run.map(p => p.clone().setY(deckY + 0.88)), 0.06, { cols: 8 });
    }
  }
  // Heavy strakes, a gilded band, and lines of paint on the castles.
  for (const y of [deckY * 0.62, deckY * 0.9]) strake(b, trim!, h, { y }, 0.085, [0.01, 0.93]);
  strake(b, GILT, h, { s: 0.93 }, 0.04, [0.005, 0.22]);
  strake(b, GILT, h, { s: 0.99 }, 0.05, [0.005, 0.2]);
  planking(b, ["paint", "#7E2E22"], h, { y: [deckY + 1.0, deckY + 1.45], u: [0.005, 0.17], out: 0.006, rows: 3, cols: 24 });
  // Guns: a row through the side, more of them on a warship.
  const guns = war ? [-7.2, -5.9, -4.6, -3.3, -2, -0.7, 0.6, 1.9, 3.2, 4.5, 5.8] : [-4.6, -3.1, -1.6, -0.1, 1.4, 2.9, 4.3];
  for (const x of guns) for (const s of SIDES) {
    const [u, y] = [h.along(x), deckY * 0.76];
    const z = h.at(u, h.upTo(u, y), 1).z * s;
    cannon(b, [x, y, z], s, 0.085, 0.5);
    soft(b, ["paint", "#7E2E22"], [0.4, 0.36, 0.05], [x, y + 0.37, z + s * 0.13], { round: 0.012, turn: [s * -0.95, 0, 0] });
  }
  // Stern: a gallery with lit windows, carving and a lantern.
  const [sx, wide] = [-L / 2, h.at(0, 0.75, 1).z];
  for (const [y, n, w, t] of [[poop - 0.62, 5, wide * 1.55, 0.62], [deckY + 0.18, 4, wide * 1.6, 0.5]] as const) {
    soft(b, oak!, [0.3, t + 0.34, w + 0.3], [sx - 0.1, y, 0], { round: 0.04 });
    for (let i = 0; i < n; i++) { const z = ((i + 0.5) / n - 0.5) * w; soft(b, trim!, [0.05, t + 0.08, w / n - 0.06], [sx - 0.25, y, z], { round: 0.02 }); for (const [dy, dz] of [[-0.25, -0.22], [-0.25, 0.22], [0.25, -0.22], [0.25, 0.22]] as const) soft(b, ["cabin", "#2E2A20"], [0.03, t * 0.42, (w / n) * 0.36], [sx - 0.27, y + dy * t, z + dz * (w / n)], { round: 0.004 }); }
    for (const d of [-1, 1]) tube(b, GILT, [v([sx - 0.27, y + (d * (t + 0.3)) / 2, -w / 2 - 0.12]), v([sx - 0.27, y + (d * (t + 0.3)) / 2, w / 2 + 0.12])], 0.045, { cols: 8 });
  }
  const crest = h.H + 0.3;
  tube(b, GILT, bend([[sx - 0.1, h.H - 0.1, -wide], [sx - 0.14, crest, -wide * 0.55], [sx - 0.16, crest + 0.22, 0], [sx - 0.14, crest, wide * 0.55], [sx - 0.1, h.H - 0.1, wide]], 30), 0.06);
  for (const z of [0, -0.7 * wide, 0.7 * wide]) { const y = crest + (z ? -0.1 : 0.32); b.pole(["iron", "#5A4526"], [sx - 0.15, y - 0.3, z], [sx - 0.3, y, z], 0.03); turned(b, GILT, [[0.08, 0], [0.15, 0.06], [0.13, 0.09]], [sx - 0.3, y, z], 8); turned(b, LAMP, [[0.12, 0.08], [0.15, 0.3], [0.11, 0.42]], [sx - 0.3, y, z], 8); turned(b, GILT, [[0.17, 0.41], [0.12, 0.5], [0.04, 0.58], [0.03, 0.68], [0, 0.7]], [sx - 0.3, y, z], 8); }
  soft(b, trim!, [0.5, h.H * 0.62, 0.12], [sx + 0.05, h.H * 0.34, 0], { round: 0.03 });
  tube(b, trim!, Array.from({ length: 41 }, (_, i) => h.at(0.62 + (0.38 * i) / 40, i / 40 < 0.985 ? 0 : 0.02, 1)), 0.1, { cols: 10 });
  tube(b, trim!, Array.from({ length: 13 }, (_, i) => h.at(1, i / 12, 1)), 0.1, { cols: 10 });
  // Bow: a beak with rails, a figurehead and the bowsprit.
  const nose = L / 2;
  const by = h.H * 0.62;
  tube(b, trim!, bend([[nose - 0.7, h.H * 0.5, 0], [nose + 0.3, h.H * 0.6, 0], [nose + 1.0, h.H * 0.76, 0]], 14), (_, t) => 0.16 - 0.06 * t, { cols: 10 });
  for (const s of SIDES) { tube(b, GILT, bend([[nose - 1.5, by + 0.35, 0.75 * s], [nose - 0.2, by + 0.2, 0.36 * s], [nose + 0.9, by + 0.62, 0.06 * s]], 18), 0.04); for (let i = 0; i < 4; i++) b.pole(oak!, [nose - 1.1 + i * 0.5, by - 0.25 + i * 0.1, (0.5 - i * 0.12) * s], [nose - 1.1 + i * 0.5, by + 0.28 + i * 0.06, (0.6 - i * 0.14) * s], 0.03); }
  tube(b, GILT, bend([[nose + 0.75, by + 0.35, 0], [nose + 1.05, by + 0.75, 0], [nose + 1.25, by + 1.05, 0], [nose + 1.42, by + 1.12, 0]], 14), (_, t) => 0.15 - 0.06 * t + 0.03 * Math.sin(t * 9), { cols: 12 });
  const sprit = (t: number) => new THREE.Vector3(nose - 1.6 + 5.0 * t, castle + 0.35 + 2.1 * t, 0);
  tube(b, oak!, [sprit(0), sprit(0.5), sprit(1)], (_, t) => 0.18 - 0.1 * t, { cols: 12 });
  const sp = sprit(0.72);
  squareSail(b, SAIL, [sp.x, sp.y - 0.3, 0], 2.4, 1.3, { turn: 0, yard: 0.06 });

  // Masts, sails and rigging.
  const spar: Mat = ["timber", "#7A5B3A"];
  const [fm, mm, zm] = [4.6 * k, -2.2 * k, -6.3 * k];
  const tops = [10.4, 12.0, 8.6] as const;
  mast(b, spar, fm, castle - 0.4, tops[0], 0.22);
  mast(b, spar, mm, deckY, tops[1], 0.27);
  mast(b, spar, zm, poop, tops[2], 0.16);
  for (const [x, y, r] of [[fm, 7.95, 0.5], [mm, 9.05, 0.62]] as const) { turned(b, oak!, [[r * 0.55, -0.34], [r * 0.95, 0], [r, 0.32], [r * 0.93, 0.32], [r * 0.86, 0.03], [0, 0.03]], [x, y, 0], 20); for (const e of [0.0, 0.3]) turned(b, trim!, [[r * (0.96 + e * 0.13), e - 0.03], [r * (1.03 + e * 0.13), e], [r * (0.96 + e * 0.13), e + 0.03]], [x, y, 0], 20); }
  squareSail(b, SAIL, [fm + 0.24, 7.6, 0], 4.3, 2.9);
  squareSail(b, SAIL, [fm + 0.18, 10.0, 0], 2.9, 1.55, { spread: 1.4, yard: 0.07 });
  squareSail(b, SAIL, [mm + 0.3, 8.75, 0], 5.6, 3.5);
  squareSail(b, SAIL, [mm + 0.2, 11.5, 0], 3.7, 2.0, { spread: 1.4, yard: 0.075 });
  // The three-cornered mizzen sail on its sloping yard.
  const [ya, yb] = [v([zm + 2.0, 5.3, 0.2]), v([zm - 1.7, 8.9, 0.2])];
  tube(b, spar, [ya, ya.clone().lerp(yb, 0.5), yb], (_, t) => 0.05 + 0.04 * Math.sin(PI * t));
  const clew = v([zm - 2.0, 5.2, 0.35]);
  sheet(b, SAIL, 14, 14, (i, j) => { const p = ya.clone().lerp(yb, i / 14).lerp(ya.clone().lerp(clew, i / 14), j / 14); p.z += 0.42 * Math.sin(PI * (j / 14)) * Math.sin((PI * i) / 14); return p; }, (i, j) => [(i / 14) * 4, (j / 14) * 3], 1);
  shrouds(b, h, fm - 0.1, 7.7, 5, 1.3);
  shrouds(b, h, mm - 0.1, 8.8, 6, 1.9);
  shrouds(b, h, zm + 0.1, 6.6, 3, 0.8);
  rope(b, sprit(0.97), [fm, tops[0] - 0.04, 0], 0.022);
  rope(b, [fm, 8.35, 0], [mm, tops[1] - 0.04, 0], 0.02); rope(b, [mm, 9.0, 0], [zm, 8.3, 0], 0.02); rope(b, [sx + 0.3, h.H, 0], [zm, 8.2, 0], 0.018);
  for (const s of SIDES) { rope(b, [mm + 0.3 - 0.8 * s, 8.75, 2.9 * s], [mm - 2.6, deckY + 0.8, 1.9 * s], 0.013, ROPE, 0.12); rope(b, [fm + 0.24 - 0.6 * s, 7.6, 2.3 * s], [fm - 2.4, deckY + 0.8, 1.9 * s], 0.013, ROPE, 0.12); }
  for (const [x, y] of [[mm, tops[1]], [fm, tops[0]]] as const) { turned(b, GILT, [[0.09, -0.04], [0.11, 0.02], [0.05, 0.09], [0, 0.1]], [x, y, 0], 14); pennant(b, ["cloth", "#8E2A20"], [x, y - 0.12, 0], x === mm ? 2.0 : 1.4, 0.34); }
  // On deck: a hatch, barrels, coils and a small boat, clear of the middle where people act.
  soft(b, trim!, [1.3, 0.12, 1.3], [-3.9 * k, deckY + 0.05, 0], { round: 0.02 });
  for (let i = 0; i < 6; i++) { soft(b, oak!, [0.05, 0.05, 1.15], [-4.4 * k + i * 0.2, deckY + 0.12, 0], { round: 0.01 }); soft(b, oak!, [1.15, 0.05, 0.05], [-3.9 * k, deckY + 0.13, -0.5 + i * 0.2], { round: 0.01 }); }
  barrel(b, [aft + 0.55, deckY, 1.75]); barrel(b, [aft + 0.6, deckY, 1.2]); barrel(b, [fore - 0.45, deckY, -1.35]);
  coil(b, [fore - 0.5, deckY, 1.25], 0.22); coil(b, [mm - 0.6, deckY, 1.7], 0.2);
  // Anchors at the bow.
  for (const s of SIDES) { const [ax, ay] = [5.9 * k, deckY * 0.95]; const az = (h.at(h.along(ax), h.upTo(h.along(ax), ay), 1).z + 0.14) * s; b.pole(["iron", "#33312F"], [ax, ay + 0.6, az], [ax, ay - 0.6, az], 0.045); tube(b, ["iron", "#33312F"], bend([[ax - 0.45, ay - 0.3, az], [ax - 0.25, ay - 0.6, az], [ax, ay - 0.68, az], [ax + 0.25, ay - 0.6, az], [ax + 0.45, ay - 0.3, az]], 16), 0.045); soft(b, oak!, [0.09, 0.1, 0.9], [ax, ay + 0.55, az], { round: 0.02 }); }
});

// ─────────────────────────── Steel ships ───────────────────────────
const portholes = (b: Builder, h: Hull, y: number, xs: readonly number[], r: number) => { for (const x of xs) for (const s of SIDES) { const u = h.along(x); const p = h.at(u, h.upTo(u, y), s, 0.004); turned(b, ["steel", "#9BA1A4"], [[r * 1.25, 0], [r * 1.2, 0.008], [r, 0.008]], [0, 0, 0], 12, facing([p.x, p.y, p.z], [0, 0, s])); turned(b, ["cabin", "#1A2229"], [[r, 0.004], [0, 0.005]], [0, 0, 0], 12, facing([p.x, p.y, p.z], [0, 0, s])); } };
/** Red bottom paint, a white line, then the hull's own colour, with a bulb under the bow. */
function steelHull(b: Builder, h: Hull, paint: Mat, wet: Mat, line: number, bulb = true): void {
  planking(b, paint, h, { rows: 22, cols: 130 });
  ends(b, paint, h);
  planking(b, wet, h, { y: [-2, line], out: 0.006, rows: 10, cols: 110 });
  ends(b, wet, h, [-2, line], 0.006);
  planking(b, WHITE, h, { y: [line, line + 0.06], out: 0.007, rows: 1, cols: 110 });
  if (bulb) turned(b, wet, [[0.001, -1.2], [0.24, -0.9], [0.32, -0.2], [0.3, 0.2], [0.2, 0.48], [0.001, 0.6]], [0, 0, 0], 22, facing([h.L / 2 - 1.75, -0.25, 0], [1, 0, 0]));
  // Anchor in its pocket.
  for (const s of SIDES) { const x = h.L * 0.425; const u = h.along(x); const p = h.at(u, h.upTo(u, h.H * 0.72), s, 0.03); soft(b, BLACK, [0.26, 0.3, 0.05], [p.x, p.y, p.z], { round: 0.02 }); b.pole(["iron", "#3B3D3F"], [p.x, p.y + 0.12, p.z + s * 0.04], [p.x, p.y - 0.14, p.z + s * 0.04], 0.025); soft(b, ["iron", "#3B3D3F"], [0.24, 0.06, 0.05], [p.x, p.y - 0.14, p.z + s * 0.04], { round: 0.02 }); }
}
const radar = (b: Builder, [x, y, z]: V, tall: number) => {
  b.pole(WHITE, [x, y, z], [x, y + tall, z], 0.05);
  for (const [k, w] of [[0.45, 0.7], [0.7, 1.0], [0.92, 0.5]] as const) { b.pole(WHITE, [x, y + tall * k, z - w / 2], [x, y + tall * k, z + w / 2], 0.02); }
  soft(b, WHITE, [0.09, 0.07, 0.75], [x + 0.12, y + tall * 0.6, z], { round: 0.02 });
  turned(b, TAIL, [[0.03, 0], [0.03, 0.05], [0, 0.07]], [x, y + tall, z], 10);
  for (const s of SIDES) b.pole(["steel", "#70767A"], [x, y + tall * 0.9, z + s * 0.2], [x - 0.05, y + tall * 1.35, z + s * 0.22], 0.008);
};
const dome = (b: Builder, [x, y, z]: V, r: number) => turned(b, WHITE, [[r * 0.6, 0], [r * 0.62, r * 0.3], ...Array.from({ length: 11 }, (_, i) => { const a = -0.7 + ((PI / 2 + 0.7) * i) / 10; return [Math.max(0.0005, Math.cos(a) * r), r * 1.05 + Math.sin(a) * r] as [number, number]; })], [x, y, z], 24);
/** Lamps for the night: white ahead and astern, green to starboard, red to port. */
const seaLamps = (b: Builder, x: number, y: number, z: number) => { for (const s of SIDES) turned(b, s > 0 ? ["tail", "#1E9A55"] : TAIL, [[0.045, -0.04], [0.045, 0.04], [0, 0.05]], [x, y, s * z], 12); };
const lifeboat = (b: Builder, [x, y, z]: V, side: Side, long = 0.95) => {
  soft(b, ["enamel", "#D8641F"], [long, 0.22, 0.3], [x, y + 0.08, z], { round: 0.1 });
  soft(b, WHITE, [long * 0.96, 0.14, 0.3], [x, y - 0.06, z], { round: 0.07 });
  for (const e of [-0.36, 0.36]) tube(b, WHITE, bend([[x + e * long, y - 0.2, z - side * 0.25], [x + e * long, y + 0.3, z - side * 0.2], [x + e * long, y + 0.36, z]], 8), 0.018, { cols: 6 });
};

export const buildLiner = (color: string): House => buildParts(`liner|${color}`, 64, b => {
  const { deckY } = VEHICLE_SCALE_TABLE["ship-modern"];
  const h = hullFor("liner");
  const [paint, side, teak]: Mat[] = [["hullsteel", color], ["decks", "#ECEEED"], ["boards", "#A98A5F"]] as Mat[];
  const blue: Mat = ["hullsteel", "#1B3F73"];
  steelHull(b, h, paint!, ["hullsteel", "#7F2A22"], 0.36);
  planking(b, blue, h, { y: [2.02, 2.3], out: 0.006, rows: 2, cols: 110 });
  decked(b, paint!, teak!, WHITE, h, deckY, 0.08);
  for (const y of [1.15, 1.6]) portholes(b, h, y, Array.from({ length: 34 }, (_, i) => -8.0 + i * 0.44), 0.055);
  const low = house(b, side!, teak!, { front: 3.5, back: -8.7, half: 2.42, y: [deckY, deckY + 2.52], round: 0.7, rake: 0.55, rakeBack: 0.3, bow: 0.4 });
  const high = house(b, side!, teak!, { front: 2.5, back: -8.0, half: 2.12, y: [5.0, 6.08], round: 0.6, rake: 0.4, rakeBack: 0.5, bow: 0.3 });
  void high;
  // A promenade with the lifeboats, let into the side.
  for (const s of SIDES) {
    const span: [number, number] = s < 0 ? [2.06, 2.95] : [7.05, 7.94];
    patch(b, ["enamel", "#2A3239"], low, span, [0.01, 0.16], { out: 0.006, cols: 40, rows: 1 });
    for (let i = 0; i < 9; i++) lifeboat(b, [1.8 - i * 1.12, deckY + 0.42, s * 2.6], s);
    railing(b, WHITE, Array.from({ length: 31 }, (_, i) => new THREE.Vector3(2.4 - i * 0.355, 5.0, s * 2.36)), 0.16, 0.009, 2);
    railing(b, WHITE, edge(h, s, [0.7, 0.975], 24), 0.2, 0.01, 3);
  }
  // The bridge, with wings over the water.
  const bridge = house(b, WHITE, WHITE, { front: 3.25, back: 2.0, half: 2.85, y: [4.42, 4.98], round: 0.14, rake: -0.12, bow: 0.25 });
  windows(b, bridge, [-2.05, 2.05], 30, [0.4, 0.84]);
  const top = 6.08;
  // Open top decks: a pool, loungers, sun screens, a slide and a big window.
  soft(b, WHITE, [2.5, 0.08, 1.7], [-2.3, top + 0.03, 0], { round: 0.03 });
  soft(b, ["enamel", "#2E9CB4"], [2.1, 0.02, 1.25], [-2.3, top + 0.075, 0], { round: 0.008 });
  for (let i = 0; i < 16; i++) for (const s of SIDES) soft(b, ["cloth", i % 3 ? "#E8E6DF" : "#3E73A8"], [0.13, 0.03, 0.34], [-0.2 - i * 0.27, top + 0.06, s * 1.35], { round: 0.01 });
  const lounge = house(b, WHITE, WHITE, { front: 1.7, back: 0.1, half: 1.5, y: [top, top + 0.45], round: 0.5, rake: 0.25, bow: 0.2 });
  patch(b, ["cabin", "#1C2830"], lounge, [0, 10], [0.25, 0.8], { out: 0.006, cols: 80, rows: 1 });
  tube(b, ["enamel", "#D8A32B"], Array.from({ length: 50 }, (_, i) => { const t = i / 49; return new THREE.Vector3(-4.35 + Math.cos(t * 11) * 0.42, top + 1.05 - t * 0.95, Math.sin(t * 11) * 0.5); }), 0.085, { cols: 10 });
  // Funnel in the ship's blue, with a dark cap.
  const funnel = house(b, blue, BLACK, { front: -5.35, back: -7.2, half: 0.72, y: [top, top + 1.75], round: 0.62, rake: 0.75, rakeBack: -0.35, lean: 0.12 });
  patch(b, WHITE, funnel, [0, 10], [0.55, 0.68], { out: 0.006, cols: 60, rows: 1 });
  patch(b, BLACK, funnel, [0, 10], [0.88, 1], { out: 0.006, cols: 60, rows: 1 });
  for (const z of [-0.25, 0.25]) b.pole(["steel", "#55595C"], [-6.55, top + 1.7, z], [-6.7, top + 1.98, z], 0.09);
  radar(b, [1.0, top + 0.45, 0], 1.5);
  for (const z of [-0.95, 0.95]) dome(b, [0.5, top + 0.45, z], 0.24);
  dome(b, [-4.6, top, 0.9], 0.3);
  seaLamps(b, 2.9, 4.75, 2.98);
  // Foredeck: winches, bollards and a helicopter circle.
  turned(b, ["enamel", "#E3E3DA"], [[0.82, 0.006], [0.76, 0.008]], [6.0, deckY, 0], 40);
  for (const s of SIDES) { soft(b, ["enamel", "#5E7F6B"], [0.36, 0.22, 0.26], [8.0, deckY + 0.11, 0.42 * s], { round: 0.03 }); for (const x of [4.6, 7.4]) for (const d of [0, 0.16]) turned(b, ["iron", "#2C3033"], [[0.04, 0], [0.04, 0.13], [0.055, 0.15], [0, 0.17]], [x + d, deckY, (h.at(h.along(x), 1, 1).z - 0.32) * s], 12); }
  b.pole(WHITE, [8.9, deckY + 0.3, 0], [8.9, deckY + 1.5, 0], 0.035);
});

export const buildContainerShip = (color: string): House => buildParts(`container-ship|${color}`, 65, b => {
  const { deckY } = VEHICLE_SCALE_TABLE["ship-modern"];
  const h = hullFor("container-ship");
  const paint: Mat = ["hullsteel", color];
  const floor: Mat = ["hullsteel", "#6E3A2C"];
  steelHull(b, h, paint, ["hullsteel", "#7F2A22"], 0.6);
  decked(b, paint, floor, paint, h, deckY, 0.08);
  // Boxes in their bays, not all stacked to the same height.
  const colors = ["#8C3A26", "#2B5577", "#C7C9C4", "#3F6A4F", "#B5772A", "#6B2F2C", "#4C5A66", "#1F4C6B"];
  const [bx, by, bz] = [1.22, 0.5, 0.5];
  for (let bay = 0; bay < 9; bay++) {
    const x = -4.0 + bay * 1.36 + (bay > 4 ? 0.12 : 0);
    const row = Math.min(9, Math.floor((2 * h.at(h.along(x + bx / 2), 1, 1).z - 0.2) / (bz + 0.02)));
    soft(b, floor, [1.28, 0.2, row * (bz + 0.02)], [x, deckY + 0.1, 0], { round: 0.02 });
    for (let r = 0; r < row; r++) {
      const high = (bay > 6 ? 3 : 5) - Math.floor(b.rand() * 1.9);
      for (let t = 0; t < high; t++) b.box(["container", colors[Math.floor(b.rand() * colors.length)]!], [bx, by - 0.012, bz - 0.012], [x, deckY + 0.2 + by * (t + 0.5), (r - (row - 1) / 2) * (bz + 0.02)]);
    }
    if (bay % 2 === 0) for (const s of SIDES) for (const dy of [0, 1.2]) { b.pole(["steel", "#7B8185"], [x - 0.68, deckY + dy, s * (row * 0.26)], [x - 0.68, deckY + dy + 1.2, s * (row * 0.26)], 0.03); b.pole(["steel", "#7B8185"], [x - 0.68, deckY + dy + 1.2, -row * 0.26], [x - 0.68, deckY + dy + 1.2, row * 0.26], 0.02); }
  }
  // The tall white house and its bridge.
  const tower = house(b, ["enamel", "#E4E6E3"], WHITE, { front: -5.2, back: -6.9, half: 1.95, y: [deckY, 6.7], round: 0.06 });
  for (let d = 0; d < 7; d++) { const t = 0.05 + d * 0.128; windows(b, tower, [-0.9, 0.9], 9, [t + 0.03, t + 0.085], ["cabin", "#1A232A"], 0.5); for (const s of SIDES) windows(b, tower, s < 0 ? [2.1, 2.9] : [7.1, 7.9], 5, [t + 0.03, t + 0.085], ["cabin", "#1A232A"], 0.4); }
  const bridge = house(b, WHITE, WHITE, { front: -5.0, back: -6.3, half: 2.75, y: [6.7, 7.25], round: 0.06, rake: -0.1 });
  windows(b, bridge, [-1.0, 1.0], 18, [0.4, 0.85]);
  for (const s of SIDES) { windows(b, bridge, s < 0 ? [2.1, 2.9] : [7.1, 7.9], 5, [0.4, 0.85]); lifeboat(b, [-6.05, deckY + 1.15, s * 2.25], s, 1.1); railing(b, ["steel", "#D8DAD6"], edge(h, s, [0.02, 0.97], 60), 0.22, 0.01, 2); }
  radar(b, [-5.7, 7.25, 0], 1.5);
  dome(b, [-5.9, 7.25, 1.2], 0.17);
  const funnel = house(b, paint, BLACK, { front: -7.3, back: -8.5, half: 0.75, y: [deckY, 6.2], round: 0.2, lean: 0.1 });
  patch(b, ["enamel", "#C9A03A"], funnel, [0, 10], [0.7, 0.82], { out: 0.006, cols: 50, rows: 1 });
  for (const z of [-0.3, 0, 0.3]) b.pole(["steel", "#4C4F52"], [-7.9, 6.1, z], [-8.0, 6.5, z], 0.08);
  seaLamps(b, -5.4, 7.0, 2.86);
  b.pole(["steel", "#D8DAD6"], [8.7, deckY, 0], [8.7, deckY + 2.0, 0], 0.05);
  for (const s of SIDES) soft(b, ["enamel", "#4F6B5B"], [0.4, 0.26, 0.3], [8.15, deckY + 0.13, 0.4 * s], { round: 0.03 });
});

export const buildWarship = (color: string): House => buildParts(`warship|${color}`, 66, b => {
  const { deckY } = VEHICLE_SCALE_TABLE.warship;
  const h = hullFor("warship");
  const [paint, grey, floor]: Mat[] = [["hullsteel", color], ["hullsteel", shade(color, 1.08)], ["hullsteel", shade(color, 0.55)]] as Mat[];
  steelHull(b, h, paint!, ["hullsteel", "#54241F"], 0.22, false);
  planking(b, BLACK, h, { y: [0.22, 0.36], out: 0.009, rows: 1, cols: 110 });
  decked(b, grey!, floor!, paint!, h, deckY, 0.06);
  // Sloping houses, the bridge and the mast.
  house(b, grey!, floor!, { front: 3.7, back: -1.2, half: 1.72, y: [deckY, 3.75], round: 0.12, rake: 0.55, rakeBack: 0.1, lean: 0.24 });
  const bridge = house(b, grey!, floor!, { front: 2.95, back: 0.2, half: 1.42, y: [3.75, 4.85], round: 0.35, rake: 0.4, lean: 0.2 });
  windows(b, bridge, [-1.75, 1.75], 15, [0.62, 0.83]);
  for (const s of SIDES) { const at: [number, number] = s < 0 ? [2.05, 2.4] : [7.6, 7.95]; windows(b, bridge, at, 3, [0.62, 0.83]); }
  // Flat radar faces.
  for (const [x, z, turn] of [[2.9, 0.95, -0.7], [2.9, -0.95, 0.7]] as const) { const to = facing([x, 4.05, z], [Math.cos(turn), 0.24, -Math.sin(turn)]); turned(b, ["enamel", shade(color, 0.8)], [[0.36, 0], [0.36, 0.03], [0, 0.032]], [0, 0, 0], 8, to); }
  house(b, grey!, floor!, { front: 1.35, back: 0.3, half: 0.5, y: [4.85, 6.4], round: 0.05, rake: 0.4, rakeBack: 0.25, lean: 0.3 });
  b.pole(grey!, [0.75, 6.3, 0], [0.65, 8.3, 0], 0.07, 0.4);
  for (const [y, w] of [[6.7, 1.7], [7.2, 1.2], [7.7, 0.7]] as const) { b.pole(grey!, [0.7, y, -w / 2], [0.7, y, w / 2], 0.028); for (const s of SIDES) turned(b, WHITE, [[0.05, 0], [0.05, 0.12], [0, 0.15]], [0.7, y, (s * w) / 2.1], 10); }
  soft(b, ["enamel", "#3E4448"], [0.1, 0.34, 1.0], [1.05, 6.85, 0], { round: 0.02, turn: [0, 0, 0.12] });
  for (const s of SIDES) { dome(b, [0.4, 4.85, s * 0.9], 0.2); b.pole(["steel", "#5B6165"], [-0.4, 3.75, s * 1.2], [-0.7, 6.3, s * 1.45], 0.014); }
  // Funnels, boats, launchers and the hangar.
  for (const [x, w] of [[-0.95, 0.9], [-2.6, 0.85]] as const) {
    house(b, grey!, BLACK, { front: x + w * 0.65, back: x - w * 0.65, half: 0.72, y: [x > -1.5 ? 3.75 : deckY, 5.0], round: 0.16, rake: 0.32, rakeBack: 0.02, lean: 0.16 });
    for (const z of [-0.26, 0.26]) b.pole(["steel", "#33373A"], [x - 0.12, 4.9, z], [x - 0.16, 5.2, z], 0.15);
  }
  const hangar = house(b, grey!, floor!, { front: -3.3, back: -5.0, half: 1.55, y: [deckY, 3.75], round: 0.06, lean: 0.16, rakeBack: 0.08 });
  for (const s of SIDES) { patch(b, ["sheet", shade(color, 0.85)], hangar, s < 0 ? [4.18, 4.92] : [5.08, 5.82], [0.03, 0.78], { out: 0.01, cols: 4, rows: 2 }); soft(b, ["enamel", "#C9572A"], [1.1, 0.24, 0.42], [-1.95, deckY + 0.42, s * 1.35], { round: 0.1 }); b.pole(grey!, [-2.45, deckY, s * 1.4], [-2.45, deckY + 0.95, s * 1.4], 0.04); b.pole(grey!, [-2.45, deckY + 0.95, s * 1.4], [-1.7, deckY + 0.85, s * 1.5], 0.03); }
  for (const s of SIDES) for (const e of [0, 0.24]) b.pole(["enamel", shade(color, 0.9)], [-1.75 + e, deckY + 1.55, -0.5 * s], [-1.45 + e, deckY + 1.95, 1.15 * s], 0.11);
  // Close-in gun on the hangar.
  turned(b, WHITE, [[0.2, 0], [0.2, 0.2], [0.17, 0.22], [0.17, 0.5], [0.12, 0.64], [0, 0.68]], [-4.2, 3.75, 0], 20);
  b.pole(["steel", "#33373A"], [-4.25, 4.02, 0], [-4.85, 4.06, 0], 0.045);
  // Missile hatches and the main gun.
  soft(b, grey!, [1.3, 0.12, 1.5], [4.45, deckY + 0.05, 0], { round: 0.02 });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) soft(b, floor!, [0.25, 0.03, 0.19], [4.02 + i * 0.29, deckY + 0.12, -0.55 + j * 0.22], { round: 0.01 });
  turned(b, grey!, [[0.6, 0], [0.6, 0.1], [0.5, 0.12]], [6.2, deckY, 0], 30);
  house(b, grey!, grey!, { front: 6.85, back: 5.6, half: 0.48, y: [deckY + 0.1, deckY + 0.72], round: 0.08, rake: 0.42, rakeBack: 0.12, lean: 0.16 });
  tube(b, grey!, [v([6.5, deckY + 0.44, 0]), v([7.0, deckY + 0.52, 0]), v([8.35, deckY + 0.68, 0])], (_, t) => (t < 0.32 ? 0.1 : 0.062), { cols: 14 });
  turned(b, BLACK, [[0.04, 0], [0, 0.001]], [0, 0, 0], 10, facing([8.36, deckY + 0.682, 0], [1, 0.12, 0]));
  // Flight deck.
  turned(b, WHITE, [[1.18, 0.006], [1.1, 0.008]], [-7.6, deckY, 0], 48);
  for (const z of [-0.28, 0.28]) soft(b, WHITE, [0.9, 0.006, 0.09], [-7.6, deckY + 0.006, z], { round: 0.002 });
  soft(b, WHITE, [0.09, 0.006, 0.5], [-7.6, deckY + 0.006, 0], { round: 0.002 });
  for (const s of SIDES) { railing(b, ["steel", "#8A9094"], edge(h, s, [0.27, 0.99], 46), 0.26, 0.011, 3); railing(b, ["steel", "#8A9094"], edge(h, s, [0.01, 0.25], 16), 0.07, 0.01, 1); for (const x of [4.9, 7.6]) turned(b, ["iron", "#2C3033"], [[0.05, 0], [0.05, 0.15], [0.07, 0.17], [0, 0.18]], [x, deckY, (h.at(h.along(x), 1, 1).z - 0.25) * s], 12); }
  seaLamps(b, 2.0, 4.6, 1.42);
  b.pole(["steel", "#8A9094"], [-10.8, deckY, 0], [-11.0, deckY + 1.2, 0], 0.02);
});

/** A motor yacht, 7.5 long. */
export const buildYacht = (color: string): House => buildParts(`yacht|${color}`, 67, b => {
  const h = hullFor("yacht");
  const paint: Mat = ["carpaint", color];
  const teak: Mat = ["boards", "#A98256"];
  planking(b, paint, h, { rows: 18, cols: 90 });
  ends(b, paint, h);
  planking(b, ["enamel", "#1B2C40"], h, { y: [-2, 0.12], out: 0.004, rows: 4 });
  planking(b, GLASS, h, { y: [0.62, 0.78], u: [0.3, 0.72], out: 0.004, rows: 1, cols: 30 });
  decked(b, WHITE, teak, paint, h, 0.9, 0.05);
  strake(b, CHROME, h, { s: 0.97 }, 0.014);
  const cabin = house(b, paint, WHITE, { front: 1.35, back: -1.8, half: 0.68, y: [0.9, 1.62], round: 0.35, rake: 0.95, rakeBack: -0.25, lean: 0.12, bow: 0.12 });
  patch(b, ["cabin", "#131C24"], cabin, [-3.8, 3.8], [0.34, 0.84], { out: 0.006, cols: 90, rows: 3 });
  // Flying bridge under a hard top.
  const upper = house(b, paint, teak, { front: 0.2, back: -1.9, half: 0.62, y: [1.62, 1.86], round: 0.3, rake: -0.1 });
  void upper;
  sheet(b, ["tint", "#1A2830"], 20, 3, (i, j) => { const [x, z] = loop(-1.6 + (3.2 * i) / 20, { front: 0.2, back: -1.8, half: 0.62, round: 0.3 }); return new THREE.Vector3(x - 0.09 * j, 1.86 + 0.075 * j, z * (1 - 0.02 * j)); }, (i, j) => [i * 0.1, j * 0.1], 1);
  for (const s of SIDES) for (const [x, t] of [[-0.2, -0.45], [-1.5, -1.3]] as const) tube(b, paint, [v([x, 1.85, 0.56 * s]), v([t, 2.42, 0.54 * s])], 0.035);
  soft(b, paint, [1.7, 0.07, 1.3], [-0.9, 2.44, 0], { round: 0.03 });
  for (const z of [-0.3, 0.3]) soft(b, ["cloth", "#E9E4D8"], [0.3, 0.32, 0.42], [-0.45, 2.02, z], { round: 0.06 });
  dome(b, [-0.9, 2.47, 0.35], 0.12);
  b.pole(WHITE, [-0.9, 2.47, -0.1], [-1.0, 2.85, -0.1], 0.015);
  soft(b, WHITE, [0.05, 0.05, 0.5], [-0.88, 2.62, -0.1], { round: 0.015 });
  // Sun pads, seats and rails.
  soft(b, ["cloth", "#E9E4D8"], [0.95, 0.12, 0.95], [2.1, 0.96, 0], { round: 0.05, puff: 0.015 });
  soft(b, ["cloth", "#E9E4D8"], [0.36, 0.22, 1.3], [-2.95, 1.0, 0], { round: 0.06 });
  soft(b, teak, [0.9, 0.05, 1.25], [-3.72, 0.42, 0], { round: 0.02 });
  for (const s of SIDES) railing(b, CHROME, edge(h, s, [0.5, 0.99], 14), 0.24, 0.009, 2);
  seaLamps(b, -0.35, 1.74, 0.64);
});

// ─────────────────────────── Historic warships of Korea and Japan ───────────────────────────
const STRAW: Mat = ["sawali", "#C2A870"];
/** A sail of matting stiffened by bamboo battens. */
function battenSail(b: Builder, m: Mat, [x, y, z]: V, wide: number, tall: number, turn = -0.35, stripe?: Mat): void {
  const to = new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(turn));
  const n = 8;
  const at = (a: number, d: number, out = 0) => new THREE.Vector3(0.1 + out + 0.07 * tall * Math.sin(PI * d) + 0.05 * Math.abs(Math.sin(d * n * PI)) + 0.06 * wide * (1 - (2 * a) ** 2), -d * tall, a * wide * (0.94 + 0.12 * d)).applyMatrix4(to);
  for (const face of [0, 1]) sheet(b, m, 14, 48, (i, j) => at((face ? 14 - i : i) / 14 - 0.5, j / 48, face * 0.008), (i, j) => [(i / 14) * wide, (j / 48) * tall], 1);
  if (stripe) for (const a of [-0.33, 0, 0.33]) for (const face of [0, 1]) sheet(b, stripe, 2, 48, (i, j) => at(a + ((face ? 2 - i : i) / 2 - 0.5) * 0.12, j / 48, face ? 0.02 : -0.012), (i, j) => [i * 0.1, j * 0.1], 1);
  for (let i = 0; i <= n; i++) tube(b, ["bamboo", "#8C7446"], Array.from({ length: 9 }, (_, k) => at((k / 8 - 0.5) * 1.04, i / n, 0.02)), i % n ? 0.03 : 0.06, { cols: 6 });
}
/** A tiled roof with hipped ends and lifted corners. */
function tiledRoof(b: Builder, m: Mat, [x, y, z]: V, hx: number, hz: number, rise: number, lift = 0.28): void {
  const ridge = hx * 0.5;
  for (const [ax, sign] of [[0, 1], [0, -1], [1, 1], [1, -1]] as const) for (const face of [0, 1]) sheet(b, m, 16, 12, (i, j) => {
    const [a, d] = [((face ? 16 - i : i) / 8 - 1) * sign, j / 12];
    const [px, pz] = [hx + (ridge - hx) * d, hz * (1 - d)];
    const up = y + rise * d ** 1.35 + lift * Math.abs(a) ** 4 * (1 - d) ** 2 - face * 0.07;
    return ax ? new THREE.Vector3(x + sign * px, up, z - a * sign * sign * pz) : new THREE.Vector3(x + a * px, up, z + sign * pz);
  }, (i, j) => [(i / 16) * (ax ? hz : hx) * 2, (j / 12) * Math.hypot(rise, hz)], face ? 0.5 : 1);
  tube(b, ["clay", "#3A3F44"], [v([x - ridge, y + rise + 0.05, z]), v([x + ridge, y + rise + 0.05, z])], 0.09);
  for (const sx of SIDES) for (const sz of SIDES) tube(b, ["clay", "#3A3F44"], Array.from({ length: 9 }, (_, i) => { const d = i / 8; return new THREE.Vector3(x + sx * (hx + (ridge - hx) * d), y + rise * d ** 1.35 + lift * (1 - d) ** 2 + 0.03, z + sz * hz * (1 - d)); }), 0.055);
}
/** The hull, rowing deck and planked upper deck the two Korean ships share. */
function koreanHull(b: Builder, spec: { length: number; width: number; deckY: number }, color: string, half: number, oars: readonly number[]): { h: Hull; side: Mat; trim: Mat; oak: Mat } {
  const h = hullFor(half < 8 ? "turtle-ship" : "panokseon");
  const [side, trim, oak]: [Mat, Mat, Mat] = [["hullwood", color], ["timber", shade(color, 0.55)], ["boards", shade(color, 1.12)]];
  planking(b, side, h, { rows: 24, cols: 120 });
  ends(b, side, h);
  decked(b, oak, oak, trim, h, h.H * 0.56, 0.14);
  strake(b, trim, h, { s: 0.98 }, 0.085);
  for (const s of [0.45, 0.72]) strake(b, trim, h, { s }, 0.05, [0.02, 0.98]);
  const wide = spec.width * 0.43;
  soft(b, oak, [half * 2 + 0.2, 0.16, wide * 2 + 0.24], [0, spec.deckY - 0.08, 0], { round: 0.03 });
  soft(b, oak, [half * 2 - 0.1, 0.55, wide * 2 - 0.35], [0, spec.deckY - 0.4, 0], { round: 0.03 });
  for (let i = 0; i <= 14; i++) soft(b, trim, [0.16, 0.18, wide * 2 + 0.5], [-half + (half * 2 * i) / 14, spec.deckY - 0.24, 0], { round: 0.03 });
  for (const x of oars) for (const s of SIDES) {
    const [u, y] = [h.along(x), spec.deckY - 0.42];
    const z = h.at(u, h.upTo(u, y), s).z;
    soft(b, BLACK, [0.26, 0.22, 0.08], [x, y, z], { round: 0.02 });
    oar(b, [x, y + 0.14, z - s * 0.4], [x - 0.55, -0.25, z + s * 2.4], 0.05, undefined, 1.3);
  }
  soft(b, trim, [0.8, h.H * 0.8, 0.12], [-spec.length / 2 - 0.2, h.H * 0.42, 0], { round: 0.03 });
  return { h, side, trim, oak };
}
/** Shield boards along both sides of a fighting deck, with guns through them; `gap` leaves room for a gangplank. */
function shieldWall(b: Builder, m: Mat, trim: Mat, x0: number, x1: number, y: number, tall: number, z: number, guns: readonly number[], gap: Boarding = null): void {
  for (const s of SIDES) {
    const n = Math.round((x1 - x0) / 0.62);
    for (let i = 0; i < n; i++) {
      const x = x0 + ((x1 - x0) * (i + 0.5)) / n;
      if (gap && gap.side === s && Math.abs(x - gap.x) < 0.8) continue;
      soft(b, m, [(x1 - x0) / n - 0.025, tall, 0.1], [x, y + tall / 2, z * s], { round: 0.015, tone: 0.86 + 0.26 * b.rand() });
      if (i % 2 === 0) soft(b, trim, [0.12, tall + 0.1, 0.17], [x - (x1 - x0) / n / 2, y + tall / 2, z * s], { round: 0.02 });
    }
    for (const [a, c] of gap && gap.side === s ? [[x0, gap.x - 0.8], [gap.x + 0.8, x1]] as const : [[x0, x1]] as const) for (const dy of [0.05, tall]) soft(b, trim, [c - a + 0.1, 0.13, 0.2], [(a + c) / 2, y + dy, z * s], { round: 0.03 });
    for (const x of guns) if (!gap || gap.side !== s || Math.abs(x - gap.x) > 1) cannon(b, [x, y + tall * 0.5, (z + 0.06) * s], s, 0.085, 0.52);
  }
}
const row = (x0: number, step: number, n: number) => Array.from({ length: n }, (_, i) => x0 + step * i);

export const buildTurtleShip = (color: string): House => buildParts(`turtle-ship|${color}`, 68, b => {
  const spec = VEHICLE_SCALE_TABLE["turtle-ship"];
  const { deckY, width } = spec;
  const { trim, oak } = koreanHull(b, spec, color, 7.4, row(-6.0, 1.32, 10));
  const wide = width * 0.43;
  shieldWall(b, oak, trim, -7.3, 7.3, deckY, 1.15, wide, row(-6.4, 1.28, 11));
  // The arched back of planks, ribbed and set with iron spikes.
  const top = deckY + 1.15;
  const arch = (a: number, x: number, r = 0) => { const c = Math.cos(a); return new THREE.Vector3(x, top + (1.42 + r) * Math.sin(a) ** 0.8, (wide + 0.12 + r) * Math.sign(c) * Math.abs(c) ** 0.86); };
  const back: Mat = ["hullwood", shade(color, 0.82)];
  sheet(b, back, 36, 50, (i, j) => arch((i / 36) * PI, 7.4 - 14.8 * (j / 50)), (i, j) => [(j / 50) * 14.8, 1.2 + (i / 36) * 6.4], 1);
  for (const x of row(-7.3, 1.217, 13)) tube(b, trim, Array.from({ length: 33 }, (_, i) => arch((i / 32) * PI, x, 0.03)), 0.075);
  for (const x of row(-6.95, 0.6085, 24)) for (const a of [0.42, 0.78, 1.14, PI - 1.14, PI - 0.78, PI - 0.42]) { const [p, q] = [arch(a, x), arch(a, x, 0.4)]; turned(b, ["iron", "#4A4E52"], [[0.045, -0.03], [0.034, 0.05], [0.0005, 0.36]], [0, 0, 0], 7, facing([p.x, p.y, p.z], [0, q.y - p.y, q.z - p.z])); }
  soft(b, trim, [14.9, 0.2, 0.55], [0, top + 1.44, 0], { round: 0.06 });
  for (const s of SIDES) {
    // Closed ends, with a gun port each.
    sheet(b, oak, 24, 6, (i, j) => { const p = arch(((s > 0 ? i : 24 - i) / 24) * PI, 7.36 * s); return p.lerp(new THREE.Vector3(7.36 * s, top, 0), 1 - j / 6); }, (i, j) => [(i / 24) * 5, j * 0.24], 0.9);
    soft(b, oak, [0.12, 1.2, wide * 2], [7.34 * s, deckY + 0.58, 0], { round: 0.02 });
    for (const z of [-1.5, 1.5]) { soft(b, BLACK, [0.08, 0.42, 0.46], [7.42 * s, deckY + 0.6, z], { round: 0.02 }); }
  }
  // Dragon head: a scaled neck, open jaws with a gun between them, horns, brows and whiskers.
  const [dark, gold, red]: [Mat, Mat, Mat] = [["timber", shade(color, 0.72)], GILT, ["paint", "#8E2A20"]];
  tube(b, dark, bend([[7.5, deckY + 0.5, 0], [8.9, deckY + 0.65, 0], [10.1, deckY + 1.25, 0], [10.7, deckY + 2.0, 0]], 30), (r, k) => (0.62 - 0.16 * k) * (1 + 0.05 * Math.sin(k * 60) * Math.sin(r * PI)), { cols: 20 });
  for (const k of row(0, 1, 7)) { const t = 0.35 + k * 0.1; const p = new THREE.CatmullRomCurve3([v([7.5, deckY + 0.5, 0]), v([8.9, deckY + 0.65, 0]), v([10.1, deckY + 1.25, 0]), v([10.7, deckY + 2.0, 0])]).getPoint(Math.min(1, t)); turned(b, gold, [[0.12, 0], [0.09, 0.14], [0.0005, 0.42]], [0, 0, 0], 8, facing([p.x - 0.32, p.y + 0.38, 0], [-0.55, 1, 0])); }
  const hy = deckY + 2.25;
  soft(b, dark, [1.05, 0.78, 0.95], [10.85, hy, 0], { round: 0.3 });
  soft(b, dark, [1.15, 0.34, 0.74], [11.65, hy + 0.13, 0], { round: 0.15, turn: [0, 0, 0.1] });
  soft(b, dark, [1.0, 0.22, 0.66], [11.5, hy - 0.42, 0], { round: 0.1, turn: [0, 0, -0.24] });
  soft(b, red, [0.9, 0.1, 0.5], [11.45, hy - 0.27, 0], { round: 0.04, turn: [0, 0, -0.2] });
  turned(b, BRONZE, [[0.13, 0], [0.11, 0.55], [0.14, 0.6], [0.14, 0.68], [0.07, 0.68]], [0, 0, 0], 16, facing([11.1, hy - 0.12, 0], [1, 0, 0]));
  for (const s of SIDES) {
    turned(b, ["enamel", "#E8E2CF"], [[0.13, 0], [0.11, 0.07], [0, 0.11]], [0, 0, 0], 18, facing([11.05, hy + 0.32, 0.38 * s], [0.45, 0.3, s]));
    turned(b, BLACK, [[0.06, 0.1], [0, 0.125]], [0, 0, 0], 12, facing([11.05, hy + 0.32, 0.38 * s], [0.45, 0.3, s]));
    soft(b, gold, [0.42, 0.1, 0.16], [11.05, hy + 0.49, 0.4 * s], { round: 0.04, turn: [0, 0, 0.3] });
    tube(b, gold, bend([[10.75, hy + 0.35, 0.3 * s], [10.4, hy + 0.85, 0.42 * s], [9.95, hy + 1.05, 0.5 * s], [9.6, hy + 1.35, 0.45 * s]], 16), (_, k) => 0.085 * (1 - 0.8 * k));
    tube(b, gold, bend([[12.1, hy + 0.15, 0.3 * s], [12.4, hy + 0.05, 0.6 * s], [12.2, hy - 0.4, 0.75 * s]], 12), (_, k) => 0.03 * (1 - 0.7 * k), { cols: 6 });
    turned(b, BLACK, [[0.05, 0], [0, 0.01]], [0, 0, 0], 10, facing([12.2, hy + 0.24, 0.17 * s], [1, 0.5, 0.4 * s]));
    for (let i = 0; i < 6; i++) { turned(b, ["enamel", "#E8E2CF"], [[0.035, 0], [0.0005, 0.13]], [0, 0, 0], 7, facing([11.35 + i * 0.14, hy - 0.02 + i * 0.012, 0.3 * s], [0, -1, 0])); turned(b, ["enamel", "#E8E2CF"], [[0.03, 0], [0.0005, 0.11]], [0, 0, 0], 7, facing([11.3 + i * 0.13, hy - 0.27 - i * 0.03, 0.27 * s], [0, 1, 0])); }
    for (let i = 0; i < 4; i++) tube(b, red, bend([[10.6 - i * 0.05, hy - 0.1 - i * 0.12, 0.42 * s], [10.2, hy - 0.05 - i * 0.18, 0.62 * s], [9.85, hy + 0.1 - i * 0.2, 0.58 * s]], 8), (_, k) => 0.07 * (1 - 0.85 * k), { cols: 6 });
  }
  for (const [x, y, w, t, r] of [[3.8, 9.2, 3.3, 3.0, 0.17], [-2.6, 11.0, 4.4, 3.9, 0.21]] as const) { mast(b, ["timber", shade(color, 0.9)], x, top + 1.2, y, r); battenSail(b, STRAW, [x + 0.15, y - 0.35, 0], w, t); pennant(b, ["cloth", "#2F5480"], [x, y - 0.1, 0], 1.7, 0.4); for (const s of SIDES) rope(b, [x, y - 0.3, 0], [x - 1.6, top + 0.4, wide * s], 0.02); }
  rope(b, [-2.6, 10.95, 0], [3.8, 9.1, 0], 0.018);
});

export const buildPanokseon = (color: string, gap: Boarding = null): House => buildParts(`panokseon|${color}|${gap?.side}|${gap?.x}`, 69, b => {
  const spec = VEHICLE_SCALE_TABLE.panokseon;
  const { deckY, width } = spec;
  const { trim, oak } = koreanHull(b, spec, color, 9, row(-6.6, 1.46, 10));
  const wide = width * 0.43;
  shieldWall(b, oak, trim, -8.9, 8.9, deckY, 1.05, wide, row(-7.0, 1.52, 10), gap);
  for (const s of SIDES) { soft(b, oak, [0.12, 1.05, wide * 2], [8.95 * s, deckY + 0.52, 0], { round: 0.02 }); soft(b, trim, [0.2, 0.13, wide * 2 + 0.2], [8.95 * s, deckY + 1.05, 0], { round: 0.03 }); for (const z of [-1.4, 0, 1.4]) soft(b, BLACK, [0.16, 0.34, 0.36], [8.95 * s, deckY + 0.55, z], { round: 0.02 }); }
  // The commander's pavilion aft: a raised floor, red posts, a rail and a tiled roof.
  const px = -6.0;
  soft(b, oak, [3.5, 0.32, 3.7], [px, deckY + 0.16, 0], { round: 0.03 });
  for (const x of [-1.5, 0, 1.5]) for (const z of [-1.6, 1.6]) { turned(b, ["paint", "#8A2E23"], [[0.12, 0.3], [0.11, 2.6]], [px + x, deckY, z], 16); soft(b, ["paint", "#2F6457"], [0.3, 0.16, 0.42], [px + x, deckY + 2.62, z], { round: 0.03 }); }
  for (const z of [-1.6, 1.6]) { soft(b, ["paint", "#2F6457"], [3.5, 0.18, 0.16], [px, deckY + 2.55, z], { round: 0.03 }); railing(b, ["paint", "#8A2E23"], row(-1.5, 0.3, 11).map(x => new THREE.Vector3(px + x, deckY + 0.32, z)), 0.55, 0.03, 2); }
  for (const x of [-1.5, 1.5]) soft(b, ["paint", "#2F6457"], [0.16, 0.18, 3.4], [px + x, deckY + 2.55, 0], { round: 0.03 });
  tiledRoof(b, ["tiles", "#4A5157"], [px, deckY + 2.72, 0], 2.5, 2.6, 1.15);
  // A drum on its stand.
  turned(b, ["paint", "#8A2E23"], [[0.3, -0.3], [0.38, 0], [0.3, 0.3]], [0, 0, 0], 24, facing([px + 0.9, deckY + 0.95, 0], [1, 0, 0]));
  for (const s of SIDES) turned(b, ["cloth", "#D8C9A4"], [[0.3, 0.3], [0, 0.31]], [0, 0, 0], 24, facing([px + 0.9, deckY + 0.95, 0], [s, 0, 0]));
  for (const [x, y, w, t, r] of [[6.2, 11.0, 3.4, 3.1, 0.18], [-2.2, 12.6, 4.6, 4.2, 0.23]] as const) { mast(b, ["timber", shade(color, 0.9)], x, deckY, y, r); battenSail(b, STRAW, [x + 0.16, y - 0.35, 0], w, t); pennant(b, ["cloth", "#2F5480"], [x, y - 0.1, 0], 1.9, 0.42); for (const s of SIDES) for (const d of [1.5, 2.1]) rope(b, [x, y - 0.3, 0], [x - d, deckY + 1.05, wide * s], 0.02); }
  rope(b, [-2.2, 12.55, 0], [6.2, 10.9, 0], 0.018);
  coil(b, [7.9, deckY, 1.8], 0.24); barrel(b, [8.3, deckY, -2.0]); barrel(b, [7.75, deckY, -2.2]);
});

export const buildAtakebune = (color: string): House => buildParts(`atakebune|${color}`, 70, b => {
  const spec = VEHICLE_SCALE_TABLE.atakebune;
  const { width, deckY } = spec;
  const h = hullFor("atakebune");
  const [side, trim, wall, planks]: Mat[] = [["hullwood", color], ["timber", shade(color, 0.6)], ["boards", shade(color, 1.05)], ["boards", "#8A7050"]] as Mat[];
  planking(b, side!, h, { rows: 24, cols: 120 });
  ends(b, side!, h);
  decked(b, wall!, planks!, trim!, h, deckY, 0.12);
  strake(b, trim!, h, { s: 0.98 }, 0.08);
  strake(b, trim!, h, { y: deckY * 0.7 }, 0.06, [0.01, 0.95]);
  for (const x of row(-5.2, 1.48, 8)) for (const s of SIDES) { const [u, y] = [h.along(x), deckY - 0.3]; const z = h.at(u, h.upTo(u, y), s).z; soft(b, BLACK, [0.24, 0.2, 0.08], [x, y, z], { round: 0.02 }); oar(b, [x, y + 0.12, z - s * 0.3], [x - 0.5, -0.25, z + s * 2.2], 0.047, ["timber", "#7A6146"], 1.2); }
  // The boxed fighting house, a floor with loopholes, and the castle tower above it.
  const [w1, w2] = [width * 0.42, width * 0.29];
  house(b, wall!, planks!, { front: 4.6, back: -6.2, half: w1, y: [deckY, deckY + 2.05], round: 0.03 });
  for (const s of SIDES) {
    for (const x of row(-6.0, 0.88, 13)) soft(b, trim!, [0.13, 2.1, 0.12], [x, deckY + 1.03, (w1 + 0.03) * s], { round: 0.02 });
    for (const x of row(-5.56, 0.88, 12)) for (const [y, a, t] of [[1.62, 0.12, 0.36], [0.62, 0.2, 0.2]] as const) soft(b, BLACK, [a, t, 0.05], [x, deckY + y, (w1 + 0.012) * s], { round: 0.01 });
    for (const y of [0.05, 1.12, 2.05]) soft(b, trim!, [10.9, 0.13, 0.14], [-0.8, deckY + y, (w1 + 0.04) * s], { round: 0.02 });
    // Cloth hung along the side, falling in folds, in a dark-edged rust red.
    for (const [m, y0, y1, out] of [["#8E3A2C", 0.02, 0.72, 0.14], ["#241F1D", 0.72, 0.84, 0.145]] as const) for (const face of [0, 1]) sheet(b, ["cloth", m], 110, 4, (i, j) => { const n = (face ? 110 - i : i) / 110; const [x, d] = [-6.0 + 10.4 * n, j / 4]; return new THREE.Vector3(x, deckY + 1.12 + y0 + (y1 - y0) * d - 0.02, (w1 + out + 0.035 * Math.sin(x * 9) * (1 - (y0 + (y1 - y0) * d) / 0.9)) * s); }, (i, j) => [i * 0.1, j * 0.2], 1);
  }
  railing(b, trim!, [...row(-6.1, 0.76, 15).map(x => new THREE.Vector3(x, deckY + 2.05, w1 - 0.06)), ...row(4.54, -0.76, 15).map(x => new THREE.Vector3(x, deckY + 2.05, -w1 + 0.06)), new THREE.Vector3(-6.1, deckY + 2.05, w1 - 0.06)], 0.5, 0.032, 2);
  const tower: Mat = ["plaster", "#D9D5C8"];
  house(b, tower, null, { front: 0.1, back: -4.2, half: w2 + 0.1, y: [deckY + 2.05, deckY + 3.55], round: 0.02 });
  for (const s of SIDES) { for (const x of row(-3.9, 0.93, 5)) soft(b, trim!, [0.12, 1.5, 0.08], [x, deckY + 2.8, (w2 + 0.13) * s], { round: 0.02 }); for (const x of row(-3.44, 0.93, 4)) soft(b, ["cabin", "#2A241B"], [0.5, 0.5, 0.05], [x, deckY + 2.95, (w2 + 0.12) * s], { round: 0.01 }); }
  for (const x of [-4.22, 0.12]) for (const z of [-0.8, 0.8]) soft(b, ["cabin", "#2A241B"], [0.05, 0.5, 0.6], [x, deckY + 2.95, z], { round: 0.01 });
  tiledRoof(b, ["tiles", "#3E444A"], [-2.05, deckY + 3.5, 0], 2.9, w2 + 0.95, 1.05, 0.22);
  // One mast with a broad striped sail.
  const top = deckY + 8.8;
  mast(b, ["timber", "#5A4632"], 2.4, deckY + 2.0, top, 0.2);
  squareSail(b, ["canvas", "#DED6C4"], [2.6, top - 0.4, 0], 4.6, 3.8, { spread: 1.0, belly: 0.13, band: ["canvas", "#8E3A2C"] });
  pennant(b, ["cloth", "#8E3A2C"], [2.4, top - 0.05, 0], 1.8, 0.42);
  for (const s of SIDES) for (const d of [1.3, 2.0]) rope(b, [2.4, top - 0.2, 0], [2.4 - d, deckY + 2.1, w1 * s], 0.02);
  
});
