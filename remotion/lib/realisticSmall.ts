/** Realistic garden, street and wall items, in the places and sizes of `DRESSING_FOOTPRINT`. Drawn by `realistic/Small.tsx`. Pure, in metres. */
import * as THREE from "three";
import { CHROME, facing } from "./realisticBody.ts";
import { buildParts } from "./realisticFurniture.ts";
import { type Builder, type House, type Mat, shade, type V, v } from "./realisticHouse.ts";
import { bend, sheet, soft, tube, turned } from "./realisticShapes.ts";

export const SMALL = ["flowers", "pumpkin", "fence", "sign", "trash-can", "streetlight", "calendar", "wall-phone", "sticky-note"] as const;
export type Small = (typeof SMALL)[number];
export const isSmall = (kind: string): kind is Small => (SMALL as readonly string[]).includes(kind);
export const SMALL_COLOR: Record<Small, string> = {
  flowers: "#9B72CF", pumpkin: "#D9762A", fence: "#E9E5DA", sign: "#F1EDE2", "trash-can": "#8D959B", streetlight: "#2B2D31", calendar: "#F7F4EC", "wall-phone": "#B23A2A", "sticky-note": "#F6DC5A",
};

const PI = Math.PI;
const row = (from: number, step: number, n: number) => Array.from({ length: n }, (_, i) => from + step * i);
const IRON: Mat = ["iron", "#4A4C4F"];

// ─────────────────────────── Flowers ───────────────────────────
type Bloom = { x: number; z: number; tall: number; lean: V; size: number; petals: number };
const BLOOMS: readonly Bloom[] = [
  { x: -0.54, z: 0.14, tall: 0.46, lean: [0.12, 0, 0.12], size: 1.02, petals: 13 },
  { x: -0.26, z: -0.18, tall: 0.64, lean: [0.05, 0, 0.06], size: 1.12, petals: 14 },
  { x: -0.04, z: 0.24, tall: 0.42, lean: [0.16, 0, -0.04], size: 0.96, petals: 12 },
  { x: 0.12, z: -0.06, tall: 0.68, lean: [0.02, 0, -0.05], size: 1.15, petals: 14 },
  { x: 0.42, z: 0.18, tall: 0.5, lean: [0.14, 0, -0.12], size: 1.04, petals: 13 },
  { x: 0.58, z: -0.16, tall: 0.55, lean: [-0.02, 0, -0.16], size: 0.98, petals: 12 },
  { x: -0.42, z: -0.24, tall: 0.38, lean: [-0.06, 0, 0.14], size: 0.86, petals: 12 },
  { x: 0.3, z: 0.02, tall: 0.36, lean: [0.2, 0, 0.02], size: 0.8, petals: 11 },
  { x: -0.32, z: 0.05, tall: 0.52, lean: [0.1, 0, 0.02], size: 0.9, petals: 13 },
];
/** A blade or petal: `long` from its root, folded along the middle and drooping at the tip. */
function blade(b: Builder, m: Mat, to: THREE.Matrix4, long: number, wide: number, o: { droop: number; cup: number; blunt?: number; rows?: number; tone?: number }): void {
  const rows = o.rows ?? 7;
  sheet(b, m, 4, rows, (i, j) => {
    const [u, t] = [i / 2 - 1, j / rows];
    const half = (wide / 2) * Math.max(0.02, Math.sin(PI * Math.min(1, 0.08 + 0.92 * t ** (o.blunt ?? 1))) ** 0.75);
    return new THREE.Vector3(u * half, long * t * (1 - 0.3 * o.droop * t), o.cup * wide * u * u - o.droop * long * t * t).applyMatrix4(to);
  }, (i, j) => [((i / 2 - 1) * wide) / 2, (j / rows) * long], o.tone ?? 0.85 + 0.3 * b.rand());
}
const placed = (at: V, turn: V) => new THREE.Matrix4().compose(v(at), new THREE.Quaternion().setFromEuler(new THREE.Euler(turn[0], turn[1], turn[2], "YXZ")), new THREE.Vector3(1, 1, 1));

