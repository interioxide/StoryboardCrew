/**
 * City blocks for shots from high up, built together so a whole district is a few draws. Drawn by `realistic/City.tsx`.
 * Pure. One bay of windows is 0.42 wide and a floor 0.62 tall, as in the `facade` and `curtain` surfaces.
 */
import * as THREE from "three";
import type { AerialBuilding } from "./aerialLayout.ts";
import { facing } from "./realisticBody.ts";
import { buildParts } from "./realisticFurniture.ts";
import { type Builder, type House, type Mat, shade, type V } from "./realisticHouse.ts";
import { soft, tube, turned } from "./realisticShapes.ts";

const PI = Math.PI;
const SIDES = [-1, 1] as const;
const FLOOR = 0.62;
const STREET = 1.24;
const [DUCT, UNIT, PIPE]: [Mat, Mat, Mat] = [["steel", "#A3A8AB"], ["panel", "#B9BCB8"], ["iron", "#77797A"]];
export type Block = Pick<AerialBuilding, "w" | "h" | "d" | "wallColor" | "awningColor" | "rooftop"> & { x?: number; z?: number; rotY?: number; seed: number; /** Leave out what cannot be seen from far off. */ far?: boolean; glass?: boolean; spire?: boolean };

/** Four walls round a block, each with whole bays and floors, so windows never break at a corner. */
function walls(b: Builder, m: Mat, to: THREE.Matrix4, [w, y0, d]: V, y1: number, tone: number): void {
  const bay = m[0] === "curtain" ? 0.36 : 0.42;
  const f = b.on(m);
  for (const [i, [ax, az, bx, bz]] of ([[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]] as const).entries()) {
    const long = i % 2 ? d : w;
    const u = Math.max(1, Math.round(long / bay)) * bay;
    const rows = Math.max(1, Math.round((y1 - y0) / FLOOR)) * FLOOR;
    const at = (x: number, y: number, z: number) => new THREE.Vector3((x * w) / 2, y, (z * d) / 2).applyMatrix4(to);
    // Bays start at a number of their own on each side, so no two sides show the same rooms.
    const start = bay * 40 * i;
    f.quad([at(ax, y0, az), at(bx, y0, bz), at(bx, y1, bz), at(ax, y1, az)], [[start, 0], [start + u, 0], [start + u, rows], [start, rows]], tone);
  }
}
/** A flat roof behind a parapet. */
function roof(b: Builder, m: Mat, to: THREE.Matrix4, w: number, d: number, y: number, tall: number, felt: string): void {
  const at = (x: number, z: number) => new THREE.Vector3(x * w / 2, y, z * d / 2).applyMatrix4(to);
  b.on(["roofing", felt]).quad([at(-1, 1), at(1, 1), at(1, -1), at(-1, -1)], [[0, 0], [w, 0], [w, d], [0, d]], 0.85 + 0.3 * b.rand());
  for (const s of SIDES) {
    b.box(m, [w + 0.14, tall + 0.12, 0.11], [0, y + tall / 2 - 0.06, s * (d / 2 + 0.015)], [0, 0, 0], to, 1);
    b.box(m, [0.11, tall + 0.12, d + 0.02], [s * (w / 2 + 0.015), y + tall / 2 - 0.06, 0], [0, 0, 0], to, 0.96);
  }
}
/** An air conditioner: a louvred box on rails with a fan under a wire guard. */
function cooler(b: Builder, to: THREE.Matrix4, x: number, y: number, z: number, k: number, far: boolean): void {
  b.box(UNIT, [0.62 * k, 0.34 * k, 0.46 * k], [x, y + 0.23 * k, z], [0, 0, 0], to);
  for (const s of SIDES) b.box(PIPE, [0.66 * k, 0.06 * k, 0.05 * k], [x, y + 0.03 * k, z + s * 0.17 * k], [0, 0, 0], to);
  if (far) return;
  for (let i = 0; i < 5; i++) b.box(["iron", "#5B5E60"], [0.54 * k, 0.012 * k, 0.012 * k], [x, y + (0.12 + i * 0.055) * k, z + 0.232 * k], [0, 0, 0], to);
  for (const s of SIDES) {
    const at = facing([x + s * 0.15 * k, y + 0.4 * k, z], [0, 1, 0]).premultiply(to);
    turned(b, ["iron", "#3C3F41"], [[0.13 * k, 0], [0.135 * k, 0.03 * k], [0.12 * k, 0.03 * k], [0.115 * k, 0.004]], [0, 0, 0], 16, at);
    turned(b, ["rubber", "#1C1D1E"], [[0.116 * k, 0.006], [0, 0.006]], [0, 0, 0], 14, at);
    for (let i = 0; i < 4; i++) b.box(PIPE, [0.22 * k, 0.006, 0.035 * k], [x + s * 0.15 * k, y + 0.415 * k, z], [0, (i * PI) / 4, 0], to);
  }
}

