/**
 * Realistic road vehicles at the sizes and wheel places of `VEHICLE_SPECS` and `VEHICLE_SCALE_TABLE`: curved bodies,
 * real glass with seats behind it, lamps and wheels. Drawn by `realistic/Vehicles.tsx`. Pure; the nose points to +x.
 */
import * as THREE from "three";
import { AMBER, CHROME, DARK, deck, glazed, lift, LAMP, line, lining, loop, patch, RUBBER, seat, sideAt, type Skin, TAIL, TRIM, wheel } from "./realisticBody.ts";
import { buildParts } from "./realisticFurniture.ts";
import { type Builder, type House, type Mat, shade } from "./realisticHouse.ts";
import { bend, sheet, soft, tube, turned } from "./realisticShapes.ts";

const PI = Math.PI;
/** A smooth curve through `[x, y]` points, for the outline of a body. */
const curve = (points: readonly (readonly [number, number])[]) => (x: number): number => {
  const n = points.length;
  if (x <= points[0]![0]) return points[0]![1];
  if (x >= points[n - 1]![0]) return points[n - 1]![1];
  const i = points.findIndex(p => p[0] > x) - 1;
  const slope = (k: number) => (k <= 0 || k >= n - 1 ? (points[Math.min(n - 1, k + 1)]![1] - points[Math.max(0, k - 1)]![1]) / (points[Math.min(n - 1, k + 1)]![0] - points[Math.max(0, k - 1)]![0]) : (points[k + 1]![1] - points[k - 1]![1]) / (points[k + 1]![0] - points[k - 1]![0]));
  const [[x0, y0], [x1, y1]] = [points[i]!, points[i + 1]!];
  const [h, t] = [x1 - x0, (x - x0) / (x1 - x0)];
  return y0 * (1 + 2 * t) * (1 - t) ** 2 + h * slope(i) * t * (1 - t) ** 2 + y1 * t * t * (3 - 2 * t) - h * slope(i + 1) * t * t * (1 - t);
};
/** The lower edge of a body, rising over each wheel. */
const archway = (sill: number, wheels: readonly number[], y: number, r: number) => (x: number): number => {
  let at = sill;
  for (const w of wheels) if (Math.abs(x - w) < r) at = Math.max(at, y + Math.sqrt(r * r - (x - w) ** 2));
  return at;
};
const mirrored = (s: number, side: 1 | -1) => (side < 0 ? s : 10 - s);