/** Low leaves and grass at the foot, which stay still. */
export const buildFlowerBed = (): House => buildParts("flower-bed", 61, b => {
  sheet(b, ["rock", "#4A3B2C"], 40, 8, (i, j) => { const [a, r] = [(i / 40) * PI * 2, 1 - j / 8]; return new THREE.Vector3(-Math.cos(a) * r * 0.76, 0.075 * (1 - r * r) + 0.012 * Math.sin(a * 7 + r * 9) * (1 - r), Math.sin(a) * r * 0.46); }, (i, j) => [i * 0.1, j * 0.09], 0.9);
  for (let i = 0; i < 150; i++) {
    const [a, r] = [b.rand() * PI * 2, Math.sqrt(b.rand())];
    const at: V = [Math.cos(a) * r * 0.74, 0.05 * (1 - r * r), Math.sin(a) * r * 0.45];
    const broad = i % 3 === 0;
    blade(b, ["leaf", ["#4E6B34", "#5D7A3C", "#43602F"][i % 3]!], placed(at, [0.25 + 0.75 * b.rand(), b.rand() * PI * 2, 0]), broad ? 0.17 + 0.1 * b.rand() : 0.14 + 0.16 * b.rand(), broad ? 0.055 : 0.014, { droop: 0.35, cup: 0.22, rows: 5 });
  }
});
/** Every other flower, so the two halves sway apart. */
export const buildFlowers = (color: string, half: 0 | 1): House => buildParts(`flowers|${color}|${half}`, 62 + half, b => {
  const green: Mat = ["spine", "#52703A"];
  BLOOMS.forEach((f, n) => {
    if (n % 2 !== half) return;
    const base = placed([f.x, 0.03, f.z], [f.lean[0], 0, f.lean[2]]);
    const on = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(base);
    const path = row(0, 1 / 9, 10).map(t => on(0.02 * Math.sin(t * 3 + n), f.tall * t, 0.035 * t * t));
    tube(b, green, path, (_, t) => 0.0085 - 0.003 * t, { cols: 7 });
    for (const [k, t] of [0.2, 0.38, 0.55, 0.7].entries()) {
      const p = path[Math.round(t * 9)]!;
      blade(b, ["leaf", k % 2 ? "#4C6A33" : "#5C7A3D"], placed([p.x, p.y, p.z], [0.9, n * 1.3 + k * 2.4, 0]), 0.17 - 0.04 * t, 0.045, { droop: 0.4, cup: 0.25, rows: 6 });
    }
    // The head looks up and out towards the viewer.
    const top = path[9]!;
    const head = placed([top.x, top.y, top.z], [0.62 + 0.18 * b.rand(), (b.rand() - 0.5) * 0.9, 0]);
    turned(b, green, [[0.006, -0.03], [0.02, -0.018], [0.03, 0], [0, 0.002]], [0, 0, 0], 12, head);
    for (const [ring, k] of [[0, 1], [1, 0.84]] as const) for (let i = 0; i < f.petals; i++) {
      const a = ((i + ring * 0.5) / f.petals) * PI * 2 + 0.1 * (b.rand() - 0.5);
      const out = head.clone().multiply(new THREE.Matrix4().makeRotationY(a)).multiply(placed([0, 0.004 + ring * 0.008, 0.02], [1.32 - 0.3 * ring - 0.14 * b.rand(), 0, 0]));
      blade(b, ["petal", ring ? shade(color, 1.08) : color], out, 0.125 * f.size * k * (0.93 + 0.12 * b.rand()), 0.045 * f.size, { droop: 0.16, cup: 0.12, blunt: 0.72, rows: 6 });
    }
    // Packed florets in the eye.
    for (let i = 0; i < 70; i++) {
      const [a, r] = [i * 2.39996, 0.03 * f.size * Math.sqrt((i + 0.5) / 70)];
      const at = new THREE.Vector3(Math.cos(a) * r, 0.012 + 0.016 * (1 - (r / (0.03 * f.size)) ** 2), Math.sin(a) * r).applyMatrix4(head);
      turned(b, ["clay", i < 26 ? "#8A5A1C" : "#D9A22B"], [[0.0038, 0], [0.0034, 0.005], [0, 0.0075]], [0, 0, 0], 5, head.clone().setPosition(at));
    }
  });
});

