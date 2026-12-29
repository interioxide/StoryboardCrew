/** The tank, rocket and satellite of the realistic look, as parts for `BuiltParts`. Pure. The tank and rocket point to +x; one unit of the tank is a metre. */
import * as THREE from "three";
import { AMBER, CHROME, curve, DARK, facing, foil, hull, LAMP, patch, roundLamp, RUBBER, TAIL, TINT, TRIM } from "./realisticBody.ts";
import { buildParts } from "./realisticFurniture.ts";
import { type Builder, type House, type Mat, shade, type V, v } from "./realisticHouse.ts";
import { bend, sheet, soft, tube, turned } from "./realisticShapes.ts";

const PI = Math.PI;
const SIDES = [-1, 1] as const;
const STEEL: Mat = ["steel", "#A9AEB1"];
const row = (from: number, step: number, n: number) => Array.from({ length: n }, (_, i) => from + step * i);

// ─────────────────────────── Tank ───────────────────────────
/** A solid with flat sides between two outlines, both running anticlockwise as seen from above. */
function prism(b: Builder, m: Mat, low: readonly V[], high: readonly V[], weld?: Mat): void {
  const f = b.on(m);
  const n = low.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const q = [low[i]!, low[j]!, high[j]!, high[i]!].map(v);
    const [wide, tall] = [q[0]!.distanceTo(q[1]!), q[0]!.distanceTo(q[3]!)];
    f.quad(q, [[0, 0], [wide, 0], [wide, tall], [0, tall]], 1);
    if (weld) { tube(b, weld, [q[3]!, q[2]!], 0.014, { cols: 6 }); tube(b, weld, [q[0]!, q[3]!], 0.012, { cols: 6 }); }
  }
  f.quad(high.map(v), high.map(p => [p[0], p[2]] as [number, number]), 1);
  f.quad([...low].reverse().map(v), [...low].reverse().map(p => [p[0], p[2]] as [number, number]), 0.7);
}
/** The line a belt takes round `[x, y, r]` wheels, as points the same distance apart. */
export function belt(wheels: readonly (readonly [number, number, number])[], n: number): { x: number; y: number; turn: number }[] {
  const path: THREE.Vector2[] = [];
  for (let i = 0; i <= 720; i++) {
    const a = (i / 720) * 2 * PI;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const w = wheels.reduce((best, k) => (k[0] * c + k[1] * s + k[2] > best[0] * c + best[1] * s + best[2] ? k : best));
    path.push(new THREE.Vector2(w[0] + c * w[2], w[1] + s * w[2]));
  }
  const far = [0];
  for (let i = 1; i < path.length; i++) far.push(far[i - 1]! + path[i]!.distanceTo(path[i - 1]!));
  const long = far[far.length - 1]!;
  let k = 0;
  return Array.from({ length: n }, (_, i) => {
    const at = (long * (i + 0.5)) / n;
    while (far[k + 1]! < at) k++;
    const [p, q] = [path[k]!, path[k + 1]!];
    const t = (at - far[k]!) / (far[k + 1]! - far[k]!);
    return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, turn: Math.atan2(q.y - p.y, q.x - p.x) };
  });
}
const WHEELS = row(-2.3, 0.77, 7);

