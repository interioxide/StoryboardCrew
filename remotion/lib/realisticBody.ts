/** Curved bodies for vehicles: skins with windows cut in them, panel gaps, lamps and wheels, added to a house `Builder`. Pure. The nose points to +x. */
import * as THREE from "three";
import { type Builder, type Mat, type V, v } from "./realisticHouse.ts";
import { sheet, soft, tube, turned } from "./realisticShapes.ts";

const PI = Math.PI;
export const CHROME: Mat = ["chrome", "#D9DCDE"];
export const RUBBER: Mat = ["rubber", "#1B1C1D"];
export const TRIM: Mat = ["enamel", "#17181A"];
export const DARK: Mat = ["rubber", "#101112"];
export const TINT: Mat = ["tint", "#141B1F"];
export const LAMP: Mat = ["lamp", "#E9EEF0"];
export const TAIL: Mat = ["tail", "#A3161A"];
export const AMBER: Mat = ["tail", "#D9791E"];

/** A point on a body: `s` runs round it seen from above (0 to 10), `t` from its foot to its top. */
export type Skin = (s: number, t: number) => THREE.Vector3;
/**
 * A rounded oblong seen from above. `s`: 0 nose, 1 to 2 the left front corner, 2 to 3 the left side, 3 to 4 a corner,
 * 5 the tail, then the right side back to 10. Two loops of different size line up corner for corner.
 */
export function loop(s: number, o: { front: number; back: number; half: number; round: number; bow?: number; tail?: number }): [number, number] {
  const k = ((s % 10) + 10) % 10;
  const right = k > 5;
  const m = right ? 10 - k : k;
  const { front, back, half, round: r } = o;
  const flat = half - r;
  const bow = (z: number, n: number) => n * (z / half) ** 2;
  let x: number, z: number;
  if (m <= 1) { z = m * flat; x = front; }
  else if (m <= 2) { const a = (m - 1) * PI / 2; z = flat + Math.sin(a) * r; x = front - r + Math.cos(a) * r; }
  else if (m <= 3) { z = half; x = front - r + (back - front + 2 * r) * (m - 2); }
  else if (m <= 4) { const a = (m - 3) * PI / 2; z = flat + Math.cos(a) * r; x = back + r - Math.sin(a) * r; }
  else { z = (5 - m) * flat; x = back; }
  const mid = (front + back) / 2;
  if (x > mid) x -= bow(z, o.bow ?? 0) * Math.min(1, (x - mid) / (front - r - mid)) ** 6;
  else x += bow(z, o.tail ?? 0) * Math.min(1, (mid - x) / (mid - back - r)) ** 6;
  return [x, right ? z : -z];
}