// ─────────────────────────── Pumpkin ───────────────────────────
export const buildPumpkin = (color: string): House => buildParts(`pumpkin|${color}`, 64, b => {
  const RIBS = 11;
  sheet(b, ["pumpkin", color], RIBS * 12, 32, (i, j) => {
    const [a, q] = [-(i / (RIBS * 12)) * PI * 2, (j / 32) * PI];
    const rib = Math.abs(Math.sin((a * RIBS) / 2)) ** 0.62;
    const lop = 1 + 0.035 * Math.sin(a + 0.8) + 0.02 * Math.sin(2 * a + 2);
    const side = Math.sin(q);
    const r = 0.285 * side ** 0.82 * lop * (1 - 0.13 * (1 - rib));
    // Flat where it sits, sunk at the stalk.
    const y = 0.205 - 0.215 * Math.cos(q) * (1 - 0.34 * Math.exp(-((side / 0.42) ** 2))) - 0.012 * (1 - rib) * Math.sign(-Math.cos(q)) * side;
    return new THREE.Vector3(Math.cos(a) * r, Math.max(0.004, y), Math.sin(a) * r);
  }, (i, j) => [i / 12, (j / 32) * 0.55], 1);
  const stalk = bend([[0, 0.33, 0], [0.005, 0.39, 0.005], [0.03, 0.44, 0.012], [0.075, 0.465, 0.02]], 14);
  tube(b, ["timber", "#6E6A3C"], stalk, (a, t) => (0.036 - 0.026 * Math.min(1, t * 1.8) + (t > 0.9 ? 0.007 : 0)) * (1 + 0.16 * Math.cos(a * PI * 10)), { cols: 20 });
  turned(b, ["timber", "#8E7F55"], [[0.017, -0.001], [0, 0.002]], [0, 0, 0], 14, facing([0.076, 0.465, 0.02], [1, 0.4, 0.15]));
  for (let k = 0; k < 2; k++) tube(b, ["spine", "#6E7A3C"], row(0, 1 / 30, 31).map(t => { const a = t * 15 + k * 2; return new THREE.Vector3(0.02 + 0.13 * t + 0.014 * Math.cos(a), 0.4 - 0.02 * t + 0.014 * Math.sin(a), (k ? -1 : 1) * (0.02 + 0.09 * t)); }), 0.0025, { cols: 5 });
});

