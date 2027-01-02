/**
 * Realistic TV, clock, standing fan and chandelier, in the places and sizes of `DRESSING_FOOTPRINT`. The parts that
 * move are built on their own. Drawn by `realistic/Fixtures.tsx`. Pure, in metres.
 */
import * as THREE from "three";
import { buildParts } from "./realisticFurniture.ts";
import { type Builder, type House, type Mat, shade, type V, v } from "./realisticHouse.ts";
import { bend, sheet, soft, tube, turned } from "./realisticShapes.ts";

export const FIXTURES = ["tv", "clock", "electric-fan", "chandelier"] as const;
export type Fixture = (typeof FIXTURES)[number];
export const isFixture = (kind: string): kind is Fixture => (FIXTURES as readonly string[]).includes(kind);
export const FIXTURE_COLOR: Record<Fixture, string> = { tv: "#1B1C1F", clock: "#F1EDE2", "electric-fan": "#4F8F88", chandelier: "#B08D4E" };

const PI = Math.PI;
const STEEL: Mat = ["steel", "#B9BEC2"];
const BLACK: Mat = ["enamel", "#1D1F22"];
/** Turned shapes lie along y; this faces them to the front. */
const FRONT = new THREE.Matrix4().makeRotationX(PI / 2);
const ring = (b: Builder, m: Mat, r: number, z: number, thick: number, cols = 6) =>
  tube(b, m, Array.from({ length: 49 }, (_, i) => new THREE.Vector3(Math.cos((i / 48) * PI * 2) * r, Math.sin((i / 48) * PI * 2) * r, z)), thick, { cols });

/** Where the picture goes: width, height, middle and front. */
export const TV_SCREEN = { w: 1.5, h: 0.83, y: 0.53, z: 0.031 } as const;
export const buildTv = (color: string): House => buildParts(`tv|${color}`, 21, b => {
  const [m, { w, h, y }] = [["enamel", color] as Mat, TV_SCREEN];
  soft(b, m, [w + 0.03, h + 0.03, 0.035], [0, y, 0], { round: 0.008 });
  soft(b, m, [w * 0.72, h * 0.62, 0.07], [0, y - 0.09, -0.045], { round: 0.03 });
  // A thin rim stands just proud of the glass; the lower one is a little deeper.
  for (const s of [-1, 1]) soft(b, m, [0.016, h + 0.034, 0.03], [s * (w / 2 + 0.008), y, 0.021], { round: 0.005 });
  soft(b, m, [w + 0.034, 0.016, 0.03], [0, y + h / 2 + 0.008, 0.021], { round: 0.005 });
  soft(b, m, [w + 0.034, 0.03, 0.032], [0, y - h / 2 - 0.013, 0.021], { round: 0.006 });
  soft(b, STEEL, [0.09, 0.006, 0.004], [0, y - h / 2 - 0.013, 0.038], { round: 0.001 });
  for (const s of [-1, 1]) for (const e of [-1, 1]) tube(b, m, bend([[s * 0.52, 0.12, 0], [s * 0.53, 0.06, e * 0.03], [s * 0.56, 0.012, e * 0.15]], 10), 0.012);
});

export const buildClock = (digital: boolean): House => buildParts(`clock|${digital}`, 22, b => {
  if (digital) {
    soft(b, BLACK, [0.54, 0.26, 0.09], [0, 0, 0.045], { round: 0.03 });
    soft(b, ["enamel", "#0B0C0E"], [0.47, 0.19, 0.01], [0, 0, 0.09], { round: 0.004 });
    return;
  }
  turned(b, ["steel", "#8E9296"], [[0, 0], [0.225, 0], [0.24, 0.012], [0.25, 0.034], [0.25, 0.05], [0.242, 0.066], [0.228, 0.072], [0.214, 0.066], [0.208, 0.03], [0, 0.03]], [0, 0, 0], 56, FRONT);
  turned(b, ["glass", "#D5DEE2"], [[0.212, 0.062], [0.15, 0.07], [0.07, 0.074], [0, 0.075]], [0, 0, 0], 40, FRONT);
  const hand = (hours: number, long: number, wide: number, z: number, m: Mat) => {
    const a = -hours * PI * 2;
    const to = new THREE.Matrix4().makeRotationZ(a);
    b.on(m).quad(([[-wide, -0.035, z], [wide, -0.035, z], [wide * 0.45, long, z], [-wide * 0.45, long, z]] as V[]).map(p => v(p).applyMatrix4(to)), [[0, 0], [0.02, 0], [0.02, long], [0, long]]);
  };
  hand(10 / 12 + 10 / 720, 0.105, 0.0085, 0.044, BLACK);
  hand(10 / 60, 0.168, 0.006, 0.05, BLACK);
  turned(b, BLACK, [[0.013, 0.03], [0.013, 0.053], [0.008, 0.057], [0, 0.057]], [0, 0, 0], 20, FRONT);
});

