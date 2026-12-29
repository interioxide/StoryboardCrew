/** A realistic high-speed train car at the size of the `train` prop, and the track it runs on. Pure; the nose points to +x. */
import * as THREE from "three";
import { CHROME, curve, DARK, facing, glazed, hull, LAMP, lift, line, patch, RUBBER, seat, TAIL, TRIM } from "./realisticBody.ts";
import { buildParts } from "./realisticFurniture.ts";
import { type House, type Mat, type V, v } from "./realisticHouse.ts";
import { bend, sheet, soft, tube, turned } from "./realisticShapes.ts";

const PI = Math.PI;
const STEEL: Mat = ["steel", "#8C9195"];
const CAST: Mat = ["iron", "#3B3D3F"];
/** From the middle of the track to the middle of a rail, and how high the top of the rails stands. */
export const GAUGE = 0.43;
export const RAIL_TOP = 0.085;

export const buildTrain = (color: string): House => buildParts(`train|${color}`, 51, b => {
  const [paint, blue, roofing]: [Mat, Mat, Mat] = [["carpaint", color], ["carpaint", "#1D4486"], ["enamel", "#8E9498"]];
  const top = curve([[-3.2, 1.62], [1.6, 1.62], [1.9, 1.6], [2.3, 1.46], [2.7, 1.16], [3.05, 0.83], [3.28, 0.6], [3.35, 0.437]]);
  const low = curve([[-3.2, 0.32], [2.2, 0.32], [2.7, 0.25], [3.1, 0.23], [3.3, 0.29], [3.35, 0.433]]);
  const wide = curve([[-3.2, 0.61], [1.7, 0.61], [2.3, 0.585], [2.8, 0.49], [3.1, 0.35], [3.28, 0.17], [3.35, 0.002]]);
  const { skin, at } = hull(3.35, -3.2, x => [(top(x) + low(x)) / 2, (top(x) - low(x)) / 2, wide(x)], 4);
  const both = (a: number, c: number) => [[a, c], [PI - c, PI - a]] as [number, number][];
  const panes = [
    ...Array.from({ length: 7 }, (_, i) => 1.02 - i * 0.53).flatMap(x => both(0.06, 0.52).map(s => ({ s, t: [at(x + 0.21), at(x - 0.21)] as const, lit: true }))),
    // Door windows, the driver's side windows and the windscreen.
    ...both(0.08, 0.5).map(s => ({ s, t: [at(-2.8), at(-2.96)] as const, lit: true })), ...both(0.08, 0.5).map(s => ({ s, t: [at(1.6), at(1.44)] as const, lit: true })),
    ...both(0.2, 0.55).map(s => ({ s, t: [at(2.24), at(1.96)] as const })),
    { s: [0.98, PI - 0.98] as const, t: [at(2.76), at(2.2)] as const },
  ];
  glazed(b, paint, skin, panes, { from: -PI / 2, to: 1.5 * PI, dense: 22, tall: 90, deep: 0.008 });
  patch(b, roofing, skin, [1.02, PI - 1.02], [at(1.55), 1], { out: 0.003, cols: 24, rows: 30 });
  for (const k of [0, 1]) {
    const m = (a: number) => (k ? PI - a : a);
    const strip = (mat: Mat, a: number, c: number, x1: number, x0: number, out: number) => patch(b, mat, skin, k ? [m(c), m(a)] : [a, c], [at(x1), at(x0)], { out, cols: 4, rows: 60 });
    strip(blue, -0.34, -0.12, 3.16, -3.19, 0.003);
    strip(["carpaint", "#C9A24A"], -0.385, -0.36, 3.12, -3.19, 0.003);
    for (const x of [1.52, -2.88]) {
      line(b, DARK, skin, [[m(-0.72), at(x + 0.17)], [m(0.68), at(x + 0.17)], [m(0.68), at(x - 0.17)], [m(-0.72), at(x - 0.17)]], 0.006, -0.001, true);
      const p = lift(skin, m(-0.05), at(x - 0.12), 0.01);
      soft(b, CHROME, [0.014, 0.13, 0.014], [p.x, p.y, p.z], { round: 0.006 });
      soft(b, STEEL, [0.32, 0.02, 0.09], [x, 0.35, (k ? -1 : 1) * 0.6], { round: 0.008 });
    }
    // Swept lamps low on the nose.
    const [lo, hi] = k ? [m(0.42), m(0.06)] : [0.06, 0.42];
    patch(b, DARK, skin, [lo, hi], [at(3.17), at(2.84)], { out: 0.003, cols: 10, rows: 14 });
    for (const [x, r] of [[3.08, 0.042], [2.95, 0.05]] as const) { const p = lift(skin, m(0.24), at(x), 0.004); const out = lift(skin, m(0.24), at(x), 0.1).sub(p); turned(b, LAMP, [[r, 0], [r * 0.7, 0.008], [0, 0.012]], [0, 0, 0], 24, facing([p.x, p.y, p.z], [out.x, out.y, out.z])); }
    const back = facing([-3.215, 0.5, (k ? -1 : 1) * 0.42], [-1, 0, 0]);
    turned(b, TAIL, [[0.05, 0], [0.036, 0.014], [0, 0.02]], [0, 0, 0], 24, back);
  }
  line(b, DARK, skin, Array.from({ length: 33 }, (_, i) => [-PI / 2 + (i / 32) * 2 * PI, at(3.22)] as const), 0.004, -0.001);
  for (const z of [0.2, -0.12]) tube(b, TRIM, [0, 0.25, 0.5, 0.75, 1].map(n => lift(skin, 1.62 - z * 1.5 + n * 0.32, at(2.7 - 0.3 * n), 0.012)), 0.008, { cols: 6 });

  // The rear end: a flat wall with a rubber gangway, a coupler and hoses.
  const rim = Array.from({ length: 65 }, (_, i) => skin((i / 64) * 2 * PI, 1));
  sheet(b, paint, 64, 1, (i, j) => (j ? v([-3.2, 0.97, 0]) : rim[i]!.clone()), (i, j) => [i * 0.05, j * 0.5], 0.95);
  soft(b, RUBBER, [0.12, 1.08, 0.62], [-3.25, 0.9, 0], { round: 0.05 });
  for (let i = 0; i < 3; i++) soft(b, RUBBER, [0.02, 1.13, 0.67], [-3.22 - i * 0.04, 0.9, 0], { round: 0.009 });
  soft(b, ["enamel", "#5A6066"], [0.02, 0.92, 0.46], [-3.31, 0.88, 0], { round: 0.008 });
  soft(b, CAST, [0.26, 0.09, 0.11], [-3.3, 0.26, 0], { round: 0.025 });
  for (const z of [-0.16, 0.16]) tube(b, RUBBER, bend([[-3.2, 0.32, z], [-3.32, 0.2, z], [-3.4, 0.28, z * 0.8]], 10), 0.013, { cols: 7 });

  // Inside: floor, rows of seats, luggage racks and a lit ceiling.
  soft(b, ["cloth", "#55585C"], [5.0, 0.05, 1.1], [-0.7, 0.55, 0], { round: 0.02 });
  soft(b, ["enamel", "#D7D8D4"], [4.9, 0.03, 0.95], [-0.7, 1.5, 0], { round: 0.01 });
  for (const z of [-0.2, 0.2]) soft(b, ["cabin", "#E9E6DC"], [4.7, 0.016, 0.07], [-0.7, 1.478, z], { round: 0.006 });
  for (let i = 0; i < 9; i++) for (const z of [-0.33, 0.33]) seat(b, ["cloth", "#2F4C74"], [-2.35 + i * 0.42, 0.74, z], 0.38, 0.5);
  soft(b, TRIM, [0.32, 0.2, 0.85], [2.32, 0.88, 0], { round: 0.05 });
  seat(b, ["cloth", "#2B2E32"], [1.9, 0.82, 0], 0.3, 0.55);

  // On the roof: air conditioning, and an arm up to the wire.
  soft(b, roofing, [1.3, 0.09, 0.66], [0.5, 1.65, 0], { round: 0.035 });
  for (let i = 0; i < 9; i++) soft(b, DARK, [0.04, 0.006, 0.44], [0.02 + i * 0.12, 1.697, 0], { round: 0.002 });
  soft(b, roofing, [0.9, 0.08, 0.6], [-2.45, 1.65, 0], { round: 0.035 });
  for (const x of [-1.05, -1.5]) for (const z of [-0.22, 0.22]) turned(b, ["enamel", "#7A3B28"], [[0.03, 1.6], [0.042, 1.63], [0.026, 1.645], [0.042, 1.665], [0.026, 1.68], [0.03, 1.7], [0, 1.7]], [x, 0, z], 14);
  for (const z of [-0.22, 0.22]) b.pole(STEEL, [-0.98, 1.71, z], [-1.57, 1.71, z], 0.014);
  for (const x of [-1.05, -1.5]) b.pole(STEEL, [x, 1.71, -0.24], [x, 1.71, 0.24], 0.014);
  b.pole(STEEL, [-1.05, 1.72, 0], [-1.62, 1.88, 0], 0.017);
  for (const z of [-1, 1]) b.pole(STEEL, [-1.62, 1.88, 0.02 * z], [-1.1, 2.04, 0.2 * z], 0.009);
  for (const x of [-1.07, -1.14]) tube(b, CAST, bend([[x, 1.98, -0.44], [x, 2.05, -0.34], [x, 2.055, 0], [x, 2.05, 0.34], [x, 1.98, 0.44]], 24), 0.012, { cols: 7 });

  // Skirts between the wheels, boxes under the floor.
  for (const k of [-1, 1]) for (const [x, long] of [[0, 1.5], [-2.72, 0.72], [2.45, 0.36]] as const) soft(b, ["enamel", "#3C4247"], [long, 0.2, 0.05], [x, 0.255, 0.555 * k], { round: 0.016 });
  soft(b, DARK, [6.0, 0.1, 0.9], [-0.1, 0.33, 0], { round: 0.02 });
  for (const [x, long] of [[0.38, 0.6], [-0.34, 0.62]] as const) soft(b, CAST, [long, 0.17, 0.8], [x, 0.23, 0], { round: 0.03 });
  // Two four-wheel bogies: flanged wheels, axles, springs, brakes and a frame.
  const R = 0.17;
  for (const mid of [-1.55, 1.45]) {
    for (const k of [-1, 1] as const) {
      for (const dx of [-0.35, 0.35]) {
        const to = facing([mid + dx, R, GAUGE * k], [0, 0, k]);
        turned(b, STEEL, [[R + 0.02, -0.045], [R + 0.018, -0.032], [R, -0.024], [R - 0.002, 0.036], [R - 0.012, 0.04], [R - 0.03, 0.036], [R - 0.045, 0.016], [0.07, 0.022], [0.06, 0.05], [0, 0.05]], [0, 0, 0], 48, to);
        turned(b, CAST, [[R + 0.02, -0.045], [0, -0.045]].reverse() as [number, number][], [0, 0, 0], 32, to);
        soft(b, CAST, [0.14, 0.12, 0.09], [mid + dx, R + 0.005, (GAUGE + 0.1) * k], { round: 0.025 });
        turned(b, STEEL, [[0.04, 0], [0.036, 0.014], [0, 0.016]], [0, 0, 0], 20, facing([mid + dx, R + 0.005, (GAUGE + 0.145) * k], [0, 0, k]));
        for (const e of [-0.05, 0.05]) { const n = 5; tube(b, STEEL, Array.from({ length: n * 9 + 1 }, (_, i) => { const a = (i / 9) * PI * 2; return v([mid + dx + e + Math.cos(a) * 0.022, R + 0.07 + (i / (n * 9)) * 0.07, (GAUGE + 0.1) * k + Math.sin(a) * 0.022]); }), 0.006, { cols: 5 }); }
      }
      soft(b, CAST, [0.98, 0.055, 0.06], [mid, 0.3, (GAUGE + 0.1) * k], { round: 0.018 });
      soft(b, CAST, [0.34, 0.11, 0.07], [mid, 0.25, (GAUGE + 0.1) * k], { round: 0.03 });
      b.pole(["enamel", "#C7A52E"], [mid - 0.24, 0.17, (GAUGE + 0.15) * k], [mid + 0.2, 0.24, (GAUGE + 0.15) * k], 0.012);
    }
    for (const dx of [-0.35, 0.35]) { b.pole(CAST, [mid + dx, R, -GAUGE], [mid + dx, R, GAUGE], 0.03); for (const z of [-0.18, 0.18]) turned(b, STEEL, [[0.11, -0.014], [0.11, 0.014], [0.05, 0.02]], [0, 0, 0], 28, facing([mid + dx, R, z], [0, 0, 1])); }
    soft(b, CAST, [0.2, 0.08, 0.98], [mid, 0.29, 0], { round: 0.025 });
  }
});

