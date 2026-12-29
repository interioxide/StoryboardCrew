/**
 * The insides of a car, bus, train, airliner and flight deck, for the realistic look. Seats, poles and controls stand where
 * the illustrated cabins have them, so people placed there still fit. Pure. Passengers face +z, towards the camera; +x is
 * the right of the picture.
 */
import * as THREE from "three";
import { CHROME, facing, type Skin } from "./realisticBody.ts";
import { buildParts } from "./realisticFurniture.ts";
import { type Builder, type House, type Mat, shade, type V, v } from "./realisticHouse.ts";
import { bend, sheet, soft, tube, turned } from "./realisticShapes.ts";

const PI = Math.PI;
export type CabinKind = "car" | "bus" | "train" | "aircraft" | "cockpit";
export type CabinColors = { wall?: string | undefined; seat?: string | undefined };
/** An opening in a side wall: `z` and `y` of its corner, and its size. Both sides have the same ones. */
export type SideWindow = { z: number; y: number; w: number; h: number };
type Side = 1 | -1;
const SIDES: readonly Side[] = [-1, 1];
const BLACK: Mat = ["panel", "#17191B"];
const STEEL: Mat = ["steel", "#B9BEC1"];
const GLASS: Mat = ["glass", "#141B1F"];
const LIGHT: Mat = ["strip", "#FFF6E4"];
const row = (from: number, step: number, n: number) => Array.from({ length: n }, (_, i) => from + step * i);

/** How far apart the walls are, and the openings in them. */
export const CABIN: Record<CabinKind, { half: number; top: number; windows: readonly SideWindow[] }> = {
  car: { half: 2.05, top: 3.2, windows: [{ z: -2.85, y: 1.78, w: 1.6, h: 1.12 }, { z: -0.95, y: 1.78, w: 2.5, h: 1.12 }] },
  bus: { half: 3.05, top: 4.15, windows: row(-6.72, 2.4, 6).map(z => ({ z, y: 1.45, w: 2.24, h: 1.6 })) },
  train: { half: 3.15, top: 4.2, windows: row(-7.1, 2.6, 6).map(z => ({ z, y: 1.4, w: 2.36, h: 1.62 })) },
  aircraft: { half: 3.05, top: 4.1, windows: row(-7.2, 1.05, 14).map(z => ({ z, y: 1.5, w: 0.62, h: 0.86 })) },
  cockpit: { half: 2.6, top: 3.5, windows: [{ z: -2.0, y: 1.95, w: 1.35, h: 1.0 }] },
};

/** A side wall from `z0` to `z1`. `lean(y)` is how far it stands from the middle at a height. `s` runs along it in metres. */
const wallSkin = (side: Side, z0: number, z1: number, top: number, lean: (y: number) => number): Skin =>
  (s, t) => new THREE.Vector3(side * lean(t * top), t * top, side < 0 ? z1 - s : z0 + s);
/** The moulded surround of a window: from the square cut in the wall to an opening with round corners, set back by `deep`. */
function surround(b: Builder, m: Mat, skin: Skin, [s0, s1]: readonly [number, number], [t0, t1]: readonly [number, number], top: number, o: { n: number; rim: number; deep: number; seal?: Mat | undefined }): void {
  const [cs, ct, hs, ht] = [(s0 + s1) / 2, (t0 + t1) / 2, (s1 - s0) / 2, (t1 - t0) / 2];
  const at = (a: number, k: number, out: number) => {
    const [c, d] = [Math.cos(a), Math.sin(a)];
    const square = 1 / Math.max(Math.abs(c), Math.abs(d));
    const round = (Math.abs(c) ** o.n + Math.abs(d) ** o.n) ** (-1 / o.n);
    const [rs, rt] = [hs * (square + (round * (1 - o.rim / hs) - square) * k), ht * (square + (round * (1 - o.rim / (ht * top)) - square) * k)];
    const [s, t] = [cs + c * rs, ct + d * rt];
    const p = skin(s, t);
    const n = skin(s + 0.01, t).sub(skin(s - 0.01, t)).cross(skin(s, t + 0.01).sub(skin(s, t - 0.01))).normalize();
    return p.addScaledVector(n, out);
  };
  // Corners fall on the points of the ring.
  const cols = 64;
  const lip: readonly (readonly [number, number])[] = [[0, 0], [0.35, 0.018], [0.7, 0.014], [0.92, -o.deep * 0.4], [1, -o.deep]];
  sheet(b, m, cols, lip.length - 1, (i, j) => at((i / cols) * 2 * PI + PI / 4, lip[j]![0], lip[j]![1]), (i, j) => [i * 0.05, j * 0.04], 1);
  if (o.seal) tube(b, o.seal, Array.from({ length: cols + 1 }, (_, i) => at((i / cols) * 2 * PI + PI / 4, 0.99, -o.deep * 0.9)), 0.018, { cols: 4 });
}
/** A side wall with its windows cut out, framed and glazed. */
function sideWall(b: Builder, m: Mat, side: Side, z0: number, z1: number, top: number, lean: (y: number) => number, windows: readonly SideWindow[], o: { frame: Mat; n?: number; rim?: number; deep?: number; seal?: Mat }): void {
  const skin = wallSkin(side, z0, z1, top, lean);
  const spans = windows.filter(w => w.z > z0 && w.z + w.w < z1).map(w => ({ s: (side < 0 ? [z1 - w.z - w.w, z1 - w.z] : [w.z - z0, w.z + w.w - z0]) as [number, number], t: [w.y / top, (w.y + w.h) / top] as [number, number] })).sort((a, c) => a.s[0] - c.s[0]);
  const piece = (mat: Mat, [a, c]: readonly [number, number], [d, e]: readonly [number, number], out = 0, tone = 1) => {
    const [cols, rows] = [Math.max(1, Math.ceil((c - a) * 2)), Math.max(2, Math.ceil((e - d) * top * 6))];
    sheet(b, mat, cols, rows, (i, j) => { const p = skin(a + ((c - a) * i) / cols, d + ((e - d) * j) / rows); p.x += -side * out; return p; }, (i, j) => [a + ((c - a) * i) / cols, (d + ((e - d) * j) / rows) * top], tone);
  };
  const [lo, hi] = spans.length ? spans[0]!.t : [1, 1];
  const long = z1 - z0;
  piece(m, [0, long], [0, lo]);
  if (hi < 1) piece(m, [0, long], [hi, 1]);
  let from = 0;
  for (const p of spans) {
    if (p.s[0] > from + 1e-6) piece(m, [from, p.s[0]], [lo, hi]);
    from = p.s[1];
    surround(b, o.frame, skin, p.s, p.t, top, { n: o.n ?? 6, rim: o.rim ?? 0.07, deep: o.deep ?? 0.1, seal: o.seal });
    piece(GLASS, p.s, p.t, -(o.deep ?? 0.1) * 0.9);
  }
  if (spans.length && from < long) piece(m, [from, long], [lo, hi]);
}
/** A strip of the same outline all along the cabin; `points` are [x, y] going so that its face is on their left. */
function along(b: Builder, m: Mat, points: readonly (readonly [number, number])[], z0: number, z1: number, tone = 1): void {
  let far = 0;
  const laid = points.map((p, i) => (far += i ? Math.hypot(p[0] - points[i - 1]![0], p[1] - points[i - 1]![1]) : 0));
  const cols = Math.max(1, Math.ceil((z1 - z0) / 2));
  sheet(b, m, cols, points.length - 1, (i, j) => new THREE.Vector3(points[j]![0], points[j]![1], z0 + ((z1 - z0) * i) / cols), (i, j) => [z0 + ((z1 - z0) * i) / cols, laid[j]!], tone);
}
const mirror = (points: readonly (readonly [number, number])[]) => points.map(([x, y]) => [-x, y] as const).reverse();
/** Rounds an outline off. */
const smooth = (points: readonly (readonly [number, number])[], n = 24) => bend(points.map(([x, y]) => [x, y, 0] as V), n).map(p => [p.x, p.y] as const);
const floor = (b: Builder, m: Mat, half: number, z0: number, z1: number, y = 0) => b.on(m).quad([v([-half, y, z1]), v([half, y, z1]), v([half, y, z0]), v([-half, y, z0])], [[-half, z1], [half, z1], [half, z0], [-half, z0]], 1);
const end = (b: Builder, m: Mat, half: number, top: number, z: number, y = 0) => b.on(m).quad([v([-half, y, z]), v([half, y, z]), v([half, top, z]), v([-half, top, z])], [[-half, y], [half, y], [half, top], [-half, top]], 1);
const screw = (b: Builder, at: V, out: V, r = 0.018) => turned(b, STEEL, [[r, 0], [r * 0.9, r * 0.4], [0, r * 0.5]], [0, 0, 0], 10, facing(at, out));
const pole = (b: Builder, m: Mat, a: V, c: V, r: number) => tube(b, m, [v(a), v(c)], r, { cols: 14 });

