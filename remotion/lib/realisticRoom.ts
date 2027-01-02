/**
 * Realistic rooms: walls with real openings, framed windows, skirting, mouldings and a ceiling. Measured from the middle
 * of the back wall's foot (the room group of `Environments.tsx`, wall face at z = 0.25), 26 wide and 18.5 deep.
 */
import * as THREE from "three";
import type { Scene3dSpec, SceneEra } from "../../src/script/scriptJson.js";
import { drapes, buildParts } from "./realisticFurniture.ts";
import { type Builder, type Hole, type House, type HouseStyle, type Mat, onWall, shade, v, type V, type Wall } from "./realisticHouse.ts";
import { soft, tube } from "./realisticShapes.ts";

type Enclosure = NonNullable<Scene3dSpec["enclosure"]>;
export type RoomWindows = Exclude<Enclosure["windows"], "none">;
export type RoomOptions = {
  /** Finish the room like the inside of this house. */
  house?: HouseStyle | undefined;
  /** A cell: small barred windows high up, in bare stone, or painted blocks in modern times. */
  prison?: boolean | undefined;
  windows: Enclosure["windows"]; arch: Enclosure["archStyle"]; ceiling: Enclosure["ceiling"];
  era?: SceneEra | undefined; wallColor: string; trimColor?: string | undefined; drapeColor?: string | undefined; trim: boolean;
  /** Things hung on the back wall, as [x, y, half width, half height]: windows keep clear of them. */
  hung?: readonly (readonly [number, number, number, number])[] | undefined;
};
export type Room = { built: House; ceiling: House; holes: Hole[]; height: number; paper: boolean };

const [HALF, DEPTH, FACE] = [13, 18.5, 0.25];
/** How tall the room is. Halls with arches or a vault keep their full height. */
export const roomHeight = (e: { archStyle?: Enclosure["archStyle"] | undefined; ceiling?: Enclosure["ceiling"] | undefined; house?: HouseStyle | undefined; type?: Enclosure["type"] | undefined } | undefined): number =>
  e?.type === "prison" ? 5.4 :
  (e?.archStyle && e.archStyle !== "none") || e?.ceiling === "vaulted" ? 9.6 : e?.house === "nipa-hut" ? 5 : e?.house === "bahay-na-bato" ? 7 : 6.4;

type Shape = { xs: readonly number[]; w: number; h: number; sill: number };
const SHAPE: Record<RoomWindows, Shape> = {
  tall: { xs: [-5.8, -1.95, 1.95, 5.8], w: 1.7, h: 3.7, sill: 1.2 },
  arched: { xs: [-5.8, -1.95, 1.95, 5.8], w: 1.8, h: 3.7, sill: 1.2 },
  "stained-glass": { xs: [-5.8, -1.95, 1.95, 5.8], w: 1.6, h: 4.2, sill: 1.9 },
  curtained: { xs: [-5.5, 0, 5.5], w: 2.3, h: 2.9, sill: 1.55 },
  blinds: { xs: [-5.5, 0, 5.5], w: 2.4, h: 2.7, sill: 1.6 },
  shuttered: { xs: [-5.5, 0, 5.5], w: 1.7, h: 2.6, sill: 1.6 },
  panoramic: { xs: [-6.5, 0, 6.5], w: 5.7, h: 4.5, sill: 0.45 },
  industrial: { xs: [-6.2, 0, 6.2], w: 4.3, h: 3.5, sill: 1.5 },
  lattice: { xs: [-5.5, 0, 5.5], w: 2.6, h: 3.6, sill: 0.35 },
};
const HOUSE_SHAPE: Record<HouseStyle, Shape> = {
  "nipa-hut": { xs: [-6.4, -2.1, 2.1, 6.4], w: 2.0, h: 1.75, sill: 1.5 },
  "wooden-house": { xs: [-5.5, 0, 5.5], w: 1.9, h: 2.7, sill: 1.5 },
  "concrete-house": { xs: [-5.5, 0, 5.5], w: 2.5, h: 2.1, sill: 1.8 },
  "bahay-na-bato": { xs: [-6.5, 0, 6.5], w: 5, h: 3.1, sill: 1.6 },
  "mudbrick-house": { xs: [-5, 0, 5], w: 1.1, h: 1.7, sill: 2 },
  "stone-house": { xs: [-5, 0, 5], w: 1.5, h: 2.1, sill: 1.7 },
};
/** Too high to look out of. */
const CELL: Shape = { xs: [-6.4, -2.1, 2.1, 6.4], w: 1.05, h: 0.95, sill: 3.25 };
const isOld = (era?: SceneEra) => era === "ancient" || era === "medieval" || era === "renaissance" || era === "early-modern";
const isStone = (o: RoomOptions) => o.prison ? isOld(o.era) : !o.house && (o.arch !== "none" || o.era === "ancient" || o.era === "medieval");

