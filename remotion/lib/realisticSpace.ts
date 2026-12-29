/** The spaceship and space station of the realistic look, about their own middles. Drawn by `realistic/Space.tsx`. Pure. The ship's nose points to +x; the station's truss lies along x and its modules along z. */
import * as THREE from "three";
import { curve, DARK, facing, foil, hull, line, patch, TRIM } from "./realisticBody.ts";
import { buildParts } from "./realisticFurniture.ts";
import { type Builder, type House, type Mat, type V, v } from "./realisticHouse.ts";
import { bend, soft, tube, turned } from "./realisticShapes.ts";

const PI = Math.PI;
const SIDES = [-1, 1] as const;
const row = (from: number, step: number, n: number) => Array.from({ length: n }, (_, i) => from + step * i);
const STEEL: Mat = ["steel", "#B4B9BC"];
const NOZZLE: Mat = ["steel", "#5E5753"];

/** Main engines: height, side and mouth radius. Their mouths are at `TAIL_X`. */
export const SHIP_ENGINES = [[0.12, 0, 0.088], [-0.055, -0.115, 0.088], [-0.055, 0.115, 0.088]] as const;
export const TAIL_X = -1.14;
export const buildSpaceship = (color: string): House => buildParts(`spaceship|${color}`, 111, b => {
  const [white, tile, edge]: [Mat, Mat, Mat] = [["airframe", color], ["panel", "#2A2C30"], ["panel", "#3C3F44"]];
  const top = curve([[-0.96, 0.235], [-0.5, 0.25], [0.3, 0.25], [0.55, 0.235], [0.72, 0.17], [0.9, 0.075], [1.02, 0.01], [1.08, -0.06]]);
  const foot = curve([[-0.96, -0.2], [0.4, -0.215], [0.8, -0.2], [1.0, -0.15], [1.08, -0.075]]);
  const wide = curve([[-0.96, 0.235], [0.4, 0.235], [0.7, 0.19], [0.92, 0.115], [1.03, 0.055], [1.08, 0.004]]);
  const body = hull(1.08, -0.96, x => [(top(x) + foot(x)) / 2, Math.max(0.004, (top(x) - foot(x)) / 2), wide(x)], 2.6);
  const { skin, at } = body;
  // White blankets above, dark tiles below and round the nose.
  patch(b, white, skin, [-0.32, PI + 0.32], [at(0.9), 1], { cols: 48, rows: 60 });
  patch(b, tile, skin, [PI + 0.32, 2 * PI - 0.32], [at(0.9), 1], { cols: 36, rows: 60 });
  patch(b, tile, skin, [0, 2 * PI], [0, at(0.9)], { cols: 56, rows: 20 });
  // Tile rows underneath and panel lines on top.
  for (const x of row(-0.84, 0.12, 14)) line(b, edge, skin, row(PI + 0.36, (PI - 0.72) / 20, 21).map(s => [s, at(x)] as const), 0.0014, 0.0012);
  for (const s of [PI / 2 - 0.62, PI / 2 + 0.62]) line(b, ["panel", "#8F9498"], skin, row(-0.88, 0.07, 19).map(x => [s, at(x)] as const), 0.0022, 0.001);
  for (const x of [-0.88, -0.42, 0.04, 0.38]) line(b, ["panel", "#8F9498"], skin, row(PI / 2 - 0.62, 0.062, 21).map(s => [s, at(x)] as const), 0.0018, 0.001);
  // Flight deck windows: six round the front and two overhead.
  for (const s of SIDES) {
    for (const [k, [s0, s1]] of ([[0.03, 0.36], [0.42, 0.76], [0.82, 1.12]] as const).entries()) {
      const from = PI / 2 + s * s0, to = PI / 2 + s * s1;
      const [t0, t1] = [at(0.79 - 0.03 * k), at(0.69 - 0.035 * k)];
      patch(b, ["panel", "#2A2C30"], skin, [Math.min(from, to) - 0.03, Math.max(from, to) + 0.03], [t0 - 0.006, t1 + 0.006], { cols: 8, rows: 6, out: 0.002 });
      patch(b, ["enamel", "#0D151B"], skin, [Math.min(from, to), Math.max(from, to)], [t0, t1], { cols: 8, rows: 6, out: 0.0045 });
    }
    patch(b, ["enamel", "#0D151B"], skin, s > 0 ? [PI / 2 + 0.1, PI / 2 + 0.42] : [PI / 2 - 0.42, PI / 2 - 0.1], [at(0.54), at(0.47)], { cols: 6, rows: 6, out: 0.003 });
    // Crew hatch, thruster ports by the nose, and a stripe.
    patch(b, ["panel", "#9BA0A3"], skin, s > 0 ? [0.12, 0.52] : [PI - 0.52, PI - 0.12], [at(0.52), at(0.4)], { cols: 6, rows: 6, out: 0.002 });
    for (const x of [0.93, 0.965]) { const p = skin(s > 0 ? 0.75 : PI - 0.75, at(x)); turned(b, NOZZLE, [[0.006, 0], [0.012, 0.004], [0.01, 0.002], [0, -0.002]], [0, 0, 0], 14, facing([p.x, p.y, p.z], [0, 0.6, s])); }
    patch(b, ["enamel", "#A3221E"], skin, s > 0 ? [0.0, 0.07] : [PI - 0.07, PI], [at(0.3), at(-0.7)], { cols: 3, rows: 30, out: 0.0018 });

    // Double delta wing with a dark front edge and moving flaps at the back.
    const cuts = [{ at: [0.42, -0.13, 0.19 * s] as V, chord: 1.28, thick: 0.07 }, { at: [-0.02, -0.14, 0.4 * s] as V, chord: 0.86, thick: 0.062 }, { at: [-0.52, -0.125, 0.92 * s] as V, chord: 0.33, thick: 0.03 }];
    const wing = foil(b, white, cuts, [0, 1, 0], { round: 16, rows: 10 });
    foil(b, tile, cuts.map(c => ({ at: [c.at[0] + 0.012, c.at[1] - 0.004, c.at[2]] as V, chord: c.chord * 0.12, thick: c.thick * 0.72 })), [0, 1, 0], { round: 10, rows: 10 });
    for (const c of [0.78]) tube(b, DARK, row(0.08, 0.044, 21).map(k => wing(k, c).add(new THREE.Vector3(0, 0.001, 0))), 0.0022, { cols: 5 });
    tube(b, DARK, row(0.78, 0.02, 12).map(c => wing(0.55, c).add(new THREE.Vector3(0, 0.001, 0))), 0.0022, { cols: 5 });
    // Engine pods beside the fin.
    const pod = curve([[-1.0, 0.085], [-0.86, 0.098], [-0.66, 0.085], [-0.5, 0.04], [-0.42, 0.004]]);
    const shell = hull(-0.42, -1.0, x => [0.17, pod(x), pod(x) * 1.05]);
    const shifted = (q: number, t: number) => shell.skin(q, t).add(new THREE.Vector3(0, 0, 0.155 * s));
    patch(b, white, shifted, [0, 2 * PI], [0, 1], { cols: 30, rows: 24 });
    turned(b, TRIM, [[0.088, 0], [0, 0.002]], [0, 0, 0], 24, facing([-1.0, 0.17, 0.155 * s], [-1, 0, 0]));
    turned(b, NOZZLE, [[0.018, 0], [0.025, 0.03], [0.045, 0.08], [0.041, 0.08], [0.016, 0.01]], [0, 0, 0], 24, facing([-1.0, 0.19, 0.155 * s], [-1, 0.08, 0]));
  }
  const fin = foil(b, white, [{ at: [-0.4, 0.2, 0], chord: 0.58, thick: 0.05 }, { at: [-0.86, 0.72, 0], chord: 0.27, thick: 0.026 }], [0, 0, 1], { round: 14, rows: 12 });
  foil(b, tile, [{ at: [-0.39, 0.2, 0], chord: 0.06, thick: 0.034 }, { at: [-0.852, 0.72, 0], chord: 0.03, thick: 0.018 }], [0, 0, 1], { round: 10, rows: 8 });
  for (const s of SIDES) {
    tube(b, DARK, row(0.06, 0.044, 22).map(k => fin(k, 0.66, s)), 0.002, { cols: 5 });
    const f = b.on(["enamel", "#A3221E"]);
    for (let i = 0; i < 6; i++) { const [k0, k1] = [0.6 + i * 0.03, 0.63 + i * 0.03]; const q = [fin(k0, 0.64, s), fin(k0, 0.12, s), fin(k1, 0.12, s), fin(k1, 0.64, s)].map(p => p.add(new THREE.Vector3(0, 0, 0.0015 * s))); f.quad(s > 0 ? q : q.reverse(), [[0, 0], [0.2, 0], [0.2, 0.02], [0, 0.02]], 1); }
  }
  // The back wall, the body flap and three bells with cooling tubes.
  const back = row(0, 1, 40).map(i => skin((i / 40) * 2 * PI, 1));
  b.on(TRIM).quad(back.slice().reverse(), back.map(p => [p.z, p.y] as [number, number]), 1);
  soft(b, tile, [0.2, 0.03, 0.38], [-1.05, -0.195, 0], { round: 0.012, turn: [0, 0, 0.06] });
  for (const [y, z, r] of SHIP_ENGINES) {
    const to = facing([-0.95, y, z], [-1, 0, 0]);
    turned(b, NOZZLE, [[0.05, -0.03], [0.05, 0.02], [0.032, 0.05], [0.05, 0.085], [r * 0.82, 0.14], [r, 0.19], [r * 0.95, 0.19], [r * 0.76, 0.14], [0.03, 0.06]], [0, 0, 0], 40, to);
    turned(b, DARK, [[0.034, 0.062], [0, 0.062]], [0, 0, 0], 18, to);
    for (const [k, q] of [[0.088, 0.056], [0.14, r * 0.83], [0.186, r]] as const) turned(b, STEEL, [[q, k - 0.004], [q + 0.004, k], [q, k + 0.004]], [0, 0, 0], 32, to);
  }
});