// ─────────────────────────── Fence and sign ───────────────────────────
/** A flat board cut to an outline that runs anticlockwise as seen from the front. */
function board(b: Builder, m: Mat, line: readonly (readonly [number, number])[], z: number, thick: number, tone: number, to = new THREE.Matrix4()): void {
  const f = b.on(m);
  const at = (p: readonly [number, number], q: number) => new THREE.Vector3(p[0], p[1], q).applyMatrix4(to);
  // Grain runs up the board.
  const laid = (p: readonly [number, number]): [number, number] => [p[1] + tone * 3, p[0]];
  f.quad(line.map(p => at(p, z + thick / 2)), line.map(laid), tone);
  f.quad([...line].reverse().map(p => at(p, z - thick / 2)), [...line].reverse().map(laid), tone);
  line.forEach((p, i) => { const q = line[(i + 1) % line.length]!; f.quad([at(p, z - thick / 2), at(q, z - thick / 2), at(q, z + thick / 2), at(p, z + thick / 2)], [[p[1], 0], [q[1] + 0.01, 0], [q[1] + 0.01, thick], [p[1], thick]], tone * 0.9); });
}
export const buildFence = (color: string): House => buildParts(`fence|${color}`, 65, b => {
  const m: Mat = ["oldpaint", color];
  for (const x of row(-1.42, 0.2185, 14)) {
    const [w, top] = [0.068, 1.24 + 0.03 * (b.rand() - 0.5)];
    const to = new THREE.Matrix4().makeTranslation(x, 0, 0).multiply(new THREE.Matrix4().makeRotationZ(0.02 * (b.rand() - 0.5)));
    board(b, m, [[-w, 0.05], [w, 0.05], [w, top - 0.09], [w * 0.55, top - 0.03], [0, top], [-w * 0.55, top - 0.03], [-w, top - 0.09]], 0.02, 0.022, 0.9 + 0.16 * b.rand(), to);
    for (const y of [0.36, 0.96]) turned(b, IRON, [[0.007, 0], [0.006, 0.003], [0, 0.004]], [0, 0, 0], 8, facing([x + 0.015, y, 0.031], [0, 0, 1]));
  }
  for (const y of [0.36, 0.96]) soft(b, m, [3.02, 0.085, 0.036], [0, y, -0.012], { round: 0.004 });
  for (const x of [-1.31, 0, 1.31]) { soft(b, m, [0.1, 1.2, 0.1], [x, 0.6, -0.082], { round: 0.006 }); soft(b, m, [0.13, 0.03, 0.13], [x, 1.21, -0.082], { round: 0.008 }); }
});
/** Where a sign's words go: width, height, middle and front. */
export const SIGN_FACE = { w: 1.08, h: 0.68, x: 0.08, y: 1.5, z: 0.0215 } as const;
export const buildSign = (color: string): House => buildParts(`sign|${color}`, 66, b => {
  const [post, { w, h, x, y }]: [Mat, typeof SIGN_FACE] = [["oldpaint", "#E9E5DA"], SIGN_FACE];
  soft(b, post, [0.1, 2.24, 0.1], [-0.6, 1.12, 0], { round: 0.008 });
  soft(b, post, [0.14, 0.03, 0.14], [-0.6, 2.25, 0], { round: 0.008 });
  turned(b, post, [[0.045, 2.265], [0.03, 2.28], [0.05, 2.32], [0.03, 2.37], [0, 2.38]], [-0.6, 0, 0], 20);
  soft(b, post, [1.42, 0.075, 0.075], [0.06, 2.06, 0], { round: 0.008 });
  tube(b, post, [v([-0.56, 1.78, 0]), v([-0.3, 2.03, 0])], 0.024, { cols: 6 });
  turned(b, ["rock", "#54442F"], [[0.2, 0], [0.13, 0.035], [0.05, 0.05]], [-0.6, 0, 0], 20);
  soft(b, ["paint", color], [w + 0.09, h + 0.09, 0.03], [x, y, 0], { round: 0.006 });
  for (const s of [-1, 1]) {
    soft(b, post, [w + 0.1, 0.035, 0.044], [x, y + s * (h / 2 + 0.03), 0], { round: 0.006 });
    soft(b, post, [0.035, h + 0.06, 0.044], [x + s * (w / 2 + 0.035), y, 0], { round: 0.006 });
    // Two eyes and a hook link the board to its arm.
    for (let k = 0; k < 4; k++) tube(b, IRON, row(0, PI / 6, 13).map(a => { const c = Math.cos(a) * 0.012; return new THREE.Vector3(x + s * 0.42 + (k % 2 ? 0 : c), 1.9 + k * 0.035 + Math.sin(a) * 0.022, k % 2 ? c : 0); }), 0.0035, { cols: 5 });
  }
});