const finish = (o: RoomOptions): Mat => {
  switch (o.house) {
    case "nipa-hut": return ["sawali", "#C2A572"];
    case "wooden-house": return ["paint", "#D6D8CB"];
    case "mudbrick-house": return ["adobe", "#C4A077"];
    case "stone-house": return ["masonry", "#B7AC9B"];
    case "concrete-house": return ["plaster", "#C9D0C2"];
    case "bahay-na-bato": return ["plaster", "#D9CFB6"];
    default: return [isStone(o) ? "masonry" : o.prison ? "blocks" : "plaster", o.wallColor];
  }
};
const trimOf = (o: RoomOptions): Mat => {
  if (o.house === "nipa-hut") return ["bamboo", "#A98F58"];
  if (o.house === "wooden-house" || o.house === "concrete-house") return ["paint", o.trimColor ?? "#E4E0D4"];
  if (o.house) return ["timber", o.trimColor ?? "#54382A"];
  return isOld(o.era) ? ["timber", o.trimColor ?? "#4E3828"] : ["paint", o.trimColor ?? "#E3DED2"];
};

/** An opening's sash: a frame set back in the wall, bars `nx` by `ny`, and glass. */
function sash(b: Builder, to: THREE.Matrix4, m: Mat, o: Hole, nx: number, ny: number, back: number, thick = 0.07, glass = true): void {
  const [cx, cy] = [o.x + o.w / 2, o.y + o.h / 2];
  for (const s of [-1, 1]) {
    soft(b, m, [thick, o.h, 0.07], [cx + s * (o.w - thick) / 2, cy, -back], { round: 0.01, base: to });
    soft(b, m, [o.w - thick * 2, thick, 0.07], [cx, cy + s * (o.h - thick) / 2, -back], { round: 0.01, base: to });
  }
  for (let i = 1; i < nx; i++) b.box(m, [i * 2 === nx ? 0.07 : 0.032, o.h - thick, 0.045], [o.x + (o.w * i) / nx, cy, -back], undefined, to);
  for (let i = 1; i < ny; i++) b.box(m, [o.w - thick, 0.032, 0.04], [cx, o.y + (o.h * i) / ny, -back], undefined, to);
  if (glass) {
    const at = (a: number, c: number) => v([a, c, -back - 0.01]).applyMatrix4(to);
    b.on(["glass", "#B9C8CE"]).quad([at(o.x, o.y), at(o.x + o.w, o.y), at(o.x + o.w, o.y + o.h), at(o.x, o.y + o.h)], [[o.x, o.y], [o.x + o.w, o.y], [o.x + o.w, o.y + o.h], [o.x, o.y + o.h]]);
  }
}
/** Boards round an opening: sides, a head and a sill you could stand a cup on. */
function casing(b: Builder, to: THREE.Matrix4, m: Mat, o: Hole, wide: number, head = true): void {
  const cx = o.x + o.w / 2;
  for (const s of [-1, 1]) soft(b, m, [wide, o.h + 0.02, 0.055], [cx + s * (o.w + wide) / 2, o.y + o.h / 2, 0.028], { round: 0.012, base: to });
  if (head) {
    soft(b, m, [o.w + wide * 2 + 0.06, wide * 1.15, 0.065], [cx, o.y + o.h + wide * 0.57, 0.032], { round: 0.012, base: to });
    soft(b, m, [o.w + wide * 2 + 0.16, 0.045, 0.11], [cx, o.y + o.h + wide * 1.18, 0.05], { round: 0.014, base: to });
  }
  soft(b, m, [o.w + wide * 2 + 0.14, 0.05, 0.36], [cx, o.y - 0.02, 0.0], { round: 0.016, base: to });
  soft(b, m, [o.w + wide * 2, 0.11, 0.035], [cx, o.y - 0.1, 0.02], { round: 0.01, base: to });
}
/** Fills the top corners of an opening so it reads as an arch. */
function arch(b: Builder, wall: Wall, m: Mat, trim: Mat, o: Hole, deep: number): void {
  const r = o.w / 2;
  const [cx, cy] = [o.x + r, o.y + o.h - r];
  const at = (a: number, c: number, back = 0) => wall.from.clone().addScaledVector(wall.x, a).add(new THREE.Vector3(0, c, 0)).addScaledVector(wall.out, -back);
  const n = 20;
  const p = (i: number) => { const t = Math.PI - (i / n) * Math.PI; return [cx + Math.cos(t) * r, cy + Math.sin(t) * r] as const; };
  const top = o.y + o.h;
  for (let i = 0; i < n; i++) {
    const [[ax, ay], [bx, by]] = [p(i), p(i + 1)];
    b.on(m).quad([at(ax, ay), at(bx, by), at(bx, top), at(ax, top)], [[ax, ay], [bx, by], [bx, top], [ax, top]]);
    b.on(m).quad([at(ax, ay), at(ax, ay, deep), at(bx, by, deep), at(bx, by)], [[0, i * 0.1], [deep, i * 0.1], [deep, i * 0.1 + 0.1], [0, i * 0.1 + 0.1]], 0.7);
    const [mx, my, turn] = [(ax + bx) / 2, (ay + by) / 2, Math.atan2(by - ay, bx - ax)];
    b.box(trim, [Math.hypot(bx - ax, by - ay) + 0.02, 0.15, 0.09], [mx + (mx - cx) * 0.07 / r, my + (my - cy) * 0.07 / r, 0.03], [0, 0, turn], onWall(wall), 0.95 + 0.08 * (i % 2));
  }
}

