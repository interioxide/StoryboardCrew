/** How each library object is built. A recipe returns parts standing on y = 0, centred on x and z. */
import * as THREE from "three";
import type { SetPieceObjectName } from "../../../src/script/setPieceObjects.js";
import type { Surface } from "./drawing.ts";
import { MORE_RECIPES } from "./recipesMore.ts";
import { place, rod, roundedBox, seeded, slab, tone, turned } from "./shapes.ts";

export type ObjectPart = { geo: THREE.BufferGeometry; surface: Surface; color: string };
export type ObjectOptions = { size: [number, number, number]; color: string; secondaryColor?: string; seed: number };
export type Recipe = (o: ObjectOptions) => ObjectPart[];

const WOOD_DARK = "#5E3B24";
const IRON = "#35302B";

const chair: Recipe = ({ size: [w, h, d], color }) => {
  const parts: ObjectPart[] = [];
  const add = (geo: THREE.BufferGeometry, c = color) => parts.push({ geo, surface: "wood", color: c });
  const seat = h * 0.45;
  const [x, z] = [w * 0.42, d * 0.4];
  const t = w * 0.11;
  for (const sx of [-1, 1]) {
    add(place(roundedBox(t, seat, t, t * 0.3), sx * x, seat / 2, z), tone(color, 0.86));
    // Back legs carry on up into the backrest, leaning away a little.
    add(rod([[sx * x, 0, -z - d * 0.04], [sx * x, seat, -z], [sx * x, h - t * 0.4, -z - d * 0.1]], t * 0.5, 14, 8), tone(color, 0.86));
    add(place(roundedBox(t * 0.55, t * 0.55, z * 2, t * 0.2), sx * x, seat * 0.35, 0), tone(color, 0.8));
  }
  add(place(roundedBox(w, h * 0.075, d, 0.035), 0, seat, 0));
  add(place(roundedBox(w * 0.86, h * 0.06, d * 0.05), 0, seat - h * 0.065, z), tone(color, 0.8));
  add(place(roundedBox(x * 2 + t, h * 0.13, d * 0.07, 0.03), 0, h - h * 0.075, -z - d * 0.09, -0.08));
  add(place(roundedBox(x * 2, h * 0.07, d * 0.05), 0, seat + h * 0.2, -z - d * 0.03, -0.08));
  for (const sx of [-0.45, 0, 0.45]) add(place(roundedBox(w * 0.075, h * 0.24, d * 0.035), sx * x, seat + h * 0.34, -z - d * 0.06, -0.09), tone(color, 1.1));
  return parts;
};

const table: Recipe = ({ size: [w, h, d], color }) => {
  const parts: ObjectPart[] = [];
  const add = (geo: THREE.BufferGeometry, c = color) => parts.push({ geo, surface: "wood", color: c });
  const top = h * 0.085;
  const planks = 4;
  for (let i = 0; i < planks; i++) {
    add(place(roundedBox(w, top, d / planks - 0.006, 0.018), 0, h - top / 2, -d / 2 + (d / planks) * (i + 0.5)), tone(color, i % 2 ? 1.07 : 0.96));
  }
  const [x, z, leg] = [w / 2 - w * 0.09, d / 2 - d * 0.13, Math.min(w, d) * 0.11];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      // Turned legs with a collar and a foot.
      add(place(turned([[0, 0], [leg * 0.45, 0], [leg * 0.5, h * 0.06], [leg * 0.32, h * 0.12], [leg * 0.55, h * 0.5], [leg * 0.4, h * 0.68], [leg * 0.6, h * 0.73], [leg * 0.55, h - top], [0, h - top]], 16), sx * x, 0, sz * z), tone(color, 0.85));
    }
    add(place(roundedBox(leg * 0.5, h * 0.1, z * 2), sx * x, h - top - h * 0.05, 0), tone(color, 0.75));
  }
  for (const sz of [-1, 1]) add(place(roundedBox(x * 2, h * 0.1, leg * 0.5), 0, h - top - h * 0.05, sz * z), tone(color, 0.75));
  return parts;
};