// ─────────────────────────── Trash can and streetlight ───────────────────────────
export const buildTrashCan = (color: string): House => buildParts(`trash-can|${color}`, 67, b => {
  const m: Mat = ["galvanised", color];
  const at = (y: number) => 0.292 + 0.05 * (y / 1.1);
  // Pressed flutes between two plain bands.
  sheet(b, m, 288, 26, (i, j) => {
    const [a, y] = [-(i / 288) * PI * 2, 0.03 + (j / 26) * 1.05];
    const flute = Math.min(1, Math.max(0, Math.min((y - 0.16) / 0.05, (0.94 - y) / 0.05)));
    const band = 0.007 * (Math.exp(-(((y - 0.12) / 0.014) ** 2)) + Math.exp(-(((y - 0.98) / 0.014) ** 2)) + Math.exp(-(((y - 0.55) / 0.016) ** 2)));
    const r = at(y) + 0.0075 * flute * Math.max(0, Math.cos(a * 36)) ** 2 + band;
    return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
  }, (i, j) => [(i / 288) * 2, (j / 26) * 1.05], 1);
  turned(b, m, [[0.285, 0.0], [0.305, 0.004], [0.306, 0.035], [0.29, 0.04]], [0, 0, 0], 56);
  turned(b, m, [[at(1.07), 1.06], [0.356, 1.07], [0.36, 1.085], [0.35, 1.095]], [0, 0, 0], 56);
  // The lid sits a little askew.
  const lid = placed([0.006, 1.075, 0], [0.018, 0, -0.022]);
  turned(b, m, [[0.352, -0.035], [0.372, -0.034], [0.376, 0.014], [0.36, 0.026], [0.3, 0.05], [0.27, 0.052], [0.262, 0.066], [0.15, 0.098], [0, 0.108]], [0, 0, 0], 56, lid);
  tube(b, IRON, bend([[-0.09, 0.1, 0], [-0.08, 0.15, 0], [0, 0.165, 0], [0.08, 0.15, 0], [0.09, 0.1, 0]], 18).map(p => p.applyMatrix4(lid)), 0.0085, { cols: 8 });
  for (const s of [-1, 1]) {
    soft(b, m, [0.02, 0.06, 0.2], [s * 0.342, 0.84, 0], { round: 0.006 });
    tube(b, IRON, bend([[s * 0.35, 0.84, -0.075], [s * 0.38, 0.8, -0.075], [s * 0.39, 0.77, 0], [s * 0.38, 0.8, 0.075], [s * 0.35, 0.84, 0.075]], 18), 0.0075, { cols: 7 });
  }
});
/** The lamp's middle, under its shade. */
export const STREET_LAMP: V = [0.92, 5.3, 0];
export const buildStreetlight = (color: string): House => buildParts(`streetlight|${color}`, 68, b => {
  const m: Mat = ["enamel", color];
  turned(b, m, [[0.25, 0], [0.255, 0.05], [0.235, 0.07], [0.23, 0.14], [0.19, 0.2], [0.175, 0.5], [0.2, 0.54], [0.2, 0.58], [0.15, 0.64], [0.125, 0.72], [0.14, 0.75], [0.14, 0.78], [0.1, 0.84]], [0, 0, 0], 40);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + 0.3; turned(b, IRON, [[0.016, 0], [0.016, 0.014], [0.008, 0.016], [0.008, 0.03], [0, 0.03]], [Math.cos(a) * 0.225, 0.07, Math.sin(a) * 0.225], 6); }
  soft(b, m, [0.13, 0.22, 0.02], [0, 0.35, 0.178], { round: 0.01 });
  // A fluted shaft, narrowing upwards.
  sheet(b, m, 96, 12, (i, j) => { const a = -(i / 96) * PI * 2; const r = (0.095 - 0.045 * (j / 12)) * (1 - 0.055 * Math.max(0, Math.cos(a * 12))); return new THREE.Vector3(Math.cos(a) * r, 0.82 + (j / 12) * 4.7, Math.sin(a) * r); }, (i, j) => [i * 0.006, (j / 12) * 4.7], 1);
  for (const y of [2.9, 5.2]) turned(b, m, [[0.05, y - 0.05], [0.09, y - 0.02], [0.09, y + 0.02], [0.05, y + 0.05]], [0, 0, 0], 28);
  turned(b, m, [[0.052, 5.5], [0.075, 5.52], [0.075, 5.55], [0.035, 5.59], [0.055, 5.65], [0.03, 5.72], [0, 5.77]], [0, 0, 0], 28);
  tube(b, m, bend([[0, 5.22, 0], [0.2, 5.5, 0], [0.55, 5.74, 0], [0.84, 5.7, 0], [0.92, 5.56, 0]], 30), (_, t) => 0.032 - 0.008 * t, { cols: 12 });
  tube(b, m, row(0, 1 / 26, 27).map(t => { const r = 0.15 * (1 - 0.8 * t); return new THREE.Vector3(0.26 + Math.cos(t * 9 + 2.2) * r, 5.38 + Math.sin(t * 9 + 2.2) * r, 0); }), 0.011, { cols: 7 });
  // Bell shade, white inside, over a frosted globe.
  turned(b, m, [[0.33, 5.36], [0.335, 5.365], [0.3, 5.42], [0.17, 5.49], [0.09, 5.52], [0.075, 5.58], [0.03, 5.61], [0, 5.61]], [0.92, 0, 0], 44);
  turned(b, ["enamel", "#B9B4A4"], [[0.06, 5.5], [0.165, 5.478], [0.292, 5.412], [0.33, 5.36]], [0.92, 0, 0], 44);
  turned(b, ["globe", "#F2ECDC"], [[0, 5.19], [0.06, 5.2], [0.1, 5.24], [0.115, 5.3], [0.1, 5.37], [0.06, 5.43], [0.045, 5.48]], [0.92, 0, 0], 32);
});