export const buildTank = (color: string): House => buildParts(`tank|${color}`, 91, b => {
  const [paint, plain, weld]: [Mat, Mat, Mat] = [["armour", color], ["armour", shade(color, 0.82)], ["armour", shade(color, 0.7)]];
  const [link, tool]: [Mat, Mat] = [["iron", "#4B463F"], ["timber", "#6A5134"]];

  // Hull: a sloping nose, a flat deck wider than the belly, and an upright tail.
  const across = (x: number, y: number, z: number): [V, V] => [[x, y, z], [x, y, -z]];
  const profile = [[-3.25, 0.62], [-2.95, 0.45], [2.75, 0.45], [3.35, 0.92], [2.0, 1.52], [-3.3, 1.52]] as const;
  for (let i = 0; i < profile.length; i++) {
    const [[x0, y0], [x1, y1]] = [profile[i]!, profile[(i + 1) % profile.length]!];
    const [[a, c], [d, e]] = [across(x0, y0, 1.08), across(x1, y1, 1.08)];
    const tall = Math.hypot(x1 - x0, y1 - y0);
    b.on(paint).quad([v(a), v(c), v(e), v(d)], [[0, 0], [2.16, 0], [2.16, tall], [0, tall]], 1);
  }
  for (const s of SIDES) {
    const side = profile.map(([x, y]) => v([x, y, 1.08 * s]));
    const laid = profile.map(([x, y]) => [x, y] as [number, number]);
    b.on(plain).quad(s > 0 ? side : side.reverse(), s > 0 ? laid : laid.reverse(), 0.7);
    // The shelf over the track, its mudguards, and the armoured skirt in panels.
    soft(b, paint, [5.6, 0.34, 0.68], [-0.5, 1.36, 1.4 * s], { round: 0.02 });
    soft(b, paint, [1.15, 0.045, 0.66], [2.82, 1.33, 1.4 * s], { round: 0.015, turn: [0, 0, -0.26] });
    soft(b, RUBBER, [0.03, 0.34, 0.62], [3.4, 1.03, 1.4 * s], { round: 0.01, turn: [0, 0, 0.1] });
    soft(b, RUBBER, [0.03, 0.42, 0.62], [-3.34, 1.12, 1.4 * s], { round: 0.01 });
    for (const [i, x] of row(-2.72, 0.905, 7).entries()) {
      soft(b, paint, [0.89, 0.56, i > 3 ? 0.075 : 0.035], [x, 1.13, 1.765 * s], { round: 0.012 });
      soft(b, RUBBER, [0.87, 0.16, 0.02], [x, 0.79, 1.76 * s], { round: 0.006 });
      for (const k of [-0.32, 0.32]) turned(b, STEEL, [[0.026, 0], [0.024, 0.014], [0, 0.016]], [0, 0, 0], 8, facing([x + k, 1.3, (1.765 + (i > 3 ? 0.037 : 0.017)) * s], [0, 0, s]));
    }

    // Running gear.
    const z = 1.42 * s;
    const out = (x: number, y: number) => facing([x, y, z], [0, 0, s]);
    for (const x of WHEELS) {
      turned(b, RUBBER, [[0.27, -0.24], [0.33, -0.23], [0.34, -0.2], [0.34, -0.04], [0.33, -0.02], [0.27, -0.01]], [0, 0, 0], 32, out(x, 0.405));
      turned(b, RUBBER, [[0.27, 0.04], [0.33, 0.05], [0.34, 0.07], [0.34, 0.23], [0.33, 0.25], [0.27, 0.26]], [0, 0, 0], 32, out(x, 0.405));
      turned(b, plain, [[0.275, 0.26], [0.26, 0.262], [0.24, 0.2], [0.12, 0.16], [0.11, 0.24], [0.09, 0.27], [0, 0.275]], [0, 0, 0], 28, out(x, 0.405));
      for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI; turned(b, STEEL, [[0.016, 0], [0.016, 0.02], [0, 0.022]], [0, 0, 0], 6, facing([x + Math.cos(a) * 0.17, 0.405 + Math.sin(a) * 0.17, z + 0.175 * s], [0, 0, s])); }
      tube(b, plain, [v([x, 0.405, 1.12 * s]), v([x + 0.36, 0.62, 1.12 * s])], 0.06, { cols: 8 });
    }
    turned(b, plain, [[0.31, -0.2], [0.31, 0.2], [0.27, 0.22], [0.24, 0.12], [0.1, 0.1], [0.1, 0.22], [0, 0.23]], [0, 0, 0], 32, out(3.0, 0.78));
    turned(b, plain, [[0.29, -0.2], [0.29, 0.2], [0.2, 0.21], [0.16, 0.26], [0, 0.27]], [0, 0, 0], 32, out(-2.95, 0.78));
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI; for (const e of [-0.2, 0.2]) b.box(link, [0.1, 0.07, 0.04], [-2.95 + Math.cos(a) * 0.32, 0.78 + Math.sin(a) * 0.32, z + e], [0, 0, a]); }
    for (const x of [-1.4, 0.2, 1.7]) turned(b, plain, [[0.11, -0.16], [0.11, 0.16], [0, 0.17]], [0, 0, 0], 18, out(x, 1.0));
    // The track: a pad, two pins and a guide horn to each link.
    const links = belt([[3.0, 0.78, 0.355], [-2.95, 0.78, 0.355], [-2.3, 0.405, 0.365], [2.32, 0.405, 0.365]], 88);
    for (const p of links) {
      const base = new THREE.Matrix4().makeTranslation(p.x, p.y, z).multiply(new THREE.Matrix4().makeRotationZ(p.turn));
      b.box(link, [0.145, 0.045, 0.6], [0, 0, 0], [0, 0, 0], base);
      for (const e of [-0.15, 0.15]) b.box(RUBBER, [0.1, 0.034, 0.23], [0, -0.034, e], [0, 0, 0], base);
      b.box(link, [0.05, 0.09, 0.05], [0, 0.06, 0], [0, 0, 0], base);
      for (const e of SIDES) b.box(link, [0.07, 0.07, 0.05], [0.08, 0, e * 0.29], [0, 0, 0], base);
    }

    // Front lamps in their guards, tail lamps, tow hooks, and a cable along the deck.
    roundLamp(b, [2.72, 1.31, 0.86 * s], [1, 0.05, 0], 0.085, LAMP, plain);
    tube(b, plain, bend([[2.6, 1.22, 0.7 * s], [2.72, 1.5, 0.72 * s], [2.72, 1.5, 1.0 * s], [2.6, 1.22, 1.02 * s]], 14), 0.014, { cols: 6 });
    soft(b, TAIL, [0.03, 0.09, 0.18], [-3.32, 1.33, 0.9 * s], { round: 0.012 }); soft(b, AMBER, [0.03, 0.09, 0.08], [-3.32, 1.33, 0.74 * s], { round: 0.012 });
    for (const [x, y] of [[3.24, 0.8], [-3.27, 0.72]] as const) { tube(b, link, bend([[x, y - 0.08, 0.66 * s], [x + 0.16 * Math.sign(x), y - 0.02, 0.66 * s], [x + 0.16 * Math.sign(x), y + 0.06, 0.66 * s], [x, y + 0.1, 0.66 * s]], 10), 0.028, { cols: 8 }); }
    tube(b, ["iron", "#5B5A55"], bend([[1.3, 1.56, 1.62 * s], [0.3, 1.555, 1.6 * s], [-1.2, 1.555, 1.63 * s], [-2.7, 1.555, 1.6 * s], [-2.95, 1.56, 1.45 * s]], 40), r => 0.02 + 0.003 * Math.sin(r * 6 * PI), { cols: 8 });
    for (const x of [1.35, -0.4, -2.0]) soft(b, plain, [0.07, 0.05, 0.1], [x, 1.57, 1.61 * s], { round: 0.012 });
  }
  // Glacis: driver's hatch with periscopes, spare links, and a splash board.
  const slope = -Math.atan2(0.6, 1.35);
  const glacis = new THREE.Matrix4().makeTranslation(2.675, 1.22, 0).multiply(new THREE.Matrix4().makeRotationZ(slope));
  for (const z of row(-0.36, 0.145, 6)) { b.box(link, [0.5, 0.05, 0.12], [0.35, 0.03, z], [0, 0, 0], glacis); b.box(RUBBER, [0.2, 0.04, 0.09], [0.35, 0.065, z], [0, 0, 0], glacis); }
  soft(b, plain, [0.62, 0.05, 0.03], [-0.02, 0.05, 0.5], { round: 0.008, base: glacis, turn: [0, 0.9, 0] }); soft(b, plain, [0.62, 0.05, 0.03], [-0.02, 0.05, -0.5], { round: 0.008, base: glacis, turn: [0, -0.9, 0] });
  turned(b, paint, [[0.34, 0], [0.33, 0.05], [0.29, 0.07], [0, 0.085]], [1.72, 1.52, 0.42], 32);
  for (const a of [-0.55, 0, 0.55]) { const [x, z] = [1.72 + Math.cos(a) * 0.4, 0.42 + Math.sin(a) * 0.4]; soft(b, plain, [0.09, 0.09, 0.19], [x, 1.55, z], { round: 0.015, turn: [0, -a, 0] }); soft(b, TINT, [0.012, 0.045, 0.14], [x + Math.cos(a) * 0.046, 1.56, z + Math.sin(a) * 0.046], { round: 0.004, turn: [0, -a, 0] }); }
  // Engine deck: louvres, two fans, exhausts at the back, tools.
  for (const z of [-0.62, 0.62]) {
    soft(b, plain, [0.95, 0.05, 0.82], [-2.55, 1.535, z], { round: 0.012 });
    turned(b, DARK, [[0.33, 0], [0, 0.002]], [-2.55, 1.562, z], 32); turned(b, plain, [[0.35, 0], [0.35, 0.03], [0.32, 0.03], [0.32, 0]], [-2.55, 1.56, z], 32);
    for (let i = 0; i < 9; i++) b.box(plain, [0.62 * Math.sqrt(1 - ((i - 4) / 4.6) ** 2), 0.02, 0.014], [-2.55, 1.578, z - 0.28 + i * 0.07]);
    soft(b, DARK, [0.02, 0.26, 0.6], [-3.305, 1.05, z * 0.62], { round: 0.005 });
    for (let i = 0; i < 6; i++) b.box(plain, [0.045, 0.02, 0.62], [-3.31, 0.94 + i * 0.045, z * 0.62], [0, 0, 0.5]);
  }
  for (let i = 0; i < 9; i++) b.box(plain, [0.05, 0.025, 1.5], [-1.98 + i * 0.045 - 0.12, 1.535, 0], [0, 0, 0.4]);
  tube(b, tool, [v([-1.3, 1.6, -1.3]), v([0.2, 1.6, -1.3])], 0.022, { cols: 8, grain: true }); soft(b, link, [0.3, 0.025, 0.22], [0.34, 1.6, -1.3], { round: 0.01 });
  for (const x of [-0.95, -0.55]) soft(b, plain, [0.24, 0.42, 0.17], [x - 1.55, 1.75, 1.42], { round: 0.03, turn: [0, 0, 0] });

  // Turret: a ring, a wedge of flat plates, and a stowage basket behind.
  turned(b, DARK, [[1.12, 1.5], [1.12, 1.62]], [-0.35, 0, 0], 48);
  const outline = (k: number, y: number, lean: number): V[] => {
    const half = ([[1.35, 0.42], [0.62, 1.28], [-1.75, 1.22], [-1.95, 0.9]] as const).map(([x, z]) => [x - lean * (x > 1 ? 1 : 0.3), z * k] as const);
    return [...half.map(([x, z]) => [x, y, -z] as V), ...[...half].reverse().map(([x, z]) => [x, y, z] as V)];
  };
  prism(b, paint, outline(1, 1.6, 0), outline(1.03, 1.86, -0.12), weld);
  prism(b, paint, outline(1.03, 1.86, -0.12), outline(0.82, 2.32, 0.62), weld);
  const roof = 2.32;
  // Mantlet and gun: sleeve in clamped lengths, fume extractor, and a collar at the muzzle.
  soft(b, plain, [0.62, 0.5, 0.86], [1.2, 1.98, 0], { round: 0.07, turn: [0, 0, 0.06] });
  const gun = facing([1.4, 2.0, 0], [1, 0.02, 0]);
  turned(b, paint, [[0.19, 0], [0.18, 0.2], [0.115, 0.26], [0.112, 1.05], [0.118, 1.06], [0.118, 1.12], [0.108, 1.13], [0.105, 1.42], [0.155, 1.5], [0.158, 1.98], [0.105, 2.06], [0.1, 2.72], [0.107, 2.73], [0.107, 2.79], [0.096, 2.8], [0.092, 3.3], [0.104, 3.31], [0.104, 3.46], [0.062, 3.47], [0.06, 3.3]], [0, 0, 0], 32, gun);
  turned(b, DARK, [[0.061, 3.32], [0, 3.32]], [0, 0, 0], 20, gun);
  soft(b, plain, [0.06, 0.05, 0.05], [4.83, 2.2, 0], { round: 0.012 });
  for (const [y, z, r] of [[2.0, 0.3, 0.03], [2.1, -0.3, 0.05]] as const) turned(b, DARK, [[r, 0], [0, 0.004]], [0, 0, 0], 16, facing([1.515, y, z], [1, 0, 0]));
  // Gunner's sight, commander's ring of periscopes with its hatch, loader's hatch and machine gun.
  soft(b, paint, [0.5, 0.26, 0.42], [0.28, roof + 0.11, 0.5], { round: 0.035 }); soft(b, TINT, [0.015, 0.14, 0.26], [0.535, roof + 0.13, 0.5], { round: 0.005 });
  turned(b, paint, [[0.43, 0], [0.41, 0.12], [0.36, 0.17], [0.34, 0.17], [0.33, 0.21], [0.28, 0.24], [0, 0.26]], [-0.55, roof, 0.5], 40);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI + 0.2; const at: V = [-0.55 + Math.cos(a) * 0.415, roof + 0.09, 0.5 + Math.sin(a) * 0.415]; soft(b, plain, [0.06, 0.09, 0.17], at, { round: 0.012, turn: [0, -a, 0] }); soft(b, TINT, [0.01, 0.05, 0.13], [at[0] + Math.cos(a) * 0.031, at[1] + 0.005, at[2] + Math.sin(a) * 0.031], { round: 0.003, turn: [0, -a, 0] }); }
  turned(b, paint, [[0.15, 0], [0.15, 0.2], [0.13, 0.36], [0.1, 0.4], [0, 0.41]], [0.05, roof, 0.02], 24); soft(b, TINT, [0.012, 0.12, 0.13], [0.195, roof + 0.25, 0.02], { round: 0.004 });
  turned(b, paint, [[0.36, 0], [0.35, 0.06], [0.31, 0.09], [0, 0.11]], [-0.5, roof, -0.5], 36); tube(b, plain, bend([[-0.62, roof + 0.1, -0.5], [-0.6, roof + 0.16, -0.5], [-0.4, roof + 0.16, -0.5], [-0.38, roof + 0.1, -0.5]], 10), 0.014, { cols: 6 });
  tube(b, link, [v([-0.16, roof + 0.04, -0.5]), v([-0.14, roof + 0.36, -0.5])], 0.028, { cols: 8 });
  const mg = new THREE.Matrix4().makeTranslation(-0.14, roof + 0.42, -0.5).multiply(new THREE.Matrix4().makeRotationZ(0.06));
  soft(b, ["iron", "#2C2D2E"], [0.62, 0.11, 0.08], [0, 0, 0], { round: 0.015, base: mg }); turned(b, ["iron", "#2C2D2E"], [[0.026, 0.3], [0.026, 0.66], [0.016, 0.67], [0.016, 1.0], [0.024, 1.01], [0.024, 1.08], [0, 1.08]], [0, 0, 0], 12, mg.clone().multiply(facing([0, 0.01, 0], [1, 0, 0])));
  soft(b, plain, [0.22, 0.17, 0.13], [0.0, -0.02, 0.12], { round: 0.012, base: mg }); for (const e of SIDES) soft(b, ["iron", "#2C2D2E"], [0.05, 0.15, 0.03], [-0.34, -0.02, e * 0.05], { round: 0.01, base: mg });
  for (const s of SIDES) {
    // Smoke tubes, a side locker, aerials, and lifting eyes.
    for (let i = 0; i < 4; i++) { const at = facing([0.3 - i * 0.15, 2.06 + (i % 2) * 0.1, (1.2 + (i % 2) * 0.01) * s], [0.72, 0.42, 0.62 * s]); turned(b, plain, [[0.048, -0.08], [0.048, 0.2], [0.04, 0.2], [0.038, 0.14]], [0, 0, 0], 16, at); turned(b, DARK, [[0.04, 0.17], [0, 0.17]], [0, 0, 0], 12, at); }
    soft(b, plain, [0.98, 0.32, 0.2], [-0.98, 2.03, 1.26 * s], { round: 0.02, turn: [0.18 * s, 0, 0] });
    for (const x of [-1.3, -0.68]) soft(b, STEEL, [0.045, 0.08, 0.02], [x, 2.0, 1.375 * s], { round: 0.006 });
    turned(b, plain, [[0.055, 0], [0.05, 0.08], [0.022, 0.12], [0.02, 0.24]], [-1.6, roof - 0.02, 0.82 * s], 14); tube(b, TRIM, bend([[-1.6, roof + 0.2, 0.82 * s], [-1.63, roof + 1.0, 0.83 * s], [-1.74, roof + 1.75, 0.85 * s]], 14), (_, k) => 0.009 - 0.005 * k, { cols: 5 });
    tube(b, plain, bend([[0.75, 2.24, 0.62 * s], [0.75, 2.36, 0.66 * s], [0.61, 2.38, 0.66 * s], [0.6, 2.28, 0.62 * s]], 10), 0.018, { cols: 6 });
    // The basket's rails on this side.
    for (const y of [1.78, 1.98, 2.2]) tube(b, plain, bend([[-1.85, y, 1.02 * s], [-2.45, y, 1.02 * s], [-2.58, y, 0.92 * s], [-2.6, y, 0]], 16), 0.016, { cols: 6 });
    for (const [x, z] of [[-2.2, 1.02], [-2.57, 0.9], [-2.6, 0.45]] as const) tube(b, plain, [v([x, 1.78, z * s]), v([x, 2.2, z * s])], 0.014, { cols: 6 });
  }
  tube(b, plain, [v([-2.6, 1.78, 0]), v([-2.6, 2.2, 0])], 0.014, { cols: 6 });
  soft(b, plain, [0.68, 0.02, 1.96], [-2.25, 1.77, 0], { round: 0.006 });
  const roll = (z: number, long: number, y: number, x: number, r: number, m: Mat) => { tube(b, m, row(z - long / 2, long / 12, 13).map(k => v([x, y + 0.012 * Math.sin(k * 9), k])), (round, k) => r * (1 + 0.05 * Math.sin(round * 6 * PI + k * 5)) * (k < 0.03 || k > 0.97 ? 0.82 : 1), { cols: 16 }); for (const e of [-0.3, 0.3]) tube(b, ["cloth", "#3A3527"], Array.from({ length: 17 }, (_, i) => v([x + Math.cos((i / 8) * PI) * r * 1.05, y + Math.sin((i / 8) * PI) * r * 1.05, z + e * long])), 0.012, { cols: 5 }); };
  roll(-0.35, 1.05, 1.96, -2.32, 0.16, ["cloth", "#6E674B"]); roll(0.5, 0.8, 1.93, -2.36, 0.13, ["cloth", "#565B43"]);
  soft(b, ["cloth", "#77704F"], [0.42, 0.34, 0.46], [-2.12, 1.96, 0.62], { round: 0.1, puff: 0.03 });
});