/** A seat of two pads in a shell. `[x, z]` is its middle; it faces +z. */
function padded(b: Builder, m: Mat, shell: Mat, [x, z]: readonly [number, number], wide: number, o: { tall?: number; head?: Mat; tilt?: number; welt?: Mat } = {}): void {
  const [tall, tilt] = [o.tall ?? 1.4, o.tilt ?? 0.1];
  const base = new THREE.Matrix4().makeTranslation(x, 0.52, z - 0.2).multiply(new THREE.Matrix4().makeRotationX(-tilt));
  soft(b, m, [wide - 0.05, 0.2, 0.86], [x, 0.47, z + 0.2], { round: 0.08, puff: 0.03 });
  soft(b, shell, [wide - 0.02, 0.09, 0.8], [x, 0.34, z + 0.16], { round: 0.04 });
  soft(b, shell, [wide, tall + 0.04, 0.1], [0, tall / 2 - 0.04, -0.09], { round: 0.05, base });
  // The back: a padded middle between two firmer sides.
  soft(b, m, [wide * 0.62, tall * 0.7, 0.16], [0, tall * 0.36, 0.02], { round: 0.06, puff: 0.03, base });
  for (const s of SIDES) soft(b, m, [wide * 0.2, tall * 0.74, 0.22], [s * wide * 0.385, tall * 0.38, 0.045], { round: 0.09, base, turn: [0, -s * 0.22, 0] });
  soft(b, o.head ?? m, [wide * 0.8, tall * 0.24, 0.17], [0, tall * 0.87, 0.025], { round: 0.075, puff: 0.02, base });
  if (o.welt) for (const s of SIDES) tube(b, o.welt, [new THREE.Vector3(s * wide * 0.31, 0.06, 0.105).applyMatrix4(base), new THREE.Vector3(s * wide * 0.31, tall * 0.7, 0.105).applyMatrix4(base)], 0.009, { cols: 6 });
}
/** Steel legs on a floor rail. */
const legs = (b: Builder, x: number, z: number, wide: number) => { for (const s of SIDES) { soft(b, STEEL, [0.07, 0.32, 0.09], [x + s * wide * 0.36, 0.17, z + 0.3], { round: 0.02 }); soft(b, STEEL, [0.07, 0.32, 0.09], [x + s * wide * 0.36, 0.17, z - 0.1], { round: 0.02 }); soft(b, STEEL, [0.1, 0.03, 0.75], [x + s * wide * 0.36, 0.02, z + 0.1], { round: 0.01 }); } };

// ─────────────────────────── Bus and train ───────────────────────────
/** A strap on its hanging point at the origin, so it can swing. */
export const buildStrap = (yellow: boolean): House => buildParts(`strap|${yellow}`, 81, b => {
  b.box(["rubber", "#26282A"], [0.055, 0.44, 0.022], [0, -0.2, 0]);
  soft(b, BLACK, [0.08, 0.1, 0.09], [0, 0.0, 0], { round: 0.02 });
  soft(b, BLACK, [0.075, 0.08, 0.05], [0, -0.42, 0], { round: 0.015 });
  const ring = Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * 2 * PI + PI / 2; return new THREE.Vector3(Math.cos(a) * 0.115, -0.55 + Math.sin(a) * 0.105 - (Math.sin(a) < 0 ? 0.012 : 0), 0); });
  tube(b, yellow ? ["panel", "#D9A514"] : ["panel", "#D5D8D8"], ring, 0.02, { cols: 10 });
});
export const STRAPS = { bus: { x: 1.59, y: 3.7, z: row(-6.0, 1.0, 9) }, train: { x: 1.64, y: 3.7, z: row(-6.4, 1.0, 9) } } as const;

const buildBus = (o: CabinColors): House => buildParts(`bus-cabin|${o.wall}|${o.seat}`, 82, b => {
  const [wall, moquette]: [Mat, Mat] = [["panel", o.wall ?? "#D3D5D1"], ["moquette", o.seat ?? "#1D5C68"]];
  const { half, top, windows } = CABIN.bus;
  const [grey, yellow]: [Mat, Mat] = [["panel", "#55595C"], ["enamel", "#D9A514"]];
  const lean = (y: number) => half - 0.55 * Math.max(0, (y - 3.2) / 0.95) ** 2;
  floor(b, ["vinyl", "#3B4045"], half, -7.8, 9);
  for (const s of SIDES) {
    sideWall(b, wall, s, -7.8, 9, top, lean, windows, { frame: ["panel", "#2A2D30"], n: 7, rim: 0.075, deep: 0.09, seal: ["rubber", "#141516"] });
    // Kick panel, heater grille, sill, and the rail where vents open.
    along(b, grey, s < 0 ? [[-half + 0.02, 0], [-half + 0.1, 0.02], [-half + 0.1, 0.42], [-half + 0.03, 0.47]].reverse() as [number, number][] : [[half - 0.02, 0], [half - 0.1, 0.02], [half - 0.1, 0.42], [half - 0.03, 0.47]], -7.8, 9);
    for (const z of row(-7.4, 0.12, 60)) b.box(BLACK, [0.02, 0.24, 0.035], [s * (half - 0.1), 0.23, z]);
    soft(b, grey, [0.14, 0.07, 16.6], [s * (half - 0.05), 1.36, 0.6], { round: 0.03 });
    for (const w of windows) { b.box(STEEL, [0.03, 0.035, w.w - 0.2], [s * (half + 0.02), w.y + w.h * 0.74, w.z + w.w / 2]); soft(b, BLACK, [0.06, 0.06, 0.18], [s * (half - 0.02), w.y + w.h * 0.79, w.z + w.w / 2], { round: 0.02 }); }
    soft(b, yellow, [0.07, 0.012, 16.6], [s * 0.86, 0.006, 0.6], { round: 0.004 });
    // The rail overhead, its brackets, and poles with bells.
    const x = s * STRAPS.bus.x;
    pole(b, yellow, [x, 3.74, -7.6], [x, 3.74, 8.6], 0.036);
    for (const z of row(-7.2, 2.4, 7)) { pole(b, STEEL, [x, 3.74, z], [x + s * 0.12, 4.2, z], 0.022); soft(b, yellow, [0.1, 0.1, 0.12], [x, 3.74, z], { round: 0.04 }); }
    for (const z of [-6.4, -4.0, -0.2]) {
      pole(b, yellow, [x, 0, z], [x, 4.22, z], 0.04);
      turned(b, STEEL, [[0.1, 0], [0.1, 0.015], [0.055, 0.04]], [x, 0, z], 20);
      soft(b, yellow, [0.13, 0.15, 0.13], [x, 3.74, z], { round: 0.05 });
      soft(b, ["panel", "#B02318"], [0.13, 0.2, 0.09], [x, 1.68, z + 0.04], { round: 0.035 });
      turned(b, ["strip", "#D8342A"], [[0.04, 0], [0.034, 0.016], [0, 0.02]], [0, 0, 0], 16, facing([x, 1.69, z + 0.083], [0, 0, 1]));
    }
    for (const z of [-5.4, -3.3, -1.2]) for (const e of SIDES) {
      const sx = s * 1.88 + e * 0.43;
      padded(b, moquette, ["panel", "#33373A"], [sx, z], 0.84, { tall: 1.36 });
      if (e < 0) { legs(b, s * 1.88, z, 1.6); tube(b, yellow, bend([[s * 1.88 - 0.7, 1.72, z - 0.42], [s * 1.88 - 0.66, 1.96, z - 0.44], [s * 1.88 - 0.5, 2.0, z - 0.44], [s * 1.88 + 0.5, 2.0, z - 0.44], [s * 1.88 + 0.66, 1.96, z - 0.44], [s * 1.88 + 0.7, 1.72, z - 0.42]], 30), 0.026, { cols: 10 }); }
    }
    // Ceiling lights and air vents.
    along(b, LIGHT, s < 0 ? [[-1.28, 4.2], [-0.95, 4.215]] : [[0.95, 4.215], [1.28, 4.2]], -7.4, 8.6);
    for (const e of [0.93, 1.3]) b.box(STEEL, [0.03, 0.03, 16], [s * e, 4.215, 0.6]);
    for (const z of row(-6.6, 2.4, 6)) { soft(b, BLACK, [0.34, 0.03, 0.2], [s * 1.95, 4.17, z], { round: 0.012, turn: [0, 0, -s * 0.18] }); for (const k of row(-0.12, 0.06, 5)) b.box(grey, [0.02, 0.035, 0.2], [s * 1.95 + k, 4.155, z]); }
  }
  // Back wall: a wide window over a bench, with its hammer and extinguisher.
  const back = -7.8;
  const g = windowWall(b, wall, half, top, back, { x: -1.9, y: 1.7, w: 3.8, h: 1.45 }, ["panel", "#2A2D30"]);
  void g;
  for (const x of row(-1.7, 0.85, 5)) padded(b, moquette, ["panel", "#33373A"], [x, back + 0.55], 0.83, { tall: 1.16 });
  turned(b, ["enamel", "#A8231A"], [[0.001, 0], [0.11, 0.02], [0.12, 0.08], [0.12, 0.5], [0.09, 0.58], [0.04, 0.6], [0.04, 0.66], [0, 0.66]], [2.62, 1.45, back + 0.18], 22);
  soft(b, BLACK, [0.09, 0.07, 0.16], [2.62, 2.14, back + 0.2], { round: 0.02 }); tube(b, BLACK, bend([[2.62, 2.1, back + 0.24], [2.76, 2.0, back + 0.26], [2.74, 1.7, back + 0.3]], 12), 0.018);
  soft(b, ["enamel", "#B02318"], [0.1, 0.34, 0.05], [-2.55, 2.5, back + 0.04], { round: 0.015 }); soft(b, STEEL, [0.24, 0.06, 0.06], [-2.55, 2.62, back + 0.09], { round: 0.02 });
  // The sign for the next stop.
  soft(b, BLACK, [2.16, 0.36, 0.17], [0, 3.86, -4.6], { round: 0.035 });
  b.on(["leds", "#F0A126"]).quad([v([-0.98, 3.76, -4.505]), v([0.98, 3.76, -4.505]), v([0.98, 3.96, -4.505]), v([-0.98, 3.96, -4.505])], [[0, 0], [1.96, 0], [1.96, 0.2], [0, 0.2]], 1);
  for (const s of SIDES) pole(b, STEEL, [s * 0.8, 4.02, -4.6], [s * 0.8, 4.25, -4.6], 0.02);
});
/** An end wall with one window in it; its face looks to +z. */
function windowWall(b: Builder, m: Mat, half: number, top: number, z: number, w: { x: number; y: number; w: number; h: number }, frame: Mat, deep = 0.08): Skin {
  const skin: Skin = (s, t) => new THREE.Vector3(-half + s, t * top, z);
  const quad = (x0: number, x1: number, y0: number, y1: number) => b.on(m).quad([v([x0, y0, z]), v([x1, y0, z]), v([x1, y1, z]), v([x0, y1, z])], [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], 1);
  quad(-half, half, 0, w.y); quad(-half, half, w.y + w.h, top + 0.1); quad(-half, w.x, w.y, w.y + w.h); quad(w.x + w.w, half, w.y, w.y + w.h);
  surround(b, frame, skin, [w.x + half, w.x + w.w + half], [w.y / top, (w.y + w.h) / top], top, { n: 7, rim: 0.08, deep, seal: ["rubber", "#141516"] });
  b.on(GLASS).quad([v([w.x, w.y, z - deep * 0.9]), v([w.x + w.w, w.y, z - deep * 0.9]), v([w.x + w.w, w.y + w.h, z - deep * 0.9]), v([w.x, w.y + w.h, z - deep * 0.9])], [[0, 0], [w.w, 0], [w.w, w.h], [0, w.h]], 1);
  return skin;
}

