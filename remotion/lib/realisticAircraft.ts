/** Realistic aircraft at the sizes and places of the `airplane`, `fighter-jet` and `helicopter` props. Pure; the nose points to +x, right is +z. */
import * as THREE from "three";
import { CHROME, curve, DARK, facing, foil, glazed, hull, LAMP, lift, line, patch, roundLamp, seat, TAIL, TRIM } from "./realisticBody.ts";
import { buildParts } from "./realisticFurniture.ts";
import { type Builder, type House, type Mat, shade, type V, v } from "./realisticHouse.ts";
import { bend, sheet, soft, tube, turned } from "./realisticShapes.ts";

const PI = Math.PI;
const GREEN: Mat = ["tail", "#1E9A55"];
const BARE: Mat = ["steel", "#B9BEC2"];
const HOT: Mat = ["tail", "#D8642A"];
const FORWARD: V = [1, 0, 0];
const BACK: V = [-1, 0, 0];
/** A closed outline on a skin, such as a door. */
const outline = (b: Builder, skin: Parameters<typeof line>[2], [s0, s1]: readonly [number, number], [t0, t1]: readonly [number, number], thick: number) => line(b, DARK, skin, [[s0, t0], [s1, t0], [s1, t1], [s0, t1]], thick, -thick * 0.3, true);
/** A thin line on a wing, where a moving part meets it. */
const hinge = (b: Builder, wing: ReturnType<typeof foil>, points: readonly (readonly [number, number])[], thick: number) => {
  for (const side of [1, -1] as const) tube(b, DARK, points.flatMap(([k, c], i) => { const q = points[i + 1]; return q ? Array.from({ length: 8 }, (_, n) => wing(k + ((q[0] - k) * n) / 8, c + ((q[1] - c) * n) / 8, side)) : [wing(k, c, side)]; }), thick, { cols: 5 });
};