/** A stretch of a skin, moved in or out by `out`. */
export function patch(b: Builder, m: Mat, skin: Skin, [s0, s1]: readonly [number, number], [t0, t1]: readonly [number, number], o: { cols?: number; rows?: number; out?: number; tone?: number } = {}): void {
  const cols = o.cols ?? Math.max(4, Math.ceil((s1 - s0) * 14));
  const rows = o.rows ?? 6;
  const at = (i: number, j: number) => {
    const [s, t] = [s0 + ((s1 - s0) * i) / cols, t0 + ((t1 - t0) * j) / rows];
    return o.out ? lift(skin, s, t, o.out) : skin(s, t);
  };
  sheet(b, m, cols, rows, at, (i, j) => [((s1 - s0) * i) / cols, ((t1 - t0) * j) / rows], o.tone ?? 1);
}
/** The point `out` above the skin. */
export function lift(skin: Skin, s: number, t: number, out: number): THREE.Vector3 {
  const e = 0.004;
  const n = skin(s + e, t).sub(skin(s - e, t)).cross(skin(s, t + e).sub(skin(s, t - e)));
  return skin(s, t).addScaledVector(n.normalize(), out);
}
/** A line drawn on a skin through `[s, t]` points: a panel gap, a strip of trim. */
export function line(b: Builder, m: Mat, skin: Skin, points: readonly (readonly [number, number])[], thick: number, out = 0, closed = false): void {
  const all = closed ? [...points, points[0]!] : points;
  const path: THREE.Vector3[] = [];
  for (let i = 0; i + 1 < all.length; i++) {
    const [[a, c], [d, e]] = [all[i]!, all[i + 1]!];
    const n = Math.max(2, Math.ceil(Math.abs(d - a) * 16 + Math.abs(e - c) * 10));
    for (let k = i ? 1 : 0; k <= n; k++) path.push(lift(skin, a + ((d - a) * k) / n, c + ((e - c) * k) / n, out));
  }
  tube(b, m, path, thick, { cols: 6 });
}
export type Pane = { s: readonly [number, number]; t: readonly [number, number]; glass?: Mat | null; /** Shows the lit cabin behind it at night. */ lit?: boolean };
/** A painted skin with windows set back in it, each in a rubber seal. */
export function glazed(b: Builder, m: Mat, skin: Skin, panes: readonly Pane[], o: { from?: number; to?: number; rim?: Mat; deep?: number; dense?: number; tall?: number } = {}): void {
  const [from, to, deep] = [o.from ?? 0, o.to ?? 10, o.deep ?? 0.014];
  const cuts = (all: number[], a: number, c: number) => [...new Set([a, c, ...all])].filter(n => n >= a && n <= c).sort((p, q) => p - q);
  const [ss, ts] = [cuts(panes.flatMap(p => p.s), from, to), cuts(panes.flatMap(p => p.t), 0, 1)];
  for (let i = 0; i + 1 < ss.length; i++) for (let j = 0; j + 1 < ts.length; j++) {
    const [ms, mt] = [(ss[i]! + ss[i + 1]!) / 2, (ts[j]! + ts[j + 1]!) / 2];
    if (panes.some(p => ms > p.s[0] && ms < p.s[1] && mt > p.t[0] && mt < p.t[1])) continue;
    patch(b, m, skin, [ss[i]!, ss[i + 1]!], [ts[j]!, ts[j + 1]!], { rows: Math.max(2, Math.ceil((ts[j + 1]! - ts[j]!) * (o.tall ?? 10))), cols: Math.max(2, Math.ceil((ss[i + 1]! - ss[i]!) * (o.dense ?? 14))) });
  }
  for (const p of panes) {
    if (p.glass !== null) patch(b, p.glass ?? TINT, skin, p.s, p.t, { out: -deep, tone: p.lit ? 2 : 1 });
    line(b, o.rim ?? TRIM, skin, [[p.s[0], p.t[0]], [p.s[1], p.t[0]], [p.s[1], p.t[1]], [p.s[0], p.t[1]]], 0.011, -0.004, true);
  }
}
/** Joins the two top edges of a skin across the middle, rising by `crown`. */
export function deck(b: Builder, m: Mat, skin: Skin, crown: (x: number) => number, o: { cols?: number; from?: number; to?: number } = {}): void {
  const cols = o.cols ?? 90;
  const [from, to] = [o.from ?? 0, o.to ?? 5];
  sheet(b, m, 16, cols, (i, j) => {
    const s = from + ((to - from) * j) / cols;
    const k = i / 16;
    const [p, q] = [skin(10 - s, 1), skin(s, 1)];
    const at = p.lerp(q, k);
    at.y += crown(at.x) * (1 - (2 * k - 1) ** 2);
    return at;
  }, (i, j) => [i / 16, (j / cols) * 4], 1);
}
/** The `s` where the left side of a skin passes `x`. */
export function sideAt(skin: Skin, x: number, t: number): number {
  let [a, c] = [1.2, 3.8];
  for (let i = 0; i < 24; i++) { const m = (a + c) / 2; if (skin(m, t).x > x) a = m; else c = m; }
  return (a + c) / 2;
}

