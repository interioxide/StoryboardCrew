/**
 * Realistic furniture for rooms: padded sofas, framed doors, shelves of real books. Same sizes and floor contact as the
 * illustrated dressing (`dressing.ts`, about 1.5 units to a metre), so people sit and lie on it in the same places.
 */
import * as THREE from "three";
import { Builder, type House, type Mat, random, shade, type V, v } from "./realisticHouse.ts";
import { curtain, leaf, sheet, soft, turned } from "./realisticShapes.ts";

export const FURNITURE = ["sofa", "armchair", "lamp", "floor-lamp", "plant", "fridge", "counter", "bed", "nightstand", "desk", "chair", "bookshelf", "rug", "window", "door", "mug", "crate", "poster"] as const;
export type Furniture = (typeof FURNITURE)[number];
export const isFurniture = (kind: string): kind is Furniture => (FURNITURE as readonly string[]).includes(kind);

export const FURNITURE_COLOR: Record<Furniture, string> = {
  sofa: "#8A5648", armchair: "#8A5648", lamp: "#EADCC0", "floor-lamp": "#EADCC0", plant: "#4C7A3F", fridge: "#D5D9D6", counter: "#73897D", bed: "#8FA0A6", nightstand: "#7C5535",
  desk: "#7C5535", chair: "#7C5535", bookshelf: "#6E4A2E", rug: "#9A4B3C", window: "#A9665A", door: "#7A5236", mug: "#E6E1D6", crate: "#A47C4C", poster: "#5B4330",
};
/** Where a lamp shines from, above its base. */
export const LAMP_HEIGHT: Partial<Record<Furniture, number>> = { lamp: 0.62, "floor-lamp": 2.28 };

const BRASS: Mat = ["steel", "#B08D4E"];
const STEEL: Mat = ["steel", "#B9BEC2"];
const BLACK: Mat = ["iron", "#26282B"];
const wood = (c: string, k = 1): Mat => ["timber", k === 1 ? c : shade(c, k)];
const PI = Math.PI;