const clayJar: Recipe = ({ size: [w, h, d], color, secondaryColor }) => {
  const r = Math.min(w, d) / 2;
  const belly: [number, number][] = [[0, 0], [r * 0.55, 0], [r * 0.62, h * 0.04], [r * 0.9, h * 0.22], [r, h * 0.44], [r * 0.92, h * 0.62], [r * 0.6, h * 0.76], [r * 0.4, h * 0.83], [r * 0.43, h * 0.93], [r * 0.58, h * 0.97], [r * 0.55, h], [r * 0.4, h], [r * 0.34, h * 0.9]];
  const parts: ObjectPart[] = [{ geo: turned(belly, 28), surface: "clay", color }];
  const band = secondaryColor ?? tone(color, 0.6);
  for (const [y, rr] of [[h * 0.56, r * 0.965], [h * 0.63, r * 0.93]] as const) parts.push({ geo: place(new THREE.TorusGeometry(rr, h * 0.011, 6, 28), 0, y, 0, Math.PI / 2), surface: "clay", color: band });
  parts.push({ geo: turned([[0, h * 0.88], [r * 0.34, h * 0.88], [0, h * 0.885]], 20), surface: "plain", color: "#2A1A12" });
  for (const sx of [-1, 1]) parts.push({ geo: rod([[sx * r * 0.42, h * 0.9, 0], [sx * r * 0.88, h * 0.84, 0], [sx * r * 0.86, h * 0.66, 0]], h * 0.028, 14, 8), surface: "clay", color: tone(color, 0.9) });
  return parts;
};

const sack: Recipe = ({ size: [w, h, d], color, secondaryColor, seed }) => {
  const rand = seeded(seed);
  const r = w / 2;
  const body = turned([[0, 0], [r * 0.8, 0], [r * 0.98, h * 0.08], [r, h * 0.28], [r * 0.9, h * 0.5], [r * 0.6, h * 0.68], [r * 0.27, h * 0.77], [r * 0.24, h * 0.8], [r * 0.44, h * 0.93], [r * 0.5, h * 0.98], [r * 0.3, h * 0.94], [0, h * 0.86]], 32);
  // Folds: creases that are deepest where the cloth is gathered into the neck.
  const pos = body.getAttribute("position") as THREE.BufferAttribute;
  const [a, b] = [rand() * 6.3, rand() * 6.3];
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const angle = Math.atan2(z, x);
    const gather = Math.exp(-(((y / h - 0.82) / 0.16) ** 2));
    const k = 1 + gather * 0.2 * Math.sin(angle * 9 + a) + 0.045 * Math.sin(angle * 3 + b + (y / h) * 5);
    pos.setXYZ(i, x * k, y, z * k * (d / w));
  }
  body.computeVertexNormals();
  const tie = secondaryColor ?? "#6B4A2E";
  return [
    { geo: body, surface: "weave", color },
    { geo: place(new THREE.TorusGeometry(r * 0.27, h * 0.022, 8, 24), 0, h * 0.79, 0, Math.PI / 2), surface: "cloth", color: tie },
    { geo: rod([[0, h * 0.79, r * 0.28], [r * 0.14, h * 0.72, r * 0.45], [r * 0.12, h * 0.6, r * 0.78]], h * 0.012, 14, 6), surface: "cloth", color: tie },
    { geo: rod([[0, h * 0.79, r * 0.28], [-r * 0.1, h * 0.74, r * 0.45], [-r * 0.2, h * 0.66, r * 0.68]], h * 0.012, 14, 6), surface: "cloth", color: tie },
  ];
};