/** `far`: only the body, glass, lamps and wheels, for cars parked in a view from high up. */
export const buildCar = (color: string, far = false): House => buildParts(`car|${color}|${far}`, 31, b => {
  const paint: Mat = ["carpaint", color];
  const [R, WX] = [0.375, 1.42];
  const top = curve([[-2.3, 1.0], [-2.1, 1.1], [-1.5, 1.14], [-0.4, 1.1], [0.7, 1.08], [1.2, 1.04], [1.8, 0.95], [2.15, 0.84], [2.3, 0.76]]);
  const foot = archway(0.24, [-WX, WX], R, 0.435);
  const body: Skin = (s, t) => {
    const [x0, z0] = loop(s, { front: 2.3, back: -2.28, half: 1.03, round: 0.42, bow: 0.16, tail: 0.1 });
    const [lo, hi] = [foot(x0), top(x0)];
    const y = lo + (hi - lo) * t;
    // Widest below the door handles, tucked in under the sill and over the shoulder, with one sharp crease.
    const swell = 1 - 0.1 * Math.max(0, (0.62 - y) / 0.4) ** 2 - 0.1 * Math.max(0, (y - 0.72) / 0.42) ** 2.2 + 0.012 * Math.exp(-(((y - 0.86) / 0.035) ** 2));
    const nose = x0 > 0 ? 1 - 0.05 * ((y - 0.55) / 0.4) ** 2 : 1 - 0.035 * ((y - 0.75) / 0.4) ** 2;
    // Wings stand out a little round the wheels.
    const wing = 1 + 0.018 * (Math.exp(-(((x0 - WX) / 0.5) ** 2)) + Math.exp(-(((x0 + WX) / 0.5) ** 2)));
    return new THREE.Vector3(x0 * nose, y, z0 * swell * wing);
  };
  patch(b, paint, body, [0, 10], [0, 1], far ? { cols: 100, rows: 8 } : { cols: 420, rows: 26 });
  deck(b, paint, body, x => 0.05 + 0.03 * Math.max(0, Math.min(1, x - 0.9)));
  if (!far) line(b, DARK, body, Array.from({ length: 201 }, (_, i) => [i / 20, 0] as const), 0.016, -0.012);
  if (far) {
    const glass: Mat = ["enamel", "#1E262B"];
    const top2: Skin = (s, t) => { const [x, z] = loop(s, { front: 1.12 - 0.72 * t, back: -1.8 + 0.68 * t, half: 0.93 - 0.21 * t, round: 0.18 }); return new THREE.Vector3(x, 1.04 + 0.57 * t, z); };
    patch(b, glass, top2, [0, 10], [0, 1], { cols: 40, rows: 1 });
    deck(b, paint, top2, () => 0.045, { cols: 16 });
    for (const x of [-WX, WX]) for (const z of [-0.93, 0.93]) {
      const to = new THREE.Matrix4().makeTranslation(x, R, z).multiply(new THREE.Matrix4().makeRotationX(Math.sign(z) * PI / 2));
      turned(b, RUBBER, [[R, -0.12], [R, 0.1], [R * 0.68, 0.11]], [0, 0, 0], 16, to);
      turned(b, ["steel", "#8E9396"], [[R * 0.68, 0.1], [0, 0.08]], [0, 0, 0], 12, to);
    }
    patch(b, LAMP, body, [0.9, 1.6], [0.62, 0.84], { out: 0.01, cols: 4, rows: 1 });
    patch(b, LAMP, body, [8.4, 9.1], [0.62, 0.84], { out: 0.01, cols: 4, rows: 1 });
    patch(b, TAIL, body, [3.4, 4.3], [0.62, 0.86], { out: 0.01, cols: 4, rows: 1 });
    patch(b, TAIL, body, [5.7, 6.6], [0.62, 0.86], { out: 0.01, cols: 4, rows: 1 });
    return;
  }
  for (const x of [-WX, WX]) for (const side of [-1, 1] as const) {
    lining(b, x, R, 0.45, side * 0.55, side * 0.99);
    wheel(b, [x, R, side * 0.91], R, 0.25, side);
  }
  soft(b, DARK, [3.9, 0.1, 1.5], [0, 0.29, 0], { round: 0.05 });

  // Cabin.
  const cabin: Skin = (s, t) => {
    const [bx, bz] = loop(s, { front: 1.12, back: -1.8, half: 0.93, round: 0.2, bow: 0.2, tail: 0.12 });
    const [rx, rz] = loop(s, { front: 0.4, back: -1.12, half: 0.72, round: 0.17, bow: 0.12, tail: 0.1 });
    const low = top(bx) + 0.05 * (1 - (bz / 0.93) ** 2) - 0.06;
    const k = t + 0.12 * t * (1 - t);
    return new THREE.Vector3(bx + (rx - bx) * k, low + (1.61 - low) * t, (bz + (rz - bz) * (t * 0.86 + 0.14 * t * t)));
  };
  const front = sideAt(cabin, 0.28, 0.5), mid = sideAt(cabin, -0.42, 0.5), rear = sideAt(cabin, -1.12, 0.5);
  const panes = [
    { s: [-1.18, 1.18] as const, t: [0.09, 0.93] as const }, { s: [3.85, 6.15] as const, t: [0.12, 0.9] as const },
    ...[1, -1].flatMap(k => ([[Math.max(1.9, front - 0.25), mid - 0.03], [mid + 0.03, rear + 0.2]] as const).map(([a, c]) => ({ s: (k > 0 ? [a, c] : [10 - c, 10 - a]) as [number, number], t: [0.13, 0.9] as const }))),
  ];
  glazed(b, paint, cabin, panes, { from: -1.4, to: 8.6 });
  deck(b, paint, cabin, () => 0.045, { cols: 40 });
  const inside: Mat = ["cloth", "#3A3B3D"];
  soft(b, DARK, [2.5, 0.1, 1.6], [-0.3, 0.92, 0], { round: 0.03 });
  for (const z of [-0.4, 0.4]) seat(b, inside, [0.05, 0.98, z], 0.48, 0.72);
  seat(b, inside, [-0.85, 0.98, 0], 1.25, 0.66);
  soft(b, TRIM, [0.32, 0.12, 1.5], [0.72, 1.12, 0], { round: 0.05 });
  tube(b, TRIM, Array.from({ length: 25 }, (_, i) => { const t = (i / 24) * PI * 2; return new THREE.Vector3(0.45 + Math.sin(t) * 0.05, 1.18 + Math.sin(t) * 0.13, -0.4 + Math.cos(t) * 0.14); }), 0.014);

  // Panel gaps: bonnet, doors, boot, filler.
  const gap = 0.0055;
  const side = (x: number, t: number) => sideAt(body, x, t);
  for (const k of [-1, 1] as const) {
    const m = (s: number) => mirrored(s, k);
    for (const x of [0.82, -0.36, -1.24]) {
      const low = x < -1 ? 0.42 : 0.1;
      line(b, DARK, body, [[m(side(x + (x < -1 ? 0.18 : 0), low)), low], [m(side(x, 0.6)), 0.6], [m(side(x, 0.99)), 0.99]], gap, -0.002);
    }
    line(b, DARK, body, [[m(side(0.82, 0.1)), 0.1], [m(side(-0.92, 0.1)), 0.1]], gap, -0.002);
    line(b, DARK, body, [[m(0.75), 0.985], [m(1.5), 0.985], [m(side(1.0, 0.985)), 0.985]], gap, 0);
    // Bumper joints and a strip of black along the sill.
    line(b, DARK, body, [[m(side(1.93, 0.05)), 0.05], [m(side(1.96, 0.6)), 0.6]], gap, -0.002);
    line(b, DARK, body, [[m(side(-1.93, 0.05)), 0.05], [m(side(-1.95, 0.6)), 0.6]], gap, -0.002);
    for (const x of [0.02, -0.86]) {
      const at = lift(body, m(side(x, 0.74)), 0.74, 0.018);
      soft(b, paint, [0.2, 0.032, 0.03], at.toArray() as [number, number, number], { round: 0.012 });
      soft(b, DARK, [0.15, 0.05, 0.004], lift(body, m(side(x, 0.725)), 0.725, 0.002).toArray() as [number, number, number], { round: 0.002 });
    }
    // Mirrors on their stalks.
    soft(b, TRIM, [0.09, 0.05, 0.16], [0.74, 1.14, k * 0.94], { round: 0.02 });
    soft(b, paint, [0.13, 0.15, 0.24], [0.73, 1.21, k * 1.08], { round: 0.055, puff: 0.012 });
    soft(b, CHROME, [0.006, 0.11, 0.19], [0.662, 1.21, k * 1.08], { round: 0.003 });
    // Lamps wrap round the corners behind clear covers.
    const span = (a: number, c: number) => (k < 0 ? [a, c] : [10 - c, 10 - a]) as [number, number];
    patch(b, DARK, body, span(0.82, 1.72), [0.6, 0.86], { out: 0.004, cols: 24 });
    // Two round projectors and a thin running light, under a clear cover.
    for (const [s, t] of [[1.02, 0.73], [1.33, 0.735]] as const) {
      const at = lift(body, m(s), t, 0.006), out = lift(body, m(s), t, 0.02).sub(at).normalize();
      const face = new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), out), new THREE.Vector3(1, 1, 1));
      turned(b, CHROME, [[0.066, 0], [0.066, 0.008], [0.05, 0.002]], [0, 0, 0], 28, face);
      turned(b, LAMP, [[0.05, 0.002], [0.038, 0.012], [0, 0.02]], [0, 0, 0], 24, face);
    }
    line(b, LAMP, body, [[m(0.9), 0.65], [m(1.58), 0.65]], 0.008, 0.008);
    patch(b, ["glass", "#DDE6EA"], body, span(0.86, 1.7), [0.61, 0.85], { out: 0.024, cols: 24 });
    patch(b, AMBER, body, span(1.6, 1.7), [0.65, 0.81], { out: 0.009 });
    line(b, CHROME, body, [[m(0.86), 0.62], [m(1.68), 0.62]], 0.005, 0.008);
    patch(b, DARK, body, span(3.35, 4.36), [0.6, 0.88], { out: 0.003, cols: 24 });
    patch(b, TAIL, body, span(3.4, 4.3), [0.63, 0.85], { out: 0.009, cols: 24 });
    patch(b, LAMP, body, span(4.02, 4.2), [0.67, 0.74], { out: 0.013 });
    patch(b, DARK, body, span(0.95, 1.45), [0.16, 0.34], { out: 0.004 });
    const fog = lift(body, m(1.08), 0.25, 0.01);
    turned(b, LAMP, [[0.045, 0], [0.04, 0.012], [0, 0.018]], [0, 0, 0], 20, new THREE.Matrix4().makeTranslation(fog.x, fog.y, fog.z).multiply(new THREE.Matrix4().makeRotationZ(-PI / 2)));
    turned(b, CHROME, [[0.045, 0], [0.05, 0.08], [0.042, 0.082], [0.036, 0]], [0, 0, 0], 20, new THREE.Matrix4().makeTranslation(-2.12, 0.27, k * 0.55).multiply(new THREE.Matrix4().makeRotationZ(PI / 2)));
  }
  line(b, DARK, body, [[9.25, 0.985], [10, 0.985], [10.75, 0.985]], gap, 0);
  line(b, DARK, body, [[4.4, 0.92], [4.4, 0.4], [5.6, 0.4], [5.6, 0.92]], gap, -0.001);
  // Grille, its bars, the lower intake, badges and plates.
  patch(b, DARK, body, [-0.68, 0.68], [0.52, 0.84], { out: 0.004, cols: 24 });
  for (let i = 0; i < 6; i++) line(b, i % 5 ? ["steel", "#6E7276"] : CHROME, body, [[-0.66, 0.54 + i * 0.057], [0.66, 0.54 + i * 0.057]], i % 5 ? 0.006 : 0.01, 0.008);
  patch(b, DARK, body, [-0.85, 0.85], [0.1, 0.3], { out: 0.004, cols: 24 });
  for (let i = 0; i < 3; i++) line(b, TRIM, body, [[-0.82, 0.14 + i * 0.06], [0.82, 0.14 + i * 0.06]], 0.006, 0.007);
  for (const [s, t, dir] of [[0, 0.69, -1], [5, 0.86, 1]] as const) {
    const at = lift(body, s, t, 0.012);
    turned(b, CHROME, [[0.062, 0], [0.062, 0.012], [0.048, 0.016], [0.044, 0.01], [0, 0.012]], [0, 0, 0], 28, new THREE.Matrix4().makeTranslation(at.x, at.y, at.z).multiply(new THREE.Matrix4().makeRotationZ(dir * PI / 2)));
  }
  for (const [s, t] of [[0, 0.41], [5, 0.62]] as const) { const at = lift(body, s, t, 0.016); soft(b, ["enamel", "#E6E5DE"], [0.012, 0.13, 0.42], at.toArray() as [number, number, number], { round: 0.004 }); soft(b, TRIM, [0.01, 0.155, 0.445], [at.x - Math.sign(at.x) * 0.006, at.y, at.z], { round: 0.004 }); }
  // Wipers parked at the foot of the windscreen, and a small aerial.
  for (const z of [0.62, -0.1]) tube(b, TRIM, [0, 0.25, 0.5, 0.75, 1].map(k => { const s = -(z - 0.62 * k) / 0.73; return lift(cabin, s, 0.08 + 0.05 * Math.sin(k * PI), 0.014); }), 0.007);
  tube(b, TRIM, bend([[-0.86, 1.65, 0], [-0.93, 1.72, 0], [-1.02, 1.76, 0]], 6), (_, k) => 0.016 - 0.01 * k);
});