function legs(b: Builder, m: Mat, x: number, z: number, h: number, r: number, thin = 0.7, splay = 0): void {
  for (const i of [-1, 1]) for (const j of [-1, 1]) b.pole(m, [i * x, h, j * z], [i * (x + splay), 0, j * (z + splay)], r, thin);
}
/** Thin cord along a cushion's edge. */
function piping(b: Builder, m: Mat, [w, , d]: V, [x, y, z]: V): void {
  const [a, c] = [w / 2 - 0.045, d / 2 - 0.045];
  for (const s of [-1, 1]) {
    b.pole(m, [x - a, y, z + s * (c + 0.036)], [x + a, y, z + s * (c + 0.036)], 0.011);
    b.pole(m, [x + s * (a + 0.036), y, z - c], [x + s * (a + 0.036), y, z + c], 0.011);
  }
}
function seating(b: Builder, color: string, w: number, d: number, places: number): void {
  const m: Mat = ["cloth", color];
  const cord: Mat = ["cloth", shade(color, 0.72)];
  const arm = 0.3;
  const inner = w - arm * 2;
  const each = inner / places;
  soft(b, m, [w - 0.04, 0.34, d - 0.12], [0, 0.36, -0.02], { round: 0.05 });
  soft(b, m, [w - 0.1, 0.86, 0.3], [0, 0.83, -d / 2 + 0.2], { round: 0.11, turn: [-0.1, 0, 0] });
  for (const s of [-1, 1]) {
    soft(b, m, [arm, 0.62, d - 0.06], [s * (w - arm) / 2, 0.6, 0], { round: 0.12, puff: 0.02 });
    b.pole(cord, [s * (w - arm) / 2 - arm * 0.32, 0.88, d / 2 - 0.045], [s * (w - arm) / 2 + arm * 0.32, 0.88, d / 2 - 0.045], 0.01);
  }
  for (let i = 0; i < places; i++) {
    const x = -inner / 2 + each * (i + 0.5);
    soft(b, m, [each - 0.015, 0.22, d - 0.36], [x, 0.63, 0.12], { round: 0.075, puff: 0.05, turn: [0, 0, (b.rand() - 0.5) * 0.02] });
    piping(b, cord, [each - 0.015, 0.22, d - 0.36], [x, 0.69, 0.12]);
    soft(b, m, [each - 0.03, 0.56, 0.24], [x, 0.99, -d / 2 + 0.42], { round: 0.09, puff: 0.07, turn: [-0.2, 0, (b.rand() - 0.5) * 0.05] });
  }
  legs(b, wood("#4A3322"), w / 2 - 0.16, d / 2 - 0.17, 0.2, 0.045, 0.62, 0.02);
}
function handle(b: Builder, m: Mat, [x, y, z]: V, long: number, upright = false): void {
  const a: V = upright ? [x, y - long / 2, z + 0.045] : [x - long / 2, y, z + 0.045];
  const c: V = upright ? [x, y + long / 2, z + 0.045] : [x + long / 2, y, z + 0.045];
  b.pole(m, a, c, 0.012);
  for (const p of [a, c]) b.pole(m, [p[0], p[1], z], p, 0.011);
}
/** A drawer or cupboard front: a raised frame round a sunk panel. */
function front(b: Builder, m: Mat, w: number, h: number, [x, y, z]: V, rail = 0.07): void {
  b.box(m, [w - rail, h - rail, 0.012], [x, y, z]);
  for (const s of [-1, 1]) {
    soft(b, m, [rail, h, 0.032], [x + s * (w - rail) / 2, y, z + 0.008], { round: 0.006 });
    soft(b, m, [w - rail * 2, rail, 0.03], [x, y + s * (h - rail) / 2, z + 0.008], { round: 0.006 });
  }
}
const drawerStack = (b: Builder, m: Mat, x: number, z: number, w: number, from: number, to: number, n: number, pull: Mat) => {
  const h = (to - from) / n;
  for (let i = 0; i < n; i++) {
    const y = from + h * (i + 0.5);
    soft(b, m, [w, h - 0.022, 0.035], [x, y, z], { round: 0.008 });
    handle(b, pull, [x, y + h * 0.08, z + 0.015], w * 0.32);
  }
};
function shadeLamp(b: Builder, color: string, y: number, low: number, high: number, tall: number): void {
  sheet(b, ["shade", color], 32, 4, (i, j) => {
    const [t, k] = [(i / 32) * PI * 2, j / 4];
    const r = low + (high - low) * k;
    return new THREE.Vector3(Math.cos(t) * r, y + tall * k, -Math.sin(t) * r);
  }, (i, j) => [(i / 32) * PI * 2 * low, (j / 4) * tall]);
  for (const [r, h] of [[low, 0], [high, tall]] as const) turned(b, ["cloth", shade(color, 0.7)], [[r + 0.004, h - 0.008], [r + 0.006, h], [r + 0.004, h + 0.008]], [0, y, 0], 32);
  turned(b, ["shade", "#FFE9C4"], [[0, 0], [0.045, 0.02], [0.055, 0.07], [0.03, 0.12], [0, 0.13]], [0, y + tall * 0.25, 0], 12);
}
const BOOKS = ["#6E2F2A", "#2F4A5C", "#8A6B34", "#3D5440", "#4B3A52", "#A08B66", "#2D2F33", "#7E4A2B", "#59656B", "#94423A"] as const;
export function books(b: Builder, x0: number, x1: number, y: number, z: number, tall: number, deep: number): void {
  let x = x0;
  while (x < x1 - 0.05) {
    if (b.rand() < 0.07) { x += 0.05 + b.rand() * 0.12; continue; }
    const [w, h, d] = [0.035 + b.rand() * 0.05, tall * (0.66 + b.rand() * 0.3), deep * (0.72 + b.rand() * 0.2)];
    if (x + w > x1) break;
    const c = BOOKS[Math.floor(b.rand() * BOOKS.length)]!;
    const lean = b.rand() < 0.1 ? 0.12 : 0;
    const [cx, cz] = [x + w / 2 + (lean * h) / 2, z + deep / 2 - d / 2 - 0.03 - b.rand() * 0.03];
    soft(b, ["cloth", c], [w - 0.004, h, d], [cx, y + h / 2, cz], { round: 0.008, turn: [0, 0, -lean] });
    b.box(["paper", "#D9CDB2"], [w - 0.016, 0.006, d - 0.02], [cx + (lean * h) / 2, y + h + 0.001, cz], [0, 0, -lean]);
    if (b.rand() < 0.6 && !lean) for (const k of [0.14, 0.8]) b.box(BRASS, [w - 0.002, 0.008, 0.004], [cx, y + h * k, cz + d / 2 + 0.001]);
    x += w + lean * h + 0.002;
  }
}
/** Sheets over a mattress: flat on top, falling in folds at the sides and foot. */
function drape(b: Builder, m: Mat, w: number, z0: number, z1: number, top: number, fall: number, thick: number): void {
  const [cols, rows] = [56, 40];
  const over = w / 2 + 0.02;
  const [lx, lz] = [w + fall * 2, z1 - z0 + fall];
  const phase = b.rand() * 9;
  sheet(b, m, cols, rows, (i, j) => {
    const [a, c] = [(i / cols - 0.5) * lx, (1 - j / rows) * lz];
    const [sx, sz] = [Math.max(0, Math.abs(a) - over), Math.max(0, c - (z1 - z0))];
    const down = Math.min(fall, Math.hypot(sx, sz));
    const ruffle = 0.03 * (down / fall) * Math.sin((sx > 0 ? c : a) * 13 + phase) + 0.05 * (down / fall);
    const x = Math.sign(a) * (Math.min(Math.abs(a), over) + (sx > 0 ? ruffle : 0));
    const crease = 0.012 * Math.sin(a * 5 + c * 3 + phase) * Math.sin(c * 4.2 - a * 2) * (1 - down / fall);
    const edge = 0.02 * Math.min(1, down / 0.06);
    return new THREE.Vector3(x, top + thick - down - edge + crease, z0 + Math.min(c, z1 - z0) + (sz > 0 ? ruffle : 0));
  }, (i, j) => [(i / cols) * lx, (j / rows) * lz]);
}