const crate: Recipe = ({ size: [w, h, d], color }) => {
  const parts: ObjectPart[] = [];
  const add = (geo: THREE.BufferGeometry, c = color, surface: Surface = "wood") => parts.push({ geo, surface, color: c });
  const post = Math.min(w, d) * 0.11;
  // Dark inside seen through the gaps between the planks.
  add(place(roundedBox(w - post, h - post, d - post), 0, h / 2, 0), "#2E1D12", "plain");
  const rows = 3;
  const ph = (h - post * 2) / rows;
  for (let i = 0; i < rows; i++) {
    const y = post + ph * (i + 0.5);
    const c = tone(color, [1, 0.9, 1.08][i]!);
    for (const s of [-1, 1]) {
      add(place(roundedBox(w - post, ph - 0.02, post * 0.3, 0.01), 0, y, (s * (d - post * 0.3)) / 2), c);
      add(place(roundedBox(post * 0.3, ph - 0.02, d - post, 0.01), (s * (w - post * 0.3)) / 2, y, 0), c);
    }
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) add(place(roundedBox(post, h, post, 0.02), (sx * (w - post)) / 2, h / 2, (sz * (d - post)) / 2), tone(color, 0.78));
  }
  for (const y of [post / 2, h - post / 2]) {
    for (const s of [-1, 1]) {
      add(place(roundedBox(w, post, post, 0.015), 0, y, (s * (d - post)) / 2), tone(color, 0.82));
      add(place(roundedBox(post, post, d, 0.015), (s * (w - post)) / 2, y, 0), tone(color, 0.82));
      for (const sx of [-1, 1]) add(place(new THREE.SphereGeometry(post * 0.13, 8, 6), (sx * (w - post)) / 2, y, (s * d) / 2), IRON, "metal");
    }
  }
  const diagonal = Math.hypot(w - post * 2, h - post * 2);
  add(place(roundedBox(diagonal, post * 0.75, post * 0.25, 0.008), 0, h / 2, d / 2 - post * 0.05, 0, 0, Math.atan2(h - post * 2, w - post * 2)), tone(color, 0.86));
  for (let i = 0; i < 4; i++) add(place(roundedBox(w - post, post * 0.3, d / 4 - 0.012, 0.008), 0, h - post * 0.3, -d / 2 + (d / 4) * (i + 0.5)), tone(color, i % 2 ? 1.1 : 0.98));
  return parts;
};