// ─────────────────────────── On the wall ───────────────────────────
/** The printed page: width, height and middle. Its foot curls away from the wall. */
export const PAGE = { w: 0.58, h: 0.84, y: -0.01, z: 0.014 } as const;
export const buildCalendar = (color: string): House => buildParts(`calendar|${color}`, 69, b => {
  for (let k = 0; k < 4; k++) soft(b, ["paper", color], [PAGE.w - 0.004 * k, PAGE.h - 0.02 - 0.006 * k, 0.0016], [0.002 * k, PAGE.y + 0.006, 0.003 + 0.002 * k], { round: 0.0004 });
  soft(b, ["steel", "#B4B9BC"], [PAGE.w + 0.016, 0.03, 0.02], [0, PAGE.y + PAGE.h / 2 + 0.008, 0.011], { round: 0.006 });
  tube(b, IRON, row(0, PI / 10, 11).map(a => new THREE.Vector3(Math.cos(a) * 0.022, PAGE.y + PAGE.h / 2 + 0.022 + Math.sin(a) * 0.022, 0.008)), 0.0022, { cols: 5 });
  turned(b, IRON, [[0.004, 0], [0.004, 0.02], [0.008, 0.021], [0.008, 0.024], [0, 0.024]], [0, 0, 0], 10, facing([0, PAGE.y + PAGE.h / 2 + 0.043, 0], [0, 0, 1]));
});
export const buildWallPhone = (color: string): House => buildParts(`wall-phone|${color}`, 70, b => {
  const m: Mat = ["enamel", color];
  const black: Mat = ["enamel", "#1B1C1E"];
  soft(b, m, [0.31, 0.46, 0.05], [0, 0, 0.025], { round: 0.022 });
  soft(b, m, [0.285, 0.43, 0.06], [0.0, 0, 0.055], { round: 0.028, puff: 0.006 });
  // Dial: finger holes over printed numbers, and the stop.
  const dial = (x: number, y: number) => {
    const to = facing([x, y, 0.09], [0, 0, 1]);
    turned(b, CHROME, [[0.086, -0.006], [0.09, 0.002], [0.084, 0.008], [0.08, 0.004]], [0, 0, 0], 44, to);
    turned(b, ["enamel", "#EDEAE0"], [[0.081, 0.002], [0, 0.002]], [0, 0, 0], 40, to);
    turned(b, ["enamel", "#D9D5C8"], [[0.032, 0.002], [0.032, 0.012], [0.028, 0.014], [0, 0.014]], [0, 0, 0], 30, to);
    for (let i = 0; i < 10; i++) {
      const a = 1.05 + (i / 10) * PI * 1.62;
      const at: V = [x + Math.cos(a) * 0.058, y + Math.sin(a) * 0.058, 0.092];
      turned(b, black, [[0.0128, 0], [0.0145, 0.005], [0.012, 0.008], [0.0105, 0.001]], [0, 0, 0], 18, facing(at, [0, 0, 1]));
      soft(b, black, [0.0022, 0.009, 0.0006], [at[0], at[1], 0.0925], { round: 0.0002 });
    }
    soft(b, CHROME, [0.03, 0.006, 0.004], [x + 0.072, y - 0.045, 0.102], { round: 0.002, turn: [0, 0, 2.6] });
  };
  dial(0.045, 0.045);
  soft(b, ["paper", "#EFEBDD"], [0.12, 0.026, 0.002], [0.045, -0.095, 0.093], { round: 0.0006 });
  soft(b, black, [0.13, 0.004, 0.003], [0.045, -0.115, 0.0925], { round: 0.001 });
  for (const x of row(-0.01, 0.022, 6)) soft(b, black, [0.012, 0.03, 0.002], [x, -0.155, 0.092], { round: 0.001 });
  // Handset on its hook at the side.
  const [hx, hz] = [-0.112, 0.14];
  tube(b, m, bend([[hx, 0.15, hz - 0.004], [hx, 0.09, hz + 0.026], [hx, 0, hz + 0.034], [hx, -0.09, hz + 0.026], [hx, -0.15, hz - 0.004]], 28), (_, t) => 0.019 + 0.008 * Math.abs(2 * t - 1) ** 3, { cols: 18 });
  for (const y of [0.15, -0.15]) {
    const to = facing([hx, y, hz - 0.012], [0, y > 0 ? -0.12 : 0.12, -1]);
    turned(b, m, [[0, -0.028], [0.026, -0.024], [0.037, -0.006], [0.039, 0.014], [0.036, 0.022]], [0, 0, 0], 30, to);
    turned(b, black, [[0.036, 0.021], [0.03, 0.026], [0, 0.026]], [0, 0, 0], 26, to);
  }
  for (const s of [-1, 1]) tube(b, CHROME, bend([[hx + s * 0.024, 0.09, 0.07], [hx + s * 0.028, 0.095, 0.13], [hx + s * 0.028, 0.112, 0.155]], 10), 0.005, { cols: 7 });
  // The coiled cord hangs in a loop back to the box.
  const line = bend([[hx, -0.178, hz - 0.006], [hx - 0.01, -0.3, hz - 0.02], [hx + 0.06, -0.47, 0.09], [0.03, -0.46, 0.06], [0.06, -0.32, 0.045], [0.06, -0.225, 0.04]], 60);
  const path = new THREE.CatmullRomCurve3(line);
  const n = 720;
  tube(b, black, row(0, 1 / n, n + 1).map(t => {
    const [p, w] = [path.getPointAt(Math.min(1, t)), path.getTangentAt(Math.min(1, t))];
    const side = new THREE.Vector3(0, 0, 1).cross(w).normalize();
    const up = w.clone().cross(side);
    const a = t * PI * 2 * 62;
    const r = 0.0088 * Math.min(1, t * 24, (1 - t) * 24);
    return p.addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r);
  }), 0.0026, { cols: 5 });
});