/** One building, standing on y = 0 with its street side to +z. */
export function block(b: Builder, o: Block): void {
  const to = new THREE.Matrix4().makeRotationY(o.rotY ?? 0).setPosition(o.x ?? 0, 0, o.z ?? 0);
  const { w, d, seed } = o;
  const far = o.far ?? false;
  const pick = (n: number) => { const k = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453; return k - Math.floor(k); };
  // Whole floors above the street, keeping close to the height asked for.
  const floors = Math.max(2, Math.round((o.h - STREET) / FLOOR));
  const top = STREET + floors * FLOOR;
  const style = o.glass ? "glass" : floors >= 6 && pick(1) < 0.42 ? "glass" : pick(2) < 0.55 ? "piers" : "bands";
  const paint: Mat = ["stucco", shade(o.wallColor, 0.92)];
  const trim: Mat = ["stucco", shade(o.wallColor, 1.06)];
  const wall: Mat = style === "glass" ? ["curtain", o.glass ? shade(o.wallColor, 0.62) : ["#4C6678", "#54707A", "#5F6E7C", "#3F5A70"][Math.floor(pick(3) * 4)]!] : ["facade", o.wallColor];
  const tone = 0.92 + 0.14 * pick(4);
  const felt = ["#6F6E6A", "#8C8A84", "#5C5D5E", "#7D756B"][Math.floor(pick(5) * 4)]!;
  // Tall ones step in towards the top.
  const step = floors >= 9 ? STREET + Math.round(floors * (0.62 + 0.14 * pick(6))) * FLOOR : top;

  // The street floor: dark shopfronts between piers, a band above, and awnings.
  walls(b, ["curtain", "#2E3940"], to, [w - 0.1, 0, d - 0.1], STREET - 0.18, 1);
  b.box(paint, [w + 0.08, 0.2, d + 0.08], [0, STREET - 0.09, 0], [0, 0, 0], to, 1);
  b.box(["stucco", "#7D7A74"], [w + 0.04, 0.16, d + 0.04], [0, 0.08, 0], [0, 0, 0], to, 0.8);
  const n = Math.max(2, Math.round(w / 0.95));
  for (let i = 0; i <= n; i++) for (const s of SIDES) b.box(paint, [0.17, STREET, 0.12], [-w / 2 + 0.085 + ((w - 0.17) * i) / n, STREET / 2, s * (d / 2 - 0.02)], [0, 0, 0], to, 1);
  if (!far) for (let i = 0; i < n; i++) if (pick(20 + i) < 0.7) {
    const [x, wide] = [-w / 2 + 0.085 + ((w - 0.17) * (i + 0.5)) / n, (w - 0.17) / n - 0.2];
    const c: Mat = ["cloth", pick(30 + i) < 0.6 ? o.awningColor : "#C9C3B4"];
    const f = b.on(c);
    const at = (px: number, y: number, z: number) => new THREE.Vector3(x + (px * wide) / 2, y, d / 2 + z).applyMatrix4(to);
    f.quad([at(-1, 0.86, 0.42), at(1, 0.86, 0.42), at(1, 1.06, 0.02), at(-1, 1.06, 0.02)], [[0, 0], [wide, 0], [wide, 0.45], [0, 0.45]], 1);
    f.quad([at(-1, 0.76, 0.42), at(1, 0.76, 0.42), at(1, 0.86, 0.42), at(-1, 0.86, 0.42)], [[0, 0], [wide, 0], [wide, 0.1], [0, 0.1]], 0.9);
  }
  // A paved edge round the plot.
  b.box(["stucco", "#A7A39A"], [w + 0.62, 0.07, d + 0.62], [0, 0.035, 0], [0, 0, 0], to, 0.95);

  const tiers: [number, number, number, number][] = step < top ? [[w, d, STREET, step], [w * 0.76, d * 0.76, step, top]] : [[w, d, STREET, top]];
  for (const [tw, td, y0, y1] of tiers) {
    walls(b, wall, to, [tw, y0, td], y1, tone);
    if (style === "piers") {
      const bays = Math.max(1, Math.round(tw / 0.42));
      const deep = Math.max(1, Math.round(td / 0.42));
      for (const s of SIDES) {
        for (let i = 0; i <= bays; i += far ? bays : 2) b.box(trim, [0.1, y1 - y0, 0.1], [-tw / 2 + (tw * i) / bays, (y0 + y1) / 2, s * (td / 2 + 0.01)], [0, 0, 0], to, 1);
        for (let i = 0; i <= deep; i += far ? deep : 2) b.box(trim, [0.1, y1 - y0, 0.1], [s * (tw / 2 + 0.01), (y0 + y1) / 2, -td / 2 + (td * i) / deep], [0, 0, 0], to, 0.97);
      }
    } else if (style === "bands") {
      for (let y = y0; y < y1 - 0.1; y += FLOOR * (far ? 3 : 1)) b.box(trim, [tw + 0.13, 0.065, td + 0.13], [0, y + 0.02, 0], [0, 0, 0], to, 1);
      // Balconies up the front, some with washing or plants.
      if (!far && tw > 2) for (const s of SIDES) for (let y = y0 + FLOOR; y < y1 - 0.2; y += FLOOR) {
        const x = s * tw * 0.27;
        b.box(trim, [0.84, 0.05, 0.36], [x, y + 0.03, td / 2 + 0.18], [0, 0, 0], to, 1);
        b.box(["panel", "#8F9A9C"], [0.84, 0.23, 0.02], [x, y + 0.16, td / 2 + 0.35], [0, 0, 0], to, 1);
        for (const e of SIDES) b.box(["panel", "#8F9A9C"], [0.02, 0.23, 0.34], [x + e * 0.41, y + 0.16, td / 2 + 0.18], [0, 0, 0], to, 0.95);
      }
    } else for (const s of SIDES) for (const e of SIDES) b.box(["steel", "#8C9194"], [0.07, y1 - y0, 0.07], [s * tw / 2, (y0 + y1) / 2, e * td / 2], [0, 0, 0], to, 1);
    roof(b, style === "glass" ? ["panel", "#8E9395"] : trim, to, tw, td, y1, 0.24, felt);
  }

  // On the roof.
  const [rw, rd] = [tiers[tiers.length - 1]![0], tiers[tiers.length - 1]![1]];
  const on = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(to);
  const flip = pick(8) < 0.5 ? -1 : 1;
  // The stair head, with its door.
  const [sw, sd] = [Math.min(0.95, rw * 0.32), Math.min(0.85, rd * 0.34)];
  const stair: V = [flip * rw * 0.24, 0, -rd * 0.2];
  b.box(paint, [sw, 0.62, sd], [stair[0], top + 0.31, stair[2]], [0, 0, 0], to, 1);
  b.box(trim, [sw + 0.1, 0.05, sd + 0.1], [stair[0], top + 0.64, stair[2]], [0, 0, 0], to, 1);
  if (!far) b.box(["enamel", "#5B6468"], [0.24, 0.46, 0.02], [stair[0] - 0.12, top + 0.24, stair[2] + sd / 2 + 0.006], [0, 0, 0], to, 1);
  if (o.rooftop === "tank") {
    const [x, z] = [-flip * rw * 0.2, -rd * 0.14];
    for (const s of SIDES) for (const e of SIDES) tube(b, PIPE, [on(x + s * 0.24, top, z + e * 0.24), on(x + s * 0.2, top + 0.44, z + e * 0.2)], 0.022, { cols: 5 });
    turned(b, ["timber", "#7B6249"], [[0, 0.44], [0.35, 0.44], [0.355, 1.02]], [x, top, z], far ? 14 : 28, to);
    for (const y of [0.52, 0.7, 0.88]) turned(b, PIPE, [[0.357, y], [0.364, y + 0.012], [0.357, y + 0.024]], [x, top, z], far ? 12 : 28, to);
    turned(b, ["roofing", "#54524E"], [[0.39, 1.0], [0.02, 1.3], [0, 1.3]], [x, top, z], far ? 14 : 28, to);
  }
  if (o.rooftop === "penthouse") {
    const [pw, pd, y1] = [rw * 0.5, rd * 0.42, top + FLOOR];
    const at = to.clone().multiply(new THREE.Matrix4().makeTranslation(-flip * rw * 0.15, 0, rd * 0.14));
    walls(b, ["curtain", "#4A5D68"], at, [pw, top, pd], y1, 1);
    roof(b, trim, at, pw, pd, y1, 0.12, felt);
  }
  const units = o.rooftop === "hvac" ? (far ? 2 : 3) : 1;
  for (let i = 0; i < units; i++) cooler(b, to, -flip * rw * (0.3 - 0.24 * i), top, rd * (0.3 - 0.06 * (i % 2)), 0.82, far);
  if (!far) {
    // A duct with an elbow, a pipe run, vents, skylights and an aerial.
    if (o.rooftop === "hvac") {
      b.box(DUCT, [rw * 0.5, 0.17, 0.2], [-flip * rw * 0.12, top + 0.17, -rd * 0.02], [0, 0, 0], to);
      b.box(DUCT, [0.2, 0.17, rd * 0.24], [-flip * rw * 0.34, top + 0.17, rd * 0.1], [0, 0, 0], to);
    }
    tube(b, PIPE, [on(-rw * 0.43, top + 0.07, rd * 0.42), on(rw * 0.43, top + 0.07, rd * 0.42)], 0.016, { cols: 5 });
    for (let i = 0; i < 3; i++) turned(b, DUCT, [[0.045, 0], [0.045, 0.2], [0.085, 0.21], [0.02, 0.29], [0, 0.29]], [rw * (pick(40 + i) - 0.5) * 0.76, top, rd * (0.02 - 0.12 * i)], 12, to);
    for (const e of SIDES) if (pick(50 + e) < 0.55) soft(b, ["curtain", "#8FA3AC"], [0.36, 0.09, 0.3], [flip * rw * 0.3, top + 0.045, rd * (0.16 + 0.12 * e)], { round: 0.02, base: to });
    const [ax, az] = [stair[0] + flip * sw * 0.3, stair[2]];
    tube(b, PIPE, [on(ax, top + 0.6, az), on(ax, top + 1.5, az)], 0.011, { cols: 5 });
    for (const [i, y] of [1.12, 1.24, 1.36].entries()) tube(b, PIPE, [on(ax - 0.17 + i * 0.03, top + y, az), on(ax + 0.17 - i * 0.03, top + y, az)], 0.006, { cols: 4 });
  }
  if (o.spire) {
    tube(b, ["steel", "#B2B7BA"], [on(0, top + 0.5, 0), on(0, top + 1.9, 0)], (_, t) => 0.055 - 0.045 * t, { cols: 10 });
    for (const y of [0.7, 1.05]) turned(b, ["steel", "#B2B7BA"], [[0.09, y], [0.1, y + 0.02], [0.09, y + 0.04]], [0, top, 0], 14, to);
    turned(b, ["tail", "#C5251E"], [[0, 0], [0.035, 0.02], [0.035, 0.06], [0, 0.08]], [0, top + 1.88, 0], 12, to);
  }
}

/** Every block of a district in one piece. */
export const buildCity = (blocks: readonly Block[]): House => buildParts(`city|${JSON.stringify(blocks)}`, 101, b => { for (const o of blocks) block(b, o); });
/** The `building` and `tower` props. */
export const buildOffice = (kind: "building" | "tower", color: string): House => buildParts(`office|${kind}|${color}`, 102, b =>
  block(b, kind === "tower"
    ? { w: 2.1, d: 2.05, h: 6.9, wallColor: color, awningColor: "#3C464C", rooftop: "none", seed: 5, glass: true, spire: true }
    : { w: 2.3, d: 2.1, h: 3.75, wallColor: color, awningColor: "#7A3B32", rooftop: "hvac", seed: 11 }));
/** Blocks for a plan, near ones in full. */
export const cityBlocks = (plan: readonly AerialBuilding[], outer: boolean): Block[] =>
  plan.flatMap((p, i) => (p.isOuterRing === outer ? [{ x: p.x, z: p.z, w: p.w, h: p.h, d: p.d, rotY: p.rotY, wallColor: p.wallColor, awningColor: p.awningColor, rooftop: p.rooftop, seed: i + 1, far: outer }] : []));