const stoneHouse: Recipe = ({ size: [w, h, d], color, secondaryColor, seed }) => {
  const rand = seeded(seed);
  const parts: ObjectPart[] = [];
  const add = (geo: THREE.BufferGeometry, surface: Surface, c: string) => parts.push({ geo, surface, color: c });
  const wall = h * 0.62;
  const bw = w * 0.92;
  const bd = d * 0.9;
  const roof = secondaryColor ?? "#9A4A35";
  add(place(roundedBox(bw, wall, bd, 0.04, 0.25), 0, wall / 2, 0), "stone", color);
  add(place(roundedBox(bw + 0.08, h * 0.07, bd + 0.08, 0.03, 0.25), 0, h * 0.035, 0), "stone", tone(color, 0.72));
  // Gable ends, then two roof slopes with overhang and rows of tiles.
  const rise = h - wall;
  add(slab([[-bw / 2, wall], [bw / 2, wall], [0, h - 0.06]], bd - 0.02), "plaster", tone(color, 1.12));
  const run = w / 2;
  const slope = Math.atan2(rise, run);
  const length = Math.hypot(run, rise);
  for (const s of [-1, 1]) {
    add(place(roundedBox(length, 0.07, d * 1.06, 0.02, 0.3), (s * run) / 2, wall + rise / 2 + 0.03, 0, 0, 0, -s * slope), "tile", tone(roof, 0.8));
    const rows = 6;
    for (let i = 0; i < rows; i++) {
      const u = (i + 0.5) / rows;
      add(place(roundedBox(length / rows + 0.035, 0.035, d * 1.08, 0.012, 0.3), s * run * (1 - u), wall + rise * u + 0.085, 0, 0, 0, -s * (slope - 0.07)), "tile", tone(roof, 0.92 + rand() * 0.18));
    }
    add(place(roundedBox(length, 0.1, 0.07, 0.015), (s * run) / 2, wall + rise / 2 + 0.02, (d * 1.06) / 2, 0, 0, -s * slope), "wood", WOOD_DARK);
  }
  add(place(turned([[0, 0], [0.07, 0], [0.07, d * 1.1], [0, d * 1.1]], 10), 0, h + 0.09, -d * 0.55, Math.PI / 2), "tile", tone(roof, 0.75));
  add(place(roundedBox(w * 0.11, h * 0.34, w * 0.11, 0.02), w * 0.26, h * 0.86, -d * 0.18), "stone", tone(color, 0.85));
  add(place(roundedBox(w * 0.14, h * 0.045, w * 0.14, 0.015), w * 0.26, h * 1.04, -d * 0.18), "stone", tone(color, 0.65));
  // Door with frame, planks, step and handle.
  const front = bd / 2;
  const [dw, dh] = [w * 0.17, wall * 0.72];
  add(place(roundedBox(dw + 0.12, dh + 0.07, 0.07), 0, (dh + 0.07) / 2, front), "stone", tone(color, 0.6));
  for (let i = 0; i < 3; i++) add(place(roundedBox(dw / 3 - 0.008, dh, 0.05, 0.008), -dw / 3 + (dw / 3) * i, dh / 2, front + 0.035), "wood", tone(WOOD_DARK, i === 1 ? 1.2 : 1.05));
  add(place(new THREE.SphereGeometry(0.035, 10, 8), dw * 0.3, dh * 0.48, front + 0.08), "metal", "#C9A24A");
  add(place(roundedBox(dw * 1.5, 0.08, 0.22), 0, 0.04, front + 0.11), "stone", tone(color, 0.8));
  // Shuttered windows either side.
  for (const s of [-1, 1]) {
    const [x, y, ww, wh] = [s * w * 0.29, wall * 0.56, w * 0.15, wall * 0.34];
    add(place(roundedBox(ww, wh, 0.04), x, y, front + 0.005), "glow", "#F4C86A");
    add(place(roundedBox(0.028, wh, 0.02), x, y, front + 0.035), "wood", WOOD_DARK);
    add(place(roundedBox(ww, 0.028, 0.02), x, y, front + 0.035), "wood", WOOD_DARK);
    for (const e of [-1, 1]) {
      add(place(roundedBox(ww + 0.09, 0.055, 0.07), x, y + (e * (wh + 0.05)) / 2, front + 0.02), "wood", tone(WOOD_DARK, 0.9));
      add(place(roundedBox(ww * 0.42, wh, 0.045, 0.01), x + e * ww * 0.73, y, front + 0.03), "wood", tone(WOOD_DARK, 1.25));
    }
  }
  return parts;
};