/** A twin-engine airliner, 5.3 long. `color` paints the body; the tail and engines carry the airline's blue. */
export const buildAirliner = (color: string): House => buildParts(`airliner|${color}`, 41, b => {
  const [body, livery, grey]: [Mat, Mat, Mat] = [["airframe", color], ["airframe", "#1D4486"], ["airframe", "#B9BFC4"]];
  const shape = (x: number): readonly [number, number, number] => {
    if (x > 1.5) { const k = (x - 1.5) / 1.15; const r = 0.3 * Math.max(0.0001, 1 - k ** 2.2) ** 0.6; return [-0.075 * k * k, r, r]; }
    if (x < -0.9) { const k = Math.min(1, (-0.9 - x) / 1.76) ** 1.7; return [0.185 * k, 0.3 - 0.262 * k, 0.3 - 0.27 * k]; }
    return [0, 0.3, 0.3];
  };
  const { skin, at } = hull(2.65, -2.66, shape);
  patch(b, body, skin, [-PI / 2, 1.5 * PI], [0, 1], { cols: 72, rows: 110 });
  // A grey belly and two ribbons of colour that rise towards the tail.
  patch(b, grey, skin, [-PI / 2 - 0.85, -PI / 2 + 0.85], [at(2.1), at(-1.7)], { out: 0.0015, cols: 24, rows: 60 });
  for (const k of [0, 1]) {
    const m = (a: number) => (k ? PI - a : a);
    const ribbon = (mat: Mat, a: number, wide: number) => sheet(b, mat, 4, 70, (i, j) => { const x = 2.0 - 4.1 * (j / 70); const rise = 0.95 * Math.max(0, (0.2 - x) / 2.3) ** 1.8; return lift(skin, m(a + rise + wide * ((k ? 4 - i : i) / 4) * (1 + rise)), at(x), 0.0025); }, (i, j) => [i * 0.03, j * 0.06], 1);
    ribbon(livery, -0.42, 0.13);
    ribbon(["airframe", "#C9A24A"], -0.24, 0.035);
    for (let i = 0; i < 44; i++) {
      const x = 1.76 - i * 0.078;
      const [a, t] = [m(0.2), at(x)];
      const p = lift(skin, a, t, 0.002);
      const out = lift(skin, a, t, 0.1).sub(p);
      const to = facing([p.x, p.y, p.z], [out.x, out.y, out.z]);
      // Taller than wide.
      const upright = to.multiply(new THREE.Matrix4().makeScale(0.66, 1, 1));
      turned(b, ["enamel", "#9BA2A8"], [[0.024, 0], [0.024, 0.0015], [0.019, 0.0015]], [0, 0, 0], 14, upright);
      turned(b, ["cabin", "#141A20"], [[0.019, 0.001], [0, 0.0014]], [0, 0, 0], 14, upright);
    }
    for (const [x, tall] of [[1.95, 0.5], [-1.78, 0.42]] as const) outline(b, skin, [m(-0.2), m(tall)], [at(x + 0.055), at(x - 0.055)], 0.0035);
    for (const x of [0.34, 0.2]) outline(b, skin, [m(0.02), m(0.36)], [at(x + 0.03), at(x - 0.03)], 0.0025);
    // Flight-deck windows: a level band from the side to the middle post, in three panes.
    const pane = (u: number, h: number) => {
      const y = 0.062 + 0.088 * h;
      let [lo, hi] = [2.0, 2.65];
      for (let i = 0; i < 24; i++) { const x = (lo + hi) / 2; const [mid, r] = shape(x); if (mid + r > y) lo = x; else hi = x; }
      const x = 2.13 + 0.03 * h + (lo - 2.13 - 0.03 * h) * u;
      const [mid, r] = shape(x);
      return lift(skin, m(Math.asin(Math.min(1, (y - mid) / r))), at(x), 0.003);
    };
    for (const [u0, u1] of [[0, 0.3], [0.335, 0.64], [0.675, 0.992]] as const) {
      const edge = (i: number, n: number) => u0 + ((u1 - u0) * i) / n;
      sheet(b, ["enamel", "#10161B"], 12, 5, (i, j) => pane(edge(k ? 12 - i : i, 12), j / 5), (i, j) => [i * 0.02, j * 0.02], 1);
      const round = [...Array.from({ length: 12 }, (_, i) => pane(edge(i, 12), 0)), ...Array.from({ length: 5 }, (_, i) => pane(u1, i / 5)), ...Array.from({ length: 12 }, (_, i) => pane(edge(12 - i, 12), 1)), ...Array.from({ length: 6 }, (_, i) => pane(u0, 1 - i / 5))];
      tube(b, ["enamel", "#8C9399"], round, 0.0035, { cols: 5 });
    }
  }
  tube(b, BARE, [[2.48, -0.12, 0.1], [2.54, -0.15, 0.12], [2.6, -0.15, 0.12]].map(p => v(p as [number, number, number])), 0.004, { cols: 6 });
  turned(b, DARK, [[0.036, 0], [0.03, 0.01], [0, 0.004]], [0, 0, 0], 20, facing([-2.65, 0.183, 0], BACK));

  for (const k of [-1, 1] as const) {
    // Wing, with its bare front edge, flaps, ailerons and the fairings under them.
    const cuts = [{ at: [0.86, -0.19, 0.12], chord: 1.2, thick: 0.15 }, { at: [0.36, -0.13, 0.82], chord: 0.66, thick: 0.075 }, { at: [-0.45, 0.02, 2.08], chord: 0.27, thick: 0.03 }].map(c => ({ ...c, at: [c.at[0], c.at[1], c.at[2]! * k] as V }));
    const wing = foil(b, grey, cuts, [0, 1, 0], { round: 14, rows: 6 });
    hinge(b, wing, [[0.12, 0.74], [0.5, 0.7], [0.78, 0.7], [0.78, 1]], 0.0022);
    hinge(b, wing, [[0.8, 1], [0.8, 0.74], [0.97, 0.74], [0.97, 1]], 0.0022);
    tube(b, BARE, Array.from({ length: 25 }, (_, i) => wing(0.1 + 0.9 * (i / 24), 0.002)), (_, t) => 0.009 - 0.005 * t, { cols: 8 });
    foil(b, livery, [{ at: [-0.46, 0.02, 2.08 * k], chord: 0.26, thick: 0.028 }, { at: [-0.56, 0.09, 2.14 * k], chord: 0.2, thick: 0.02 }, { at: [-0.78, 0.36, 2.2 * k], chord: 0.1, thick: 0.01 }], [0, 0.2, -k], { round: 8 });
    for (const n of [0.24, 0.52, 0.72]) { const p = wing(n, 0.72, -1); tube(b, grey, [v([p.x + 0.12, p.y - 0.005, p.z]), v([p.x, p.y - 0.02, p.z]), v([p.x - 0.22, p.y - 0.015, p.z]), v([p.x - 0.32, p.y + 0.005, p.z])], (_, t) => 0.003 + 0.022 * Math.sin(PI * t) ** 0.6, { cols: 10 }); }
    const tip = wing(1, 0.1);
    turned(b, k > 0 ? GREEN : TAIL, [[0.012, 0], [0.009, 0.012], [0, 0.016]], [0, 0, 0], 12, facing([tip.x + 0.01, tip.y, tip.z], FORWARD));

    // Engine: a polished lip, blue cowl, fan and hot core.
    const [ex, ey, ez] = [0.98, -0.4, 0.76 * k];
    const along = facing([ex, ey, ez], BACK);
    turned(b, livery, [[0.176, 0.035], [0.186, 0.12], [0.186, 0.3], [0.168, 0.47], [0.142, 0.6], [0.138, 0.6]], [0, 0, 0], 44, along);
    turned(b, CHROME, [[0.146, 0.05], [0.145, 0.02], [0.153, 0], [0.166, 0.006], [0.176, 0.036]], [0, 0, 0], 44, along);
    turned(b, DARK, [[0, 0.17], [0.145, 0.17], [0.145, 0.05]].reverse() as [number, number][], [0, 0, 0], 32, along);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * PI * 2;
      const rim = (r: number, turn: number, x: number) => new THREE.Vector3(ex - x, ey + Math.sin(a + turn) * r, ez + Math.cos(a + turn) * r);
      for (const face of [0, 1]) sheet(b, ["steel", "#6C7276"], 1, 3, (p, q) => { const r = 0.045 + 0.098 * (q / 3); return rim(r, ((p === face ? 0.0 : 0.27) + 0.2 * (q / 3)), p === face ? 0.1 : 0.145); }, (p, q) => [p * 0.03, q * 0.03], 1);
    }
    turned(b, TRIM, [[0.05, 0.12], [0.042, 0.08], [0.02, 0.05], [0, 0.043]].reverse() as [number, number][], [0, 0, 0], 24, along);
    turned(b, ["steel", "#5B5450"], [[0.13, 0.5], [0.1, 0.62], [0.082, 0.72], [0.074, 0.72], [0.07, 0.6]], [0, 0, 0], 32, along);
    turned(b, ["steel", "#4A4542"], [[0.062, 0.6], [0.05, 0.74], [0.012, 0.86], [0, 0.862]], [0, 0, 0], 24, along);
    foil(b, grey, [{ at: [0.72, -0.24, ez], chord: 0.62, thick: 0.05 }, { at: [0.5, -0.12, ez], chord: 0.6, thick: 0.05 }], [0, 0, 1], { round: 8, rows: 2 });
    // Tailplane.
    const plane = foil(b, grey, [{ at: [-1.92, 0.14, 0.06 * k], chord: 0.52, thick: 0.05 }, { at: [-2.4, 0.2, 0.86 * k], chord: 0.2, thick: 0.016 }], [0, 1, 0], { round: 10, rows: 6 });
    hinge(b, plane, [[0.14, 0.7], [0.97, 0.7]], 0.0022);
    roundLamp(b, [0.72, -0.12, 0.31 * k], FORWARD, 0.022);
  }
  const fin = foil(b, livery, [{ at: [-1.32, 0.22, 0], chord: 1.0, thick: 0.03 }, { at: [-1.62, 0.36, 0], chord: 0.8, thick: 0.075 }, { at: [-2.3, 1.18, 0], chord: 0.34, thick: 0.028 }], [0, 0, 1], { round: 12, rows: 8 });
  hinge(b, fin, [[0.52, 0.7], [0.97, 0.7]], 0.0025);
  // Two bands of colour across the fin.
  for (const [k0, k1, m] of [[0.6, 0.68, "#C9A24A"], [0.7, 0.73, "#E8EAEA"]] as const) for (const side of [1, -1] as const) sheet(b, ["airframe", m], 14, 2, (i, j) => { const p = fin(k0 + ((k1 - k0) * j) / 2, 0.01 + 0.97 * ((side > 0 ? 14 - i : i) / 14), side); p.z += side * 0.0015; return p; }, (i, j) => [i * 0.05, j * 0.04], 1);
  for (const [x, y] of [[0.4, 0.3], [0.1, -0.31]] as const) turned(b, TAIL, [[0.018, 0], [0.014, 0.018], [0, 0.024]], [0, 0, 0], 14, facing([x, y, 0], [0, Math.sign(y), 0]));
  for (const x of [1.2, -0.4]) foil(b, body, [{ at: [x, 0.295, 0], chord: 0.1, thick: 0.012 }, { at: [x - 0.05, 0.36, 0], chord: 0.05, thick: 0.006 }], [0, 0, 1], { round: 5, rows: 1 });
});