const SHELL = "#E3E1D8";
/** The stand, up to the neck. The head turns above it at `FAN_HEAD`. */
export const FAN_HEAD = 1.48;
export const buildFanStand = (color: string): House => buildParts(`fan-stand|${color}`, 23, b => {
  const m: Mat = ["enamel", SHELL];
  turned(b, m, [[0, 0], [0.29, 0], [0.3, 0.012], [0.296, 0.03], [0.24, 0.056], [0.13, 0.082], [0.07, 0.11], [0.05, 0.16], [0.044, 0.2], [0.04, 0.72]], [0, 0, 0], 48);
  turned(b, BLACK, [[0.284, -0.002], [0.294, 0.003], [0.302, 0.012]], [0, 0, 0], 48);
  turned(b, ["enamel", "#3B4046"], [[0.041, 0.7], [0.055, 0.71], [0.057, 0.755], [0.04, 0.785], [0.024, 0.79]], [0, 0, 0], 28);
  turned(b, STEEL, [[0.022, 0.78], [0.022, 1.34]], [0, 0, 0], 24);
  turned(b, m, [[0.024, 1.3], [0.038, 1.31], [0.042, 1.36], [0.034, 1.42], [0, 1.43]], [0, 0, 0], 24);
  soft(b, m, [0.2, 0.05, 0.12], [0, 0.073, 0.17], { round: 0.02, turn: [0.3, 0, 0] });
  for (const [i, c] of ["#B4463B", "#D8D5CB", "#D8D5CB", color].entries()) soft(b, ["enamel", c], [0.03, 0.018, 0.045], [-0.06 + i * 0.04, 0.1, 0.172], { round: 0.006, turn: [0.3, 0, 0] });
  tube(b, ["enamel", "#2A2C2F"], bend([[0, 0.03, -0.28], [0.03, 0.008, -0.36], [0.16, 0.008, -0.36], [0.2, 0.008, -0.3]], 14), 0.008);
});
/** Motor and wire cage, round the axle at the origin. */
export const buildFanHead = (color: string): House => buildParts(`fan-head|${color}`, 24, b => {
  turned(b, ["enamel", SHELL], [[0, -0.27], [0.05, -0.264], [0.088, -0.235], [0.104, -0.18], [0.11, -0.08], [0.108, 0.0], [0.09, 0.012], [0, 0.012]], [0, 0, 0], 36, FRONT);
  for (let i = 0; i < 5; i++) ring(b, ["enamel", "#4A4F55"], 0.107 + 0.0015 * i, -0.17 + i * 0.022, 0.0025);
  turned(b, ["enamel", "#3B4046"], [[0.01, 0.1], [0.01, 0.15], [0.02, 0.155], [0.02, 0.178], [0, 0.182]], [0, 0, -0.1], 18);
  // Each wire bows out from the hub to the rim.
  const bow = (z: number, inner: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + (z > 0.1 ? 0 : 0.5)) / n) * PI * 2;
      const at = (r: number, d: number): V => [Math.cos(a) * r, Math.sin(a) * r, d];
      tube(b, STEEL, bend([at(inner, z), at(0.2, z * 0.94 + 0.004), at(0.31, z * 0.55 + 0.033), at(0.362, 0.078)], 9), 0.0028, { cols: 5 });
    }
  };
  bow(0.175, 0.07, 54);
  bow(0.0, 0.09, 42);
  for (const [r, z] of [[0.13, 0.178], [0.235, 0.158]] as const) ring(b, STEEL, r, z, 0.0032);
  for (const z of [0.07, 0.084]) ring(b, STEEL, 0.366, z, 0.0085, 8);
  for (let i = 0; i < 4; i++) soft(b, ["enamel", "#3B4046"], [0.03, 0.045, 0.04], [Math.cos((i + 0.5) * PI / 2) * 0.373, Math.sin((i + 0.5) * PI / 2) * 0.373, 0.077], { round: 0.008, turn: [0, 0, (i + 0.5) * PI / 2] });
  turned(b, ["enamel", color], [[0.078, 0.166], [0.078, 0.178], [0.062, 0.19], [0, 0.196]], [0, 0, 0], 32, FRONT);
  turned(b, STEEL, [[0.079, 0.17], [0.083, 0.176], [0.077, 0.183]], [0, 0, 0], 32, FRONT);
});
export const buildFanBlades = (color: string): House => buildParts(`fan-blades|${color}`, 25, b => {
  turned(b, ["enamel", shade(color, 0.86)], [[0, 0.03], [0.05, 0.032], [0.056, 0.05], [0.054, 0.11], [0.04, 0.132], [0, 0.138]], [0, 0, 0], 28, FRONT);
  for (let k = 0; k < 3; k++) for (const face of [1, -1]) sheet(b, ["enamel", color], 14, 18, (i, j) => {
    // Wide paddles, pitched like a screw and flatter towards the tip.
    const [u, t] = [(i / 14 - 0.5) * face, j / 18];
    const half = 0.62 * Math.sin(PI * Math.min(1, 0.2 + 0.72 * t)) ** 0.7 * (t > 0.86 ? Math.sqrt(Math.max(0, 1 - ((t - 0.86) / 0.14) ** 2)) : 1);
    const a = (k * PI * 2) / 3 + u * 2 * half + 0.35 * t;
    const r = 0.045 + 0.285 * t;
    return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0.082 + u * (0.1 - 0.045 * t) + face * 0.002);
  }, (i, j) => [(i / 14) * 0.2, (j / 18) * 0.3], 1);
});