/** Half the length of the track a train stands on, in the prop's own units. */
export const TRACK_HALF = 22;
export type TrackLine = { x: number; z: number; turn: number; scale: number };
/** Is a ground point on one of these tracks, or within `margin` of its stones? */
export const onTrack = (tracks: readonly TrackLine[], x: number, z: number, margin = 0): boolean => tracks.some(t => {
  const [dx, dz, c, s] = [x - t.x, z - t.z, Math.cos(t.turn), Math.sin(t.turn)];
  return Math.abs(dx * c - dz * s) < TRACK_HALF * t.scale + margin && Math.abs(dx * s + dz * c) < 1.0 * t.scale + margin;
});

/** Track along x, `half` long each way from the middle: broken stone, concrete sleepers, and two rails with their clips. */
export const buildTrack = (half = TRACK_HALF): House => buildParts(`track|${half}`, 52, b => {
  // A low bank of stone, uneven along its edges.
  const [rows, cols] = [Math.round(half * 8), 12];
  const across = [-0.98, -0.84, -0.7, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.7, 0.84, 0.98];
  const rough = (x: number, z: number) => Math.sin(x * 9.1 + z * 5.3) * Math.sin(x * 4.3 - z * 11.7);
  sheet(b, ["ballast", "#8A857D"], cols, rows, (i, j) => {
    const x = -half + (2 * half * j) / rows;
    const z = across[i]!;
    const edge = Math.max(0, Math.abs(z) - 0.62) / 0.36;
    return v([x, 0.036 * (1 - edge) - 0.012 * edge + (edge > 0 && edge < 1 ? 0.006 : 0.002) * rough(x, z), z * (1 + (edge > 0.9 ? 0.05 * rough(x * 0.7, z) : 0))]);
  }, (i, j) => [across[i]!, (2 * half * j) / rows], 1);
  for (let x = -half + 0.2; x < half - 0.1; x += 0.36) {
    b.box(["plaster", "#A29E96"], [0.15, 0.05, 1.3], [x, 0.022, 0], undefined, undefined, 0.9 + 0.16 * Math.abs(rough(x, 1)));
    if (Math.abs(x) < 9) for (const k of [-1, 1]) for (const e of [-1, 1]) soft(b, CAST, [0.06, 0.012, 0.045], [x, 0.053, (GAUGE + 0.052 * e) * k], { round: 0.005 });
  }
  // Rails: foot, web and head, worn bright on top.
  const side: [number, number][] = [[0.04, 0.046], [0.038, 0.051], [0.009, 0.056], [0.007, 0.07], [0.02, 0.073], [0.02, RAIL_TOP - 0.003], [0.016, RAIL_TOP]];
  const profile = [...side.map(([z, y]) => [-z, y] as [number, number]), ...[...side].reverse()];
  for (const k of [-1, 1]) {
    const run = (m: Mat, pts: [number, number][]) => sheet(b, m, pts.length - 1, 12, (i, j) => v([-half + (2 * half * j) / 12, pts[i]![1], GAUGE * k + pts[i]![0]] as V), (i, j) => [i * 0.02, (2 * half * j) / 12], 1);
    run(["iron", "#6B4A36"], profile);
    run(["steel", "#C4C8CB"], [[-0.015, RAIL_TOP + 0.0006], [0.015, RAIL_TOP + 0.0006]]);
  }
});