/** A twin-engine, twin-tailed fighter, 4.3 long. */
export const buildFighter = (color: string): House => buildParts(`fighter|${color}`, 42, b => {
  const [skinOf, dark]: [Mat, Mat] = [["warpaint", color], ["warpaint", shade(color, 0.6)]];
  const tall = curve([[-1.7, 0.17], [-1.0, 0.2], [0, 0.22], [0.7, 0.22], [1.2, 0.2], [1.7, 0.145], [2.1, 0.085], [2.38, 0.02], [2.42, 0.002]]);
  const wide = curve([[-1.7, 0.36], [-1.0, 0.4], [-0.2, 0.36], [0.4, 0.27], [1.0, 0.2], [1.7, 0.145], [2.1, 0.085], [2.38, 0.02], [2.42, 0.002]]);
  const { skin, at } = hull(2.42, -1.7, x => [x > 1.2 ? -0.03 * ((x - 1.2) / 1.2) : 0, tall(x), wide(x)], 2.35);
  patch(b, skinOf, skin, [-PI / 2, 1.5 * PI], [0, at(1.86)], { cols: 40, rows: 24, tone: 0.62 });
  patch(b, skinOf, skin, [-PI / 2, 1.5 * PI], [at(1.86), 1], { cols: 64, rows: 70 });
  line(b, DARK, skin, Array.from({ length: 49 }, (_, i) => [(i / 48) * 2 * PI, at(1.86)] as const), 0.003, -0.001);
  tube(b, BARE, [v([2.4, -0.03, 0]), v([2.62, -0.032, 0])], (_, t) => 0.007 - 0.004 * t, { cols: 6 });

  // Canopy over a seat, a panel and a helmet.
  const [front, rear] = [1.42, 0.42];
  const half = (x: number) => Math.sin(PI * Math.min(1, Math.max(0.0001, (x - rear) / (front - rear))) ** 0.82) ** 0.62;
  const glass = hull(front - 0.004, rear + 0.004, x => [0.13, 0.03 + 0.27 * half(x), 0.02 + 0.125 * half(x)]);
  patch(b, ["tint", "#3A3420"], glass.skin, [0.1, PI - 0.1], [0, 1], { cols: 28, rows: 40 });
  for (const a of [0.1, PI - 0.1]) tube(b, dark, Array.from({ length: 31 }, (_, i) => lift(glass.skin, a, 0.002 + (0.996 * i) / 30, 0.003)), 0.011, { cols: 6 });
  for (const x of [1.16, 0.5]) tube(b, dark, Array.from({ length: 21 }, (_, i) => lift(glass.skin, 0.1 + ((PI - 0.2) * i) / 20, glass.at(x), 0.002)), 0.009, { cols: 6 });
  seat(b, ["cloth", "#2E332C"], [0.82, 0.2, 0], 0.15, 0.3);
  soft(b, TRIM, [0.1, 0.09, 0.19], [1.12, 0.23, 0], { round: 0.02 });
  soft(b, ["cloth", "#4A5240"], [0.1, 0.16, 0.17], [0.8, 0.26, 0], { round: 0.045 });
  soft(b, ["enamel", "#C9CDC8"], [0.105, 0.105, 0.095], [0.8, 0.375, 0], { round: 0.048 });
  soft(b, ["enamel", "#15181B"], [0.03, 0.05, 0.08], [0.845, 0.375, 0], { round: 0.014 });

  for (const k of [-1, 1] as const) {
    const V3 = (x: number, y: number, z: number): V => [x, y, z * k];
    // Side intakes, open at the front, that run back into the body.
    const duct = hull(0.86, -0.7, x => { const n = Math.max(0, (0.1 - x) / 0.8); return [-0.05, 0.15 - 0.03 * n, 0.115 - 0.05 * n]; }, 5);
    const moved = (s: number, t: number) => { const p = duct.skin(s, t); p.x -= (p.y + 0.05) * -0.35 * Math.max(0, 1 - t * 2.2); return p.add(new THREE.Vector3(0, 0, 0.31 * k)); };
    patch(b, skinOf, moved, [-PI / 2, 1.5 * PI], [0, 1], { cols: 48, rows: 26 });
    const mouth = Array.from({ length: 49 }, (_, i) => moved((i / 48) * 2 * PI, 0));
    const mid = mouth.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(49);
    sheet(b, DARK, 48, 1, (i, j) => (j ? mouth[i]!.clone().lerp(mid, 0.12) : mid.clone().add(new THREE.Vector3(-0.1, 0, 0))), (i, j) => [i * 0.02, j * 0.1], 0.35);
    tube(b, dark, mouth, 0.008, { cols: 6 });

    // A strake along the nose, the wing, its missile and stores.
    foil(b, skinOf, [{ at: V3(1.3, 0.05, 0.13), chord: 1.5, thick: 0.04 }, { at: V3(0.55, 0.05, 0.42), chord: 0.9, thick: 0.05 }], [0, 1, 0], { round: 8 });
    const wing = foil(b, skinOf, [{ at: V3(0.55, 0.04, 0.3), chord: 1.5, thick: 0.07 }, { at: V3(-0.42, 0.02, 1.48), chord: 0.46, thick: 0.022 }], [0, 1, 0], { round: 12, rows: 10 });
    hinge(b, wing, [[0.12, 1], [0.12, 0.78], [0.55, 0.76], [0.55, 1]], 0.003);
    hinge(b, wing, [[0.58, 1], [0.58, 0.76], [0.95, 0.74], [0.95, 1]], 0.003);
    hinge(b, wing, [[0.12, 0.1], [0.96, 0.16]], 0.0025);
    const missile = (x: number, y: number, z: number, long: number, r: number) => {
      turned(b, ["enamel", "#C4C8C8"], [[r, 0], [r, long]], [0, 0, 0], 16, facing(V3(x, y, z), BACK));
      turned(b, ["enamel", "#3A3E40"], [[r, 0], [r * 0.8, r * 1.8], [0, r * 3.6]], [0, 0, 0], 16, facing(V3(x, y, z), FORWARD));
      for (let i = 0; i < 4; i++) for (const [n, size] of [[0.12, 1.6], [0.86, 2.4]] as const) { const a = PI / 4 + (i * PI) / 2; const w: V = [0, Math.sin(a), Math.cos(a)]; const root = V3(x - long * n, y, z); foil(b, ["enamel", "#8D9294"], [{ at: [root[0], root[1] + w[1] * r * 0.8, root[2] + w[2] * r * 0.8], chord: r * 3, thick: 0.004 }, { at: [root[0] - r * 1.6, root[1] + w[1] * r * (1 + size), root[2] + w[2] * r * (1 + size)], chord: r * 1.2, thick: 0.002 }], [0, w[2], -w[1]], { round: 3, rows: 1 }); }
    };
    missile(0.02, 0.02, 1.51, 0.62, 0.02);
    missile(0.12, -0.13, 1.0, 0.72, 0.026);
    soft(b, dark, [0.36, 0.09, 0.025], V3(-0.22, -0.05, 1.0), { round: 0.01 });
    turned(b, skinOf, [[0.001, 0], [0.04, 0.12], [0.068, 0.3], [0.072, 0.6], [0.055, 0.95], [0.001, 1.2]].reverse() as [number, number][], [0, 0, 0], 24, facing(V3(-0.88, -0.2, 0.66), FORWARD));
    soft(b, dark, [0.4, 0.13, 0.028], V3(-0.22, -0.09, 0.66), { round: 0.01 });

    // Leaning fins and all-moving tailplanes.
    const fin = foil(b, skinOf, [{ at: V3(-0.72, 0.12, 0.3), chord: 0.86, thick: 0.05 }, { at: V3(-1.25, 0.86, 0.5), chord: 0.36, thick: 0.016 }], [0, 0.26, -k], { round: 10, rows: 8 });
    hinge(b, fin, [[0.12, 1], [0.12, 0.72], [0.7, 0.72], [0.7, 1]], 0.003);
    foil(b, dark, [{ at: V3(-1.232, 0.835, 0.493), chord: 0.375, thick: 0.022 }, { at: V3(-1.3, 0.92, 0.516), chord: 0.32, thick: 0.014 }], [0, 0.26, -k], { round: 8, rows: 1 });
    foil(b, skinOf, [{ at: V3(-1.12, -0.02, 0.34), chord: 0.78, thick: 0.04 }, { at: V3(-1.72, -0.04, 0.98), chord: 0.32, thick: 0.014 }], [0, 1, 0], { round: 10, rows: 6 });

    // Nozzle: petals round a hot core.
    const pipe = facing(V3(-1.62, 0, 0.185), BACK);
    turned(b, ["steel", "#55504C"], [[0.165, 0], [0.168, 0.1], [0.15, 0.26], [0.128, 0.37], [0.12, 0.37], [0.138, 0.2], [0.13, 0.04]], [0, 0, 0], 40, pipe);
    turned(b, HOT, [[0.135, 0.06], [0.07, 0.04], [0, 0.03]], [0, 0, 0], 28, pipe);
    turned(b, DARK, [[0.075, 0.05], [0.04, 0.12], [0, 0.14]], [0, 0, 0], 20, pipe);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2; const p = (r: number, x: number) => new THREE.Vector3(-1.62 - x, Math.sin(a) * r, 0.185 * k + Math.cos(a) * r); tube(b, ["steel", "#37322F"], [p(0.169, 0.1), p(0.153, 0.25), p(0.129, 0.37)], 0.005, { cols: 5 }); }
    const tip = wing(1, 0.05);
    turned(b, k > 0 ? GREEN : TAIL, [[0.012, 0], [0, 0.014]], [0, 0, 0], 10, facing([tip.x - 0.12, tip.y + 0.012, tip.z], [0, 1, 0]));
    // A plain roundel on the wing.
    const spot = wing(0.52, 0.42);
    for (const [r, m] of [[0.12, dark], [0.075, skinOf]] as const) turned(b, m, [[r, 0], [0, 0.0005]], [0, r < 0.1 ? 0.001 : 0, 0], 32, facing([spot.x, spot.y + 0.006, spot.z], [0.02, 1, 0.01 * k]));
    outline(b, skin, k > 0 ? [0.3, 0.75] : [PI - 0.75, PI - 0.3], [at(1.75), at(1.5)], 0.0025);
    outline(b, skin, k > 0 ? [0.95, 1.35] : [PI - 1.35, PI - 0.95], [at(-0.2), at(-0.65)], 0.0025);
  }
});