const buildTrain = (o: CabinColors): House => buildParts(`train-cabin|${o.wall}|${o.seat}`, 83, b => {
  const [wall, moquette]: [Mat, Mat] = [["panel", o.wall ?? "#DCDDD8"], ["moquette", o.seat ?? "#26406F"]];
  const { half, top, windows } = CABIN.train;
  const lean = (y: number) => half - 0.7 * Math.max(0, (y - 3.15) / 1.05) ** 2;
  floor(b, ["vinyl", "#4A4E54"], half, -8, 9);
  b.on(["vinyl", "#5F6469"]).quad([v([-0.78, 0.004, 9]), v([0.78, 0.004, 9]), v([0.78, 0.004, -8]), v([-0.78, 0.004, -8])], [[0, 0], [1.56, 0], [1.56, 17], [0, 17]], 1);
  for (const s of SIDES) {
    sideWall(b, wall, s, -8, 9, top, lean, windows, { frame: ["panel", "#A9AEB0"], n: 5.5, rim: 0.09, deep: 0.12, seal: ["rubber", "#1A1B1C"] });
    along(b, ["panel", "#6B7074"], s < 0 ? [[-half + 0.03, 0.5], [-half + 0.09, 0.44], [-half + 0.09, 0.02], [-half + 0.02, 0]] : [[half - 0.02, 0], [half - 0.09, 0.02], [half - 0.09, 0.44], [half - 0.03, 0.5]], -8, 9);
    soft(b, ["panel", "#8E9497"], [0.16, 0.06, 17], [s * (half - 0.06), 1.32, 0.5], { round: 0.028 });
    for (const w of windows) { const z = w.z - 0.12; soft(b, ["panel", "#C4C8C8"], [0.05, 0.3, 0.12], [s * (half - 0.02), 2.0, z], { round: 0.02 }); turned(b, CHROME, [[0.03, 0], [0.03, 0.03], [0.045, 0.05], [0, 0.055]], [0, 0, 0], 14, facing([s * (half - 0.04), 2.08, z], [-s, 0, 0])); }
    // Luggage rack: steel arms, a bright edge and rods.
    const [xa, xb] = [s * (half - 0.12), s * (half - 1.12)];
    for (const k of row(0, 1, 6)) pole(b, STEEL, [xb + (xa - xb) * (k / 5), 3.5 + 0.02 * k, -7.8], [xb + (xa - xb) * (k / 5), 3.5 + 0.02 * k, 8.6], k ? 0.014 : 0.034);
    for (const z of row(-7.12, 2.6, 6)) { tube(b, STEEL, bend([[xa, 3.34, z], [(xa + xb) / 2, 3.44, z], [xb, 3.5, z], [xb, 3.58, z]], 14), 0.03, { cols: 10 }); soft(b, STEEL, [0.06, 0.24, 0.1], [xa, 3.36, z], { round: 0.02 }); }
    // Bags somebody has put up there.
    const x = s * STRAPS.train.x;
    pole(b, STEEL, [x, 3.74, -7.8], [x, 3.74, 8.6], 0.03);
    for (const z of row(-7.12, 2.6, 6)) pole(b, STEEL, [x, 3.74, z], [x, 4.27, z], 0.02);
    for (const z of [-4.2, -0.2]) { pole(b, STEEL, [x, 0, z], [x, 4.27, z], 0.036); turned(b, STEEL, [[0.09, 0], [0.09, 0.015], [0.05, 0.04]], [x, 0, z], 20); soft(b, STEEL, [0.1, 0.12, 0.1], [x, 3.74, z], { round: 0.04 }); }
    for (const z of [-5.6, -3.4, -1.2]) for (const e of SIDES) {
      const sx = s * 1.98 + e * 0.45;
      padded(b, moquette, ["panel", "#C9CCCB"], [sx, z], 0.88, { tall: 1.42, head: ["leather", "#2B2E33"] });
      if (e === -s) { legs(b, s * 1.98, z, 1.7); soft(b, ["panel", "#3A3E42"], [0.08, 0.07, 0.62], [s * 1.98 - s * 0.93, 0.98, z + 0.06], { round: 0.03 }); soft(b, STEEL, [0.05, 0.4, 0.07], [s * 1.98 - s * 0.93, 0.78, z - 0.12], { round: 0.02 }); tube(b, STEEL, bend([[s * 1.07, 1.62, z - 0.36], [s * 1.0, 1.78, z - 0.36], [s * 1.07, 1.9, z - 0.38]], 10), 0.02); }
    }
    along(b, ["panel", "#C4C8C8"], s < 0 ? [[-0.9, 4.27], [-0.86, 4.2], [-0.78, 4.19]] : [[0.78, 4.19], [0.86, 4.2], [0.9, 4.27]], -8, 9);
  }
  for (const [n, sx, m] of [[0, 2.55, "#6B2F2A"], [1, -2.5, "#2F3B49"], [2, 2.6, "#4E4A38"]] as const) soft(b, ["cloth", m], [0.7, 0.42, 0.95], [sx, 3.83, -6.3 + n * 2.4], { round: 0.14, puff: 0.03 });
  for (const z of row(-7, 2.6, 6)) { b.on(LIGHT).quad([v([-0.72, 4.23, z]), v([0.72, 4.23, z]), v([0.72, 4.23, z + 2.1]), v([-0.72, 4.23, z + 2.1])], [[0, 0], [1.44, 0], [1.44, 2.1], [0, 2.1]], 1); soft(b, ["panel", "#C4C8C8"], [1.5, 0.05, 0.44], [0, 4.225, z + 2.35], { round: 0.02 }); for (const k of row(-0.5, 0.1, 11)) b.box(BLACK, [0.04, 0.02, 0.3], [k, 4.2, z + 2.35]); }
  // The end: a sliding door with a window, its handle, and the line map over it.
  const back = -8;
  const wide = 0.86;
  for (const [x0, x1, y0] of [[-half, -wide, 0], [wide, half, 0], [-wide, wide, 3.3]] as const) b.on(wall).quad([v([x0, y0, back]), v([x1, y0, back]), v([x1, top + 0.1, back]), v([x0, top + 0.1, back])], [[x0, y0], [x1, y0], [x1, top], [x0, top]], 1);
  for (const s of SIDES) soft(b, STEEL, [0.09, 3.36, 0.12], [s * wide, 1.67, back + 0.02], { round: 0.02 });
  soft(b, STEEL, [wide * 2 + 0.09, 0.09, 0.12], [0, 3.32, back + 0.02], { round: 0.02 });
  const door = new THREE.Matrix4().makeTranslation(0, 0, back - 0.05);
  soft(b, ["panel", "#9BA1A4"], [wide * 2, 1.3, 0.08], [0, 0.66, 0], { round: 0.01, base: door }); soft(b, ["panel", "#9BA1A4"], [wide * 2, 0.4, 0.08], [0, 3.1, 0], { round: 0.01, base: door });
  for (const s of SIDES) soft(b, ["panel", "#9BA1A4"], [0.34, 1.64, 0.08], [s * (wide - 0.17), 2.1, 0], { round: 0.01, base: door });
  tube(b, ["rubber", "#1A1B1C"], [[-0.52, 1.31], [0.52, 1.31], [0.52, 2.9], [-0.52, 2.9], [-0.52, 1.31]].map(([x, y]) => new THREE.Vector3(x, y, back)), 0.025, { cols: 8 });
  b.on(GLASS).quad([v([-0.52, 1.3, back - 0.05]), v([0.52, 1.3, back - 0.05]), v([0.52, 2.9, back - 0.05]), v([-0.52, 2.9, back - 0.05])], [[0, 0], [1, 0], [1, 1.6], [0, 1.6]], 1);
  soft(b, CHROME, [0.05, 0.6, 0.06], [0.66, 1.55, back + 0.05], { round: 0.022 });
  soft(b, ["enamel", "#EEEFEA"], [2.7, 0.36, 0.05], [0, 3.72, back + 0.03], { round: 0.015 });
  b.box(["enamel", "#1E5AA0"], [2.35, 0.045, 0.02], [0, 3.72, back + 0.06]);
  for (const x of row(-1.1, 0.275, 9)) { turned(b, ["enamel", "#1E5AA0"], [[0.045, 0], [0.045, 0.012], [0, 0.013]], [0, 0, 0], 18, facing([x, 3.72, back + 0.065], [0, 0, 1])); turned(b, ["enamel", "#FFFFFF"], [[0.027, 0.013], [0, 0.016]], [0, 0, 0], 16, facing([x, 3.72, back + 0.065], [0, 0, 1])); }
  for (const s of SIDES) for (const y of [0.3, 1.6, 2.9]) screw(b, [s * 1.4, y, back], [0, 0, 1], 0.03);
});