/** The chain hangs from `long` above the chandelier's own origin. */
export const CANDLES = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * PI * 2 + 0.2; return { x: Math.cos(a) * 0.84, z: Math.sin(a) * 0.84, y: 0.7 + 0.045 * ((i * 5) % 3) }; });
export const buildChandelier = (color: string, long: number): House => buildParts(`chandelier|${color}|${long}`, 26, b => {
  const m: Mat = ["steel", color];
  const dark: Mat = ["steel", shade(color, 0.72)];
  const drop = ([x, y, z]: V, s: number) => {
    b.pole(dark, [x, y, z], [x, y - 0.03 * s, z], 0.002);
    turned(b, ["crystal", "#EAF0F2"], [[0, -0.12 * s], [0.02 * s, -0.09 * s], [0.013 * s, -0.045 * s], [0, -0.028 * s]], [x, y, z], 6);
  };
  // Turned stem with a bowl for the arms to spring from.
  turned(b, m, [[0, -0.24], [0.02, -0.235], [0.03, -0.21], [0.016, -0.185], [0.05, -0.16], [0.085, -0.11], [0.075, -0.06], [0.03, -0.03], [0.036, 0.0], [0.13, 0.05], [0.165, 0.1], [0.15, 0.14], [0.06, 0.17], [0.034, 0.22], [0.045, 0.3], [0.085, 0.36], [0.07, 0.42], [0.03, 0.46], [0.026, 0.6], [0.05, 0.63], [0.05, 0.66], [0.018, 0.69], [0, 0.7]], [0, 0, 0], 40);
  for (const [i, c] of CANDLES.entries()) {
    const a = Math.atan2(c.z, c.x);
    const at = (r: number, y: number): V => [Math.cos(a) * r, y, Math.sin(a) * r];
    tube(b, m, bend([at(0.12, 0.1), at(0.26, -0.06), at(0.46, -0.1), at(0.68, 0.02), at(0.82, 0.2), at(0.84, 0.36)], 26), (_, t) => 0.021 - 0.007 * t, { cols: 10 });
    // A scroll curling back from each arm.
    tube(b, m, Array.from({ length: 24 }, (_, k) => { const [t, r] = [k / 23, 0.1 * (1 - k / 27)]; return v(at(0.5 - Math.sin(t * 5.4) * r, 0.02 + r * Math.cos(t * 5.4) * 0.9)); }), (_, t) => 0.012 - 0.006 * t, { cols: 7 });
    turned(b, m, [[0.012, 0.32], [0.03, 0.335], [0.022, 0.35], [0.09, 0.365], [0.108, 0.385], [0.104, 0.39], [0.04, 0.378], [0.034, 0.44], [0.038, 0.45], [0, 0.45]], [c.x, 0, c.z], 26);
    // Wax, burnt down by different amounts, with a run or two.
    turned(b, ["wax", "#EFE6CF"], [[0.026, 0.44], [0.026, c.y - 0.02], [0.024, c.y - 0.004], [0.017, c.y - 0.002], [0, c.y - 0.012]], [c.x, 0, c.z], 18);
    for (let k = 0; k < 3; k++) { const t = b.rand() * 6; const end = c.y - 0.05 - 0.13 * b.rand(); b.pole(["wax", "#EFE6CF"], [c.x + Math.cos(t) * 0.025, c.y - 0.012, c.z + Math.sin(t) * 0.025], [c.x + Math.cos(t) * 0.027, end, c.z + Math.sin(t) * 0.027], 0.005, 1.4); }
    b.pole(["enamel", "#1E1A17"], [c.x, c.y - 0.012, c.z], [c.x + 0.002, c.y + 0.016, c.z], 0.0025);
    for (let k = 0; k < 6; k++) { const t = (k / 6) * PI * 2; drop([c.x + Math.cos(t) * 0.1, 0.378, c.z + Math.sin(t) * 0.1], 0.62); }
    // Strings of beads from the top of the stem to each cup.
    const beads = bend([at(0.06, 0.64), at(0.3, 0.36), at(0.58, 0.28), at(0.76, 0.375)], 30);
    for (const [k, p] of beads.entries()) turned(b, ["crystal", "#EAF0F2"], [[0, -0.011], [0.0105, 0], [0, 0.011]], [p.x, p.y, p.z], k % 5 ? 6 : 8);
    drop(at(0.46, -0.115), 0.9);
    if (i % 2) drop(at(0.17, 0.07), 0.8);
  }
  drop([0, -0.235, 0], 1.3);
  // Interlocked links, every other one turned.
  const n = Math.max(1, Math.round((long - 0.78) / 0.074));
  const step = (long - 0.78) / n;
  for (let i = 0; i < n; i++) {
    const y = 0.72 + (i + 0.5) * step;
    tube(b, dark, Array.from({ length: 17 }, (_, k) => { const t = (k / 16) * PI * 2; const w = Math.cos(t) * 0.02; return new THREE.Vector3(i % 2 ? 0 : w, y + Math.sin(t) * (step / 2 + 0.013), i % 2 ? w : 0); }), 0.0062, { cols: 6 });
  }
  turned(b, m, [[0, long - 0.09], [0.03, long - 0.08], [0.04, long - 0.05], [0.13, long - 0.028], [0.15, long - 0.01], [0.15, long]], [0, 0, 0], 36);
});
/** How far above its place a chandelier's chain is fixed, and how far to lower it so there is room for the chain. */
export const hangFrom = (y: number, ceiling: number | undefined, scale: number): { y: number; long: number } => {
  if (ceiling === undefined) return { y, long: 2.6 };
  const at = Math.min(y, ceiling - 1.15 * scale);
  return { y: at, long: Math.round(((ceiling - at) / scale) * 100) / 100 };
};