const marketStall: Recipe = ({ size: [w, h, d], color, secondaryColor, seed }) => {
  const rand = seeded(seed);
  const parts: ObjectPart[] = [];
  const add = (geo: THREE.BufferGeometry, surface: Surface, c: string) => parts.push({ geo, surface, color: c });
  const counter = h * 0.4;
  const wood = "#96673F";
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) add(rod([[sx * w * 0.45, 0, sz * d * 0.42], [sx * w * 0.45, sz > 0 ? h * 0.82 : h * 0.95, sz * d * 0.42]], w * 0.022, 4, 8), "wood", WOOD_DARK);
  }
  add(place(roundedBox(w, h * 0.04, d * 0.95, 0.02), 0, counter, 0), "wood", wood);
  for (let i = 0; i < 9; i++) add(place(roundedBox(w * 0.9 / 9 - 0.01, counter - 0.1, 0.035, 0.008), -w * 0.45 + (w * 0.9 / 9) * (i + 0.5), (counter - 0.1) / 2 + 0.07, d * 0.43), "wood", tone(wood, 0.82 + rand() * 0.2));
  // Striped awning sloping toward the front, with a scalloped hem.
  const stripes = 9;
  const sw = (w * 1.08) / stripes;
  const tilt = Math.atan2(h * 0.14, d);
  const deep = Math.hypot(d, h * 0.14) * 1.08;
  const pale = secondaryColor ?? "#F1E6CF";
  for (let i = 0; i < stripes; i++) {
    const x = -w * 0.54 + sw * (i + 0.5);
    const c = i % 2 ? pale : color;
    add(place(roundedBox(sw, 0.03, deep, 0.008), x, h * 0.9, 0, tilt), "cloth", c);
    const flap: [number, number][] = [[-sw / 2, 0], [sw / 2, 0], [sw / 2, -h * 0.055], [sw * 0.28, -h * 0.085], [0, -h * 0.096], [-sw * 0.28, -h * 0.085], [-sw / 2, -h * 0.055]];
    add(place(slab(flap, 0.022, 0.005), x, h * 0.9 - (Math.sin(tilt) * deep) / 2 + 0.005, (Math.cos(tilt) * deep) / 2), "cloth", c);
  }
  // Goods on the counter: fruit in shallow trays.
  const fruit = ["#C8402F", "#E0A32C", "#6E8F3A"];
  for (let k = 0; k < 3; k++) {
    const x = (k - 1) * w * 0.29;
    add(place(roundedBox(w * 0.24, h * 0.05, d * 0.5, 0.012), x, counter + h * 0.045, d * 0.08), "wood", tone(wood, 0.7));
    for (let i = 0; i < 9; i++) {
      add(place(new THREE.SphereGeometry(w * 0.034, 12, 9), x + ((i % 3) - 1) * w * 0.067 + (rand() - 0.5) * 0.02, counter + h * 0.085 + rand() * 0.015, d * 0.08 + (Math.floor(i / 3) - 1) * d * 0.15), "plain", tone(fruit[k]!, 0.9 + rand() * 0.2));
    }
  }
  return parts;
};

const lantern: Recipe = ({ size: [w, h], color }) => {
  const parts: ObjectPart[] = [];
  const add = (geo: THREE.BufferGeometry, surface: Surface, c: string) => parts.push({ geo, surface, color: c });
  const r = w / 2;
  add(turned([[0, 0], [r * 0.92, 0], [r, h * 0.05], [r * 0.8, h * 0.11], [r * 0.82, h * 0.14], [0, h * 0.14]], 6), "metal", color);
  add(turned([[0, h * 0.14], [r * 0.62, h * 0.14], [r * 0.74, h * 0.36], [r * 0.66, h * 0.6], [0, h * 0.6]], 6), "glow", "#FFC45A");
  add(turned([[0, h * 0.2], [r * 0.14, h * 0.24], [r * 0.1, h * 0.34], [0, h * 0.44]], 10), "glow", "#FFF2B8");
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 2 - (i / 6) * Math.PI * 2;
    const at = (rr: number, y: number): [number, number, number] => [Math.cos(a) * rr, y, Math.sin(a) * rr];
    add(rod([at(r * 0.64, h * 0.13), at(r * 0.77, h * 0.36), at(r * 0.68, h * 0.61)], w * 0.03, 8, 6), "metal", color);
  }
  add(turned([[0, h * 0.59], [r * 0.86, h * 0.6], [r * 0.9, h * 0.63], [r * 0.3, h * 0.78], [r * 0.2, h * 0.8], [r * 0.22, h * 0.85], [0, h * 0.86]], 6), "metal", color);
  add(place(new THREE.TorusGeometry(r * 0.34, w * 0.028, 8, 20), 0, h - r * 0.34 - w * 0.028, 0), "metal", color);
  return parts;
};

export const RECIPES: Record<SetPieceObjectName, Recipe> = {
  chair, table, "clay-jar": clayJar, sack, crate, "stone-house": stoneHouse,
  // The realistic look draws each of these its own way (lib/realisticHouse.ts); the illustrated look shares one drawing.
  "nipa-hut": stoneHouse, "wooden-house": stoneHouse, "concrete-house": stoneHouse, "bahay-na-bato": stoneHouse, "mudbrick-house": stoneHouse, "market-stall": marketStall, lantern, ...MORE_RECIPES,
};

export const buildObject = (name: SetPieceObjectName, o: ObjectOptions): ObjectPart[] => RECIPES[name](o);