type Draw = (b: Builder, color: string, size: V) => void;
const BUILD: Record<Exclude<Furniture, "poster">, Draw> = {
  sofa: (b, c) => {
    seating(b, c, 3.2, 1.4, 2);
    soft(b, ["cloth", "#C9B48A"], [0.5, 0.46, 0.16], [-1.02, 0.98, 0.0], { round: 0.07, puff: 0.09, turn: [-0.35, 0.25, 0.14] });
    soft(b, ["cloth", "#5F6E6A"], [0.44, 0.42, 0.15], [1.02, 0.96, 0.02], { round: 0.07, puff: 0.08, turn: [-0.38, -0.3, -0.18] });
  },
  armchair: (b, c) => seating(b, c, 1.4, 1.3, 1),
  lamp: (b, c) => {
    turned(b, ["enamel", "#5F7A78"], [[0, 0], [0.13, 0], [0.135, 0.02], [0.09, 0.035], [0.11, 0.07], [0.16, 0.14], [0.165, 0.2], [0.13, 0.28], [0.06, 0.34], [0.04, 0.37], [0, 0.38]], [0, 0, 0], 28);
    b.pole(BRASS, [0, 0.37, 0], [0, 0.56, 0], 0.014);
    shadeLamp(b, c, 0.46, 0.3, 0.19, 0.38);
  },
  "floor-lamp": (b, c) => {
    turned(b, BLACK, [[0, 0], [0.27, 0], [0.275, 0.02], [0.25, 0.04], [0.05, 0.06], [0.025, 0.1], [0, 0.1]], [0, 0, 0], 32);
    b.pole(BLACK, [0, 0.08, 0], [0, 2.2, 0], 0.02);
    for (const y of [0.7, 1.45]) turned(b, BRASS, [[0.021, -0.03], [0.032, -0.015], [0.032, 0.015], [0.021, 0.03]], [0, y, 0], 16);
    shadeLamp(b, c, 2.02, 0.36, 0.24, 0.5);
  },
  plant: (b, c) => {
    turned(b, ["clay", "#A4603F"], [[0, 0], [0.25, 0], [0.34, 0.44], [0.38, 0.45], [0.39, 0.56], [0.345, 0.565], [0.33, 0.5]], [0, 0, 0], 32);
    turned(b, ["adobe", "#3B2A1E"], [[0.335, 0.5], [0.2, 0.525], [0, 0.53]], [0, 0, 0], 20);
    for (let i = 0; i < 30; i++) {
      const [ring, way] = [i / 30, i * 2.4 + b.rand() * 0.4];
      const long = 0.58 + 0.34 * b.rand() + 0.2 * (1 - ring);
      leaf(b, ["leaf", i % 3 === 0 ? shade(c, 0.78) : i % 3 === 1 ? c : shade(c, 1.2)], [Math.cos(way) * 0.09 * ring, 0.52, Math.sin(way) * 0.09 * ring], way, 0.06 + ring * 0.46, long, 0.13 + 0.06 * b.rand(), 0.55 + ring * 0.9);
    }
  },
  fridge: (b, c) => {
    const m: Mat = ["enamel", c];
    soft(b, m, [1.1, 2.58, 0.86], [0, 1.37, -0.06], { round: 0.03 });
    b.box(BLACK, [1.02, 0.09, 0.8], [0, 0.05, -0.05]);
    soft(b, m, [1.09, 0.8, 0.1], [0, 2.25, 0.43], { round: 0.03 });
    soft(b, m, [1.09, 1.72, 0.1], [0, 0.96, 0.43], { round: 0.03 });
    for (const [y, l] of [[2.12, 0.42], [1.38, 0.62]] as const) handle(b, STEEL, [-0.42, y, 0.48], l, true);
    b.box(STEEL, [0.2, 0.035, 0.006], [0.32, 2.5, 0.482]);
    for (const [x, y, k] of [[0.12, 1.55, "#C75B4A"], [0.3, 1.42, "#E0B14C"]] as const) turned(b, ["enamel", k], [[0.03, 0], [0.03, 0.012], [0, 0.014]], [0, 0, 0], 14, new THREE.Matrix4().makeTranslation(x, y, 0.48).multiply(new THREE.Matrix4().makeRotationX(PI / 2)));
    b.box(["paper", "#EFE8D8"], [0.24, 0.32, 0.003], [0.12, 1.38, 0.483], [0, 0, 0.05]);
  },
  counter: (b, c) => {
    const m: Mat = ["paint", c];
    b.box(m, [2.36, 1.16, 0.86], [0, 0.72, -0.05]);
    b.box(wood("#2A241F"), [2.28, 0.14, 0.74], [0, 0.07, -0.06]);
    soft(b, ["marble", "#D9D5CB"], [2.5, 0.075, 1.02], [0, 1.352, 0], { round: 0.018 });
    for (const x of [-0.885, -0.295, 0.295, 0.885]) front(b, m, 0.565, 0.76, [x, 0.55, 0.385]);
    for (const x of [-0.59, 0.59]) { front(b, m, 1.155, 0.27, [x, 1.09, 0.385], 0.045); handle(b, BRASS, [x, 1.09, 0.395], 0.26); }
    for (const x of [-0.36, 0.36]) for (const s of [-1, 1]) handle(b, BRASS, [x * 1.64 + s * 0.06, 0.78, 0.4], 0.14, true);
    // What stands on it: a board, jars and a bowl of fruit.
    soft(b, wood("#8A6642"), [0.38, 0.52, 0.035], [-0.86, 1.645, -0.38], { round: 0.016, turn: [-0.16, 0, 0] });
    for (const [x, h, k] of [[-0.42, 0.3, "#D8CFBC"], [-0.22, 0.23, "#B8694A"]] as const) {
      turned(b, ["enamel", k], [[0, 0], [0.075, 0], [0.085, 0.02], [0.085, h - 0.04], [0.07, h]], [x, 1.39, -0.3], 22);
      turned(b, wood("#8E6741"), [[0.078, h], [0.08, h + 0.03], [0, h + 0.034]], [x, 1.39, -0.3], 22);
    }
    turned(b, ["enamel", "#E2DCCB"], [[0, 0], [0.09, 0], [0.1, 0.025], [0.19, 0.09], [0.235, 0.15], [0.225, 0.155], [0.17, 0.09], [0, 0.05]], [0.62, 1.39, -0.12], 28);
    for (const [x, y, z, k] of [[0.55, 1.52, -0.1, "#A8392E"], [0.69, 1.52, -0.17, "#C98E2F"], [0.63, 1.54, -0.02, "#8C9C3C"], [0.62, 1.61, -0.12, "#B2452F"]] as const)
      turned(b, ["enamel", k], [[0, -0.07], [0.045, -0.06], [0.078, 0], [0.06, 0.05], [0.025, 0.062], [0, 0.05]], [x, y, z], 16);
  },
  bed: (b, c) => {
    const m = wood("#6B472C");
    const [w, back] = [2.4, -1.6];
    for (const s of [-1, 1]) {
      soft(b, m, [0.09, 0.3, 3.06], [s * (w / 2 - 0.045), 0.38, 0], { round: 0.015 });
      soft(b, m, [0.13, 1.5, 0.13], [s * (w / 2 - 0.065), 0.75, back + 0.065], { round: 0.02 });
      turned(b, m, [[0.075, 0], [0.08, 0.03], [0.04, 0.05], [0.07, 0.1], [0.05, 0.15], [0, 0.165]], [s * (w / 2 - 0.065), 1.5, back + 0.065], 18);
      soft(b, m, [0.13, 0.72, 0.13], [s * (w / 2 - 0.065), 0.36, 1.535], { round: 0.02 });
      soft(b, ["linen", "#EDE8DD"], [0.92, 0.22, 0.54], [s * 0.53, 0.86, -1.16], { round: 0.1, puff: 0.07, turn: [0.16, s * 0.05, 0] });
    }
    for (const y of [0.62, 1.3]) soft(b, m, [w - 0.2, 0.14, 0.07], [0, y, back + 0.065], { round: 0.015 });
    for (let i = 0; i < 4; i++) front(b, m, (w - 0.2) / 4, 0.56, [-(w - 0.2) / 2 + ((w - 0.2) / 4) * (i + 0.5), 0.96, back + 0.06], 0.06);
    soft(b, m, [w - 0.2, 0.3, 0.07], [0, 0.42, 1.535], { round: 0.015 });
    soft(b, ["linen", "#EFEBE1"], [w - 0.2, 0.3, 2.9], [0, 0.63, -0.09], { round: 0.08 });
    drape(b, ["linen", c], w - 0.2, -0.62, 1.385, 0.78, 0.36, 0.05);
    // The top of the sheet, folded back over the cover.
    soft(b, ["linen", "#F1EDE4"], [w - 0.1, 0.05, 0.34], [0, 0.835, -0.6], { round: 0.022, puff: 0.012 });
    for (const s of [-1, 1]) soft(b, ["linen", "#F1EDE4"], [0.03, 0.34, 0.33], [s * (w / 2 - 0.03), 0.68, -0.6], { round: 0.012 });
  },
  nightstand: (b, c) => {
    const m = wood(c);
    soft(b, m, [0.8, 0.045, 0.7], [0, 0.85, 0], { round: 0.012 });
    b.box(m, [0.72, 0.6, 0.6], [0, 0.53, -0.01]);
    drawerStack(b, m, 0, 0.3, 0.64, 0.27, 0.8, 2, BRASS);
    legs(b, wood(c, 0.8), 0.32, 0.26, 0.24, 0.035, 0.62);
  },
  desk: (b, c) => writingDesk(b, c, 2.4, 1.16, 1.1),
  chair: (b, c) => {
    const m = wood(c);
    const h = 1.4;
    // The seat is dished a little; the back legs run on up and lean away.
    soft(b, m, [0.8, 0.055, 0.74], [0, 0.722, 0.02], { round: 0.025 });
    for (const s of [-1, 1]) {
      b.pole(m, [s * 0.32, 0.7, 0.31], [s * 0.345, 0, 0.35], 0.036, 0.72);
      b.pole(m, [s * 0.31, 0.7, -0.31], [s * 0.34, 0, -0.38], 0.036, 0.72);
      b.pole(m, [s * 0.32, 0.7, -0.31], [s * 0.35, h - 0.03, -0.42], 0.034, 0.8);
      b.pole(m, [s * 0.335, 0.27, 0.33], [s * 0.33, 0.27, -0.35], 0.018);
    }
    b.pole(m, [-0.33, 0.36, 0.33], [0.33, 0.36, 0.33], 0.018);
    for (const [y, tall, z] of [[1.31, 0.17, -0.41], [1.02, 0.08, -0.365]] as const) sheet(b, m, 14, 2, (i, j) => { const u = i / 7 - 1; return new THREE.Vector3(u * 0.35, y + (j / 2 - 0.5) * tall + 0.02 * (1 - u * u), z + 0.022 - 0.05 * (1 - u * u)); }, (i, j) => [i * 0.05, (j / 2) * tall]);
    for (const [y, tall, z] of [[1.31, 0.17, -0.41], [1.02, 0.08, -0.365]] as const) sheet(b, m, 14, 2, (i, j) => { const u = 1 - i / 7; return new THREE.Vector3(u * 0.35, y + (j / 2 - 0.5) * tall + 0.02 * (1 - u * u), z - 0.012 - 0.05 * (1 - u * u)); }, (i, j) => [i * 0.05, (j / 2) * tall]);
    for (const x of [-0.17, 0, 0.17]) b.pole(m, [x, 0.74, -0.31], [x, 1.25, -0.43 + 0.05 * (x / 0.35) ** 2], 0.014);
    soft(b, ["cloth", "#7D7A68"], [0.66, 0.07, 0.6], [0, 0.775, 0.04], { round: 0.032, puff: 0.022 });
  },
  bookshelf: (b, c) => {
    const m = wood(c);
    const [w, h, d, t] = [1.6, 2.7, 0.46, 0.05];
    for (const s of [-1, 1]) soft(b, m, [t, h - 0.08, d], [s * (w - t) / 2, h / 2, 0], { round: 0.008 });
    soft(b, m, [w + 0.08, 0.07, d + 0.05], [0, h - 0.035, 0.01], { round: 0.016 });
    b.box(wood(c, 0.62), [w - t, h - 0.1, 0.02], [0, h / 2, -d / 2 + 0.012]);
    soft(b, m, [w - 0.02, 0.13, 0.03], [0, 0.065, d / 2 - 0.03], { round: 0.006 });
    const n = 5;
    const step = (h - 0.2) / n;
    for (let i = 0; i < n; i++) {
      const y = 0.14 + step * i;
      soft(b, m, [w - t * 2, 0.036, d - 0.03], [0, y, 0.005], { round: 0.006 });
      const [x0, x1, shelf] = [-w / 2 + t + 0.02, w / 2 - t - 0.02, y + 0.018];
      if (i === 1 || i === 3) {
        books(b, i === 1 ? x0 : x0 + 0.5, i === 1 ? x0 + 0.92 : x1, shelf, 0, step - 0.06, d - 0.06);
        const x = i === 1 ? x1 - 0.24 : x0 + 0.2;
        turned(b, i === 1 ? ["clay", "#9B6A48"] : ["enamel", "#47626B"], [[0, 0], [0.07, 0], [0.13, 0.09], [0.12, 0.19], [0.05, 0.26], [0.065, 0.31], [0.055, 0.31], [0.04, 0.26]], [x, shelf, 0.03], 24);
      } else books(b, x0, x1, shelf, 0, step - 0.06, d - 0.06);
    }
  },
  rug: (b, c) => {
    const [w, d] = [3, 2];
    const lay = (m: Mat, a: number, e: number, y: number) => b.on(m).quad([v([-a, y, e]), v([a, y, e]), v([a, y, -e]), v([-a, y, -e])], [[-a, -e], [a, -e], [a, e], [-a, e]]);
    soft(b, ["cloth", shade(c, 0.6)], [w - 0.12, 0.022, d], [0, 0.011, 0], { round: 0.008 });
    lay(["cloth", shade(c, 0.62)], w / 2 - 0.07, d / 2 - 0.01, 0.0228);
    lay(["cloth", "#C9B791"], w / 2 - 0.22, d / 2 - 0.16, 0.0236);
    lay(["cloth", shade(c, 0.72)], w / 2 - 0.26, d / 2 - 0.2, 0.0244);
    lay(["pile", c], w / 2 - 0.36, d / 2 - 0.3, 0.0252);
    for (const s of [-1, 1]) for (let i = 0; i < 74; i++) b.box(["cloth", "#CFC2A2"], [0.09, 0.006, 0.009], [s * (w / 2 - 0.02), 0.006, -d / 2 + 0.03 + (i * (d - 0.06)) / 73], [0, (b.rand() - 0.5) * 0.5, 0]);
  },
  window: (b, c) => {
    const m: Mat = ["paint", "#E3DED2"];
    const [w, h] = [1.42, 1.62];
    for (const s of [-1, 1]) {
      soft(b, m, [0.11, h + 0.1, 0.1], [s * (w / 2 + 0.055), 0, 0.05], { round: 0.012 });
      for (const j of [-1, 1]) soft(b, m, [0.05, h / 2, 0.045], [s * (w / 2 - 0.025), (j * h) / 4, 0.045 + (j > 0 ? 0 : 0.02)], { round: 0.008 });
    }
    soft(b, m, [w + 0.3, 0.13, 0.12], [0, h / 2 + 0.065, 0.055], { round: 0.014 });
    soft(b, m, [w + 0.36, 0.055, 0.24], [0, -h / 2 - 0.028, 0.1], { round: 0.016 });
    soft(b, m, [w + 0.22, 0.1, 0.05], [0, -h / 2 - 0.1, 0.03], { round: 0.012 });
    for (const [y, z] of [[h / 2 - 0.025, 0.045], [0.02, 0.05], [-0.01, 0.068], [-h / 2 + 0.03, 0.065]] as const) soft(b, m, [w, 0.05, 0.045], [0, y, z], { round: 0.008 });
    for (const [y, z] of [[h / 4, 0.045], [-h / 4, 0.065]] as const) {
      b.box(m, [0.022, h / 2, 0.028], [0, y, z]);
      b.box(m, [w, 0.022, 0.028], [0, y, z]);
    }
    drapes(b, c, w, h / 2 + 0.22, h + 0.5, 0.17, 0.36);
  },
  door: (b, c) => {
    const [m, f]: [Mat, Mat] = [wood(c), ["paint", "#DDD7C9"]];
    const [w, h] = [1.15, 2.95];
    for (const s of [-1, 1]) {
      soft(b, f, [0.13, h + 0.02, 0.1], [s * (w / 2 + 0.065), h / 2, 0.04], { round: 0.016 });
      soft(b, f, [0.16, 0.3, 0.12], [s * (w / 2 + 0.07), 0.15, 0.045], { round: 0.012 });
      soft(b, m, [0.15, h - 0.02, 0.05], [s * (w / 2 - 0.08), h / 2, 0.03], { round: 0.008 });
    }
    soft(b, f, [w + 0.32, 0.14, 0.12], [0, h + 0.08, 0.045], { round: 0.018 });
    for (const [y, t] of [[0.12, 0.22], [1.25, 0.2], [h - 0.09, 0.16]] as const) soft(b, m, [w - 0.3, t, 0.05], [0, y, 0.03], { round: 0.008 });
    for (const [y, t] of [[0.69, 0.9], [2.06, 1.4]] as const) for (const s of [-1, 1]) {
      b.box(m, [0.4, t, 0.016], [s * 0.215, y, 0.012]);
      soft(b, m, [0.3, t - 0.12, 0.03], [s * 0.215, y, 0.02], { round: 0.014 });
    }
    b.box(m, [0.07, h - 0.3, 0.044], [0, h / 2, 0.028]);
    b.box(BRASS, [0.06, 0.24, 0.01], [0.49, 1.33, 0.06]);
    turned(b, BRASS, [[0.018, 0], [0.018, 0.045], [0.05, 0.06], [0.056, 0.09], [0.035, 0.115], [0, 0.12]], [0, 0, 0], 20, new THREE.Matrix4().makeTranslation(0.49, 1.36, 0.06).multiply(new THREE.Matrix4().makeRotationX(PI / 2)));
    for (const y of [0.4, 1.5, 2.6]) b.pole(BRASS, [-w / 2, y - 0.07, 0.062], [-w / 2, y + 0.07, 0.062], 0.014);
    b.box(wood(c, 0.7), [w, 0.03, 0.16], [0, 0.015, 0.05]);
  },
  mug: (b, c) => {
    turned(b, ["enamel", c], [[0, 0], [0.062, 0], [0.07, 0.01], [0.074, 0.165], [0.07, 0.17], [0.065, 0.165], [0.062, 0.12]], [0, 0, 0], 28);
    turned(b, ["enamel", "#3A2216"], [[0.063, 0.135], [0, 0.135]], [0, 0, 0], 20);
    const arc = Array.from({ length: 9 }, (_, i) => { const t = -PI / 2 + (i / 8) * PI; return [0.07 + Math.cos(t) * 0.045, 0.088 + Math.sin(t) * 0.05, 0] as V; });
    for (let i = 0; i < 8; i++) b.pole(["enamel", c], arc[i]!, arc[i + 1]!, 0.011);
  },
  crate: (b, c) => {
    const m = wood(c);
    b.box(wood("#2B1F16"), [0.9, 0.9, 0.9], [0, 0.5, 0]);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
      const y = 0.125 + i * 0.25;
      soft(b, m, [0.98, 0.232, 0.03], [0, y, s * 0.47], { round: 0.006, turn: [0, 0, (b.rand() - 0.5) * 0.012] });
      soft(b, m, [0.03, 0.232, 0.94], [s * 0.47, y, 0], { round: 0.006 });
      soft(b, m, [0.99, 0.03, 0.235], [0, s > 0 ? 0.985 : 0.015, -0.372 + i * 0.248], { round: 0.006 });
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      soft(b, wood(c, 0.84), [0.1, 0.97, 0.028], [x * 0.44, 0.5, z * 0.5], { round: 0.006 });
      for (const y of [0.12, 0.38, 0.62, 0.88]) b.pole(BLACK, [x * 0.44, y, z * 0.51], [x * 0.44, y, z * 0.518], 0.01);
    }
  },
};