/** A turned piece facing `out` instead of up. */
const facing = (at: readonly [number, number, number], out: readonly [number, number, number]) =>
  new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...out).normalize()), new THREE.Vector3(1, 1, 1));
const roundLamp = (b: Builder, at: readonly [number, number, number], out: readonly [number, number, number], r: number, m: Mat = LAMP, rim: Mat = CHROME) => {
  const to = facing(at, out);
  turned(b, rim, [[r * 0.7, -r * 0.6], [r * 1.08, -r * 0.1], [r * 1.12, r * 0.1], [r * 0.98, r * 0.16]], [0, 0, 0], 32, to);
  turned(b, m, [[r, r * 0.08], [r * 0.7, r * 0.24], [0, r * 0.32]], [0, 0, 0], 28, to);
};

/** In the units of the `bus` prop: 4.4 long, 1.55 wide and 2 tall, drawn larger by its `renderScale`. */
export const buildBus = (color: string): House => buildParts(`bus|${color}`, 32, b => {
  const paint: Mat = ["carpaint", color];
  const [R, WX, LOW, TOP] = [0.235, [-1.18, 1.38], 0.2, 1.88] as const;
  const foot = archway(LOW, WX, R, 0.285);
  const body: Skin = (s, t) => {
    const [x, z] = loop(s, { front: 2.18, back: -2.18, half: 0.765, round: 0.17, bow: 0.07, tail: 0.03 });
    const y = Math.max(foot(x), LOW + (TOP - LOW) * t);
    const k = (y - LOW) / (TOP - LOW);
    const tuck = 0.13 * Math.max(0, (k - 0.86) / 0.14) ** 2.4 + 0.02 * Math.max(0, (0.12 - k) / 0.12) ** 2;
    const rake = x > 1.5 ? 0.075 * Math.max(0, k - 0.38) ** 1.3 * ((x - 1.5) / 0.68) : 0;
    return new THREE.Vector3(x * (1 - tuck * 0.3) - rake, y, z * (1 - tuck));
  };
  const at = (x: number) => sideAt(body, x, 0.6);
  const span = (k: 1 | -1, x1: number, x0: number) => (k < 0 ? [at(x1), at(x0)] : [10 - at(x0), 10 - at(x1)]) as [number, number];
  const bays = [1.12, 0.6, 0.08, -0.44, -0.96, -1.48];
  // The door is on the right, the side people board from.
  glazed(b, paint, body, [
    { s: [-1.22, 1.22], t: [0.4, 0.83] }, { s: [4.1, 5.9], t: [0.5, 0.82] },
    ...bays.map(x => ({ s: span(-1, x + 0.23, x - 0.23), t: [0.47, 0.82] as const })), { s: span(-1, 1.82, 1.42), t: [0.47, 0.82] },
    ...bays.map(x => ({ s: span(1, x + 0.23, x - 0.23), t: [0.47, 0.82] as const })),
    { s: span(1, 1.92, 1.715), t: [0.08, 0.84] }, { s: span(1, 1.7, 1.5), t: [0.08, 0.84] },
  ], { from: -1.4, to: 8.6, dense: 90 });
  deck(b, ["enamel", "#DEDFDB"], body, () => 0.035);
  for (const x of [0.9, -0.75]) soft(b, ["enamel", "#D3D5D2"], [0.9, 0.11, 0.86], [x, TOP + 0.06, 0], { round: 0.04 });
  for (const x of WX) for (const side of [-1, 1] as const) {
    lining(b, x, R, 0.295, side * 0.35, side * 0.72);
    wheel(b, [x, R, side * 0.665], R, 0.16, side, { spokes: 0, hub: 0.62 });
  }
  soft(b, DARK, [4.1, 0.12, 1.2], [0, 0.22, 0], { round: 0.03 });
  // A band and a thin line of colour along the sides and tail.
  const accent: Mat = ["carpaint", shade(color, 0.42)];
  for (const k of [-1, 1] as const) {
    const [a, c] = span(k, k > 0 ? 1.44 : 1.96, -2.0);
    patch(b, accent, body, [a, c], [0.3, 0.385], { out: 0.003, cols: 60, rows: 2 });
    patch(b, ["enamel", "#EDEBE3"], body, [a, c], [0.27, 0.285], { out: 0.003, cols: 60, rows: 1 });
    // Luggage doors, fuel flap and side markers.
    for (const x of [0.74, 0.12, -0.5]) { const [p, q] = span(k, x + 0.29, x - 0.29); line(b, DARK, body, [[p, 0.05], [q, 0.05], [q, 0.25], [p, 0.25]], 0.003, 0.001, true); }
    for (const x of [1.0, 0, -0.9, -1.9]) { const [p, q] = span(k, x + 0.03, x - 0.03); patch(b, AMBER, body, [p, q], [0.225, 0.24], { out: 0.004, cols: 3, rows: 1 }); }
    const m = (s: number) => mirrored(s, k);
    const lamps = (a: number, c: number) => (k < 0 ? [a, c] : [10 - c, 10 - a]) as [number, number];
    patch(b, DARK, body, lamps(0.72, 1.62), [0.17, 0.275], { out: 0.004 });
    for (const s of [0.86, 1.14]) { const p = lift(body, m(s), 0.222, 0.004); const o = lift(body, m(s), 0.222, 0.1).sub(p); roundLamp(b, [p.x, p.y, p.z], [o.x, o.y, o.z], 0.05); }
    patch(b, AMBER, body, lamps(1.4, 1.58), [0.19, 0.255], { out: 0.007 });
    patch(b, TAIL, body, lamps(3.75, 4.12), [0.2, 0.36], { out: 0.007 });
    patch(b, AMBER, body, lamps(3.75, 4.12), [0.375, 0.41], { out: 0.007 });
    // Mirrors hang forward on arms from the roof edge.
    tube(b, TRIM, bend([[2.0, 1.72, k * 0.68], [2.2, 1.72, k * 0.82], [2.27, 1.62, k * 0.86], [2.27, 1.5, k * 0.86]], 14), 0.012);
    soft(b, TRIM, [0.06, 0.26, 0.13], [2.27, 1.4, k * 0.86], { round: 0.025 });
    soft(b, CHROME, [0.004, 0.22, 0.1], [2.238, 1.4, k * 0.86], { round: 0.002 });
  }
  patch(b, DARK, body, [-0.95, 0.95], [0.86, 0.95], { out: 0.003 });
  patch(b, ["tail", "#B9741F"], body, [-0.72, 0.72], [0.875, 0.93], { out: 0.006 });
  line(b, DARK, body, [[-1.6, 0.13], [1.6, 0.13]], 0.004, 0);
  for (let i = 0; i < 4; i++) line(b, TRIM, body, [[-0.55, 0.17 + i * 0.03], [0.55, 0.17 + i * 0.03]], 0.006, 0.004);
  for (let i = 0; i < 7; i++) line(b, DARK, body, [[4.45, 0.2 + i * 0.03], [5.55, 0.2 + i * 0.03]], 0.006, 0.002);
  for (const [s, t] of [[0, 0.075], [5, 0.1]] as const) { const p = lift(body, s, t, 0.008); soft(b, ["enamel", "#E6E5DE"], [0.008, 0.075, 0.24], [p.x, p.y, p.z], { round: 0.003 }); }
  for (const z of [0.5, -0.12]) tube(b, TRIM, [0, 0.25, 0.5, 0.75, 1].map(k => lift(body, -(z - 0.5 * k) / 0.6, 0.415 + 0.05 * Math.sin(k * PI), 0.01)), 0.006);
  // Rows of seats, yellow poles and the driver's wheel.
  soft(b, DARK, [4.1, 0.05, 1.4], [0, 0.56, 0], { round: 0.02 });
  for (let i = 0; i < 7; i++) for (const z of [-0.45, 0.45]) if (i < 6 || z < 0) seat(b, ["cloth", "#3E566B"], [-1.7 + i * 0.44, 0.72, z], 0.44, 0.5);
  seat(b, ["cloth", "#33363A"], [1.45, 0.74, -0.42], 0.3, 0.55);
  soft(b, TRIM, [0.22, 0.14, 1.1], [1.93, 0.86, 0], { round: 0.04 });
  tube(b, TRIM, Array.from({ length: 21 }, (_, i) => { const t = (i / 20) * PI * 2; return new THREE.Vector3(1.75 + Math.cos(t) * 0.05, 0.98 + Math.cos(t) * -0.05, -0.42 + Math.sin(t) * 0.13); }), 0.011);
  for (const x of [1.2, 0.3, -0.6]) for (const z of [-0.2, 0.2]) b.pole(["enamel", "#D3A72C"], [x, 0.56, z], [x, 1.84, z], 0.011);
});