// ─────────────────────────── Rocket ───────────────────────────
/** Engine openings of the rocket: `[y, z, radius]` at x = 0. */
export const ENGINES: readonly (readonly [number, number, number])[] = [[0, 0, 0.1], [0.13, 0.13, 0.07], [0.13, -0.13, 0.07], [-0.13, 0.13, 0.07], [-0.13, -0.13, 0.07], [0.44, 0, 0.1], [-0.44, 0, 0.1]];
export const buildRocket = (color: string): House => buildParts(`rocket|${color}`, 92, b => {
  const [skin, black, trim]: [Mat, Mat, Mat] = [["airframe", color], ["airframe", "#1C1E21"], ["airframe", "#A3281F"]];
  const [copper, bare]: [Mat, Mat] = [["steel", "#8C6A54"], ["steel", "#7E8286"]];
  const along = (y: number, z: number) => facing([0, y, z], [1, 0, 0]);
  const core = along(0, 0);
  const R = 0.27;
  // Nozzles, each a bell with cooling rings and a dark throat.
  for (const [y, z, r] of ENGINES) {
    const at = along(y, z);
    turned(b, copper, [[r, 0], [r * 0.93, 0.07], [r * 0.76, 0.14], [r * 0.46, 0.2], [r * 0.42, 0.25], [r * 0.62, 0.3]], [0, 0, 0], 32, at);
    turned(b, DARK, [[r * 0.4, 0.2], [r * 0.72, 0.13], [r * 0.9, 0.06], [r * 0.985, 0]], [0, 0, 0], 32, at);
    turned(b, DARK, [[r * 0.42, 0.19], [0, 0.19]].reverse() as [number, number][], [0, 0, 0], 20, at);
    for (const [k, w] of [[0.015, 1], [0.05, 0.955], [0.09, 0.89], [0.125, 0.81]] as const) tube(b, bare, Array.from({ length: 33 }, (_, i) => new THREE.Vector3(Math.cos((i / 16) * PI) * r * w, k, Math.sin((i / 16) * PI) * r * w).applyMatrix4(at)), 0.0045, { cols: 5 });
  }
  // First stage: engine bay, white tanks with black bands, and a ribbed section between them.
  turned(b, bare, [[0, 0.24], [R, 0.24]].reverse() as [number, number][], [0, 0, 0], 48, core);
  turned(b, black, [[R + 0.012, 0.24], [R + 0.012, 0.42], [R, 0.44]], [0, 0, 0], 64, core);
  turned(b, skin, [[R, 0.44], [R, 1.12]], [0, 0, 0], 64, core);
  turned(b, ["steel", "#C9CCCB"], [[R, 1.12], [R, 1.28]], [0, 0, 0], 64, core);
  for (let i = 0; i < 40; i++) { const a = (i / 40) * 2 * PI; b.box(["steel", "#C9CCCB"], [0.16, 0.012, 0.014], [1.2, Math.cos(a) * R, Math.sin(a) * R], [-a, 0, 0]); }
  turned(b, skin, [[R, 1.28], [R, 2.02]], [0, 0, 0], 64, core);
  // Between the stages, the second stage, and the fairing over the cargo.
  turned(b, black, [[R, 2.02], [R + 0.006, 2.02], [R + 0.006, 2.3], [R, 2.3]], [0, 0, 0], 64, core);
  turned(b, skin, [[R, 2.3], [R, 2.62]], [0, 0, 0], 64, core);
  turned(b, trim, [[R + 0.002, 2.5], [R + 0.002, 2.56]], [0, 0, 0], 64, core);
  const nose = curve([[2.62, R], [2.72, 0.325], [3.1, 0.33], [3.35, 0.285], [3.6, 0.19], [3.76, 0.09], [3.82, 0.03]]);
  const fairing: [number, number][] = row(2.62, 0.03, 41).map(x => [nose(x), x]);
  const shell = hull(3.82, 2.62, x => [0, nose(x), nose(x)]);
  patch(b, skin, shell.skin, [-PI / 2, 1.5 * PI], [0, 1], { cols: 64, rows: 44 });
  turned(b, bare, [[0.034, 3.8], [0.02, 3.84], [0.006, 3.87], [0.005, 3.94], [0, 3.945]], [0, 0, 0], 16, core);
  for (const a of [PI / 2, -PI / 2]) tube(b, ["airframe", shade(color, 0.62)], fairing.map(([r, x]) => v([x, Math.cos(a) * r, Math.sin(a) * r])), 0.005, { cols: 5 });
  // Bands bolted round the joints.
  for (const x of [0.44, 1.12, 1.28, 2.02, 2.3, 2.62]) tube(b, bare, Array.from({ length: 65 }, (_, i) => v([x, Math.cos((i / 32) * PI) * (R + 0.004), Math.sin((i / 32) * PI) * (R + 0.004)])), 0.007, { cols: 6 });
  // Pipes and cable ducts down the outside.
  for (const [a, x0, x1, r] of [[0.9, 0.4, 1.36, 0.026], [2.3, 0.4, 2.1, 0.014], [-0.9, 0.4, 2.42, 0.014], [-2.2, 0.4, 1.36, 0.02]] as const) { const at = (x: number, k: number): V => [x, Math.cos(a) * (R + k), Math.sin(a) * (R + k)]; tube(b, r > 0.015 ? bare : skin, bend([at(x0, 0), at(x0 + 0.05, r), at((x0 + x1) / 2, r), at(x1 - 0.05, r), at(x1, 0)], 24), r, { cols: 10 }); for (const x of row(x0 + 0.12, 0.2, Math.floor((x1 - x0 - 0.15) / 0.2))) soft(b, bare, [0.02, 0.012, r * 3], at(x, r * 0.5), { round: 0.004, turn: [-a, 0, 0] }); }
  // Doors, and squares used to judge its roll.
  for (const [x, a] of [[0.62, 0.35], [2.4, 1.2], [2.4, -1.9], [0.62, 2.8]] as const) tube(b, ["airframe", shade(color, 0.55)], [[-0.05, -0.2], [0.05, -0.2], [0.05, 0.2], [-0.05, 0.2], [-0.05, -0.2]].map(([p, q]) => v([x + p!, Math.cos(a + q!) * (R + 0.001), Math.sin(a + q!) * (R + 0.001)])), 0.0025, { cols: 4 });
  for (let i = 0; i < 4; i++) sheet(b, black, 10, 1, (p, q) => { const a = (i / 4) * 2 * PI + 0.2 - (p / 10) * (PI / 4); return v([1.72 + q * 0.2, Math.cos(a) * (R + 0.0015), Math.sin(a) * (R + 0.0015)]); }, (p, q) => [p * 0.02, q * 0.2], 1);
  // Two boosters with noses, struts and swept fins.
  for (const s of SIDES) {
    const at = along(0.44 * s, 0);
    const r = 0.14;
    turned(b, black, [[r, 0.2], [r + 0.008, 0.21], [r + 0.008, 0.36], [r, 0.38]], [0, 0, 0], 40, at);
    turned(b, bare, [[0, 0.2], [r, 0.2]].reverse() as [number, number][], [0, 0, 0], 32, at);
    turned(b, skin, [[r, 0.38], [r, 1.6]], [0, 0, 0], 40, at);
    turned(b, trim, [[r + 0.002, 1.44], [r + 0.002, 1.52]], [0, 0, 0], 40, at);
    turned(b, skin, row(0, 1 / 14, 15).map(k => [Math.max(0.0005, r * Math.cos((k * PI) / 2) ** 0.72), 1.6 + 0.42 * k]), [0, 0, 0], 40, at);
    for (const x of [0.7, 1.02, 1.34]) tube(b, bare, Array.from({ length: 41 }, (_, i) => v([x, 0.44 * s + Math.cos((i / 20) * PI) * (r + 0.002), Math.sin((i / 20) * PI) * (r + 0.002)])), 0.005, { cols: 5 });
    for (const [x, z] of [[0.5, 0.08], [0.5, -0.08], [1.46, 0.05], [1.46, -0.05]] as const) tube(b, bare, [v([x, 0.24 * s, z * 1.3]), v([x + 0.03, 0.32 * s, z])], 0.015, { cols: 8 });
    for (const [y, z] of [[s, 0], [0.2 * s, 1], [0.2 * s, -1]] as const) {
      const out = new THREE.Vector3(0, y, z).normalize();
      const p = (x: number, k: number): V => [x, 0.44 * s + out.y * k, out.z * k];
      foil(b, trim, [{ at: p(0.62, r * 0.97), chord: 0.38, thick: 0.022 }, { at: p(0.34, r + 0.2), chord: 0.2, thick: 0.01 }], [0, -out.z, out.y], { round: 8, rows: 3 });
    }
  }
});
/** The steel table a rocket stands on outdoors, `MOUNT` high, with its service tower. Upright, its middle at the origin. */
export const MOUNT = 0.42;
export const buildLaunchMount = (): House => buildParts("launch-mount", 93, b => {
  const [paint, dark, slab]: [Mat, Mat, Mat] = [["iron", "#7B7F80"], ["iron", "#3F4243"], ["plaster", "#8F8D86"]];
  soft(b, slab, [2.6, 0.08, 1.9], [0, 0.04, -0.15], { round: 0.02 });
  for (const x of [-0.78, 0.78]) for (const z of [-0.36, 0.36]) { soft(b, paint, [0.13, 0.32, 0.13], [x, 0.22, z], { round: 0.012 }); soft(b, dark, [0.22, 0.03, 0.22], [x, 0.095, z], { round: 0.008 }); }
  for (const z of [-0.36, 0.36]) soft(b, paint, [1.75, 0.1, 0.1], [0, 0.34, z], { round: 0.01 });
  for (const x of [-0.78, -0.27, 0.27, 0.78]) soft(b, paint, [0.09, 0.09, 0.72], [x, 0.34, 0], { round: 0.01 });
  // Clamps that let go at lift-off.
  for (const [x, z] of [[-0.3, 0.3], [0.3, 0.3], [-0.3, -0.3], [0.3, -0.3]] as const) { soft(b, dark, [0.09, 0.32, 0.07], [x * 0.98, 0.52, z * 0.98], { round: 0.015, turn: [z > 0 ? -0.18 : 0.18, 0, x > 0 ? 0.18 : -0.18] }); }
  // A wedge under the engines throws their flame out to both sides.
  for (const s of SIDES) b.on(dark).quad([v([-0.6 * s, 0.085, 0.3 * s]), v([0.6 * s, 0.085, 0.3 * s]), v([0.6 * s, 0.27, 0]), v([-0.6 * s, 0.27, 0])], [[0, 0], [1.2, 0], [1.2, 0.35], [0, 0.35]], 1);
  // Lattice tower with arms, a ladder and a lightning rod.
  const [cx, cz, w, top] = [-0.85, -0.72, 0.17, 3.6];
  const posts = [[-w, -w], [w, -w], [w, w], [-w, w]] as const;
  for (const [x, z] of posts) tube(b, paint, [v([cx + x, 0.08, cz + z]), v([cx + x, top, cz + z])], 0.02, { cols: 6 });
  for (const [i, y] of row(0.08, 0.32, 12).entries()) posts.forEach(([x, z], k) => {
    const [p, q] = posts[(k + 1) % 4]!;
    tube(b, paint, [v([cx + x, y, cz + z]), v([cx + p, y, cz + q])], 0.012, { cols: 5 });
    if (y + 0.32 <= top + 0.01) tube(b, paint, (i + k) % 2 ? [v([cx + x, y, cz + z]), v([cx + p, y + 0.32, cz + q])] : [v([cx + p, y, cz + q]), v([cx + x, y + 0.32, cz + z])], 0.009, { cols: 5 });
  });
  for (const y of [1.36, 2.64]) {
    soft(b, dark, [0.42, 0.02, 0.42], [cx, y, cz], { round: 0.005 });
    const [from, to] = [new THREE.Vector3(cx + w, y, cz + w), new THREE.Vector3(-0.3, y, -0.24)];
    for (const h of [0, 0.13]) for (const e of [-0.05, 0.05]) tube(b, paint, [from.clone().add(new THREE.Vector3(e, h, -e)), to.clone().add(new THREE.Vector3(e, h, -e))], 0.011, { cols: 5 });
    for (let i = 0; i < 7; i++) { const p = from.clone().lerp(to, i / 6); tube(b, paint, [p, p.clone().add(new THREE.Vector3(0, 0.13, 0))], 0.008, { cols: 5 }); }
    tube(b, RUBBER, bend([[cx + w, y - 0.05, cz + w], [(cx + w - 0.3) / 2, y - 0.2, (cz + w - 0.24) / 2], [-0.22, y + 0.02, -0.19]], 14), 0.018, { cols: 8 });
  }
  for (const y of row(0.2, 0.1, 34)) b.box(paint, [0.1, 0.008, 0.008], [cx, y, cz + w + 0.02]);
  tube(b, CHROME, [v([cx, top, cz]), v([cx, top + 0.7, cz])], (_, k) => 0.012 - 0.008 * k, { cols: 6 }); for (const s of SIDES) tube(b, paint, [v([cx + w * s, top, cz + w * s]), v([cx, top + 0.24, cz])], 0.01, { cols: 5 });
  roundLamp(b, [cx + w, 3.3, cz + w], [0.7, -0.35, 0.6], 0.06, LAMP, dark);
});