/** Curtains on a rod, drawn to both sides and tied back, over an opening `w` wide. */
export function drapes(b: Builder, color: string, w: number, top: number, tall: number, z: number, side: number, tie: number | undefined = 0.62): void {
  const half = w / 2 + side;
  b.pole(BLACK, [-half - 0.1, top + 0.03, z], [half + 0.1, top + 0.03, z], 0.018);
  for (const s of [-1, 1]) {
    turned(b, BLACK, [[0, -0.04], [0.03, -0.03], [0.042, 0], [0.03, 0.03], [0, 0.04]], [s * (half + 0.12), top + 0.03, z], 14);
    b.pole(BLACK, [s * (half - 0.02), top + 0.03, 0], [s * (half - 0.02), top + 0.03, z], 0.012);
    curtain(b, ["cloth", color], s * half, -s * side * 1.55, top, tall, z, tie);
    for (let i = 0; i < 7; i++) turned(b, BLACK, [[0.024, -0.005], [0.03, 0], [0.024, 0.005]], [0, 0, 0], 12, new THREE.Matrix4().makeTranslation(s * (half - (i / 6) * side * 1.5), top + 0.022, z).multiply(new THREE.Matrix4().makeRotationZ(PI / 2)));
    if (tie !== undefined) b.pole(["cloth", shade(color, 0.7)], [s * (half + 0.01), top - tall * tie, z + 0.05], [s * (half - side * 0.74), top - tall * tie - 0.03, z + 0.055], 0.024);
  }
}
/** A writing desk with a drawer pedestal on each side. */
function writingDesk(b: Builder, c: string, w: number, h: number, d: number): void {
  const m = wood(c);
  soft(b, m, [w, 0.055, d], [0, h - 0.028, 0], { round: 0.018 });
  soft(b, m, [w - 0.08, 0.03, d - 0.08], [0, h - 0.07, 0], { round: 0.01 });
  b.box(m, [w - 0.2, 0.15, d - 0.18], [0, h - 0.16, 0]);
  const wide = w * 0.265;
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.09 - wide / 2);
    b.box(m, [wide, h - 0.2, d - 0.16], [x, (h - 0.2) / 2 + 0.08, 0]);
    soft(b, wood(c, 0.75), [wide + 0.03, 0.09, d - 0.12], [x, 0.045, 0], { round: 0.012 });
    drawerStack(b, m, x, d / 2 - 0.075, wide - 0.06, 0.13, h - 0.1, 3, BRASS);
  }
  const gap = w - 0.18 - wide * 2;
  drawerStack(b, m, 0, d / 2 - 0.085, gap - 0.04, h - 0.225, h - 0.09, 1, BRASS);
  b.box(wood(c, 0.7), [gap, h * 0.5, 0.03], [0, h * 0.64, -d / 2 + 0.16]);
}