// ─────────────────────────── Airliner ───────────────────────────
const buildAircraft = (o: CabinColors): House => buildParts(`aircraft-cabin|${o.wall}|${o.seat}`, 84, b => {
  const [wall, cloth]: [Mat, Mat] = [["panel", o.wall ?? "#E2DFD7"], ["leather", o.seat ?? "#26344F"]];
  const { half, windows } = CABIN.aircraft;
  // The tube's side curves in towards the floor and the ceiling.
  const lean = (y: number) => half - 0.075 * (y - 1.85) ** 2;
  const top = 3.35;
  floor(b, ["carpet", "#2C3442"], half, -7.8, 9);
  b.on(["carpet", "#434C5C"]).quad([v([-0.72, 0.005, 9]), v([0.72, 0.005, 9]), v([0.72, 0.005, -7.8]), v([-0.72, 0.005, -7.8])], [[0, 0], [1.44, 0], [1.44, 17], [0, 17]], 1);
  for (const s of SIDES) {
    sideWall(b, wall, s, -7.8, 9, top, lean, windows, { frame: ["panel", "#EDEBE4"], n: 3.2, rim: 0.085, deep: 0.13, seal: ["panel", "#C9C6BE"] });
    // Blinds, some pulled part of the way down.
    windows.forEach((w, i) => { const down = [0.12, 0.12, 0.45, 0.12, 0.2, 0.12, 0.8, 0.12][(i + (s > 0 ? 3 : 0)) % 8]!; soft(b, ["panel", "#F2F0EA"], [0.02, w.h * down, w.w - 0.16], [s * (lean(w.y + w.h / 2) + 0.1), w.y + w.h - 0.06 - (w.h * down) / 2, w.z + w.w / 2], { round: 0.008 }); });
    // Joins between wall panels, the dado and its rail.
    for (const z of row(-7.46, 2.1, 8)) tube(b, ["panel", "#BDBAB1"], Array.from({ length: 11 }, (_, i) => new THREE.Vector3(s * (lean(0.4 + i * 0.29) - 0.002), 0.4 + i * 0.29, z)), 0.008, { cols: 5 });
    along(b, ["carpet", "#39414F"], s < 0 ? [[-lean(0.42) + 0.02, 0.42], [-lean(0.2) + 0.025, 0.2], [-lean(0) + 0.03, 0]] : [[lean(0) - 0.03, 0], [lean(0.2) - 0.025, 0.2], [lean(0.42) - 0.02, 0.42]], -7.8, 9);
    // Lockers overhead: one long moulded outline, with a door, a latch and a seam for each.
    const bin = LOCKER;
    along(b, ["enamel", "#EAE8E2"], s > 0 ? bin.slice(UNDER) : mirror(bin.slice(UNDER)), -7.8, 9);
    for (const z of row(-7.8, 2.1, 9)) tube(b, ["panel", "#8D8B85"], bin.slice(7).map(([x, y]) => new THREE.Vector3(s * (x - 0.003), y, z)), 0.009, { cols: 5 });
    tube(b, ["panel", "#A5A39C"], [v([s * 1.72, 3.235, -7.8]), v([s * 1.72, 3.235, 9])], 0.009, { cols: 5 });
    for (const z of row(-6.75, 2.1, 8)) { soft(b, STEEL, [0.05, 0.075, 0.34], [s * 1.565, 3.35, z], { round: 0.02, turn: [0, 0, s * 0.45] }); b.box(BLACK, [0.03, 0.035, 0.24], [s * 1.54, 3.34, z], [0, 0, s * 0.45]); }
    // Above each row: reading lamps, air and the call button.
    for (const z of [-5.2, -3.1, -1.05, 1.05]) {
      soft(b, ["panel", "#D5D2CA"], [0.86, 0.04, 0.4], [s * 2.3, 3.125, z + 0.35], { round: 0.018 });
      for (const k of [-0.28, 0, 0.28]) { turned(b, STEEL, [[0.05, 0], [0.045, 0.025], [0.02, 0.03]], [0, 0, 0], 16, facing([s * 2.3 + k, 3.105, z + 0.44], [0, -1, 0])); turned(b, LIGHT, [[0.032, 0], [0, 0.012]], [0, 0, 0], 14, facing([s * 2.3 + k, 3.105, z + 0.27], [0, -1, 0])); }
      b.box(["strip", "#E9B04A"], [0.12, 0.012, 0.05], [s * 1.98, 3.128, z + 0.4]);
    }
    // Light thrown up from behind the lockers.
    along(b, ["strip", "#FFF3DE"], s < 0 ? [[-1.74, 3.97], [-1.62, 4.03]] : [[1.62, 4.03], [1.74, 3.97]], -7.8, 9);
    for (const z of [-5.2, -3.1, -1.05]) {
      for (const e of SIDES) { padded(b, cloth, ["panel", "#8B9097"], [s * 1.77 + e * 0.46, z], 0.84, { tall: 1.5, tilt: 0.12, welt: ["cloth", "#8C97AA"] }); headrest(b, cloth, s * 1.77 + e * 0.46, z); }
      for (const e of [-1, 0, 1]) { soft(b, ["panel", "#3A3F47"], [0.085, 0.06, 0.66], [s * 1.77 + e * 0.92, 0.99, z + 0.14], { round: 0.028 }); soft(b, ["panel", "#8B9097"], [0.06, 0.44, 0.12], [s * 1.77 + e * 0.92, 0.76, z - 0.1], { round: 0.025 }); }
      legs(b, s * 1.77, z, 1.7);
      // Belts lying on the seats.
      for (const e of SIDES) { tube(b, ["cloth", "#4C5563"], bend([[s * 1.77 + e * 0.46 - 0.36, 0.66, z + 0.0], [s * 1.77 + e * 0.46 - 0.15, 0.62, z + 0.18], [s * 1.77 + e * 0.46, 0.61, z + 0.22]], 10), 0.022, { cols: 6 }); soft(b, STEEL, [0.1, 0.025, 0.08], [s * 1.77 + e * 0.46 + 0.03, 0.615, z + 0.23], { round: 0.01 }); }
    }
  }
  // The end wall, its doorway curtain and the way-out sign.
  const back = -7.8;
  end(b, ["panel", "#D3D0C7"], half, 4.4, back);
  for (const s of SIDES) { soft(b, ["panel", "#C2BFB6"], [1.5, 3.0, 0.06], [s * 1.85, 1.55, back + 0.03], { round: 0.03 }); soft(b, STEEL, [0.05, 3.1, 0.08], [s * 0.92, 1.55, back + 0.05], { round: 0.02 }); }
  sheet(b, ["cloth", "#3A4A66"], 60, 4, (i, j) => new THREE.Vector3(-0.88 + (1.76 * i) / 60, 0.05 + (3.0 * j) / 4, back + 0.12 + 0.05 * Math.sin(i * 1.05) * (1.1 - j * 0.12)), (i, j) => [i * 0.05, j * 0.75], 1);
  pole(b, STEEL, [-0.95, 3.07, back + 0.12], [0.95, 3.07, back + 0.12], 0.022);
  soft(b, BLACK, [0.62, 0.24, 0.1], [0, 3.42, back + 0.06], { round: 0.025 }); soft(b, ["strip", "#3FBF74"], [0.54, 0.17, 0.02], [0, 3.42, back + 0.115], { round: 0.008 });
  // A figure going through a door, which needs no words.
  soft(b, ["enamel", "#F4F7F2"], [0.1, 0.12, 0.01], [0.14, 3.42, back + 0.13], { round: 0.004 }); b.box(["enamel", "#F4F7F2"], [0.17, 0.025, 0.01], [-0.1, 3.42, back + 0.13]); for (const s of SIDES) b.box(["enamel", "#F4F7F2"], [0.075, 0.022, 0.01], [-0.045, 3.42 + s * 0.022, back + 0.13], [0, 0, -s * 0.75]);
});
/** The outline of the lockers overhead; up to `UNDER` it faces the floor. */
const LOCKER = smooth([[3.0, 3.18], [2.5, 3.13], [1.98, 3.16], [1.62, 3.3], [1.5, 3.55], [1.56, 3.8], [1.72, 3.96]]);
const UNDER = 10;
function headrest(b: Builder, m: Mat, x: number, z: number): void {
  const base = new THREE.Matrix4().makeTranslation(x, 0.52, z - 0.2).multiply(new THREE.Matrix4().makeRotationX(-0.12));
  for (const s of SIDES) soft(b, m, [0.14, 0.3, 0.13], [s * 0.31, 1.31, 0.12], { round: 0.055, turn: [0, -s * 0.55, 0], base });
  // A white cloth over the top.
  sheet(b, ["linen", "#E9E7E1"], 12, 10, (i, j) => { const k = j / 10; const a = Math.min(1, k * 2.4); return new THREE.Vector3((i / 12 - 0.5) * 0.52, k < 0.72 ? 1.16 + 0.36 * (k / 0.72) : 1.52 - 0.02 * ((k - 0.72) / 0.28), k < 0.72 ? 0.148 + 0.012 * a + 0.004 * Math.sin(i * 1.7) : 0.15 - 0.24 * ((k - 0.72) / 0.28)).applyMatrix4(base); }, (i, j) => [i * 0.04, j * 0.05], 1);
}