/** A road wheel. `side` 1 faces +z. `spokes: 0` gives a pressed steel wheel with a chrome cap. */
export function wheel(b: Builder, [x, y, z]: V, r: number, wide: number, side: 1 | -1, o: { spokes?: number; rim?: Mat; hub?: number } = {}): void {
  const to = new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationX(side * PI / 2));
  const [w, at] = [wide / 2, (o.hub ?? 0.66) * r];
  const rim = o.rim ?? ["steel", "#B4B8BC"] as Mat;
  // Tread with four grooves, round shoulders, then the wall down to the bead.
  const tread: [number, number][] = [];
  for (let i = 0; i <= 4; i++) {
    const h = -w * 0.72 + (w * 1.44 * i) / 4;
    if (i) tread.push([r, h - w * 0.05], [r - 0.012, h - w * 0.045]);
    if (i && i < 4) tread.push([r - 0.012, h + w * 0.045], [r, h + w * 0.05]);
  }
  tread.pop();
  turned(b, RUBBER, [[at, -w * 0.8], [at * 1.08, -w * 0.96], [(r + at) / 2, -w * 1.04], [r * 0.95, -w * 0.93], [r * 0.99, -w * 0.8], [r, -w * 0.72], ...tread, [r, w * 0.72], [r * 0.99, w * 0.8], [r * 0.95, w * 0.93], [(r + at) / 2, w * 1.04], [at * 1.08, w * 0.96], [at, w * 0.8]], [0, 0, 0], 56, to);
  turned(b, rim, [[at * 0.99, w * 0.78], [at * 1.02, w * 0.92], [at * 0.98, w * 0.95], [at * 0.93, w * 0.86], [at * 0.9, w * 0.3], [at * 0.88, -w * 0.7]], [0, 0, 0], 48, to);
  if (o.spokes === 0) {
    turned(b, rim, [[at * 0.93, w * 0.5], [at * 0.8, w * 0.28], [at * 0.55, w * 0.34], [at * 0.42, w * 0.62], [0, w * 0.64]], [0, 0, 0], 40, to);
    turned(b, CHROME, [[at * 0.4, w * 0.62], [at * 0.36, w * 0.86], [at * 0.2, w * 1.02], [0, w * 1.06]], [0, 0, 0], 32, to);
    for (let i = 0; i < 8; i++) { const t = (i / 8) * PI * 2; turned(b, CHROME, [[at * 0.055, 0], [at * 0.055, w * 0.16], [0, w * 0.18]], [Math.cos(t) * at * 0.62, w * 0.34, Math.sin(t) * at * 0.62], 6, to); }
    return;
  }
  turned(b, ["steel", "#6F7376"], [[at * 0.74, w * 0.02], [at * 0.74, w * 0.1], [at * 0.3, w * 0.12], [at * 0.3, w * 0.3], [0, w * 0.3]], [0, 0, 0], 40, to);
  turned(b, DARK, [[at * 0.9, -w * 0.4], [0, -w * 0.4]], [0, 0, 0], 32, to);
  const n = o.spokes ?? 5;
  for (let i = 0; i < n; i++) for (const e of [-1, 1]) {
    const t = (i / n) * PI * 2 + e * 0.13;
    const [c, d] = [Math.cos(t), Math.sin(t)];
    const path = [[0.14, 0.66], [0.4, 0.7], [0.7, 0.76], [0.95, 0.84]].map(([k, h]) => new THREE.Vector3(c * at * k! - d * e * at * 0.05 * k!, h! * w, d * at * k! + c * e * at * 0.05 * k!).applyMatrix4(to));
    tube(b, rim, path, (_, k) => at * (0.075 - 0.02 * Math.sin(k * PI)), { cols: 8 });
  }
  turned(b, rim, [[at * 0.26, w * 0.4], [at * 0.25, w * 0.72], [at * 0.17, w * 0.8], [0, w * 0.8]], [0, 0, 0], 28, to);
  turned(b, TRIM, [[at * 0.12, w * 0.79], [at * 0.115, w * 0.84], [0, w * 0.85]], [0, 0, 0], 20, to);
  for (let i = 0; i < 5; i++) { const t = ((i + 0.5) / 5) * PI * 2; turned(b, ["steel", "#5C6064"], [[at * 0.035, 0], [at * 0.035, w * 0.05], [0, w * 0.05]], [Math.cos(t) * at * 0.19, w * 0.76, Math.sin(t) * at * 0.19], 6, to); }
}
/** A dark lining over a wheel, so nothing shows through its arch. */
export function lining(b: Builder, x: number, y: number, r: number, z0: number, z1: number): void {
  sheet(b, DARK, 20, 1, (i, j) => { const t = (i / 20) * PI; return new THREE.Vector3(x + Math.cos(t) * r, y + Math.sin(t) * r, j ? z1 : z0); }, (i, j) => [i * 0.1, j], 0.5);
  b.on(DARK).quad([v([x - r, y, (z0 + z1) / 2 * 0.72]), v([x + r, y, (z0 + z1) / 2 * 0.72]), v([x + r, y + r, (z0 + z1) / 2 * 0.72]), v([x - r, y + r, (z0 + z1) / 2 * 0.72])], [[0, 0], [1, 0], [1, 1], [0, 1]], 0.4);
}
/** A seat with a headrest, facing +x, its cushion on `[x, y, z]`. */
export function seat(b: Builder, m: Mat, [x, y, z]: V, wide: number, k = 1): void {
  soft(b, m, [0.5 * k, 0.16 * k, wide], [x, y, z], { round: 0.05 * k, puff: 0.02 });
  soft(b, m, [0.15 * k, 0.6 * k, wide], [x - 0.27 * k, y + 0.34 * k, z], { round: 0.05 * k, puff: 0.02, turn: [0, 0, 0.2] });
  soft(b, m, [0.1 * k, 0.18 * k, Math.min(wide * 0.6, 0.28 * k)], [x - 0.36 * k, y + 0.76 * k, z], { round: 0.04 * k, turn: [0, 0, 0.2] });
}