/** A small rearing horse, the mark of a jeepney's bonnet. */
function horse(b: Builder, [x, y, z]: readonly [number, number, number], k: number): void {
  const p = (px: number, py: number, pz = 0) => new THREE.Vector3(x + px * k, y + py * k, z + pz * k);
  tube(b, CHROME, [p(-0.1, 0.13), p(-0.04, 0.17), p(0.03, 0.2), p(0.08, 0.24)], (_, t) => k * (0.034 + 0.008 * Math.sin(t * PI)), { cols: 10 });
  tube(b, CHROME, [p(0.06, 0.22), p(0.1, 0.29), p(0.11, 0.35), p(0.14, 0.35), p(0.18, 0.32)], (_, t) => k * (0.032 - 0.014 * t), { cols: 9 });
  for (const s of [-1, 1]) {
    tube(b, CHROME, [p(-0.09, 0.14, s * 0.02), p(-0.07, 0.07, s * 0.022), p(-0.1, 0, s * 0.022)], (_, t) => k * (0.018 - 0.008 * t), { cols: 7 });
    tube(b, CHROME, [p(0.07, 0.22, s * 0.02), p(0.14, 0.18, s * 0.022), p(0.13, 0.12, s * 0.022)], (_, t) => k * (0.015 - 0.006 * t), { cols: 7 });
  }
  tube(b, CHROME, [p(-0.11, 0.15), p(-0.17, 0.15), p(-0.2, 0.07)], (_, t) => k * (0.012 + 0.006 * Math.sin(t * PI)), { cols: 7 });
  tube(b, CHROME, [p(0.03, 0.24), p(0.07, 0.33), p(0.1, 0.38)], k * 0.012, { cols: 6 });
}