const cache = new Map<string, House>();
const make = (key: string, seed: number, draw: (b: Builder) => void): House => {
  let h = cache.get(key);
  if (!h) {
    const b = new Builder(random(seed + 11), false);
    draw(b);
    h = { parts: [...b.faces].map(([k, f]) => { const [pattern, color] = k.split("|"); return { pattern: pattern as Mat[0], color: color!, geo: f.geometry() }; }), eave: 99 };
    cache.set(key, h);
  }
  return h;
};
export const buildFurniture = (kind: Exclude<Furniture, "poster">, color = FURNITURE_COLOR[kind], seed = 0): House =>
  make(`${kind}|${color}|${seed}`, seed, b => BUILD[kind](b, color, [1, 1, 1]));
/** The desk of `Desk3D`, at its own size so screens and papers on it stay put. */
export const buildDesk = (color: string, size: V): House => make(`desk|${color}|${size.join()}`, 3, b => writingDesk(b, color, ...size));
/** A picture frame round a poster `w` by `h`. */
export const buildFrame = (color: string, w: number, h: number): House => make(`frame|${color}|${w}|${h}`, 5, b => {
  for (const s of [-1, 1]) {
    soft(b, wood(color), [0.07, h + 0.14, 0.05], [s * (w / 2 + 0.035), 0, 0.02], { round: 0.014 });
    soft(b, wood(color), [w, 0.07, 0.05], [0, s * (h / 2 + 0.035), 0.02], { round: 0.014 });
  }
});
export { make as buildParts };