/** Where the helicopter's two rotors turn. */
export const ROTOR: V = [0.2, 1.24, 0];
export const TAIL_ROTOR: V = [-2.2, 0.86, 0.12];

export const buildHelicopter = (color: string): House => buildParts(`helicopter|${color}`, 43, b => {
  const [paint, band]: [Mat, Mat] = [["airframe", color], ["airframe", "#E4E3DC"]];
  const top = curve([[-0.95, 0.76], [-0.7, 0.86], [-0.3, 0.96], [0.2, 1.0], [0.6, 0.95], [0.95, 0.76], [1.2, 0.52], [1.32, 0.34], [1.35, 0.24]]);
  const low = curve([[-0.95, 0.5], [-0.7, 0.3], [-0.3, 0.1], [0.2, 0.03], [0.7, 0.03], [1.0, 0.07], [1.22, 0.14], [1.32, 0.19], [1.35, 0.23]]);
  const wide = curve([[-0.95, 0.13], [-0.7, 0.28], [-0.3, 0.44], [0.2, 0.5], [0.6, 0.48], [0.95, 0.38], [1.2, 0.22], [1.32, 0.09], [1.35, 0.01]]);
  const { skin, at } = hull(1.35, -0.95, x => [(top(x) + low(x)) / 2, (top(x) - low(x)) / 2, wide(x)], 2.5);
  const sides = (a: number, c: number) => [[a, c], [PI - c, PI - a]] as [number, number][];
  glazed(b, paint, skin, [
    ...sides(0.16, PI / 2 - 0.05).map(s => ({ s, t: [at(1.27), at(0.72)] as const })),
    ...sides(-1.0, -0.42).map(s => ({ s: (s[0] < -0.5 ? s : s) as [number, number], t: [at(1.24), at(0.9)] as const })),
    ...sides(0.12, 0.98).map(s => ({ s, t: [at(0.62), at(0.2)] as const })),
    ...sides(0.12, 0.98).map(s => ({ s, t: [at(0.1), at(-0.38)] as const })),
  ], { from: -PI / 2, to: 1.5 * PI + 0, dense: 14, tall: 60, deep: 0.006 });
  for (const k of [0, 1]) {
    const m = (a: number) => (k ? PI - a : a);
    const strip = (mat: Mat, a: number, c: number, x1: number, x0: number, out: number) => patch(b, mat, skin, k ? [m(c), m(a)] : [a, c], [at(x1), at(x0)], { out, cols: 4, rows: 40 });
    strip(band, -0.34, -0.16, 1.1, -0.93, 0.003);
    strip(["airframe", "#C9A24A"], -0.4, -0.36, 1.1, -0.93, 0.003);
    for (const [x1, x0] of [[0.67, 0.15], [0.14, -0.43]] as const) outline(b, skin, [m(-0.72), m(1.08)], [at(x1), at(x0)], 0.0045);
    for (const x of [0.24, -0.34]) { const p = lift(skin, m(-0.05), at(x), 0.012); soft(b, CHROME, [0.075, 0.016, 0.014], [p.x, p.y, p.z], { round: 0.006 }); }
  }
  // Cabin.
  soft(b, DARK, [1.3, 0.05, 0.6], [0.25, 0.21, 0], { round: 0.02 });
  for (const z of [-0.2, 0.2]) seat(b, ["cloth", "#3B3F45"], [0.55, 0.36, z], 0.3, 0.5);
  seat(b, ["cloth", "#3B3F45"], [-0.12, 0.36, 0], 0.74, 0.5);
  soft(b, TRIM, [0.12, 0.2, 0.46], [0.98, 0.38, 0], { round: 0.03 });
  for (const z of [-0.2, 0.2]) tube(b, TRIM, bend([[0.76, 0.18, z], [0.82, 0.34, z], [0.78, 0.48, z]], 10), 0.011, { cols: 6 });

  // Engine housing, its intake and exhaust, and the mast.
  const cowl = hull(0.62, -1.0, x => { const k = Math.min(1, Math.max(0.0001, (0.62 - x) / 0.5)) ** 0.5; const n = Math.max(0, (-0.35 - x) / 0.65); return [0.93 - 0.12 * n, (0.19 - 0.08 * n) * k + 0.002, (0.25 - 0.13 * n) * k + 0.002]; }, 2.6);
  patch(b, paint, cowl.skin, [-0.4, PI + 0.4], [0, 1], { cols: 40, rows: 44 });
  for (const k of [-1, 1] as const) {
    const a = k > 0 ? 0.35 : PI - 0.35;
    for (let i = 0; i < 6; i++) line(b, DARK, cowl.skin, [[a - 0.22, cowl.at(-0.02 - i * 0.05)], [a + 0.22, cowl.at(-0.02 - i * 0.05)]], 0.008, 0.001);
    tube(b, ["steel", "#6A625C"], bend([[-0.42, 0.97, 0.12 * k], [-0.56, 1.03, 0.2 * k], [-0.7, 1.06, 0.25 * k]], 12), 0.055, { cols: 18 });
    turned(b, DARK, [[0.05, 0.002], [0, 0.002]], [0, 0, 0], 18, facing([-0.7, 1.06, 0.25 * k], [-1, 0.2, 0.32 * k]));
  }
  turned(b, TRIM, [[0.11, 1.08], [0.075, 1.12], [0.04, 1.14], [0.034, 1.24], [0, 1.24]], [ROTOR[0], 0, 0], 24);

  // Boom, fin, tailplane and the guard under the tail rotor.
  const boom = hull(-0.8, -2.26, x => { const k = (-0.8 - x) / 1.46; return [0.64 + 0.14 * k, 0.15 - 0.085 * k, 0.14 - 0.08 * k]; });
  patch(b, paint, boom.skin, [-PI / 2, 1.5 * PI], [0, 1], { cols: 32, rows: 24 });
  patch(b, band, boom.skin, [-PI / 2, 1.5 * PI], [boom.at(-1.72), boom.at(-1.86)], { out: 0.002, cols: 32, rows: 3 });
  foil(b, paint, [{ at: [-1.94, 0.74, 0], chord: 0.42, thick: 0.05 }, { at: [-2.2, 1.24, 0], chord: 0.24, thick: 0.03 }], [0, 0, 1], { round: 10, rows: 6 });
  foil(b, paint, [{ at: [-1.98, 0.8, 0], chord: 0.36, thick: 0.045 }, { at: [-2.18, 0.46, 0], chord: 0.2, thick: 0.02 }], [0, 0, 1], { round: 8, rows: 4 });
  for (const k of [-1, 1]) { foil(b, paint, [{ at: [-1.5, 0.71, 0.05 * k], chord: 0.24, thick: 0.03 }, { at: [-1.54, 0.71, 0.46 * k], chord: 0.2, thick: 0.02 }], [0, 1, 0], { round: 8 }); foil(b, paint, [{ at: [-1.5, 0.6, 0.46 * k], chord: 0.24, thick: 0.016 }, { at: [-1.54, 0.84, 0.46 * k], chord: 0.2, thick: 0.016 }], [0, 0, 1], { round: 6 }); turned(b, k > 0 ? GREEN : TAIL, [[0.016, 0], [0, 0.02]], [0, 0, 0], 12, facing([-1.6, 0.72, 0.47 * k], [0, 0, k])); }
  tube(b, BARE, bend([[-2.1, 0.5, 0], [-2.34, 0.42, 0], [-2.5, 0.56, 0]], 14), 0.011, { cols: 8 });
  turned(b, BARE, [[0.045, 0], [0.045, 0.07], [0.03, 0.1], [0, 0.1]], [0, 0, 0], 20, facing([TAIL_ROTOR[0], TAIL_ROTOR[1], 0.01], [0, 0, 1]));
  turned(b, TAIL, [[0.026, 0], [0.02, 0.03], [0, 0.038]], [0, 0, 0], 16, facing([-1.35, 0.785, 0], [0, 1, 0]));
  roundLamp(b, [1.12, 0.075, 0], [1, -0.5, 0], 0.05);

  // Skids on bent legs, with a step.
  for (const k of [-1, 1]) {
    tube(b, BARE, bend([[1.24, -0.06, 0.52 * k], [1.12, -0.16, 0.52 * k], [0.94, -0.185, 0.52 * k], [0.2, -0.185, 0.52 * k], [-0.62, -0.185, 0.52 * k]], 40), 0.028, { cols: 12 });
    for (const x of [0.72, -0.18]) tube(b, BARE, bend([[x, 0.07, 0], [x, 0.05, 0.24 * k], [x, -0.04, 0.42 * k], [x, -0.18, 0.52 * k]], 16), 0.022, { cols: 10 });
    b.pole(DARK, [0.62, -0.02, 0.5 * k], [0.02, -0.02, 0.5 * k], 0.018);
    for (const x of [0.62, 0.02]) b.pole(BARE, [x, -0.02, 0.5 * k], [x, -0.18, 0.52 * k], 0.01);
  }
});