// ─────────────────────────── Car ───────────────────────────
const buildCar = (o: CabinColors): House => buildParts(`car-cabin|${o.wall}|${o.seat}`, 85, b => {
  const [trim, hide]: [Mat, Mat] = [["panel", o.wall ?? "#2B2D30"], ["leather", o.seat ?? "#7A4E33"]];
  const [soft_, wood]: [Mat, Mat] = [["leather", shade(trim[1], 0.8)], ["timber", "#5A3A22"]];
  const { half, top, windows } = CABIN.car;
  const lean = (y: number) => half - (y > 1.75 ? 0.34 * ((y - 1.75) / 1.4) ** 1.25 : 0.05 * ((1.75 - y) / 1.75) ** 2);
  floor(b, ["carpet", "#1D1F22"], half, -3.4, 5);
  for (const s of SIDES) {
    sideWall(b, trim, s, -3.4, 1.7, top, lean, windows, { frame: ["rubber", "#121314"], n: 9, rim: 0.05, deep: 0.05 });
    // Door: a padded top roll, a leather panel, an armrest, wood, a handle, switches and a speaker.
    for (const [z0, z1] of [[-2.95, -1.12], [-0.98, 1.6]] as const) {
      const [z, long] = [(z0 + z1) / 2, z1 - z0];
      soft(b, soft_, [0.2, 0.2, long], [s * (half - 0.06), 1.66, z], { round: 0.085 });
      soft(b, hide, [0.1, 0.44, long - 0.16], [s * (half - 0.05), 1.27, z], { round: 0.05, puff: 0.02 });
      soft(b, wood, [0.05, 0.075, long - 0.2], [s * (half - 0.085), 1.51, z], { round: 0.02 });
      soft(b, soft_, [0.3, 0.13, long * 0.62], [s * (half - 0.17), 1.0, z - 0.05], { round: 0.055 });
      soft(b, CHROME, [0.03, 0.05, 0.24], [s * (half - 0.13), 1.4, z + long * 0.3], { round: 0.02 });
      soft(b, BLACK, [0.14, 0.02, 0.3], [s * (half - 0.19), 1.07, z + long * 0.16], { round: 0.008 });
      for (const k of [-0.08, 0, 0.08]) b.box(STEEL, [0.05, 0.02, 0.045], [s * (half - 0.19), 1.082, z + long * 0.16 + k]);
      soft(b, trim, [0.12, 0.5, long - 0.06], [s * (half - 0.03), 0.52, z], { round: 0.05 });
      turned(b, BLACK, [[0.21, 0], [0.2, 0.03], [0.17, 0.02], [0, 0.032]], [0, 0, 0], 32, facing([s * (half - 0.09), 0.56, z + long * 0.28], [-s, 0, 0]));
      for (const r of [0.05, 0.09, 0.13, 0.17]) tube(b, STEEL, Array.from({ length: 25 }, (_, i) => new THREE.Vector3(s * (half - 0.122), 0.56 + Math.sin((i / 12) * PI) * r, z + long * 0.28 + Math.cos((i / 12) * PI) * r)), 0.004, { cols: 4 });
    }
    // Pillar trims, belt and grab handle.
    soft(b, trim, [0.12, 1.5, 0.2], [s * (lean(2.4) - 0.03), 2.4, -1.05], { round: 0.05, turn: [0, 0, s * 0.24] });
    tube(b, ["cloth", "#26282B"], [v([s * (lean(2.75) - 0.1), 2.72, -1.05]), v([s * (half - 0.2), 0.6, -1.2])], (r, _k) => 0.012 + 0.032 * Math.abs(Math.cos(r * 2 * PI)), { cols: 10 });
    soft(b, BLACK, [0.07, 0.16, 0.1], [s * (lean(2.75) - 0.09), 2.74, -1.05], { round: 0.025 });
    for (const z of [-2.1, 0.25]) tube(b, trim, bend([[s * 1.66, 3.05, z - 0.26], [s * 1.6, 2.95, z - 0.2], [s * 1.58, 2.92, z], [s * 1.6, 2.95, z + 0.2], [s * 1.66, 3.05, z + 0.26]], 18), 0.026, { cols: 10 });
    // Windscreen pillar and sun visor.
    tube(b, trim, [v([s * (half - 0.1), 1.6, 2.5]), v([s * 1.7, 3.12, 1.35])], 0.085, { cols: 10 });
    soft(b, ["cloth", "#B9B4A9"], [1.2, 0.045, 0.42], [s * 0.88, 3.02, 1.12], { round: 0.02, turn: [0.12, 0, 0] });
    // Front seat with bolsters, a headrest on two posts, and seams.
    const x = s * 0.82;
    carSeat(b, hide, soft_, x, -1.05);
  }
  // Rear bench under the back window.
  for (const s of SIDES) { const base = new THREE.Matrix4().makeTranslation(s * 0.95, 0.55, -3.15).multiply(new THREE.Matrix4().makeRotationX(-0.22)); soft(b, hide, [1.72, 1.25, 0.26], [0, 0.55, 0], { round: 0.1, puff: 0.03, base }); soft(b, hide, [0.6, 0.3, 0.16], [0.05 * s, 1.36, -0.02], { round: 0.07, base }); soft(b, hide, [1.72, 0.26, 0.9], [s * 0.95, 0.5, -2.72], { round: 0.09, puff: 0.03 }); }
  b.on(soft_).quad([v([-half, 1.72, -3.3]), v([half, 1.72, -3.3]), v([half, 1.78, -4.3]), v([-half, 1.78, -4.3])], [[0, 0], [4, 0], [4, 1], [0, 1]], 1);
  end(b, trim, half, 1.76, -3.4);
  // Back window: raked glass in a black frame, with its heating wires.
  const pane = (x: number, k: number) => new THREE.Vector3(x * (1.72 - 0.28 * k), 1.78 + 1.2 * k, -4.25 + 0.95 * k);
  sheet(b, GLASS, 8, 4, (i, j) => pane(i / 4 - 1, j / 4), (i, j) => [i * 0.4, j * 0.3], 1);
  for (let k = 1; k < 10; k++) tube(b, ["iron", "#4A2E22"], [pane(-0.94, k / 10), pane(0.94, k / 10)], 0.0035, { cols: 4 });
  tube(b, ["rubber", "#121314"], [pane(-1, 0), pane(1, 0), pane(1, 1), pane(-1, 1), pane(-1, 0)], 0.045, { cols: 8 });
  for (const face of [0, 1]) sheet(b, ["panel", "#B9B4A9"], 24, 2, (i, j) => { const x = ((face ? 24 - i : i) / 12 - 1); const low = pane(x, 1); return low.lerp(new THREE.Vector3(x * 1.9, 3.3 - 0.16 * Math.abs(x) ** 3, -3.33), j / 2); }, (i, j) => [i * 0.12, j * 0.1], 1);
  for (const s of SIDES) for (const face of [1, -1]) { const f = b.on(trim); const q = [v([s * lean(1.76), 1.7, -3.38]), pane(s, 0), pane(s, 1), v([s * lean(3.1), 3.1, -3.0])]; f.quad((face > 0 ? q : [...q].reverse()) as never, [[0, 0], [1, 0], [1, 1], [0, 1]], 1); }
  // Console: a lidded box, cup holders, the gear lever in its leather boot, and a screen.
  soft(b, trim, [0.5, 0.72, 3.1], [0, 0.36, -0.45], { round: 0.08 });
  soft(b, wood, [0.4, 0.02, 1.15], [0, 0.73, 0.25], { round: 0.008 });
  soft(b, hide, [0.46, 0.16, 0.8], [0, 0.84, -0.95], { round: 0.06, puff: 0.02 });
  for (const z of [-0.36, -0.12]) { turned(b, CHROME, [[0.1, 0], [0.115, 0.012], [0.1, 0.02], [0.09, 0.012]], [0.0, 0.735, z], 24); turned(b, BLACK, [[0.09, 0.012], [0.085, 0.006], [0, 0.006]], [0, 0.736, z], 20); }
  turned(b, soft_, [[0.13, 0], [0.12, 0.03], [0.07, 0.1], [0.035, 0.17]], [0, 0.735, 0.25], 14); pole(b, CHROME, [0, 0.86, 0.25], [0, 1.0, 0.23], 0.018); turned(b, soft_, [[0.02, 0], [0.05, 0.03], [0.058, 0.08], [0.045, 0.13], [0, 0.15]], [0, 0.98, 0.23], 18);
  // Dashboard, seen from its windscreen side: a long moulded roll with vents, and the wheel behind it.
  sheet(b, soft_, 40, 12, (i, j) => { const x = (i / 20 - 1) * (half - 0.04); const a = (j / 12) * PI * 0.92; const hood = 0.1 * Math.exp(-(((x + 0.82) / 0.42) ** 2)); return new THREE.Vector3(x, 0.72 + (0.27 + hood) * Math.sin(a), 1.12 - 0.12 * (x / half) ** 2 + 0.44 * Math.cos(a)); }, (i, j) => [i * 0.1, j * 0.1], 1);
  end(b, trim, half - 0.02, 0.74, 1.54);
  for (const face of [0, 1]) b.on(trim).quad((face ? [v([-half, 0.3, 0.72]), v([half, 0.3, 0.72]), v([half, 0.76, 0.68]), v([-half, 0.76, 0.68])] : [v([half, 0.3, 0.72]), v([-half, 0.3, 0.72]), v([-half, 0.76, 0.68]), v([half, 0.76, 0.68])]) as never, [[0, 0], [4, 0], [4, 0.5], [0, 0.5]], 1);
  for (const x of row(-1.5, 0.12, 26)) b.box(BLACK, [0.07, 0.012, 0.05], [x, 0.9 + 0.02, 1.4], [0.75, 0, 0]);
  soft(b, BLACK, [0.72, 0.42, 0.045], [0, 1.05, 0.76], { round: 0.03, turn: [-0.12, 0, 0] });
  const hub = new THREE.Matrix4().makeTranslation(-0.82, 1.14, 0.62).multiply(new THREE.Matrix4().makeRotationX(0.32));
  tube(b, soft_, Array.from({ length: 49 }, (_, i) => new THREE.Vector3(Math.cos((i / 24) * PI) * 0.36, Math.sin((i / 24) * PI) * 0.35, 0).applyMatrix4(hub)), (r) => 0.036 + 0.005 * Math.cos(r * 6 * PI), { cols: 14 });
  soft(b, soft_, [0.24, 0.2, 0.09], [0, -0.01, 0.02], { round: 0.045, base: hub });
  for (const [x, y, t] of [[-0.21, 0.0, 0], [0.21, 0.0, 0], [0, -0.21, PI / 2]] as const) soft(b, STEEL, [0.24, 0.055, 0.03], [x, y, 0.025], { round: 0.014, base: hub, turn: [0, 0, t] });
  turned(b, CHROME, [[0.035, 0], [0.03, 0.01], [0, 0.012]], [0, 0, 0], 20, hub.clone().multiply(facing([0, -0.01, -0.03], [0, 0, -1])));
  pole(b, BLACK, [-0.82, 1.12, 0.66], [-0.82, 0.95, 1.05], 0.075);
  for (const s of SIDES) tube(b, BLACK, [v([-0.82 + s * 0.05, 1.08, 0.74]), v([-0.82 + s * 0.3, 1.12, 0.72])], 0.018, { cols: 8 });
  // Mirror on its stalk.
  pole(b, BLACK, [0, 3.14, 1.15], [0, 2.99, 0.98], 0.022); soft(b, BLACK, [0.66, 0.2, 0.08], [0, 2.94, 0.93], { round: 0.05 }); soft(b, CHROME, [0.6, 0.15, 0.012], [0, 2.94, 0.888], { round: 0.03 });
  // Lamp in the roof.
  soft(b, ["panel", "#C9C5BB"], [0.62, 0.05, 0.34], [0, 3.165, -0.55], { round: 0.03 }); for (const s of SIDES) soft(b, LIGHT, [0.2, 0.03, 0.18], [s * 0.15, 3.145, -0.55], { round: 0.02 });
});
function carSeat(b: Builder, m: Mat, dark: Mat, x: number, z: number): void {
  const base = new THREE.Matrix4().makeTranslation(x, 0.62, z - 0.2).multiply(new THREE.Matrix4().makeRotationX(-0.14));
  soft(b, m, [0.62, 0.2, 1.0], [x, 0.48, z + 0.36], { round: 0.08, puff: 0.03 });
  for (const s of SIDES) { soft(b, m, [0.21, 0.27, 1.02], [x + s * 0.4, 0.49, z + 0.34], { round: 0.1, puff: 0.01, turn: [0, 0, s * 0.16] }); soft(b, m, [0.22, 1.12, 0.3], [s * 0.42, 0.62, 0.05], { round: 0.11, base, turn: [0, -s * 0.3, 0] }); soft(b, m, [0.24, 0.42, 0.2], [s * 0.3, 1.26, -0.0], { round: 0.09, base, turn: [0, -s * 0.12, s * 0.28] }); }
  soft(b, dark, [1.0, 0.2, 0.9], [x, 0.3, z + 0.32], { round: 0.06 });
  soft(b, dark, [0.92, 1.36, 0.14], [0, 0.68, -0.1], { round: 0.07, base });
  // The middle is sewn in ribs.
  for (let i = 0; i < 7; i++) soft(b, m, [0.6, 0.19, 0.17], [0, 0.1 + i * 0.178, 0.02], { round: 0.055, puff: 0.02, base });
  for (let i = 0; i < 5; i++) soft(b, m, [0.6, 0.06, 0.185], [x, 0.578, z + 0.02 + i * 0.185], { round: 0.028, puff: 0.012 });
  for (const s of SIDES) { tube(b, CHROME, [new THREE.Vector3(s * 0.13, 1.36, -0.05).applyMatrix4(base), new THREE.Vector3(s * 0.13, 1.6, -0.05).applyMatrix4(base)], 0.018, { cols: 10 }); tube(b, ["cloth", "#C9A27C"], Array.from({ length: 9 }, (_, i) => new THREE.Vector3(s * 0.315, 0.06 + i * 0.15, 0.135).applyMatrix4(base)), 0.006, { cols: 5 }); }
  soft(b, m, [0.56, 0.36, 0.2], [0, 1.7, -0.02], { round: 0.09, puff: 0.025, base });
}