/** In the units of the `jeepney` prop: bonnet to +x, tailboard at -2, drawn larger by its `renderScale`. */
export const buildJeepney = (color: string): House => buildParts(`jeepney|${color}`, 33, b => {
  const paint: Mat = ["carpaint", color];
  const steel: Mat = ["steel", "#9FA5A8"];
  const [gold, blue, white]: [Mat, Mat, Mat] = [["carpaint", "#D9A21F"], ["carpaint", "#24489A"], ["carpaint", "#E9E6DC"]];
  const [R, WX] = [0.36, [-1.35, 1.66]] as const;
  // The long open cabin: a low steel side, posts, and a roof carried past the windscreen.
  const [LOW, RAIL, ROOF] = [0.44, 1.3, 2.1];
  const foot = archway(LOW, [WX[0]], R, 0.43);
  const side: Skin = (s, t) => {
    const [x, z] = loop(s, { front: 1.02, back: -1.98, half: 0.84, round: 0.07 });
    return new THREE.Vector3(x, Math.max(foot(x), LOW + (RAIL - LOW) * t), z * (1 - 0.03 * (1 - t)));
  };
  const at = (x: number) => sideAt(side, x, 0.9);
  for (const [a, c] of [[0, 4.42], [5.58, 10]] as const) patch(b, steel, side, [a, c], [0, 1], { cols: 160, rows: 14 });
  for (const k of [-1, 1] as const) {
    const m = (s: number) => mirrored(s, k);
    const span = (x1: number, x0: number) => (k < 0 ? [at(x1), at(x0)] : [10 - at(x0), 10 - at(x1)]) as [number, number];
    const whole = span(0.97, -1.93);
    patch(b, paint, side, whole, [0.6, 0.98], { out: 0.004, cols: 80, rows: 3 });
    // Ribs pressed in the bare steel below, clear of the wheel.
    for (let i = 0; i < 4; i++) line(b, steel, side, [[m(at(0.9)), 0.1 + i * 0.1], [m(at(-0.84)), 0.1 + i * 0.1]], 0.012, -0.002);
    patch(b, gold, side, whole, [0.56, 0.6], { out: 0.007, cols: 80, rows: 1 });
    patch(b, blue, side, whole, [0.72, 0.86], { out: 0.008, cols: 80, rows: 1 });
    // Painted diamonds and discs along the band, each edged in white.
    for (let i = 0; i < 9; i++) {
      const p = lift(side, m(at(0.8 - i * 0.32)), 0.79, 0.011);
      const to = facing([p.x, p.y, p.z], [0, 0, k]);
      const [r, seg] = i % 2 ? [0.055, 24] : [0.075, 4];
      turned(b, white, [[r, 0], [r, 0.003], [r * 0.74, 0.003]], [0, 0, 0], seg, to);
      turned(b, i % 2 ? gold : paint, [[r * 0.74, 0.002], [r * 0.4, 0.005]], [0, 0, 0], seg, to);
      turned(b, i % 2 ? blue : gold, [[r * 0.4, 0.004], [0, 0.008]], [0, 0, 0], seg, to);
    }
    for (const t of [0.54, 0.705, 0.875, 1]) line(b, CHROME, side, [[whole[0], t], [whole[1], t]], t === 1 ? 0.022 : 0.009, 0.008);
    line(b, CHROME, side, Array.from({ length: 41 }, (_, i) => [m(at(WX[0] + 0.5 - i * 0.025)), 0] as const), 0.014, 0.004);
    // Posts, a rail to hold and the rolled-up rain cover above each opening.
    for (const x of [0.95, 0.38, -0.2, -0.78, -1.36, -1.92]) soft(b, CHROME, [0.05, ROOF - RAIL + 0.04, 0.045], [x, (ROOF + RAIL) / 2, k * 0.815], { round: 0.015 });
    b.pole(CHROME, [0.95, 1.52, k * 0.85], [-1.92, 1.52, k * 0.85], 0.014);
    b.pole(["cloth", "#C9C2A8"], [0.9, 2.02, k * 0.86], [-1.88, 2.02, k * 0.86], 0.045);
    // A bench along each side, and a hand rail under the roof.
    soft(b, ["cloth", "#7E2B25"], [2.5, 0.12, 0.36], [-0.7, 1.06, k * 0.6], { round: 0.045, puff: 0.02 });
    soft(b, ["cloth", "#7E2B25"], [2.5, 0.26, 0.07], [-0.7, 1.24, k * 0.76], { round: 0.03 });
    b.pole(CHROME, [0.8, 2.0, k * 0.3], [-1.9, 2.0, k * 0.3], 0.013);
    b.pole(CHROME, [-2.0, 0.62, k * 0.42], [-2.0, 2.08, k * 0.42], 0.018);
    roundLamp(b, [-2.0, 0.78, k * 0.66], [-1, 0, 0], 0.07, TAIL);
    roundLamp(b, [-2.0, 0.98, k * 0.66], [-1, 0, 0], 0.045, AMBER);
    soft(b, RUBBER, [0.02, 0.34, 0.3], [-1.86, 0.34, k * 0.66], { round: 0.006 });
  }
  soft(b, DARK, [2.96, 0.08, 1.56], [-0.48, 0.68, 0], { round: 0.02 });
  soft(b, DARK, [4.2, 0.12, 0.7], [0.15, 0.42, 0], { round: 0.03 });
  soft(b, ["steel", "#9EA3A6"], [0.26, 0.035, 0.9], [-2.1, 0.44, 0], { round: 0.01 });
  const roof: Skin = (s, t) => {
    const [x, z] = loop(s, { front: 1.28, back: -2.04, half: 0.88, round: 0.12, bow: 0.1 });
    return new THREE.Vector3(x * (1 - 0.02 * t), ROOF + 0.13 * t, z * (1 - 0.05 * t * t));
  };
  patch(b, steel, roof, [0, 10], [0, 1], { cols: 140, rows: 4 });
  deck(b, steel, roof, () => 0.05);
  b.on(["enamel", "#D8D2C0"]).quad([[-2.0, -0.84], [1.24, -0.84], [1.24, 0.84], [-2.0, 0.84]].map(([x, z]) => new THREE.Vector3(x!, ROOF + 0.01, z!)), [[0, 0], [3, 0], [3, 1.6], [0, 1.6]]);
  line(b, paint, roof, [[0, 0.5], [2.5, 0.5], [5, 0.5], [7.5, 0.5], [10, 0.5]], 0.028, 0.004);
  // Roof rack.
  for (const y of [2.33, 2.42]) tube(b, CHROME, Array.from({ length: 81 }, (_, i) => { const [x, z] = loop(i / 8, { front: 0.75, back: -1.9, half: 0.68, round: 0.14 }); return new THREE.Vector3(x, y, z); }), 0.014);
  for (let i = 0; i < 8; i++) { const x = 0.65 - i * 0.35; b.pole(CHROME, [x, 2.33, -0.67], [x, 2.33, 0.67], 0.01); for (const k of [-1, 1]) b.pole(CHROME, [x, 2.22, k * 0.68], [x, 2.42, k * 0.68], 0.01); }

  // Windscreen: two panes in a leaning frame, with the route board above.
  const lean = new THREE.Matrix4().makeTranslation(1.05, 1.36, 0).multiply(new THREE.Matrix4().makeRotationZ(0.1));
  for (const k of [-1, 1]) {
    b.box(["tint", "#1A2226"], [0.008, 0.6, 0.72], [0, 0.32, k * 0.385], undefined, lean, 1);
    soft(b, CHROME, [0.05, 0.7, 0.05], [0, 0.33, k * 0.77], { round: 0.015, base: lean });
    tube(b, TRIM, [new THREE.Vector3(0.03, 0.06, k * 0.2), new THREE.Vector3(0.03, 0.3, k * 0.42)].map(p => p.applyMatrix4(lean)), 0.007);
    tube(b, CHROME, bend([[1.12, 1.5, k * 0.8], [1.22, 1.56, k * 0.96], [1.2, 1.66, k * 1.0]], 10), 0.012);
    turned(b, CHROME, [[0, -0.02], [0.075, -0.012], [0.082, 0.006], [0.074, 0.012], [0, 0.012]], [0, 0, 0], 26, facing([1.19, 1.72, k * 1.0], [-1, 0, 0]));
  }
  for (const [y, h] of [[0.0, 0.05], [0.65, 0.05]] as const) soft(b, CHROME, [0.055, h, 1.56], [0, y, 0], { round: 0.015, base: lean });
  soft(b, CHROME, [0.045, 0.62, 0.04], [0, 0.32, 0], { round: 0.012, base: lean });
  soft(b, gold, [0.05, 0.17, 1.3], [1.3, 2.18, 0], { round: 0.015 });
  soft(b, ["enamel", "#8E1D1B"], [0.054, 0.11, 1.2], [1.302, 2.18, 0], { round: 0.01 });
  seat(b, ["cloth", "#7E2B25"], [0.55, 1.02, -0.4], 0.44, 0.62);
  seat(b, ["cloth", "#7E2B25"], [0.55, 1.02, 0.4], 0.44, 0.62);
  tube(b, TRIM, Array.from({ length: 25 }, (_, i) => { const t = (i / 24) * PI * 2; return new THREE.Vector3(0.84 + Math.sin(t) * 0.07, 1.36 + Math.sin(t) * 0.13, -0.4 + Math.cos(t) * 0.16); }), 0.013);
  soft(b, paint, [0.2, 0.3, 1.5], [0.98, 1.2, 0], { round: 0.06 });

  // Bonnet, with louvres in its sides, over flat wings.
  const bonnet: Skin = (s, t) => {
    const [x, z] = loop(s, { front: 2.36, back: 0.95, half: 0.56, round: 0.06 });
    const k = (x - 0.95) / 1.41;
    return new THREE.Vector3(x, 0.66 + (0.68 - 0.09 * k) * t, z * (1.06 - 0.16 * k) * (1 - 0.12 * Math.max(0, (t - 0.75) / 0.25) ** 2));
  };
  patch(b, paint, bonnet, [0, 10], [0, 1], { cols: 120, rows: 16 });
  deck(b, paint, bonnet, () => 0.05);
  for (const k of [-1, 1] as const) {
    const m = (s: number) => mirrored(s, k);
    for (let i = 0; i < 9; i++) { const s = m(sideAt(bonnet, 1.95 - i * 0.075, 0.5)); line(b, DARK, bonnet, [[s, 0.42], [s, 0.68]], 0.009, 0.001); }
    line(b, gold, bonnet, [[m(1.1), 0.78], [m(3.0), 0.78]], 0.016, 0.004);
    line(b, CHROME, bonnet, [[m(1.1), 0.84], [m(3.0), 0.84]], 0.008, 0.006);
    // A flat wing curving down before and behind the wheel, edged in chrome.
    const wing = bend([[0.98, 0.5, 0], [1.1, 0.72, 0], [1.32, 0.86, 0], [1.66, 0.9, 0], [2.0, 0.88, 0], [2.24, 0.78, 0], [2.36, 0.64, 0]], 36);
    for (const [y, turn] of [[0, 1], [-0.022, -1]] as const) sheet(b, paint, 6, 36, (i, j) => { const p = wing[turn * k > 0 ? 36 - j : j]!; return new THREE.Vector3(p.x, p.y + y - 0.03 * (i / 6) ** 2, k * (0.46 + 0.42 * (i / 6))); }, (i, j) => [i * 0.07, j * 0.05], 1);
    tube(b, CHROME, wing.map(p => new THREE.Vector3(p.x, p.y - 0.04, k * 0.88)), 0.015);
    for (let i = 0; i < 3; i++) roundLamp(b, [2.12 - i * 0.26, 0.93 + i * 0.012, k * 0.76], [0.4, 1, 0], 0.028, i % 2 ? TAIL : AMBER);
    roundLamp(b, [2.38, 1.0, k * 0.62], [1, 0, 0], 0.115);
    roundLamp(b, [2.4, 0.74, k * 0.72], [1, 0, 0], 0.055, AMBER);
    tube(b, CHROME, bend([[2.0, 1.3, k * 0.3], [2.2, 1.33, k * 0.3], [2.42, 1.33, k * 0.3]], 12), (_, t) => 0.012 + 0.04 * t ** 5, { cols: 14 });
    for (const x of WX) { if (x < 0) lining(b, x, R, 0.44, k * 0.42, k * 0.8); wheel(b, [x, R, k * 0.72], R, 0.23, k, { spokes: 0 }); }
  }
  // Grille of upright bars between the lamps, a heavy bumper, and horses on the bonnet.
  soft(b, CHROME, [0.05, 0.62, 0.98], [2.38, 0.98, 0], { round: 0.03 });
  soft(b, DARK, [0.05, 0.5, 0.84], [2.386, 0.98, 0], { round: 0.02 });
  for (let i = 0; i < 9; i++) soft(b, CHROME, [0.03, 0.5, 0.035], [2.412, 0.98, -0.36 + i * 0.09], { round: 0.012 });
  soft(b, CHROME, [0.09, 0.2, 1.82], [2.5, 0.5, 0], { round: 0.035 });
  for (const z of [-0.5, 0.5]) soft(b, CHROME, [0.09, 0.36, 0.08], [2.55, 0.56, z], { round: 0.03 });
  soft(b, ["enamel", "#E0C24A"], [0.012, 0.13, 0.4], [2.552, 0.5, 0], { round: 0.004 });
  horse(b, [2.16, 1.29, 0], 1.0);
  for (const z of [-0.26, 0.26]) horse(b, [1.72, 1.35, z], 0.8);
  // Tall whip aerials at the front corners.
  for (const k of [-1, 1]) tube(b, CHROME, bend([[2.45, 0.6, k * 0.86], [2.44, 1.5, k * 0.88], [2.36, 2.2, k * 0.9]], 14), (_, t) => 0.008 - 0.005 * t, { cols: 6 });
});