function dress(b: Builder, wall: Wall, o: Hole, opt: RoomOptions, m: Mat, trim: Mat): void {
  const to = onWall(wall);
  const [cx, cy] = [o.x + o.w / 2, o.y + o.h / 2];
  const iron: Mat = ["iron", "#25282B"];
  const pole: Mat = ["bamboo", "#A98F58"];
  const onTo = (p: V) => v(p).applyMatrix4(to).toArray() as unknown as V;
  if (opt.prison) {
    // Round bars let into the sill and head, tied by a flat one; old cells have a stone surround.
    for (let i = 1; i < 6; i++) b.pole(iron, onTo([o.x + (o.w * i) / 6, o.y - 0.02, -0.2]), onTo([o.x + (o.w * i) / 6, o.y + o.h + 0.02, -0.2]), 0.022);
    for (const k of [0.33, 0.67]) b.box(iron, [o.w, 0.045, 0.014], [cx, o.y + o.h * k, -0.2], undefined, to);
    const lip: Mat = isStone(opt) ? ["masonry", shade(opt.wallColor, 0.9)] : ["stucco", "#9A978F"];
    soft(b, lip, [o.w + 0.36, 0.17, 0.16], [cx, o.y - 0.085, -0.03], { round: 0.02, base: to });
    if (isStone(opt)) soft(b, lip, [o.w + 0.5, 0.26, 0.14], [cx, o.y + o.h + 0.13, -0.03], { round: 0.025, base: to });
    return;
  }
  switch (opt.house) {
    case "nipa-hut": {
      for (const s of [-1, 1]) {
        b.pole(pole, onTo([cx + (s * o.w) / 2, o.y - 0.12, 0.02]), onTo([cx + (s * o.w) / 2, o.y + o.h + 0.12, 0.02]), 0.055);
        b.pole(pole, onTo([o.x - 0.14, cy + (s * o.h) / 2, 0.03]), onTo([o.x + o.w + 0.14, cy + (s * o.h) / 2, 0.03]), 0.05);
      }
      for (let i = 1; i < 7; i++) b.pole(pole, onTo([o.x + (o.w * i) / 7, o.y, -0.02]), onTo([o.x + (o.w * i) / 7, o.y + o.h * 0.42, -0.02]), 0.022);
      b.pole(pole, onTo([o.x, o.y + o.h * 0.42, -0.02]), onTo([o.x + o.w, o.y + o.h * 0.42, -0.02]), 0.03);
      // The propped-open shutter, seen from inside, and its stick.
      const flap = to.clone().multiply(new THREE.Matrix4().makeTranslation(cx, o.y + o.h, -0.3)).multiply(new THREE.Matrix4().makeRotationX(1.0));
      b.box(["sawali", "#A98D5E"], [o.w + 0.1, o.h * 0.9, 0.02], [0, -o.h * 0.45, 0], undefined, flap);
      return;
    }
    case "wooden-house":
      sash(b, to, trim, o, 2, 4, 0.12);
      casing(b, to, trim, o, 0.17);
      drapes2(b, wall, o, "#C9BFA5");
      return;
    case "concrete-house":
      sash(b, to, iron, o, 4, 3, 0.16, 0.05);
      for (let i = 1; i < 12; i++) b.box(iron, [0.016, o.h, 0.016], [o.x + (o.w * i) / 12, cy, -0.24], undefined, to);
      soft(b, ["marble", "#C6C0B2"], [o.w + 0.2, 0.05, 0.34], [cx, o.y - 0.02, 0], { round: 0.012, base: to });
      drapes2(b, wall, o, "#7F9A92");
      return;
    case "bahay-na-bato": {
      // Sliding screens of capiz shell on a grooved sill, two of them pushed open.
      const leafs = 5;
      const w = o.w / leafs;
      for (const [i, at] of [0, 1, 3, 4].entries()) {
        const x = at === 1 ? o.x + w * 0.5 : at === 3 ? o.x + o.w - w * 0.5 : o.x + w * (at + 0.5);
        const z = at === 1 || at === 3 ? -0.1 : -0.17;
        capiz(b, to, trim, { x: x - w / 2, y: o.y, w: w + 0.03, h: o.h * 0.78 }, z, i);
      }
      capiz(b, to, trim, { x: o.x, y: o.y + o.h * 0.8, w: o.w, h: o.h * 0.2 }, -0.13, 9);
      soft(b, trim, [o.w, 0.09, 0.2], [cx, o.y + o.h * 0.79, -0.1], { round: 0.015, base: to });
      casing(b, to, trim, o, 0.18);
      for (let i = 0; i <= 24; i++) soft(b, trim, [0.055, 0.92, 0.04], [o.x + (o.w * i) / 24, o.y - 0.62, 0.02], { round: 0.018, base: to });
      return;
    }
    case "mudbrick-house":
      for (let i = 1; i < 5; i++) b.pole(["timber", "#6B4E36"], onTo([o.x + (o.w * i) / 5, o.y, -0.2]), onTo([o.x + (o.w * i) / 5, o.y + o.h, -0.2]), 0.026);
      soft(b, ["timber", "#6B4E36"], [o.w + 0.6, 0.16, 0.2], [cx, o.y + o.h + 0.07, -0.05], { round: 0.03, base: to });
      soft(b, m, [o.w + 0.1, 0.08, 0.42], [cx, o.y - 0.03, -0.1], { round: 0.035, base: to });
      return;
    case "stone-house":
      sash(b, to, trim, o, 2, 3, 0.26);
      soft(b, trim, [o.w + 0.5, 0.22, 0.16], [cx, o.y + o.h + 0.11, -0.03], { round: 0.02, base: to });
      soft(b, trim, [o.w + 0.24, 0.07, 0.4], [cx, o.y - 0.02, -0.08], { round: 0.018, base: to });
      return;
  }
  switch (opt.windows as RoomWindows) {
    case "lattice":
      casing(b, to, trim, o, 0.12, true);
      sash(b, to, ["timber", "#4E3422"], o, 6, 8, 0.05, 0.08, false);
      soft(b, ["timber", "#5B3E29"], [o.w - 0.1, 0.6, 0.05], [cx, o.y + 0.34, -0.03], { round: 0.01, base: to });
      return;
    case "panoramic":
      sash(b, to, iron, o, 3, 1, 0.12, 0.08);
      b.box(iron, [o.w, 0.06, 0.09], [cx, o.y + o.h * 0.74, -0.12], undefined, to);
      soft(b, trim, [o.w + 0.1, 0.05, 0.34], [cx, o.y - 0.02, 0], { round: 0.014, base: to });
      return;
    case "industrial":
      sash(b, to, iron, o, 6, 5, 0.18, 0.06);
      soft(b, ["stucco", "#A9A59B"], [o.w + 0.24, 0.1, 0.44], [cx, o.y - 0.04, -0.02], { round: 0.02, base: to });
      return;
    case "arched": case "stained-glass":
      arch(b, wall, m, trim, o, 0.3);
      sash(b, to, opt.windows === "arched" ? trim : iron, o, opt.windows === "arched" ? 2 : 1, opt.windows === "arched" ? 5 : 1, 0.2, 0.06, opt.windows === "arched");
      soft(b, trim, [o.w + 0.36, 0.08, 0.4], [cx, o.y - 0.03, 0], { round: 0.02, base: to });
      for (const s of [-1, 1]) soft(b, trim, [0.15, o.h - o.w / 2, 0.09], [cx + s * (o.w / 2 + 0.07), o.y + (o.h - o.w / 2) / 2, 0.03], { round: 0.02, base: to });
      return;
    case "shuttered": {
      sash(b, to, trim, o, 2, 3, 0.18);
      casing(b, to, trim, o, 0.12);
      for (const s of [-1, 1]) {
        const w = o.w / 2;
        const fold = to.clone().multiply(new THREE.Matrix4().makeTranslation(cx + s * (o.w / 2 + 0.13), cy, 0.08)).multiply(new THREE.Matrix4().makeRotationY(-s * 0.42)).multiply(new THREE.Matrix4().makeTranslation((s * w) / 2, 0, 0));
        for (const e of [-1, 1]) {
          soft(b, trim, [0.09, o.h, 0.04], [e * (w / 2 - 0.045), 0, 0], { round: 0.008, base: fold });
          soft(b, trim, [w - 0.18, 0.1, 0.04], [0, e * (o.h / 2 - 0.05), 0], { round: 0.008, base: fold });
        }
        soft(b, trim, [w - 0.18, 0.1, 0.04], [0, 0, 0], { round: 0.008, base: fold });
        const n = Math.round(o.h / 0.075);
        for (let i = 0; i < n; i++) b.box(trim, [w - 0.17, 0.105, 0.012], [0, -o.h / 2 + ((i + 0.5) * o.h) / n, 0], [-0.62, 0, 0], fold);
      }
      return;
    }
    case "blinds": {
      sash(b, to, trim, o, 2, 1, 0.2);
      casing(b, to, trim, o, 0.13);
      const m2: Mat = ["paint", "#DDD9CD"];
      const [n, down] = [Math.round((o.h * 0.72) / 0.085), o.h * 0.72];
      soft(b, m2, [o.w - 0.06, 0.09, 0.09], [cx, o.y + o.h - 0.05, -0.06], { round: 0.015, base: to });
      for (let i = 0; i < n; i++) b.box(m2, [o.w - 0.08, 0.004, 0.085], [cx, o.y + o.h - 0.12 - (i * down) / n, -0.06], [0.42 + (b.rand() - 0.5) * 0.05, 0, 0], to);
      soft(b, m2, [o.w - 0.07, 0.035, 0.06], [cx, o.y + o.h - 0.13 - down, -0.06], { round: 0.012, base: to });
      for (const s of [-0.34, 0.34]) b.box(["cloth", "#CFCABB"], [0.006, down, 0.006], [cx + s * o.w, o.y + o.h - 0.12 - down / 2, -0.015], undefined, to);
      return;
    }
    case "curtained":
      sash(b, to, trim, o, 2, 3, 0.18);
      casing(b, to, trim, o, 0.13);
      drapes2(b, wall, o, opt.drapeColor ?? "#8C6A5A");
      return;
    default:
      sash(b, to, trim, o, 2, 5, 0.18);
      casing(b, to, trim, o, 0.15);
  }
}
/** Full-length curtains either side of an opening in the back wall. */
function drapes2(b: Builder, wall: Wall, o: Hole, color: string): void {
  const shift = new THREE.Vector3(wall.from.x + o.x + o.w / 2, 0, wall.from.z);
  // Built round the middle of the opening, then moved into place.
  const before = new Map([...b.faces].map(([k, f]) => [k, f.at.length]));
  drapes(b, color, o.w, o.y + o.h + 0.34, o.y + o.h + 0.34 - 0.06, 0.2, 0.62, 0.66);
  for (const [k, f] of b.faces) for (let i = before.get(k) ?? 0; i < f.at.length; i += 3) { f.at[i]! += shift.x; f.at[i + 2]! += shift.z; }
}
function capiz(b: Builder, to: THREE.Matrix4, m: Mat, o: Hole, z: number, k: number): void {
  const at = (a: number, c: number) => v([a, c, z]).applyMatrix4(to);
  b.on(["capiz", "#E4E0CE"]).quad([at(o.x, o.y), at(o.x + o.w, o.y), at(o.x + o.w, o.y + o.h), at(o.x, o.y + o.h)], [[k, 0], [k + o.w, 0], [k + o.w, o.h], [k, o.h]]);
  const cell = 0.17;
  const [nx, ny] = [Math.round(o.w / cell), Math.round(o.h / cell)];
  for (let i = 0; i <= nx; i++) b.box(m, [i % nx ? 0.014 : 0.06, o.h, 0.035], [o.x + (o.w * i) / nx, o.y + o.h / 2, z + 0.012], undefined, to);
  for (let i = 0; i <= ny; i++) b.box(m, [o.w, i % ny ? 0.014 : 0.06, 0.035], [o.x + o.w / 2, o.y + (o.h * i) / ny, z + 0.012], undefined, to);
}