/** A smooth curve through `[x, y]` points, for the outline of a body. */
export const curve = (points: readonly (readonly [number, number])[]) => (x: number): number => {
  const n = points.length;
  if (x <= points[0]![0]) return points[0]![1];
  if (x >= points[n - 1]![0]) return points[n - 1]![1];
  const i = points.findIndex(p => p[0] > x) - 1;
  const slope = (k: number) => (k <= 0 || k >= n - 1 ? (points[Math.min(n - 1, k + 1)]![1] - points[Math.max(0, k - 1)]![1]) / (points[Math.min(n - 1, k + 1)]![0] - points[Math.max(0, k - 1)]![0]) : (points[k + 1]![1] - points[k - 1]![1]) / (points[k + 1]![0] - points[k - 1]![0]));
  const [[x0, y0], [x1, y1]] = [points[i]!, points[i + 1]!];
  const [h, t] = [x1 - x0, (x - x0) / (x1 - x0)];
  return y0 * (1 + 2 * t) * (1 - t) ** 2 + h * slope(i) * t * (1 - t) ** 2 + y1 * t * t * (3 - 2 * t) - h * slope(i + 1) * t * t * (1 - t);
};
/** A turned piece facing `out` instead of up. */
export const facing = (at: readonly [number, number, number], out: readonly [number, number, number]) =>
  new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...out).normalize()), new THREE.Vector3(1, 1, 1));
export const roundLamp = (b: Builder, at: readonly [number, number, number], out: readonly [number, number, number], r: number, m: Mat = LAMP, rim: Mat = CHROME) => {
  const to = facing(at, out);
  turned(b, rim, [[r * 0.7, -r * 0.6], [r * 1.08, -r * 0.1], [r * 1.12, r * 0.1], [r * 0.98, r * 0.16]], [0, 0, 0], 32, to);
  turned(b, m, [[r, r * 0.08], [r * 0.7, r * 0.24], [0, r * 0.32]], [0, 0, 0], 28, to);
};

/**
 * A body lying along x, such as a fuselage. `s` is the angle round it in radians (0 the right side, π/2 the top), `t` runs
 * from the nose at 0 to the tail at 1, closer together near the nose. `shape` gives the middle height, half height and
 * half width at x.
 */
export const hull = (nose: number, tail: number, shape: (x: number) => readonly [number, number, number], square = 2): { skin: Skin; at: (x: number) => number } => ({
  skin: (s, t) => {
    const x = nose - (nose - tail) * Math.max(0, t) ** 1.6;
    const [y, tall, wide] = shape(x);
    const [c, d] = [Math.cos(s), Math.sin(s)];
    const r = (Math.abs(c) ** square + Math.abs(d) ** square) ** (-1 / square);
    return new THREE.Vector3(x, y + d * r * tall, c * r * wide);
  },
  at: x => ((nose - x) / (nose - tail)) ** (1 / 1.6),
});
/** Where a wing is cut across: the front of the cut, its length back from there, and its thickness. */
export type Cut = { at: V; chord: number; thick: number };
/**
 * A wing, fin or blade through its cuts, with the rounded nose and thin tail of a real one. `over` is the way its top
 * faces. Returns a point on its surface: `k` along it, `c` back from its front edge.
 */
export function foil(b: Builder, m: Mat, cuts: readonly Cut[], over: V, o: { round?: number; rows?: number } = {}): (k: number, c: number, side?: 1 | -1) => THREE.Vector3 {
  const up = v(over).normalize();
  const half = (c: number) => 5 * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1036 * c ** 4);
  const last = cuts.length - 1;
  const point = (k: number, c: number, side: 1 | -1 = 1) => {
    const i = Math.min(last - 1, Math.floor(k * last));
    const f = k * last - i;
    const [p, q] = [cuts[i]!, cuts[i + 1]!];
    const at = v(p.at).lerp(v(q.at), f);
    at.x -= (p.chord + (q.chord - p.chord) * f) * c;
    return at.addScaledVector(up, side * half(c) * (p.thick + (q.thick - p.thick) * f));
  };
  const n = o.round ?? 12;
  const span = v(cuts[last]!.at).sub(v(cuts[0]!.at));
  const flip = new THREE.Vector3(1, 0, 0).cross(span).dot(up) < 0;
  // Round from the tail over the top to the front, then back underneath.
  const ring = (i: number, k: number) => {
    const u = (flip ? 2 * n - i : i) / n - 1;
    return point(k, Math.sin((Math.abs(u) * PI) / 2) ** 2, u <= 0 ? 1 : -1);
  };
  const rows = (o.rows ?? 4) * last;
  sheet(b, m, 2 * n, rows, (i, j) => ring(i, j / rows), (i, j) => [i * 0.05, (j / rows) * span.length()], 1);
  // The tip, closed across.
  sheet(b, m, n, 1, (i, j) => { const c = Math.sin(((i / n) * PI) / 2) ** 2; return point(1, c, (j === 1) !== flip ? 1 : -1); }, (i, j) => [i * 0.05, j * 0.02], 1);
  return point;
}