/** A spring round a rod. */
const spring = (b: Builder, m: Mat, from: THREE.Vector3, to: THREE.Vector3, r: number, turns: number) => {
  const way = to.clone().sub(from);
  const side = new THREE.Vector3(0, 0, 1);
  const over = new THREE.Vector3().crossVectors(way, side).normalize();
  tube(b, m, Array.from({ length: turns * 10 + 1 }, (_, i) => { const t = i / (turns * 10); const a = t * turns * PI * 2; return from.clone().addScaledVector(way, t).addScaledVector(side, Math.cos(a) * r).addScaledVector(over, Math.sin(a) * r); }), 0.0065, { cols: 5 });
};
/** A bar whose section is an oval, `tall` by `wide`, for tanks and seats. */
const pod = (b: Builder, m: Mat, path: THREE.Vector3[], tall: (t: number) => number, wide: (t: number) => number, square = 2.4) =>
  tube(b, m, path, (round, t) => {
    // The frame's first axis is z for a bar along x.
    const a = round * PI * 2;
    const [c, d] = [Math.abs(Math.cos(a)) / wide(t), Math.abs(Math.sin(a)) / tall(t)];
    return (c ** square + d ** square) ** (-1 / square);
  }, { cols: 32 });

export const buildMotorcycle = (color: string): House => buildParts(`motorcycle|${color}`, 34, b => {
  const paint: Mat = ["carpaint", color];
  const alloy: Mat = ["steel", "#A9ADB0"];
  const frame: Mat = ["enamel", "#1B1C1E"];
  const p = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
  const [R, BACK, FRONT] = [0.42, -0.82, 0.84];
  for (const [x, w, disc] of [[FRONT, 0.058, 0.16], [BACK, 0.075, 0.12]] as const) {
    const to = new THREE.Matrix4().makeTranslation(x, R, 0).multiply(new THREE.Matrix4().makeRotationX(PI / 2));
    turned(b, RUBBER, [[0.325, -w * 0.6], [0.35, -w * 0.95], [0.385, -w], [0.41, -w * 0.72], [0.42, -w * 0.3], [0.414, -w * 0.26], [0.414, -w * 0.16], [0.4205, -w * 0.12], [0.4205, w * 0.12], [0.414, w * 0.16], [0.414, w * 0.26], [0.42, w * 0.3], [0.41, w * 0.72], [0.385, w], [0.35, w * 0.95], [0.325, w * 0.6]], [0, 0, 0], 64, to);
    turned(b, CHROME, [[0.3, -w * 0.5], [0.33, -w * 0.75], [0.335, -w * 0.6], [0.305, -w * 0.3], [0.305, w * 0.3], [0.335, w * 0.6], [0.33, w * 0.75], [0.3, w * 0.5], [0.292, 0], [0.3, -w * 0.5]], [0, 0, 0], 56, to);
    turned(b, alloy, [[0, -0.075], [0.03, -0.075], [0.055, -0.06], [0.055, -0.048], [0.03, -0.04], [0.03, 0.04], [0.055, 0.048], [0.055, 0.06], [0.03, 0.075], [0, 0.075]], [0, 0, 0], 28, to);
    for (let i = 0; i < 36; i++) {
      const [a, k] = [(i / 36) * PI * 2, i % 2 ? 1 : -1];
      const c = a + (i % 4 < 2 ? 0.55 : -0.55);
      b.pole(CHROME, [x + Math.cos(c) * 0.052, R + Math.sin(c) * 0.052, k * 0.054], [x + Math.cos(a) * 0.3, R + Math.sin(a) * 0.3, k * 0.006], 0.0032);
    }
    turned(b, ["steel", "#7D8285"], [[disc, 0.07], [disc, 0.077], [disc * 0.68, 0.077], [disc * 0.68, 0.07]], [0, 0, 0], 40, to);
    turned(b, frame, [[disc * 0.7, 0.069], [disc * 0.7, 0.073], [0.05, 0.073]], [0, 0, 0], 32, to);
  }
  // Fork, yokes, brake and front mudguard.
  for (const k of [-1, 1]) {
    b.pole(CHROME, [0.5, 1.16, k * 0.1], [0.71, 0.7, k * 0.1], 0.021);
    b.pole(alloy, [0.665, 0.8, k * 0.1], [FRONT, R, k * 0.1], 0.029, 0.9);
    b.pole(frame, [0.68, 0.768, k * 0.1], [0.655, 0.822, k * 0.1], 0.033);
  }
  for (const [x, y] of [[0.508, 1.14], [0.585, 0.975]] as const) soft(b, frame, [0.09, 0.035, 0.28], [x, y, 0], { round: 0.014, turn: [0, 0, 0.43] });
  soft(b, frame, [0.1, 0.07, 0.05], [FRONT - 0.14, R + 0.1, 0.075], { round: 0.02, turn: [0, 0, 0.6] });
  const guard = (x: number, from: number, to: number, r: number, wide: number) => {
    for (const face of [1, -1]) sheet(b, paint, 10, 28, (i, j) => {
      const a = from + ((to - from) * j) / 28;
      const u = (i / 5 - 1) * face;
      const k = r + 0.02 * Math.sqrt(Math.max(0, 1 - u * u * 0.96)) * 1.6 + face * 0.003;
      return p(x + Math.cos(a) * k, R + Math.sin(a) * k, u * wide);
    }, (i, j) => [i * 0.02, j * 0.03], 1);
  };
  guard(FRONT, 0.72, 2.45, 0.445, 0.07);
  guard(BACK, 1.15, 2.72, 0.455, 0.09);
  // Bars, grips, levers, clocks and mirrors.
  tube(b, CHROME, bend([[0.33, 1.27, -0.38], [0.41, 1.27, -0.26], [0.5, 1.2, -0.1], [0.5, 1.2, 0.1], [0.41, 1.27, 0.26], [0.33, 1.27, 0.38]], 36), 0.0125);
  for (const k of [-1, 1]) {
    tube(b, RUBBER, [p(0.375, 1.27, k * 0.3), p(0.33, 1.27, k * 0.39)], 0.02, { cols: 12 });
    tube(b, alloy, bend([[0.43, 1.265, k * 0.25], [0.445, 1.262, k * 0.3], [0.4, 1.255, k * 0.39]], 10), 0.006);
    tube(b, CHROME, bend([[0.42, 1.28, k * 0.25], [0.44, 1.36, k * 0.29], [0.4, 1.4, k * 0.33]], 10), 0.006);
    turned(b, CHROME, [[0, -0.018], [0.045, -0.012], [0.052, 0.004], [0.047, 0.008], [0, 0.008]], [0, 0, 0], 24, facing([0.385, 1.42, k * 0.345], [-1, 0.05, 0]));
    turned(b, CHROME, [[0, -0.03], [0.03, -0.028], [0.036, 0.0], [0.034, 0.02], [0.03, 0.022]], [0, 0, 0], 22, facing([0.545, 1.225, k * 0.05], [-0.6, 1, 0]));
    turned(b, ["enamel", "#E9E6DC"], [[0.03, 0.019], [0, 0.019]], [0, 0, 0], 20, facing([0.545, 1.225, k * 0.05], [-0.6, 1, 0]));
    roundLamp(b, [0.63, 1.0, k * 0.17], [1, 0, 0], 0.03, AMBER);
    b.pole(CHROME, [0.6, 1.0, k * 0.1], [0.62, 1.0, k * 0.16], 0.007);
    roundLamp(b, [-0.98, 0.93, k * 0.13], [-1, 0, 0], 0.028, AMBER);
    b.pole(CHROME, [-0.94, 0.94, k * 0.05], [-0.96, 0.93, k * 0.12], 0.007);
  }
  turned(b, CHROME, [[0, -0.12], [0.05, -0.115], [0.09, -0.07], [0.105, 0], [0.108, 0.018], [0.1, 0.026]], [0, 0, 0], 36, facing([0.7, 1.08, 0], [1, 0, 0]));
  turned(b, LAMP, [[0.1, 0.02], [0.06, 0.036], [0, 0.042]], [0, 0, 0], 32, facing([0.7, 1.08, 0], [1, 0, 0]));

  // Tank and seat.
  const lineOf = (points: [number, number][], n: number) => bend(points.map(([x, y]) => [x, y, 0] as const), n);
  pod(b, paint, lineOf([[-0.03, 0.93], [0.1, 0.965], [0.3, 1.0], [0.46, 1.0], [0.52, 0.99]], 30), t => 0.012 + 0.118 * Math.sin(PI * Math.min(1, 0.06 + t * 0.95)) ** 0.42, t => 0.012 + 0.155 * Math.sin(PI * (0.12 + 0.86 * t ** 1.15)) ** 0.6);
  for (const k of [-1, 1]) pod(b, TRIM, bend([[0.03, 0.95, k * 0.112], [0.1, 0.957, k * 0.134], [0.2, 0.968, k * 0.142]], 18), t => 0.004 + 0.05 * Math.sin(PI * t) ** 0.5, () => 0.014);
  turned(b, CHROME, [[0.042, 0], [0.045, 0.012], [0.038, 0.022], [0, 0.024]], [0, 0, 0], 26, facing([0.3, 1.112, 0], [0.05, 1, 0]));
  const hide: Mat = ["cloth", "#26221F"];
  pod(b, hide, lineOf([[0.0, 0.94], [-0.16, 0.935], [-0.36, 0.95], [-0.56, 0.985], [-0.76, 1.0], [-0.82, 0.99]], 30), t => 0.01 + 0.055 * Math.sin(PI * Math.min(0.97, 0.05 + t * 0.95)) ** 0.35, t => 0.02 + 0.11 * Math.sin(PI * (0.08 + 0.88 * t)) ** 0.35, 3);
  for (const x of [-0.42, -0.5, -0.58, -0.66]) tube(b, ["cloth", "#15130F"], Array.from({ length: 13 }, (_, i) => { const u = i / 6 - 1; return p(x, 1.018 + (-0.42 - x) * 0.09 - 0.018 * u * u, u * 0.1); }), 0.004, { cols: 5 });
  tube(b, CHROME, bend([[-0.5, 0.91, -0.13], [-0.84, 0.95, -0.12], [-0.95, 1.0, 0], [-0.84, 0.95, 0.12], [-0.5, 0.91, 0.13]], 36), 0.01);
  roundLamp(b, [-1.0, 0.86, 0], [-1, 0.15, 0], 0.052, TAIL);
  soft(b, frame, [0.1, 0.05, 0.08], [-0.94, 0.87, 0], { round: 0.02 });
  soft(b, ["enamel", "#E6E5DE"], [0.006, 0.12, 0.18], [-1.03, 0.73, 0], { round: 0.003, turn: [0, 0, 0.18] });

  // Frame, engine, gearbox and pipes.
  for (const k of [-1, 1]) {
    tube(b, frame, bend([[0.5, 1.02, k * 0.02], [0.42, 0.72, k * 0.08], [0.34, 0.4, k * 0.12], [0.1, 0.34, k * 0.12], [-0.22, 0.38, k * 0.12], [-0.34, 0.6, k * 0.11], [-0.36, 0.86, k * 0.1]], 40), 0.0165);
    tube(b, frame, [p(-0.02, 0.9, k * 0.06), p(-0.5, 0.88, k * 0.1), p(-0.86, 0.9, k * 0.09)], 0.014);
    tube(b, frame, [p(-0.3, 0.43, k * 0.11), p(BACK, R, k * 0.105)], 0.021);
    b.pole(alloy, [-0.7, 0.86, k * 0.125], [-0.735, 0.66, k * 0.125], 0.016);
    b.pole(CHROME, [-0.72, 0.72, k * 0.125], [-0.765, 0.46, k * 0.125], 0.011);
    spring(b, CHROME, p(-0.712, 0.8, k * 0.125), p(-0.757, 0.51, k * 0.125), 0.027, 8);
    b.pole(RUBBER, [-0.08, 0.37, k * 0.16], [-0.08, 0.37, k * 0.28], 0.016);
    b.pole(RUBBER, [-0.46, 0.48, k * 0.13], [-0.46, 0.48, k * 0.24], 0.014);
    // Side covers and the airbox behind them.
    pod(b, paint, bend([[-0.05, 0.725, k * 0.1], [-0.17, 0.735, k * 0.112], [-0.31, 0.755, k * 0.102]], 24), t => 0.004 + 0.085 * Math.sin(PI * t) ** 0.55, () => 0.016);
  }
  tube(b, frame, [p(0.5, 1.03), p(0.2, 0.9), p(-0.05, 0.88)], 0.024);
  soft(b, TRIM, [0.3, 0.22, 0.17], [-0.17, 0.74, 0], { round: 0.03 });
  soft(b, alloy, [0.46, 0.24, 0.2], [0.02, 0.47, 0], { round: 0.07 });
  for (const k of [-1, 1]) {
    turned(b, alloy, [[0.115, 0], [0.118, 0.03], [0.1, 0.05], [0.04, 0.056], [0, 0.056]], [0, 0, 0], 36, facing([0.1, 0.46, k * 0.095], [0, 0, k]));
    turned(b, alloy, [[0.075, 0], [0.078, 0.028], [0.06, 0.042], [0, 0.044]], [0, 0, 0], 30, facing([-0.12, 0.47, k * 0.095], [0, 0, k]));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; turned(b, CHROME, [[0.008, 0], [0.008, 0.008], [0, 0.009]], [0, 0, 0], 6, facing([0.1 + Math.cos(a) * 0.105, 0.46 + Math.sin(a) * 0.105, k * 0.122], [0, 0, k])); }
  }
  const lean = new THREE.Matrix4().makeTranslation(0.13, 0.56, 0).multiply(new THREE.Matrix4().makeRotationZ(-0.2));
  soft(b, ["steel", "#63686B"], [0.15, 0.28, 0.15], [0, 0.14, 0], { round: 0.03, base: lean });
  for (let i = 0; i < 10; i++) soft(b, alloy, [0.215 - (i > 7 ? 0.02 : 0), 0.0075, 0.215], [0, 0.025 + i * 0.024, 0], { round: 0.003, base: lean });
  soft(b, alloy, [0.19, 0.055, 0.17], [0, 0.29, 0], { round: 0.02, base: lean });
  // One exhaust, sweeping down from the head and back along the right side.
  tube(b, CHROME, bend([[0.24, 0.74, 0.03], [0.36, 0.7, 0.07], [0.4, 0.52, 0.11], [0.32, 0.36, 0.15], [0.05, 0.31, 0.18], [-0.3, 0.33, 0.19]], 44), 0.021, { cols: 14 });
  tube(b, CHROME, [p(-0.28, 0.33, 0.19), p(-0.36, 0.335, 0.192), p(-0.5, 0.35, 0.196), p(-0.95, 0.4, 0.205), p(-1.04, 0.41, 0.207)], (_, t) => (t < 0.1 ? 0.023 : t > 0.98 ? 0.03 : 0.047), { cols: 20 });
  soft(b, TRIM, [0.07, 0.07, 0.1], [-0.13, 0.75, 0.0], { round: 0.02 });
  // Chain run on the left, side stand.
  for (const y of [0.05, -0.05]) tube(b, ["steel", "#4A4642"], [p(-0.13, 0.46 + y * 0.8, -0.13), p(BACK, R + y * 1.3, -0.1)], 0.009, { cols: 5 });
  turned(b, ["steel", "#5E6366"], [[0.07, -0.006], [0.074, 0], [0.07, 0.006], [0.04, 0.006]], [0, 0, 0], 32, facing([BACK, R, -0.1], [0, 0, 1]));
  tube(b, frame, [p(-0.12, 0.36, -0.13), p(-0.2, 0.0, -0.27)], 0.012);
});