// ─────────────────────────── Flight deck ───────────────────────────
/** Where the displays stand: x, y, width and height, on the panel at `DISPLAY_Z`. */
export const DISPLAYS = [[-1.98, 1.2, 0.66, 0.76, "flight"], [-1.24, 1.2, 0.66, 0.76, "map"], [-0.36, 1.2, 0.62, 0.76, "engine"], [0.36, 1.2, 0.62, 0.76, "map"], [1.24, 1.2, 0.66, 0.76, "map"], [1.98, 1.2, 0.66, 0.76, "flight"]] as const;
export const DISPLAY_Z = -2.42;
const buildCockpit = (o: CabinColors): House => buildParts(`cockpit|${o.wall}`, 86, b => {
  const wall: Mat = ["panel", o.wall ?? "#7A8286"];
  const [dark, black]: [Mat, Mat] = [["panel", shade(wall[1], 0.62)], ["rubber", "#141617"]];
  const { half, windows } = CABIN.cockpit;
  floor(b, ["carpet", "#23272B"], half + 0.2, -3.6, 6);
  const lean = (y: number) => half - 0.12 * (y - 1.7) ** 2;
  for (const s of SIDES) {
    sideWall(b, wall, s, -2.3, 6, 3.4, lean, windows, { frame: dark, n: 6, rim: 0.08, deep: 0.1, seal: black });
    // Side ledge with its controls, a map lamp and a tablet.
    soft(b, dark, [0.5, 0.9, 3.4], [s * (half - 0.16), 0.5, -0.8], { round: 0.06 });
    soft(b, black, [0.4, 0.03, 0.55], [s * (half - 0.2), 0.96, -1.5], { round: 0.02 });
    pole(b, STEEL, [s * (half - 0.2), 0.95, -1.95], [s * (half - 0.3), 1.14, -1.9], 0.022); turned(b, black, [[0.02, 0], [0.055, 0.03], [0.06, 0.1], [0.04, 0.16], [0, 0.17]], [s * (half - 0.3), 1.1, -1.9], 16);
    tube(b, black, bend([[s * (half - 0.1), 2.9, -1.9], [s * (half - 0.3), 2.85, -2.0], [s * (half - 0.4), 2.65, -2.05]], 12), 0.014); turned(b, black, [[0.02, 0], [0.05, 0.02], [0.055, 0.09]], [0, 0, 0], 14, facing([s * (half - 0.4), 2.68, -2.05], [0, -1, 0]));
    for (const y of [0.4, 2.98]) for (const z of row(-1.9, 0.7, 5)) screw(b, [s * (lean(y) - 0.002), y, z], [-s, 0, 0]);
  }
  // Windscreen: six panes round the nose, leaning back, between strong posts.
  const at = (a: number, k: number) => { const r = 1 - 0.13 * k; return new THREE.Vector3(Math.sin(a) * 2.68 * (1 - 0.05 * k), 1.8 + 1.35 * k, -2.1 - Math.cos(a) * 1.55 * r + 0.3 * k); };
  const posts = [-1.62, -0.98, -0.02, 0.02, 0.98, 1.62];
  for (const [a, c] of [[-1.62, -0.98], [-0.98, 0], [0, 0.98], [0.98, 1.62]] as const) sheet(b, GLASS, 10, 4, (i, j) => at(a + ((c - a) * i) / 10, j / 4), (i, j) => [i * 0.2, j * 0.3], 1);
  for (const a of posts) tube(b, dark, Array.from({ length: 7 }, (_, i) => at(a, i / 6)), Math.abs(a) < 0.1 ? 0.05 : 0.1, { cols: 10 });
  for (const k of [0, 1]) tube(b, dark, Array.from({ length: 41 }, (_, i) => at(-1.62 + (3.24 * i) / 40, k)), k ? 0.12 : 0.1, { cols: 10 });
  for (const a of posts) for (const k of [0.12, 0.5, 0.88]) { const p = at(a, k); screw(b, [p.x, p.y, p.z + 0.095], [0, 0, 1], 0.014); }
  // The nose below and above the panes, so no sky shows round them.
  for (const [k, y, back] of [[0, 0, 0], [1, 3.62, 1.0]] as const) sheet(b, dark, 40, 2, (i, j) => { const p = at(-1.62 + (3.24 * i) / 40, k); const far = k ? j / 2 : 1 - j / 2; return new THREE.Vector3(p.x, p.y + (y - p.y) * far, p.z + back * far); }, (i, j) => [i * 0.12, j * 0.6], 1);
  // Glareshield, with the autopilot's row of dials and windows along its edge.
  sheet(b, ["leather", "#1B1D1F"], 40, 8, (i, j) => { const x = (i / 20 - 1) * 2.5; const k = j / 8; return new THREE.Vector3(x, 1.72 + 0.1 * Math.sin(k * PI * 0.5) - 0.05 * (x / 2.5) ** 2, -2.12 - 1.35 * k * (1 - 0.35 * (x / 2.5) ** 2)); }, (i, j) => [i * 0.12, j * 0.15], 1);
  soft(b, dark, [3.3, 0.2, 0.12], [0, 1.69, -2.14], { round: 0.035 }); tube(b, ["leather", "#1B1D1F"], Array.from({ length: 21 }, (_, i) => new THREE.Vector3((i / 10 - 1) * 2.5, 1.74 - 0.05 * (i / 10 - 1) ** 2, -2.12)), 0.045, { cols: 10 });
  for (const x of row(-1.4, 0.4, 8)) { soft(b, black, [0.22, 0.06, 0.012], [x, 1.725, -2.078], { round: 0.006 }); b.box(["leds", "#E8D9A8"], [0.17, 0.035, 0.006], [x, 1.725, -2.071]); knob(b, [x, 1.65, -2.078], [0, 0, 1], 0.028); }
  // Main panel: a grey face with deep screens let into it.
  soft(b, wall, [5.0, 1.6, 0.4], [0, 0.82, DISPLAY_Z - 0.24], { round: 0.05 });
  for (const [x, y, w, h] of DISPLAYS) { soft(b, black, [w + 0.09, h + 0.09, 0.08], [x, y, DISPLAY_Z - 0.045], { round: 0.03 }); for (const e of row(-0.24, 0.12, 5)) b.box(dark, [0.05, 0.022, 0.02], [x + e, y - h / 2 - 0.024, DISPLAY_Z + 0.0]); }
  for (const x of row(-2.2, 0.22, 21)) if (Math.abs(x) > 0.6) (Math.round(x * 100) % 3 ? knob : toggle)(b, [x, 0.62, DISPLAY_Z - 0.04], [0, 0, 1], 0.03);
  for (const x of [-2.38, -0.8, 0.8, 2.38]) for (const y of [0.42, 1.55]) screw(b, [x, y, DISPLAY_Z - 0.04], [0, 0, 1]);
  // Landing gear lever.
  soft(b, black, [0.07, 0.3, 0.02], [0.8, 1.15, DISPLAY_Z - 0.035], { round: 0.02 }); pole(b, STEEL, [0.8, 1.2, DISPLAY_Z - 0.03], [0.8, 1.24, DISPLAY_Z + 0.09], 0.012); turned(b, ["enamel", "#E3E5E4"], [[0.05, -0.016], [0.05, 0.016], [0, 0.017]], [0, 0, 0], 20, facing([0.8, 1.25, DISPLAY_Z + 0.1], [1, 0, 0]));
  // Control wheels on their columns.
  for (const x of [-0.92, 0.92]) {
    pole(b, dark, [x, 0, -2.05], [x, 0.98, -2.02], 0.055); soft(b, dark, [0.17, 0.19, 0.22], [x, 1.03, -1.98], { round: 0.05 });
    for (const s of SIDES) tube(b, black, bend([[x, 1.03, -1.86], [x + s * 0.16, 1.0, -1.85], [x + s * 0.25, 1.08, -1.84], [x + s * 0.27, 1.26, -1.83]], 16), (_, k) => 0.026 + 0.012 * k, { cols: 10 });
    turned(b, STEEL, [[0.05, 0], [0.045, 0.02], [0, 0.024]], [0, 0, 0], 20, facing([x, 1.03, -1.865], [0, 0, 1]));
  }
  // Pedestal between the seats: throttles, flaps, trim wheels, radios.
  const deck = 1.0;
  soft(b, wall, [0.78, deck, 1.9], [0, deck / 2, -1.45], { round: 0.05 }); soft(b, black, [0.7, 0.02, 1.8], [0, deck + 0.005, -1.45], { round: 0.008 });
  for (const x of [-0.1, 0.1]) { b.box(dark, [0.03, 0.02, 0.5], [x, deck + 0.018, -1.95]); tube(b, STEEL, bend([[x, deck, -1.98], [x, deck + 0.18, -2.02], [x, deck + 0.34, -2.0]], 10), 0.022); soft(b, ["panel", "#DADCD9"], [0.11, 0.09, 0.13], [x, deck + 0.38, -1.99], { round: 0.035 }); }
  pole(b, STEEL, [-0.28, deck, -1.75], [-0.28, deck + 0.24, -1.85], 0.016); soft(b, black, [0.05, 0.09, 0.1], [-0.28, deck + 0.27, -1.86], { round: 0.02 }); pole(b, STEEL, [0.28, deck, -1.8], [0.28, deck + 0.24, -1.72], 0.016); soft(b, ["enamel", "#DADCD9"], [0.12, 0.05, 0.06], [0.28, deck + 0.26, -1.715], { round: 0.02 });
  for (const s of SIDES) { turned(b, black, [[0.24, -0.018], [0.26, -0.012], [0.26, 0.012], [0.24, 0.018], [0, 0.018]], [0, 0, 0], 40, facing([s * 0.4, deck - 0.06, -1.8], [s, 0, 0])); }
  for (const z of row(-1.4, 0.17, 5)) { soft(b, dark, [0.62, 0.015, 0.145], [0, deck + 0.022, z], { round: 0.006 }); for (const x of [-0.24, 0.24]) knob(b, [x, deck + 0.03, z], [0, 1, 0], 0.026); b.box(["leds", "#E8D9A8"], [0.22, 0.008, 0.05], [0, deck + 0.032, z]); }
  // Overhead: panels full of switches, knobs and lit legends.
  const over = new THREE.Matrix4().makeTranslation(0, 3.3, -1.85).multiply(new THREE.Matrix4().makeRotationX(0.32));
  soft(b, wall, [2.7, 0.18, 2.2], [0, 0.02, 0], { round: 0.05, base: over });
  for (let c = 0; c < 5; c++) for (let r = 0; r < 4; r++) {
    const [px, pz] = [-1.02 + c * 0.51, -0.78 + r * 0.52];
    soft(b, dark, [0.48, 0.03, 0.49], [px, -0.075, pz], { round: 0.012, base: over });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      const p = new THREE.Vector3(px - 0.165 + i * 0.11, -0.09, pz - 0.15 + j * 0.15).applyMatrix4(over);
      const kind = b.rand();
      const down = new THREE.Vector3(0, -1, 0).transformDirection(over).toArray() as [number, number, number];
      if (kind < 0.4) toggle(b, p.toArray() as V, down, 0.028); else if (kind < 0.62) knob(b, p.toArray() as V, down, 0.026);
      else soft(b, kind < 0.72 ? ["strip", "#E7A23C"] : kind < 0.8 ? ["strip", "#58B889"] : black, [0.07, 0.014, 0.055], [px - 0.165 + i * 0.11, -0.095, pz - 0.15 + j * 0.15], { round: 0.006, base: over });
    }
  }
  // The compass between the front panes.
  pole(b, black, [0, 3.1, -3.0], [0, 2.95, -2.95], 0.016); soft(b, black, [0.16, 0.14, 0.14], [0, 2.9, -2.94], { round: 0.04 });
});
const knob = (b: Builder, at: V, out: V, r: number) => { const to = facing(at, out); turned(b, BLACK, [[r * 1.25, 0], [r * 1.2, r * 0.25], [r, r * 0.35], [r * 0.9, r * 1.2], [r * 0.75, r * 1.35], [0, r * 1.38]], [0, 0, 0], 14, to); soft(b, ["enamel", "#E7E9E6"], [r * 0.18, r * 0.1, r * 0.8], [0, r * 1.4, r * 0.35], { round: r * 0.04, base: to }); };
const toggle = (b: Builder, at: V, out: V, r: number) => { const to = facing(at, out); turned(b, STEEL, [[r * 0.8, 0], [r * 0.75, r * 0.3], [r * 0.3, r * 0.4]], [0, 0, 0], 10, to); tube(b, STEEL, [new THREE.Vector3(0, r * 0.3, 0).applyMatrix4(to), new THREE.Vector3(0, r * 2, r * 0.7).applyMatrix4(to)], (_, k) => r * (0.2 + 0.16 * k), { cols: 8 }); };