/** Rotors at their own middle, to be turned: the main one round y, the tail one round z. */
export const buildRotor = (): House => buildParts("rotor", 44, b => {
  turned(b, BARE, [[0.001, -0.06], [0.06, -0.05], [0.07, 0.0], [0.05, 0.05], [0.001, 0.06]].reverse() as [number, number][], [0, 0, 0], 20);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2;
    const way = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const side = new THREE.Vector3(-way.z, 0, way.x);
    b.pole(BARE, way.clone().multiplyScalar(0.04).toArray() as V, way.clone().multiplyScalar(0.3).toArray() as V, 0.02);
    // A long thin blade, bowed up a little by its lift, with a pale tip.
    for (const [m, r0, r1] of [[["enamel", "#25282B"], 0.22, 1.68], [["enamel", "#D9B63C"], 1.68, 1.8]] as [Mat, number, number][]) for (const face of [1, -1]) sheet(b, m, 6, 14, (p, q) => {
      const [u, r] = [(p / 3 - 1) * -face, r0 + ((r1 - r0) * q) / 14];
      return way.clone().multiplyScalar(r).addScaledVector(side, u * 0.062).setY(0.022 * r * r + face * 0.011 * Math.sqrt(Math.max(0, 1 - u * u)) - u * 0.008);
    }, (p, q) => [p * 0.02, q * 0.1], 1);
  }
});
export const buildTailRotor = (): House => buildParts("tail-rotor", 45, b => {
  turned(b, BARE, [[0.03, -0.02], [0.03, 0.03], [0, 0.034]], [0, 0, 0], 16, facing([0, 0, 0], [0, 0, 1]));
  for (const k of [-1, 1]) { soft(b, ["enamel", "#25282B"], [0.3, 0.055, 0.012], [0.17 * k, 0, 0.01], { round: 0.005 }); soft(b, ["enamel", "#D9B63C"], [0.04, 0.056, 0.013], [0.335 * k, 0, 0.01], { round: 0.005 }); }
});