// ─────────────────────────── Satellite ───────────────────────────
/** A communications satellite: a box in gold foil, two wings of solar cells along x, and dishes that look down. */
export const buildSatellite = (color: string): House => buildParts(`satellite|${color}`, 94, b => {
  const [foil_, frame, white, cells, back]: Mat[] = [["goldfoil", color], ["steel", "#B9BDBF"], ["enamel", "#E4E6E4"], ["solar", "#101C46"], ["panel", "#4A4C4E"]] as [Mat, Mat, Mat, Mat, Mat];
  const h = 0.43;
  soft(b, foil_!, [0.86, 0.94, 0.86], [0, 0, 0], { round: 0.025, puff: 0.012 });
  for (const x of SIDES) for (const z of SIDES) tube(b, frame!, [v([x * h, -0.48, z * h]), v([x * h, 0.48, z * h])], 0.016, { cols: 6 });
  for (const y of [-0.48, 0.48]) for (const s of SIDES) { tube(b, frame!, [v([-h, y, s * h]), v([h, y, s * h])], 0.014, { cols: 6 }); tube(b, frame!, [v([s * h, y, -h]), v([s * h, y, h])], 0.014, { cols: 6 }); }
  // Radiators of white mirrors, a black panel of plugs, and a lens on the two long faces.
  for (const s of SIDES) {
    soft(b, white!, [0.56, 0.34, 0.02], [-0.06, 0.2, s * 0.452], { round: 0.006 });
    for (const x of row(-0.27, 0.07, 7)) b.box(["steel", "#9FA4A6"], [0.004, 0.33, 0.004], [x, 0.2, s * 0.463]);
    soft(b, TRIM, [0.2, 0.15, 0.03], [0.26, -0.24, s * 0.45], { round: 0.01 });
    for (const x of [0.2, 0.26, 0.32]) for (const y of [-0.28, -0.2]) turned(b, frame!, [[0.018, 0], [0.018, 0.02], [0.012, 0.02], [0.012, 0.008]], [0, 0, 0], 12, facing([x, y, s * 0.465], [0, 0, s]));
    const eye = facing([-0.2, -0.2, s * 0.44], [0, -0.15, s]);
    turned(b, TRIM, [[0.09, 0], [0.09, 0.14], [0.1, 0.16], [0.082, 0.16], [0.075, 0.05]], [0, 0, 0], 28, eye); turned(b, TINT, [[0.076, 0.07], [0.05, 0.085], [0, 0.092]], [0, 0, 0], 24, eye);
  }
  // Star trackers, control jets at the corners, a main engine on top, and aerials.
  for (const s of SIDES) { const at = facing([0.24 * s, 0.47, 0.22], [0.4 * s, 1, 0.5]); turned(b, white!, [[0.05, -0.02], [0.05, 0.08], [0.07, 0.18], [0.06, 0.18], [0.04, 0.06]], [0, 0, 0], 20, at); turned(b, DARK, [[0.045, 0.07], [0, 0.07]], [0, 0, 0], 14, at); }
  for (const x of SIDES) for (const z of SIDES) { soft(b, frame!, [0.07, 0.07, 0.07], [x * 0.42, 0.44, z * 0.42], { round: 0.012 }); for (const o of [[x, 0, 0], [0, 0, z], [0, 1, 0]] as const) turned(b, ["steel", "#6E625A"], [[0.008, 0.03], [0.011, 0.05], [0.022, 0.085], [0.019, 0.085]], [0, 0, 0], 12, facing([x * 0.42, 0.44, z * 0.42], o)); }
  turned(b, ["steel", "#6E5A4E"], [[0.05, 0.46], [0.045, 0.52], [0.07, 0.58], [0.11, 0.68], [0.105, 0.68], [0.06, 0.57]], [0, 0, -0.12], 28); turned(b, DARK, [[0.06, 0.565], [0, 0.565]], [0, 0, -0.12], 16);
  tube(b, frame!, [v([-0.3, 0.47, -0.3]), v([-0.36, 0.95, -0.36])], (_, k) => 0.01 - 0.005 * k, { cols: 6 }); turned(b, white!, [[0.0005, 0], [0.03, 0.015], [0.03, 0.05], [0.0005, 0.07]], [-0.36, 0.93, -0.36], 14);
  // The great dish under it and a smaller one on an arm, each with ribs and a horn on three legs.
  const dish = (at: V, out: V, r: number) => {
    const to = facing(at, out);
    const deep = r * 0.42;
    const bowl = row(0, 1 / 12, 13).map(k => [r * k, deep * k * k] as [number, number]);
    turned(b, white!, bowl.map(([p, q]) => [p, q + 0.008] as [number, number]).reverse(), [0, 0, 0], 48, to);
    turned(b, ["panel", "#A8ABAA"], bowl.map(([p, q]) => [p, q - 0.004] as [number, number]), [0, 0, 0], 48, to);
    tube(b, frame!, Array.from({ length: 49 }, (_, i) => new THREE.Vector3(Math.cos((i / 24) * PI) * r, deep, Math.sin((i / 24) * PI) * r).applyMatrix4(to)), 0.011, { cols: 6 });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI; tube(b, frame!, bowl.slice(1).map(([p, q]) => new THREE.Vector3(Math.cos(a) * p, q - 0.01, Math.sin(a) * p).applyMatrix4(to)), 0.007, { cols: 5 }); }
    for (let i = 0; i < 3; i++) { const a = (i / 3) * 2 * PI + 0.4; tube(b, frame!, [new THREE.Vector3(Math.cos(a) * r * 0.9, deep * 0.82, Math.sin(a) * r * 0.9), new THREE.Vector3(Math.cos(a) * 0.03, r * 0.95, Math.sin(a) * 0.03)].map(p => p.applyMatrix4(to)), 0.007, { cols: 5 }); }
    turned(b, foil_!, [[0.02, r * 0.78], [0.05, r * 0.86], [0.04, r * 0.98], [0, r]], [0, 0, 0], 18, to);
  };
  turned(b, frame!, [[0.07, -0.62], [0.09, -0.46]], [0, 0, 0.06], 20);
  dish([0, -0.6, 0.06], [0, -1, 0.42], 0.5);
  tube(b, frame!, bend([[0.3, -0.44, -0.3], [0.42, -0.62, -0.42], [0.5, -0.66, -0.5]], 10), 0.02, { cols: 8 }); dish([0.5, -0.66, -0.5], [0.3, -1, -0.5], 0.2);
  // Wings: a yoke, a drive, and three hinged panels turned to the sun.
  for (const s of SIDES) {
    const wing = new THREE.Matrix4().makeRotationX(1.05);
    const at = (x: number, y: number, z: number) => new THREE.Vector3(x * s, y, z).applyMatrix4(wing);
    turned(b, frame!, [[0.06, 0], [0.06, 0.08], [0.035, 0.1], [0.03, 0.16]], [0, 0, 0], 18, facing([0.43 * s, 0, 0], [s, 0, 0]));
    for (const e of SIDES) tube(b, frame!, [at(0.56, 0, 0), at(0.8, 0, e * 0.3)], 0.013, { cols: 6 });
    tube(b, frame!, [at(0.8, 0, -0.32), at(0.8, 0, 0.32)], 0.013, { cols: 6 });
    for (let i = 0; i < 3; i++) {
      const [x0, x1] = [0.82 + i * 0.66, 1.46 + i * 0.66];
      const mid = ((x0 + x1) / 2) * s;
      soft(b, back!, [0.64, 0.022, 0.84], [mid, 0, 0], { round: 0.004, base: wing });
      const [a, c] = s > 0 ? [x0, x1] : [-x1, -x0];
      b.on(cells!).quad(([[a + 0.012, 0.0125, 0.408], [c - 0.012, 0.0125, 0.408], [c - 0.012, 0.0125, -0.408], [a + 0.012, 0.0125, -0.408]] as V[]).map(p => v(p).applyMatrix4(wing)), [[0, 0], [0.616, 0], [0.616, 0.816], [0, 0.816]], 1);
      // Stiffeners and wiring behind.
      for (const z of [-0.25, 0, 0.25]) soft(b, frame!, [0.62, 0.012, 0.02], [mid, -0.016, z], { round: 0.003, base: wing });
      tube(b, foil_!, [at(x0, -0.024, 0.06), at(x1, -0.024, 0.06)], 0.009, { cols: 5 });
      if (i) for (const e of [-0.3, 0.3]) soft(b, frame!, [0.05, 0.03, 0.05], [(x0 - 0.01) * s, 0, e], { round: 0.006, base: wing });
    }
  }
});