const BUILD: Record<CabinKind, (o: CabinColors) => House> = { car: buildCar, bus: buildBus, train: buildTrain, aircraft: buildAircraft, cockpit: buildCockpit };
export const buildCabin = (kind: CabinKind, colors: CabinColors = {}): House => BUILD[kind](colors);

/** The ceiling, apart so it can be lit by the light thrown up from the floor. */
export const buildCabinCeiling = (kind: CabinKind, colors: CabinColors = {}): House => buildParts(`cabin-ceiling|${kind}|${colors.wall}`, 87, b => {
  const roof: Record<CabinKind, readonly [Mat, readonly (readonly [number, number])[], number, number]> = {
    bus: [["panel", "#DDDEDA"], smooth([[2.5, 4.13], [1.6, 4.22], [0, 4.27], [-1.6, 4.22], [-2.5, 4.13]]), -7.8, 9],
    train: [["panel", "#E4E5E1"], smooth([[2.46, 4.18], [1.6, 4.27], [0, 4.3], [-1.6, 4.27], [-2.46, 4.18]]), -8, 9],
    aircraft: [["panel", "#E9E7E0"], smooth([[1.8, 3.9], [1.45, 4.12], [0, 4.26], [-1.45, 4.12], [-1.8, 3.9]]), -7.8, 9],
    car: [["panel", "#B9B4A9"], smooth([[1.78, 3.02], [1.5, 3.14], [0, 3.2], [-1.5, 3.14], [-1.78, 3.02]]), -3.4, 1.5],
    cockpit: [["panel", shade(colors.wall ?? "#7A8286", 1.05)], smooth([[2.35, 3.12], [1.9, 3.38], [0, 3.52], [-1.9, 3.38], [-2.35, 3.12]]), -3.0, 6],
  };
  const [m, points, z0, z1] = roof[kind];
  along(b, m, points, z0, z1);
  if (kind === "aircraft") for (const s of SIDES) along(b, ["panel", "#DAD8D1"], s > 0 ? LOCKER.slice(0, UNDER + 1) : mirror(LOCKER.slice(0, UNDER + 1)), -7.8, 9);
  if (kind === "bus" || kind === "aircraft") for (const z of row(z0 + 2.1, 2.4, 7)) tube(b, ["panel", "#A9A9A4"], points.map(([x, y]) => new THREE.Vector3(x, y - 0.004, z)), 0.008, { cols: 5 });
});