/** A row of open square bays with a diagonal in each face. */
function truss(b: Builder, x0: number, x1: number, r: number, n: number): void {
  const p = (x: number, y: number, z: number) => new THREE.Vector3(x, y * r, z * r);
  for (const y of SIDES) for (const z of SIDES) tube(b, STEEL, [p(x0, y, z), p(x1, y, z)], 0.0065, { cols: 6 });
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    for (const s of SIDES) { tube(b, STEEL, [p(x, s, -1), p(x, s, 1)], 0.005, { cols: 5 }); tube(b, STEEL, [p(x, -1, s), p(x, 1, s)], 0.005, { cols: 5 }); }
    if (i === n) break;
    const [y, x2] = [i % 2 ? 1 : -1, x0 + ((x1 - x0) * (i + 1)) / n];
    for (const s of SIDES) { tube(b, STEEL, [p(x, y, s), p(x2, -y, s)], 0.0042, { cols: 5 }); tube(b, STEEL, [p(x, s, y), p(x2, s, -y)], 0.0042, { cols: 5 }); }
  }
}
/** A pressurised module between two points: end cones, hoops, shields and handrails. */
function room(b: Builder, m: Mat, from: V, to: V, r: number): void {
  const way = v(to).sub(v(from));
  const long = way.length();
  const at = facing(from, [way.x, way.y, way.z]);
  const cone = Math.min(0.055, long * 0.16);
  turned(b, m, [[r * 0.5, 0], [r * 0.55, 0.012], [r * 0.9, cone], [r, cone + 0.008], [r, long - cone - 0.008], [r * 0.9, long - cone], [r * 0.55, long - 0.012], [r * 0.5, long]], [0, 0, 0], 48, at);
  for (const y of [0.004, long - 0.004]) turned(b, STEEL, [[r * 0.5, y - 0.012], [r * 0.58, y - 0.008], [r * 0.58, y + 0.008], [r * 0.5, y + 0.012]], [0, 0, 0], 36, at);
  const n = Math.max(2, Math.round((long - 2 * cone) / 0.095));
  for (let i = 0; i <= n; i++) { const y = cone + 0.01 + ((long - 2 * cone - 0.02) * i) / n; turned(b, ["panel", "#8D9194"], [[r, y - 0.003], [r + 0.0032, y], [r, y + 0.003]], [0, 0, 0], 48, at); }
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * 2 * PI + 0.7;
    const on = (y: number, out: number) => new THREE.Vector3(Math.cos(a) * (r + out), y, Math.sin(a) * (r + out)).applyMatrix4(at);
    tube(b, ["enamel", "#C9A24A"], [on(cone + 0.03, 0), on(cone + 0.035, 0.011), on(long - cone - 0.035, 0.011), on(long - cone - 0.03, 0)], 0.0022, { cols: 5 });
    const s = a + 0.55;
    const box = new THREE.Vector3(Math.cos(s) * r, long * (0.3 + 0.13 * k), Math.sin(s) * r);
    soft(b, k % 2 ? ["goldfoil", "#B98A3A"] : ["panel", "#DADCDB"], [0.03, 0.05, 0.04], [0, 0, 0], { round: 0.006, base: at.clone().multiply(new THREE.Matrix4().makeRotationY(-s).setPosition(box)) });
  }
}
export const buildSpaceStation = (color: string): House => buildParts(`space-station|${color}`, 112, b => {
  const skin: Mat = ["panel", color];
  truss(b, -1.66, 1.66, 0.05, 30);
  for (const x of [-0.9, -0.3, 0.3, 0.9]) soft(b, ["goldfoil", "#B98A3A"], [0.12, 0.06, 0.07], [x, 0.01, 0], { round: 0.008 });
  // Labs and nodes in a line, two across, and a lock on top.
  const y = -0.17;
  room(b, skin, [0, y, -0.98], [0, y, -0.5], 0.112);
  room(b, ["panel", "#C9CBC6"], [0, y, -0.49], [0, y, 0.02], 0.13);
  room(b, skin, [0, y, 0.03], [0, y, 0.44], 0.13);
  room(b, ["panel", "#D7D5CC"], [0, y, 0.45], [0, y, 0.72], 0.115);
  room(b, skin, [0.13, y, 0.58], [0.56, y, 0.58], 0.115);
  room(b, skin, [-0.13, y, 0.58], [-0.5, y, 0.58], 0.115);
  room(b, ["panel", "#C9CBC6"], [0.12, y, -0.18], [0.34, y, -0.18], 0.085);
  tube(b, STEEL, [v([0, -0.05, -0.05]), v([0, y + 0.1, -0.05])], 0.03, { cols: 10 });
  // Cupola: six slanted windows and a round one.
  const dome = facing([0, y - 0.12, 0.2], [0, -1, 0]);
  turned(b, skin, [[0.075, -0.02], [0.075, 0.02], [0.07, 0.03]], [0, 0, 0], 36, dome);
  turned(b, ["enamel", "#0F1A22"], [[0.07, 0.03], [0.042, 0.066], [0, 0.068]], [0, 0, 0], 6, dome);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI; const p = (r: number, h: number) => new THREE.Vector3(Math.cos(a) * r, h, Math.sin(a) * r).applyMatrix4(dome); tube(b, skin, [p(0.071, 0.03), p(0.043, 0.067)], 0.005, { cols: 5 }); }
  turned(b, skin, [[0.046, 0.066], [0.042, 0.073], [0.036, 0.068]], [0, 0, 0], 30, dome);

  // Eight long wings: cells on both faces, a mast down the middle and boxes at the root.
  for (const x of [-1.56, -1.08, 1.08, 1.56]) for (const s of SIDES) {
    const tip = 1.24 * s;
    soft(b, ["panel", "#A9ACA9"], [0.34, 0.03, 0.045], [x, 0, 0.13 * s], { round: 0.006 });
    turned(b, STEEL, [[0.03, 0], [0.03, 0.06]], [0, 0, 0], 16, facing([x, 0, 0.05 * s], [0, 0, s]));
    tube(b, STEEL, [v([x, 0.004, 0.1 * s]), v([x, 0.004, tip])], 0.0075, { cols: 7 });
    soft(b, ["panel", "#A9ACA9"], [0.34, 0.018, 0.02], [x, 0, tip], { round: 0.004 });
    for (const e of SIDES) {
      const [x0, x1] = [x + e * 0.014, x + e * 0.17];
      const [l, r] = [Math.min(x0, x1), Math.max(x0, x1)];
      const [n, f] = [Math.min(0.16 * s, tip), Math.max(0.16 * s, tip)];
      const [u, w] = [Math.round(((r - l) * 2.4) / 0.068) * 0.068, Math.round(((f - n) * 2.4) / 0.068) * 0.068];
      const laid: [number, number][] = [[0, 0], [u, 0], [u, w], [0, w]];
      b.on(["solar", "#1A2350"]).quad([[l, 0.003, f], [r, 0.003, f], [r, 0.003, n], [l, 0.003, n]].map(q => v(q as unknown as V)), laid, 1);
      b.on(["goldfoil", "#A9762F"]).quad([[l, -0.003, n], [r, -0.003, n], [r, -0.003, f], [l, -0.003, f]].map(q => v(q as unknown as V)), laid, 0.9);
      for (let k = 1; k < 9; k++) b.box(["panel", "#B79A5E"], [r - l, 0.0045, 0.003], [(l + r) / 2, 0.003, n + ((f - n) * k) / 9], [0, 0, 0], undefined, 1);
    }
  }
  // White radiators, folded like a screen, hang behind the truss.
  for (const x of [-0.56, 0.56]) for (let k = 0; k < 7; k++) {
    const z = -0.14 - k * 0.088;
    soft(b, ["enamel", "#EDEFEE"], [0.3, 0.008, 0.09], [x, 0.004 * (k % 2 ? 1 : -1), z], { round: 0.003, turn: [k % 2 ? 0.1 : -0.1, 0, 0] });
    for (const e of row(-0.12, 0.04, 7)) b.box(["panel", "#C4C8C8"], [0.0025, 0.0095, 0.084], [x + e, 0.004 * (k % 2 ? 1 : -1), z], [k % 2 ? 0.1 : -0.1, 0, 0]);
  }
  // A robot arm at work, and dishes.
  const arm = [[0.24, 0.06, 0.02], [0.3, 0.3, 0.1], [0.52, 0.44, 0.3], [0.62, 0.32, 0.42]] as const;
  for (let i = 0; i + 1 < arm.length; i++) { tube(b, ["enamel", "#E4E2DA"], [v(arm[i]!), v(arm[i + 1]!)], 0.013, { cols: 10 }); turned(b, ["panel", "#84888A"], [[0, -0.024], [0.02, -0.024], [0.02, 0.024], [0, 0.024]], [arm[i + 1]![0], arm[i + 1]![1], arm[i + 1]![2]], 16); }
  for (const [x, up] of [[-0.24, 0.24], [-0.72, 0.18]] as const) {
    tube(b, STEEL, [v([x, 0.05, 0]), v([x, up, 0])], 0.006, { cols: 6 });
    turned(b, ["enamel", "#E9EAE6"], [[0.075, 0.034], [0.05, 0.014], [0, 0], [0, -0.004], [0.052, 0.009], [0.078, 0.034]], [0, 0, 0], 32, facing([x, up, 0], [0.3, 1, 0.5]));
    tube(b, STEEL, [v([x, up, 0]), v([x + 0.018, up + 0.06, 0.03])], 0.003, { cols: 5 });
  }
  // A visiting capsule, nose to the port, with small wings.
  const ferry = facing([0, y, -1.0], [0, 0, -1]);
  turned(b, ["panel", "#6E7468"], [[0.03, 0], [0.05, 0.02], [0.075, 0.05], [0.082, 0.1], [0.075, 0.14], [0.05, 0.15], [0.052, 0.16], [0.068, 0.24], [0.072, 0.25], [0.072, 0.38], [0.082, 0.42], [0.06, 0.425], [0, 0.425]], [0, 0, 0], 40, ferry);
  turned(b, NOZZLE, [[0.018, 0.42], [0.034, 0.465], [0.03, 0.465], [0.012, 0.43]], [0, 0, 0], 22, ferry);
  for (const s of SIDES) {
    b.on(["solar", "#1A2350"]).quad([[s > 0 ? 0.08 : -0.42, y + 0.004, -1.28], [s > 0 ? 0.42 : -0.08, y + 0.004, -1.28], [s > 0 ? 0.42 : -0.08, y + 0.004, -1.38], [s > 0 ? 0.08 : -0.42, y + 0.004, -1.38]].map(q => v(q as unknown as V)), [[0, 0], [0.816, 0], [0.816, 0.272], [0, 0.272]], 1);
    soft(b, ["panel", "#8A8E88"], [0.35, 0.006, 0.104], [s * 0.25, y, -1.33], { round: 0.002 });
  }
  tube(b, STEEL, bend([[0.07, y + 0.06, -1.1], [0.12, y + 0.1, -1.12], [0.16, y + 0.1, -1.16]], 8), 0.004, { cols: 5 });
});