/** Strips running round the three walls. `out`: how far they stand off the wall. */
function round3(b: Builder, m: Mat, y: number, tall: number, out: number, gaps: readonly Hole[] = []): void {
  // Broken where a window reaches down through them.
  const cuts = gaps.filter(g => g.y - 0.15 < y + tall / 2 && g.y + g.h > y).map(g => [g.x - HALF - 0.2, g.x - HALF + g.w + 0.2] as const).sort((p, q) => p[0] - q[0]);
  let from = -HALF;
  for (const [a, c] of [...cuts, [HALF, HALF] as const]) {
    if (a - from > 0.05) soft(b, m, [a - from, tall, out], [(from + a) / 2, y, FACE + out / 2], { round: Math.min(tall, out) * 0.3 });
    from = c;
  }
  for (const s of [-1, 1]) soft(b, m, [out, tall, DEPTH], [s * (HALF - FACE - out / 2), y, DEPTH / 2], { round: Math.min(tall, out) * 0.3 });
}

const over = (a: number, half: number, c: number, other: number) => Math.abs(a - c) < half + other;

export function buildRoom(o: RoomOptions): Room {
  const H = roomHeight({ archStyle: o.arch, ceiling: o.ceiling, house: o.house, type: o.prison ? "prison" : "room" });
  const shape = o.prison ? (o.windows === "none" ? undefined : CELL) : o.house ? HOUSE_SHAPE[o.house] : o.windows === "none" ? undefined : SHAPE[o.windows];
  const hall = o.arch !== "none" && !o.house && !o.prison;
  // Between columns the windows follow the bays.
  const xs = shape ? (hall && shape.w < 2.5 ? [-6, -3, 0, 3, 6] : shape.xs) : [];
  const lift = hall && shape && shape.sill > 0.6 ? 1 : 0;
  const holes: Hole[] = shape ? xs.filter(x => !(o.hung ?? []).some(([hx, hy, hw, hh]) => over(x, shape.w / 2 + 0.15, hx, hw) && over(shape.sill + lift + shape.h / 2, shape.h / 2 + 0.15, hy, hh)))
    .map(x => ({ x: HALF + x - shape.w / 2, y: shape.sill + lift, w: shape.w, h: shape.h })) : [];
  const [m, trim] = [finish(o), trimOf(o)];
  const key = JSON.stringify(o);
  const back: Wall = { from: v([-HALF, 0, FACE]), x: v([1, 0, 0]), out: v([0, 0, 1]), w: HALF * 2, h: H };
  const sides: Wall[] = [
    { from: v([-HALF + FACE, 0, DEPTH]), x: v([0, 0, -1]), out: v([1, 0, 0]), w: DEPTH, h: H },
    { from: v([HALF - FACE, 0, 0]), x: v([0, 0, 1]), out: v([-1, 0, 0]), w: DEPTH, h: H },
  ];
  const deep = o.prison ? 0.42 : o.house === "mudbrick-house" || o.house === "stone-house" ? 0.5 : o.house === "nipa-hut" ? 0.08 : 0.3;
  const thatched = o.house === "nipa-hut";
  const rise = 4.2;
  /** A cell's vault: bays 8.6 wide, springing from piers. */
  const [BAY, SPRING] = [8.6, 3.3];
  const crown = (x: number) => SPRING + (H - SPRING) * Math.sqrt(Math.max(0, 1 - (x / (BAY / 2)) ** 2));

  const built = buildParts(`room|${key}`, 7, b => {
    b.wall(m, back, holes, deep);
    for (const w of sides) b.wall(m, thatched ? { ...w, h: H + rise } : w, [], 0);
    for (const h of holes) dress(b, back, h, o, m, trim);
    if (o.house === "wooden-house") {
      // Boards run up the walls behind a rail.
      for (let x = -HALF; x < HALF; x += 0.24) if (!holes.some(h => x + HALF > h.x - 0.22 && x + HALF < h.x + h.w + 0.22)) b.box(["paint", shade("#D6D8CB", 0.72)], [0.014, H, 0.004], [x, H / 2, FACE + 0.001]);
    }
    if (o.house === "nipa-hut") {
      for (let x = -HALF + 0.6; x < HALF; x += 2.15) if (!holes.some(h => x + HALF > h.x - 0.1 && x + HALF < h.x + h.w + 0.1)) b.pole(trim, [x, 0, FACE + 0.05], [x, H, FACE + 0.05], 0.085, 0.94);
      for (const y of [0.1, H * 0.98]) b.pole(trim, [-HALF, y, FACE + 0.12], [HALF, y, FACE + 0.12], 0.08);
      b.on(["slats", "#B79C66"]).quad([v([-HALF, 0.006, DEPTH]), v([HALF, 0.006, DEPTH]), v([HALF, 0.006, FACE]), v([-HALF, 0.006, FACE])], [[0, 0], [HALF * 2, 0], [HALF * 2, DEPTH], [0, DEPTH]]);
      return;
    }
    if (o.prison) {
      if (isStone(o)) {
        round3(b, m, 0.14, 0.28, 0.14);
        if (o.ceiling === "vaulted") for (const x of [-BAY * 1.5, -BAY / 2, BAY / 2, BAY * 1.5]) {
          soft(b, m, [0.62, SPRING, 0.4], [x, SPRING / 2, FACE + 0.2], { round: 0.03 });
          soft(b, m, [0.82, 0.18, 0.52], [x, SPRING, FACE + 0.26], { round: 0.04 });
        }
        // Rings let into the stone, with a few links of old chain.
        for (const x of [-3.5, 3.5]) {
          soft(b, ["iron", "#2C2A28"], [0.17, 0.17, 0.03], [x, 1.9, FACE + 0.015], { round: 0.01 });
          for (let i = 0; i < 11; i++) {
            const loop = Array.from({ length: 13 }, (_, k) => { const t = (k / 12) * Math.PI * 2; const w = Math.cos(t) * 0.034; return v([x + (i % 2 ? 0 : w), 1.84 - i * 0.082 + Math.sin(t) * 0.055, FACE + 0.07 + (i % 2 ? w : 0)]); });
            tube(b, ["iron", "#2C2A28"], loop, 0.011, { cols: 6 });
          }
        }
        return;
      }
      // Darker, washable paint up to shoulder height, and a pipe under the ceiling.
      for (const w of [back, ...sides]) b.wall(["blocks", shade(o.wallColor, 0.55)], { ...w, from: w.from.clone().addScaledVector(w.out, 0.004), h: 1.8 }, [], 0);
      round3(b, ["stucco", "#6F6E6A"], 0.07, 0.14, 0.03);
      b.pole(["paint", shade(o.wallColor, 0.8)], [-HALF, H - 0.42, FACE + 0.12], [HALF, H - 0.42, FACE + 0.12], 0.055);
      for (let x = -12; x < HALF; x += 2.4) soft(b, ["steel", "#8E9296"], [0.05, 0.16, 0.18], [x, H - 0.42, FACE + 0.09], { round: 0.01 });
      return;
    }
    if (!o.trim || o.house === "mudbrick-house") return;
    if (isStone(o) || o.house === "stone-house") { round3(b, m, 0.12, 0.24, 0.12, holes); return; }
    // Skirting in two steps, and a moulding under the ceiling.
    round3(b, trim, 0.13, 0.26, 0.045, holes);
    round3(b, trim, 0.02, 0.04, 0.075, holes);
    round3(b, trim, H - 0.06, 0.12, 0.16);
    round3(b, trim, H - 0.17, 0.1, 0.08);
    // Older rooms have panelling to waist height.
    const panelled = !o.house && (o.era === "renaissance" || o.era === "early-modern" || o.era === "vintage");
    if (panelled) {
      const top = 1.18;
      b.wall(trim, { ...back, from: v([-HALF, 0, FACE + 0.012]), h: top }, holes.filter(h => h.y < top), 0);
      round3(b, trim, top, 0.075, 0.085, holes);
      for (let i = 0; i < 26; i++) {
        const x = -HALF + 0.5 + i;
        if (holes.some(h => h.y < top && x + HALF > h.x - 0.5 && x + HALF < h.x + h.w + 0.5)) continue;
        for (const s of [-1, 1]) {
          soft(b, trim, [0.04, 0.7, 0.035], [x + s * 0.4, 0.71, FACE + 0.02], { round: 0.012 });
          soft(b, trim, [0.84, 0.04, 0.035], [x, 0.71 + s * 0.35, FACE + 0.02], { round: 0.012 });
        }
      }
    }
  });
  // Seen only from below, so a camera above the room still looks in.
  const ceiling = buildParts(`ceiling|${key}`, 9, b => {
    const flat = (mat: Mat, y: number) => b.on(mat).quad([v([-HALF, y, 0]), v([HALF, y, 0]), v([HALF, y, DEPTH]), v([-HALF, y, DEPTH])], [[0, 0], [HALF * 2, 0], [HALF * 2, DEPTH], [0, DEPTH]]);
    const beam: Mat = ["timber", o.house === "bahay-na-bato" ? "#54382A" : "#5A4230"];
    const across = (y: number, tall: number, wide: number, every: number, r = 0.02) => { for (let x = -Math.floor(HALF / every) * every; x < HALF; x += every) soft(b, beam, [wide, tall, DEPTH - 0.4], [x, y - tall / 2, DEPTH / 2], { round: r }); };
    if (thatched) {
      b.on(["thatch", "#8F7850"]).quad([v([-HALF, H, FACE]), v([HALF, H, FACE]), v([HALF, H + rise, DEPTH]), v([-HALF, H + rise, DEPTH])], [[0, 0], [HALF * 2, 0], [HALF * 2, 19], [0, 19]], 0.7);
      for (let x = -12.4; x < HALF; x += 1.24) b.pole(trim, [x, H - 0.05, FACE], [x, H + rise - 0.05, DEPTH], 0.06, 0.9);
      for (let i = 1; i < 14; i++) b.pole(trim, [-HALF, H + (rise * i) / 14 + 0.03, FACE + ((DEPTH - FACE) * i) / 14], [HALF, H + (rise * i) / 14 + 0.03, FACE + ((DEPTH - FACE) * i) / 14], 0.03);
      return;
    }
    if (o.prison && !(isStone(o) && o.ceiling === "beamed")) {
      if (!isStone(o)) { flat(["plaster", shade(o.wallColor, 0.82)], H); return; }
      if (o.ceiling !== "vaulted") { flat(["masonry", shade(o.wallColor, 0.8)], H); return; }
      const n = 22;
      for (const mid of [-BAY, 0, BAY]) {
        const p = (i: number, low = 0) => { const x = -Math.cos((i / n) * Math.PI) * (BAY / 2); return [mid + x * (1 - low / BAY), crown(x) - low] as const; };
        for (let i = 0; i < n; i++) {
          const [[ax, ay], [bx, by]] = [p(i), p(i + 1)];
          b.on(["masonry", shade(o.wallColor, 0.86)]).quad([v([ax, ay, 0]), v([bx, by, 0]), v([bx, by, DEPTH]), v([ax, ay, DEPTH])], [[0, i * 0.5], [0, (i + 1) * 0.5], [DEPTH, (i + 1) * 0.5], [DEPTH, i * 0.5]]);
          // Ribs of cut stone, one against the wall and more towards the room.
          for (const z of [FACE + 0.2, 4.4, 8.8, 13.2]) b.box(m, [Math.hypot(bx - ax, by - ay) + 0.03, 0.26, 0.42], [(ax + bx) / 2, (ay + by) / 2 - 0.06, z], [0, 0, Math.atan2(by - ay, bx - ax)]);
        }
      }
      return;
    }
    if (o.ceiling === "vaulted") return;
    if (o.house === "mudbrick-house") {
      flat(["sawali", "#A5865A"], H);
      for (let x = -12.4; x < HALF; x += 1.05) b.pole(["timber", "#6E5038"], [x + 0.1 * (b.rand() - 0.5), H - 0.12, 0.1], [x + 0.1 * (b.rand() - 0.5), H - 0.12, DEPTH], 0.12, 0.92);
      return;
    }
    const boarded = o.house === "bahay-na-bato" || o.house === "stone-house" || o.ceiling === "beamed" || isStone(o);
    if (boarded) {
      const plank = 0.42;
      for (let i = 0, n = Math.round(DEPTH / plank); i < n; i++) b.box(beam, [HALF * 2, 0.03, plank - 0.012], [0, H + 0.015, (i + 0.5) * plank]);
      across(H, 0.34, 0.26, 2, 0.03);
    } else if (o.house === "wooden-house") {
      for (let i = 0; i < 77; i++) b.box(["paint", "#DAD9CE"], [HALF * 2, 0.02, 0.232], [0, H + 0.01, (i + 0.5) * 0.24]);
    } else flat(["plaster", "#DCD8CD"], H);
  });
  return { built: { ...built, eave: H }, ceiling: { ...ceiling, eave: 99 }, holes, height: H, paper: !o.house && o.windows === "lattice" };
}
