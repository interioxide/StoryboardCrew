/** Patterns for tops, lowers and footwear. An item is a setting of one of these. Pure. */
import * as THREE from "three";
import type { Drape } from "../drape.ts";
import { normalsOf } from "../figure.ts";
import { at, grow, heldBy, rimmed, slice, sliceBelow, strip, type At, type Garment, type Loop, type Shape, type Skin } from "../fit.ts";
import { bone } from "../rig.ts";
import type { Fabric, Piece } from "./pieces.ts";
import { acrossShoe, clampHigh, soleOf, upperOf } from "./footwear.ts";
import { armAt, band, FRONT, frontAt, joined, marksOf, on, round, smooth, tieAt, turned, UP, V, withRoom, type Marks } from "./tools.ts";

const { min, max, abs, sin, atan2, PI } = Math;
/** What has been put on so far. */
export type Fitting = { s: Shape; m: Marks; pieces: Piece[]; covers: Garment[]; sole: number; /** The outermost cloth of the trunk, for whatever is pinned to it. */ trunk?: Garment; /** Room that the clothes under this take, in metres. */ under: number; /** Trousers or the like, and how far they stand off the leg: cloth that hangs goes over them. */ legs?: { cloth: Garment; wide: number }; /** Trouser legs fall over the shoes. */ over?: boolean; /** The top of boots that trouser legs go into, in metres from the ground. */ boots?: number; /** The longest cloth that hangs so far: what hangs over it is wider. */ skirt?: Drape };
export const fitting = (s: Shape): Fitting => ({ s, m: marksOf(s), pieces: [], covers: [], sole: 0, under: 0 });
const fitted = (name: string, fabric: Fabric, skin: Skin & { hem?: Float32Array }): Piece => ({ form: "fitted", name, fabric, skin, ...(skin.hem ? { hem: skin.hem } : {}) });
export const solid = (name: string, fabric: Fabric, skin: Skin): Piece => ({ form: "solid", name, fabric, skin });

export type Neck = {
  /** How far down the front is open, and how wide that is at the top for each metre up. */
  open?: number; wide?: number;
  /** Metres that the edge rises round the neck; below 0 it is cut low. */
  high?: number;
};
export type Top = {
  name: string; fabric: Fabric;
  ease: number; /** More room towards the waist. */ loose?: number;
  /** Share of the arm that the sleeves cover. */
  sleeve: number; /** More room at the end of the sleeve. */ bell?: number; /** A full upper sleeve. */ puff?: number;
  neck?: Neck;
  /** Metres that it hangs below the waist; 0 is tucked in. */
  tail?: number; /** Metres that the fitted part itself goes below the waist: for short tops, which bend with the hips. */ low?: number; flare?: number; pleats?: number; depth?: number;
  /** Metres that it goes back in for each metre down from the chest: more follows the waist. */
  fall?: number;
  /** How stiffly it spans the body. */
  smooth?: number; folds?: number; relief?: (p: At) => number;
  cuff?: number; cuffFabric?: Fabric;
};

/** Where the front is open: metres to the side of the opening's edge; below 0 is in it. */
const beside = (m: Marks, n: Neck, p: { x: number; y: number; z: number }) => {
  if (!n.open) return 1;
  const up = p.y - (m.neck.y - n.open), k = n.wide ?? 0.4, back = 2.5 * max(0, m.neck.x + 0.03 - p.x);
  return back + (up > 0 ? (abs(p.z) - up * k) / Math.hypot(1, k) : Math.hypot(p.z, up));
};
const neckline = (m: Marks, n: Neck, p: { x: number; y: number }) => m.neck.y + (n.high ?? 0.004) + (m.neck.x - p.x) * 0.5 - p.y;

export function top(f: Fitting, t: Top): Garment {
  const { s, m } = f, end = m.arm * t.sleeve, n = t.neck ?? {}, folds = t.folds ?? 1, ease = t.ease + f.under;
  const g = laid(grow(s, {
    past: 0.08, fine: true, plain: !n.open, fall: { tuck: t.fall ?? 0.22, from: m.neck.y - 0.1, to: m.waist - 0.04 }, inside: p => min(p.y - (m.waist - 0.02 - (t.low ?? 0)), neckline(m, n, p), beside(m, n, p), p.arm > 0.35 ? end - p.along : t.sleeve < 0.1 ? 1 - 3 * p.arm : 1),
    ease: p => ease + (p.arm > 0.35 ? 0.004 * folds + 0.008 * folds * smooth(0.1, 0.4, p.along) + (t.bell ?? 0) * smooth(end * 0.3, end, p.along) + (t.puff ?? 0) * smooth(0, 0.07, p.along) * smooth(m.arm * 0.42, m.arm * 0.2, p.along) : (t.loose ?? 0) * smooth(m.neck.y - 0.06, m.waist + 0.06, p.y)),
    smooth: t.smooth ?? 18, gap: 0.0025 + f.under * 0.6,
    folds: p => (t.relief?.(p) ?? 0) + folds * (p.arm > 0.35 ? 0.0032 * sin(p.along * 85 + 3 * sin(p.along * 21)) * smooth(0.12, 0.3, p.along) + (t.bell ? 0.07 * t.bell * smooth(end * 0.4, end, p.along) * sin(atan2(p.y - m.neck.y, p.x) * 9) : 0) : 0.0026 * sin(atan2(p.z, p.x) * 9 + p.y * 5) * smooth(m.neck.y - 0.12, m.waist, p.y)),
  }), f.trunk, 0.0025);
  f.pieces.push(fitted(t.name, t.fabric, rimmed(g, 0.0026))); f.covers.push(g);
  if (t.cuff) f.pieces.push(fitted(`${t.name} cuffs`, t.cuffFabric ?? t.fabric, cuffs(s, g, end, t.cuff)));
  if (t.tail) tail(f, `${t.name} tail`, t.fabric, waistOf(g, m), { long: t.tail, flare: t.flare ?? 0.01, pleats: t.pleats ?? 7, depth: t.depth ?? 0.007 });
  f.trunk = g; f.under = max(f.under, min(0.03, ease * 0.9)); return g;
}
export const cuffs = (s: Shape, g: Skin, end: number, wide: number, thick = 0.0035): Skin => joined([0, 1].map(i => { const axis = V(), o = armAt(s, i, end - wide / 2 - 0.004, axis); return strip(sliceBelow(g, o, axis.clone().negate(), FRONT, 28, 0.13, axis), axis, band(wide, thick)); }));
export const waistOf = (g: Skin, m: Marks, out = 0.004): Loop => round(slice(g, V(m.neck.x * 0.3, m.waist + 0.005, 0), UP, FRONT, 60, 0.26)).map(p => ({ ...p, at: p.at.clone().addScaledVector(p.out, out) }));
export function tail(f: Fitting, name: string, fabric: Fabric, ring: Loop, d: Partial<Drape> & { long: number }, parts?: readonly (readonly [number, number])[]) {
  const under = f.skirt && !parts ? undefined : f.skirt, more = under ? under.flare * (d.long / under.long) ** 1.15 + under.depth + 0.012 : 0;
  const drape: Drape = { flare: 0.02, pleats: 9, depth: 0.01, ease: 0.024 + f.under * 0.5 + (f.legs?.wide ?? 0) * 0.8, rows: max(10, Math.round(d.long / 0.035)), tuck: d.long < 0.5 ? 0.4 : 0.12, ...d, ...(under ? { flare: max(d.flare ?? 0, more), ease: max(d.ease ?? 0, under.ease + 0.01), tuck: under.tuck ?? 0.12 } : {}) };
  if (!parts && d.long > (f.skirt?.long ?? 0)) f.skirt = drape;
  f.pieces.push({ form: "hanging", name, fabric, ring, drape: withRoom(f.s, ring, drape, 0.012 + f.under * 0.5, f.legs?.cloth.points), ...(parts ? { parts } : {}) });
}

/** A ribbon that lies on the front of a garment from one height to another: plackets, ties, zips. `line` is the middle of it. */
export function ribbon(g: Skin, from: number, to: number, half: (t: number) => number, thick: number, line: (t: number) => number = () => 0, lift = 0): Skin {
  const rows = max(3, Math.round(abs(from - to) / 0.011)) + 1, cols = 4 + 2 * Math.ceil(max(half(0), half(0.5), half(1)) / 0.012), pts: number[] = [], tri: number[] = [], bi: number[] = [], bw: number[] = [];
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1), y = from + (to - from) * t, w = half(t), z0 = line(t);
    for (let c = 0; c <= cols; c++) {
      const edge = c === 0 || c === cols, u = edge ? (c ? 1 : -1) : (-1 + (2 * (c - 1)) / (cols - 2)) * 0.985, z = u * w, x = edge ? -0.002 : thick * (1.15 - 0.15 * u * u); const q = frontAt(g, y, z0 + z), k = tieAt(g, q.i); pts.push(q.at.x + x + lift, y, z0 + z); bi.push(...k.boneIndex); bw.push(...k.boneWeight); }
    if (i) for (let k = 0; k < cols; k++) { const a = (i - 1) * (cols + 1) + k, b = a + cols + 1; tri.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const points = new Float32Array(pts), tris = new Uint32Array(tri); return { points, tris, normals: normalsOf(points, tris, pts.length / 3), boneIndex: new Uint8Array(bi), boneWeight: new Float32Array(bw) };
}
export function buttons(g: Skin, heights: readonly number[], z: number, r = 0.0056, lift = 0.003): Skin {
  return joined(heights.map(y => { const p = frontAt(g, y, z); return turned([[0, 0], [r * 0.93, 0], [r, r * 0.22], [r * 0.72, r * 0.43], [r * 0.36, r * 0.33], [0, r * 0.33]], V(p.at.x + lift, y, z), V(1, 0.05, z * 1.5), tieAt(g, p.i), 16); }));
}
export const steps = (from: number, to: number, n: number) => Array.from({ length: n }, (_, i) => from + ((to - from) * i) / max(1, n - 1));
export const placket = (f: Fitting, g: Skin, fabric: Fabric, button: Fabric, n: number, from: number, to = f.m.waist - 0.01, two = 0) => {
  f.pieces.push(fitted("placket", fabric, ribbon(g, from, to, () => 0.016, 0.0028, () => (two ? 0.06 : 0))));
  f.pieces.push(solid("buttons", button, joined((two ? [-two, two] : [0]).map(z => buttons(g, steps(from - 0.018, to + 0.02, n), z, two ? 0.009 : 0.0056)))));
};

/** A standing or turned-down band round the neck. */
export function collar(f: Fitting, g: Skin, fabric: Fabric, kind: "band" | "shirt" | "high" | "ruff" | "round", n: Neck = {}) {
  const { m } = f, axis = V(0.5, 1, 0).normalize(), loop = sliceBelow(g, V(m.neck.x, m.neck.y + (n.high ?? 0.004) - 0.007, 0), axis, FRONT, 56, 0.16);
  if (kind === "ruff") { f.pieces.push(fitted("ruff", fabric, strip(loop, axis, turn => { const w = 0.011 * sin(turn * 2 * PI * 22); return [[0.004 + w * 0.3, 0], [0.012 + w, 0.055], [0.014 + w, 0.0565], [0.018 + w, 0.055], [0.03 + w * 0.3, -0.004]]; }))); return; }
  if (kind === "round") {
    const far = tape(f, n), rib = grow(f.s, { fine: true, sharp: true, inside: p => (p.arm > 0.45 ? -1 : min(far(p) + 0.002, 0.017 - far(p))), ease: () => f.under + 0.004, smooth: 14, folds: () => 0 }); f.pieces.push(fitted("collar", fabric, rimmed(laid(rib, f.trunk, 0.002), 0.002, 0.004))); return;
  }
  // A band from the edge of the cloth under it up to a ring round the neck: nothing is cut out of the body, so its edges run even and no gap can open.
  const base = n.high ?? 0.004, tall = { band: 0.024, shirt: 0.032, high: 0.046 }[kind] - max(0, base - 0.004), count = 72, over = (p: At) => p.y - m.neck.y - (m.neck.x - p.x) * 0.5;
  const neck = grow(f.s, { fine: true, inside: p => (p.arm > 0.35 ? -1 : min(over(p) + 0.03, 0.095 - over(p))), ease: () => 0.002, smooth: 8, folds: () => 0 });
  const low = evened(sliceBelow(g, V(m.neck.x, m.neck.y + base - 0.007, 0), axis, FRONT, count, 0.16)), high = evened(sliceBelow(neck, V(m.neck.x, m.neck.y + base + tall, 0), axis, FRONT, count, 0.12));
  const gap = kind === "high" ? 0 : max(0.006, (n.open ?? 0) * (n.wide ?? 0.4)), cols = low.map((_, i) => i).filter(i => !gap || !(low[i]!.out.x > 0 && abs(low[i]!.at.z) < gap)), closed = cols.length === count;
  const ease = 0.006 + f.under * 0.35;
  const stand = (i: number, v: number, lift: number): Spot => {
    const b = low[i]!, t = high[i]!, from = b.at.clone().addScaledVector(b.out, 0.002), to = t.at.clone().addScaledVector(t.out, ease), bend = to.clone().addScaledVector(axis, -tall * 0.6).lerp(from.clone().lerp(to, 0.5), 0.45);
    return { at: from.multiplyScalar((1 - v) ** 2).addScaledVector(bend, 2 * v * (1 - v)).addScaledVector(to, v * v).addScaledVector(t.out, lift), out: b.out, tie: between(b, t, v) };
  };
  f.pieces.push(fitted("collar", fabric, sheet(cols.map(i => steps(0, 1, 7).map(v => stand(i, v, 0.003))), 0.003, closed)));
  if (kind !== "shirt") return;
  // Turned down over itself, with a point each side of the front.
  f.pieces.push(fitted("collar fall", fabric, sheet(cols.map(i => {
    const b = low[i]!, side = b.at.z < 0 ? -1 : 1, front = smooth(0.072, 0.02, abs(b.at.z)) * (b.out.x > 0 ? 1 : 0), long = 0.007 + 0.036 * front, down = V(0, -1, side * 0.45 * front).normalize();
    const turned = [1, 1, 0.75, 0.5, 0.25].map((v, k) => stand(i, v, k ? 0.008 : 0.0055)); turned[0]!.at.addScaledVector(axis, 0.002);
    for (const k of [0, 0.34, 0.67, 1]) {
      const q = b.at.clone().addScaledVector(down, long * k), hit = b.out.x > 0.25 ? farthest(g, V(q.x - 0.08, q.y, q.z), FRONT) : undefined;
      turned.push({ at: hit && k ? V(max(hit.at.x + 0.0065, q.x), q.y, q.z) : q.addScaledVector(b.out, 0.008), out: b.out, tie: b });
    }
    return turned;
  }), 0.003, closed)));
}
/** A hood that lies round the neck and down the back. */
export function hood(f: Fitting, g: Skin, fabric: Fabric) {
  const axis = V(0.35, 1, 0).normalize(), loop = evened(sliceBelow(g, V(f.m.neck.x, f.m.neck.y - 0.008, 0), axis, FRONT, 72, 0.17));
  f.pieces.push(fitted("hood", fabric, strip(loop, axis, turn => {
    const back = smooth(-0.1, 0.95, -Math.cos(turn * 2 * PI)), high = 0.022 + 0.026 * back, drop = 0.014 + 0.105 * back, fold = 0.003 * sin(turn * 2 * PI * 5) * back;
    return ([[-0.012, -0.004], [high * 0.5, 0.002], [high * 0.9, 0.007], [high, 0.011], [high * 0.92, 0.016 + 0.014 * back], [high * 0.4, 0.021 + 0.03 * back], [-drop * 0.3, 0.023 + 0.038 * back + fold], [-drop * 0.7, 0.021 + 0.036 * back + fold], [-drop, 0.016 + 0.022 * back], [-drop * 1.02, 0.01 + 0.012 * back], [-drop * 0.9, 0.004]] as [number, number][]).reverse();
  })));
}
type Spot = { at: THREE.Vector3; out: THREE.Vector3; tie: { boneIndex: ArrayLike<number>; boneWeight: ArrayLike<number> } };
/** A ring without the small steps of the body under it. */
const evened = (l: Loop): Loop => { let q = l; for (let round = 0; round < 3; round++) { const was = q; q = was.map((p, i) => ({ ...p, at: p.at.clone().multiplyScalar(0.5).addScaledVector(was[(i + 1) % was.length]!.at, 0.25).addScaledVector(was[(i + was.length - 1) % was.length]!.at, 0.25) })); } return q; };
/** Moves partly with one point and partly with another. */
function between(a: Loop[number], b: Loop[number], t: number): Spot["tie"] {
  const all = new Map<number, number>(); for (const [p, w] of [[a, 1 - t], [b, t]] as const) p.boneIndex.forEach((n, k) => all.set(n, (all.get(n) ?? 0) + p.boneWeight[k]! * w));
  const most = [...all].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = most.reduce((x, [, w]) => x + w, 0); return { boneIndex: [0, 1, 2, 3].map(k => most[k]?.[0] ?? 0), boneWeight: [0, 1, 2, 3].map(k => (most[k]?.[1] ?? 0) / sum) };
}
/** Cloth with two faces and closed edges, from columns of places on its outer face. */
function sheet(cols: readonly Spot[][], thick: number, closed: boolean): Skin {
  const R = cols[0]!.length, C = cols.length, next = (c: number) => (closed ? (c + 1) % C : min(C - 1, c + 1)), prev = (c: number) => (closed ? (c + C - 1) % C : max(0, c - 1)), points: number[] = [], bi: number[] = [], bw: number[] = [], tris: number[] = [];
  cols.forEach((col, c) => {
    const inner = col.map((p, r) => { const w = V().crossVectors(cols[next(c)]![r]!.at.clone().sub(cols[prev(c)]![r]!.at), col[min(R - 1, r + 1)]!.at.clone().sub(col[max(0, r - 1)]!.at)).normalize(); return p.at.clone().addScaledVector(w.dot(p.out) < 0 ? w.negate() : w, -thick); });
    for (const q of [...col.map(p => p.at), ...inner.reverse()]) points.push(q.x, q.y, q.z); for (const p of [...col, ...[...col].reverse()]) for (let k = 0; k < 4; k++) { bi.push(p.tie.boneIndex[k]!); bw.push(p.tie.boneWeight[k]!); }
  });
  const S = 2 * R; for (let c = 0; c < (closed ? C : C - 1); c++) for (let r = 0; r < S; r++) { const [a, b, x, y] = [c * S + r, next(c) * S + r, c * S + ((r + 1) % S), next(c) * S + ((r + 1) % S)]; tris.push(a, b, x, x, b, y); }
  if (!closed) for (const [c, turn] of [[0, 0], [C - 1, 1]] as const) for (let r = 0; r < R - 1; r++) { const [a, b, x, y] = [c * S + r, c * S + r + 1, c * S + S - 1 - r, c * S + S - 2 - r]; tris.push(...(turn ? [a, x, b, b, x, y] : [a, b, x, b, y, x])); }
  const out = { points: new Float32Array(points), tris: new Uint32Array(tris), boneIndex: new Uint8Array(bi), boneWeight: new Float32Array(bw) }; let normals = normalsOf(out.points, out.tris, points.length / 3);
  // Faces look outwards.
  let facing = 0; cols.forEach((col, c) => col.forEach((p, r) => { facing += V().fromArray(normals, (c * S + r) * 3).dot(p.out); })); if (facing < 0) { for (let t = 0; t < tris.length; t += 3) [out.tris[t], out.tris[t + 1]] = [out.tris[t + 1]!, out.tris[t]!]; normals = normalsOf(out.points, out.tris, points.length / 3); }
  return { ...out, normals };
}
/** Lays a strip on the cloth under it: no point of it is less than `lift` above that cloth. */
export function laid<T extends Skin>(g: T, on: Skin | undefined, lift: number): T {
  if (!on) return g;
  const cell = 0.02, key = (x: number, y: number, z: number) => (Math.floor(x / cell) + 500) * 1e6 + (Math.floor(y / cell) + 500) * 1e3 + Math.floor(z / cell) + 500, cells = new Map<number, number[]>();
  for (let i = 0; i < on.points.length / 3; i++) { const k = key(on.points[i * 3]!, on.points[i * 3 + 1]!, on.points[i * 3 + 2]!); (cells.get(k) ?? cells.set(k, []).get(k)!).push(i); }
  const up = new Float32Array(g.points.length / 3);
  for (let i = 0; i < up.length; i++) {
    const [x, y, z] = [g.points[i * 3]!, g.points[i * 3 + 1]!, g.points[i * 3 + 2]!]; let best = -1, d = 0.03;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (const j of cells.get(key(x + a * cell, y + b * cell, z + c * cell)) ?? []) { const e = Math.hypot(on.points[j * 3]! - x, on.points[j * 3 + 1]! - y, on.points[j * 3 + 2]! - z); if (e < d) { d = e; best = j; } }
    if (best >= 0) up[i] = max(0, lift - ((x - on.points[best * 3]!) * on.normals[best * 3]! + (y - on.points[best * 3 + 1]!) * on.normals[best * 3 + 1]! + (z - on.points[best * 3 + 2]!) * on.normals[best * 3 + 2]!));
  }
  // Neighbours rise together, so that it lies flat.
  for (let n = 0; n < 4; n++) { const was = new Float32Array(up); for (let t = 0; t < g.tris.length; t += 3) { const high = max(was[g.tris[t]!]!, was[g.tris[t + 1]!]!, was[g.tris[t + 2]!]!) * 0.85; for (let k = 0; k < 3; k++) up[g.tris[t + k]!] = max(up[g.tris[t + k]!]!, high); } }
  const points = new Float32Array(g.points); for (let i = 0; i < up.length; i++) for (let k = 0; k < 3; k++) points[i * 3 + k]! += g.normals[i * 3 + k]! * up[i]!;
  return { ...g, points };
}
/** How far each point of the body is from the neck opening of the cloth over it, along the cloth: below 0 where the opening is. */
function tape(f: Fitting, n: Neck): (p: At) => number {
  const { s, m } = f, g = f.trunk!, low = m.neck.y - (n.open ?? 0) - 0.02, from = g.from!, edge: [number, number, number][] = [], there = new Map<number, number>();
  for (const i of new Set(g.edges.flat())) if (s.arm[from[i]!]! < 0.45 && g.points[i * 3 + 1]! > low) edge.push([g.points[i * 3]!, g.points[i * 3 + 1]!, g.points[i * 3 + 2]!]);
  for (let i = 0; i < from.length; i++) if (!there.has(from[i]!) && g.covers[from[i]!]! >= 0) there.set(from[i]!, i);
  const known = new Map<number, number>();
  return p => {
    let d = known.get(p.i);
    if (d === undefined) { const k = there.get(p.i), [x, y, z] = k === undefined ? [p.x, p.y, p.z] : [g.points[k * 3]!, g.points[k * 3 + 1]!, g.points[k * 3 + 2]!]; d = 0.2; for (const e of edge) d = min(d, Math.hypot(e[0] - x, e[1] - y, e[2] - z)); if (k === undefined) d = -d; known.set(p.i, d); }
    return d;
  };
}
/** Turned-back fronts beside an open neck, and the collar behind it. `wide` goes from the neck (0) to the lowest button (1). */
export function lapels(f: Fitting, n: Neck, fabric: Fabric, wide: (t: number) => number, lift = 0.003) {
  const { m } = f, open = n.open ?? 0.2, low = m.neck.y - open;
  const width = (p: THREE.Vector3) => { const t = max(0, min(1, (m.neck.y - p.y) / open)), front = smooth(m.neck.x - 0.04, m.neck.x + 0.02, p.x), notch = open > 0.16 && abs(t - 0.2) < 0.035 ? 0.55 : 1; return max(0.004, (0.04 + (wide(t) * 0.85 - 0.04) * front) * notch); };
  for (const left of [false, true]) f.pieces.push(fitted("lapels", fabric, facing(f, n, left, low + 0.004, width, lift + (left ? 0.0035 : 0.0025))));
}
/** The crossed front of robes, left over right, as a band that follows the neck opening and then goes down to the waist. */
export function crossed(f: Fitting, n: Neck, fabric: Fabric, wide = 0.045, to = f.m.waist) {
  // The wearer's left front goes right down; the right one stops under it.
  for (const left of [false, true]) f.pieces.push({ form: "fitted", name: "crossed collar", fabric, skin: facing(f, n, left, left ? to : f.m.neck.y - (n.open ?? 0.15) - 0.045, () => wide, left ? 0.0075 : 0.0035) });
}
/** A band along one side of an open neck, from behind it down to `end`, lying on the cloth. */
function facing(f: Fitting, n: Neck, left: boolean, end: number, wide: (p: THREE.Vector3) => number, lift: number): Skin {
  const { s, m } = f, g = f.trunk!, k = n.wide ?? 0.4, low = m.neck.y - (n.open ?? 0.15), from = g.from!, rim: THREE.Vector3[] = [];
  for (const i of new Set(g.edges.flat())) if (s.arm[from[i]!]! < 0.45 && g.points[i * 3 + 1]! > low - 0.03) rim.push(V().fromArray(g.points, i * 3));
  const turn = (p: THREE.Vector3) => Math.atan2(abs(p.z), p.x - m.neck.x);
  const side = left ? -1 : 1, mine = rim.filter(p => p.z * side > -0.004), path: THREE.Vector3[] = [], N = 30;
  // Behind, then round the side of the neck, then down the front edge.
  for (let r = 0; r <= N; r++) { const a = Math.PI * (1 - r / N), c = V(); let all = 0; for (const p of mine) { const w = Math.exp(-(((turn(p) - a) / 0.09) ** 2)); c.addScaledVector(p, w); all += w; } if (all > 1e-3) path.push(c.multiplyScalar(1 / all)); }
  const start = path.at(-1)!.y;
  for (let y = start - 0.012; y > end; y -= 0.012) { const z = side * (y - low) * k, hit = farthest(g, V(m.neck.x * 0.3, y, z), FRONT); if (hit) path.push(hit.at); }
  for (let round = 0; round < 3; round++) for (let r = 1; r < path.length - 1; r++) path[r]!.multiplyScalar(0.5).addScaledVector(path[r - 1]!, 0.25).addScaledVector(path[r + 1]!, 0.25);
  const broad = path.map(wide), across = [0, 0, 0.2, 0.4, 0.6, 0.8, 1, 1], c = across.length, points: number[] = [], boneIndex: number[] = [], boneWeight: number[] = [], tris: number[] = [], ways: THREE.Vector3[] = [], outs: THREE.Vector3[] = [];
  path.forEach((p, r) => { const o = on(g, p).out.clone(), t = path[Math.min(path.length - 1, r + 1)]!.clone().sub(path[Math.max(0, r - 1)]!); outs.push(o); ways.push(V().crossVectors(o, t).normalize().multiplyScalar(-side)); });
  for (const list of [outs, ways]) for (let round = 0; round < 4; round++) for (let r = 1; r < list.length - 1; r++) list[r]!.multiplyScalar(0.5).addScaledVector(list[r - 1]!, 0.25).addScaledVector(list[r + 1]!, 0.25).normalize();
  const high: number[][] = path.map((p, r) => across.map(u => { const q = p.clone().addScaledVector(ways[r]!, u * broad[r]!), hit = farthest(g, q.clone().addScaledVector(outs[r]!, -0.05), outs[r]!); return hit ? max(-0.03, min(0.03, hit.at.clone().sub(q).dot(outs[r]!))) : 0; }));
  for (let round = 0; round < 3; round++) { const was = high.map(h => [...h]); for (let r = 1; r < high.length - 1; r++) for (let u = 0; u < c; u++) high[r]![u] = max(was[r]![u]!, (was[r - 1]![u]! + was[r + 1]![u]!) / 2); }
  path.forEach((p, r) => across.forEach((u, q) => { const edge = q === 0 || q === c - 1, at = p.clone().addScaledVector(ways[r]!, u * broad[r]!).addScaledVector(outs[r]!, high[r]![q]! + (edge ? -0.002 : lift)), tie = tieAt(g, on(g, at).i); points.push(...at.toArray()); boneIndex.push(...tie.boneIndex); boneWeight.push(...tie.boneWeight); }));
  for (let r = 0; r < path.length - 1; r++) for (let q = 0; q < c - 1; q++) { const [a, b, x, y] = [r * c + q, r * c + q + 1, (r + 1) * c + q, (r + 1) * c + q + 1]; tris.push(...(left ? [a, b, x, b, y, x] : [a, x, b, b, x, y])); }
  const skin: Skin = { points: new Float32Array(points), tris: new Uint32Array(tris), boneIndex: new Uint8Array(boneIndex), boneWeight: new Float32Array(boneWeight), normals: new Float32Array(points.length) };
  skin.normals = normalsOf(skin.points, skin.tris, points.length / 3);
  // Faces look outwards.
  let facing = 0; for (let v = 0; v < points.length / 3; v++) facing += V().fromArray(skin.normals, v * 3).dot(outs[Math.floor(v / c)]!); if (facing < 0) { for (let t = 0; t < tris.length; t += 3) [skin.tris[t], skin.tris[t + 1]] = [skin.tris[t + 1]!, skin.tris[t]!]; skin.normals = normalsOf(skin.points, skin.tris, points.length / 3); }
  return skin;
}
export function belt(f: Fitting, fabric: Fabric, wide: number, buckle?: Fabric, thick = 0.004, y = f.m.waist - 0.004): Loop {
  const ring = round(slice(f.trunk!, V(f.m.neck.x * 0.3, max(y, f.m.waist - 0.012), 0), UP, FRONT, 60, 0.28)).map(p => ({ ...p, at: p.at.clone().addScaledVector(p.out, 0.006) }));
  f.pieces.push(fitted("belt", fabric, strip(ring, UP, band(wide, thick))));
  if (buckle) { const p = ring[0]!, c = p.at.clone().addScaledVector(p.out, thick + 0.001); f.pieces.push(solid("buckle", buckle, frame(c, p.out, wide * 0.72, wide * 0.62, 0.003, { boneIndex: p.boneIndex, boneWeight: p.boneWeight }))); }
  return ring;
}
/** A rectangular ring that lies on cloth. */
export function frame(c: THREE.Vector3, out: THREE.Vector3, halfWide: number, halfHigh: number, r: number, tie: { boneIndex: ArrayLike<number>; boneWeight: ArrayLike<number> }): Skin {
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), out.clone().normalize()), shape = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector2(x! * halfWide, y! * halfHigh)));
  shape.holes.push(new THREE.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([x, y]) => new THREE.Vector2(x! * (halfWide - 2 * r), y! * (halfHigh - 2 * r)))));
  return tied(new THREE.ExtrudeGeometry(shape, { depth: r, bevelEnabled: true, bevelSize: r * 0.3, bevelThickness: r * 0.3, bevelSegments: 2 }).applyQuaternion(q).translate(c.x, c.y, c.z), tie);
}
/** Any solid, tied to the bones of one place. */
export function tied(g: THREE.BufferGeometry, tie: { boneIndex: ArrayLike<number>; boneWeight: ArrayLike<number> }): Skin {
  const points = new Float32Array(g.getAttribute("position").array), normals = new Float32Array(g.getAttribute("normal").array), n = points.length / 3, tris = g.index ? new Uint32Array(g.index.array) : Uint32Array.from({ length: n }, (_, i) => i), boneIndex = new Uint8Array(n * 4), boneWeight = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { boneIndex[i * 4 + k] = tie.boneIndex[k]!; boneWeight[i * 4 + k] = tie.boneWeight[k]!; }
  return { points, normals, tris, boneIndex, boneWeight };
}

export type Legs = { name: string; fabric: Fabric; ease: number; /** Room at the end of the leg. */ wide: number; /** Where they end: metres above the sole. */ to: number; top?: number; /** Full in the middle and gathered at the end. */ puff?: number; smooth?: number; folds?: number; relief?: (p: At) => number; /** Falls straight from thigh and calf: metres in for each metre down. */ fall?: number };
export function legs(f: Fitting, l: Legs): Garment {
  // Into boots: narrow below their top, and a little full above it.
  const top = f.boots, tuck = (y: number) => (top ? smooth(top - 0.01, top + 0.07, y) : 1); if (top) l = { ...l, to: top - 0.06 };
  const { s, m } = f, folds = l.folds ?? 1, high = m.waist + (l.top ?? 0.01), long = m.hip - l.to;
  const g = grow(s, {
    past: 0.13, fine: true, plain: true, ...(l.fall === undefined ? {} : { fall: { tuck: l.fall, legs: true, from: m.hip + 0.02, to: top ? top + 0.05 : l.to - 0.04 } }), inside: p => (p.arm > 0.35 ? -1 : min(high - p.y, p.y - l.to)),
    ease: p => (top && p.y < top + 0.07 ? 0.004 + (l.ease - 0.004) * tuck(p.y) : l.ease) + tuck(p.y) * (l.wide - l.ease) * smooth(m.hip - 0.05, m.hip - max(0.2, long * 0.8), p.y) + (l.puff ?? 0) * sin(PI * max(0, min(1, (m.hip + 0.03 - p.y) / long))) * tuck(p.y), smooth: l.smooth ?? 22,
    folds: p => (l.relief?.(p) ?? 0) + folds * (0.0026 * sin(p.y * 62 + 2.4 * sin(p.y * 17) + p.x * 14) * smooth(m.hip, m.hip - 0.3, p.y) * smooth(l.to, l.to + 0.1, p.y) + (l.puff ? 0.1 * l.puff * sin(atan2(abs(p.z) - 0.09, p.x) * 11) * smooth(l.to, l.to + 0.08, p.y) : 0)),
  });
  f.pieces.push(fitted(l.name, l.fabric, rimmed(g))); f.covers.push(g); f.legs = { cloth: g, wide: l.wide + (l.puff ?? 0) * 0.6 }; return g;
}
/** A skirt from the waist; drawers under it. */
export function skirt(f: Fitting, name: string, fabric: Fabric, d: Partial<Drape> & { long: number }, waistband?: Fabric) {
  const { s, m } = f, under = grow(s, { inside: p => (p.arm > 0.35 ? -1 : min(m.waist - 0.01 - p.y, p.y - max(m.hip - 0.5, m.waist - d.long + 0.07))), ease: p => 0.004 + 0.008 * smooth(m.hip - 0.1, m.hip - 0.5, p.y), smooth: 12, folds: () => 0 });
  f.pieces.push(fitted("drawers", { colour: "#DDD5C6", kind: "cotton" }, rimmed(under))); f.covers.push(under);
  const base = f.trunk ?? grow(s, { inside: p => (p.arm > 0.35 ? -1 : min(p.y - m.waist + 0.04, m.waist + 0.06 - p.y)), ease: () => 0.005, smooth: 14 }), ring = waistOf(base, m);
  tail(f, name, fabric, ring, { flare: 0.1, pleats: 11, depth: 0.014, ...d });
  if (waistband) f.pieces.push(fitted("waistband", waistband, strip(ring, UP, band(0.034, 0.004))));
}

export type Shoe = { leather: Fabric; sole: Fabric; /** Metres under the foot, and more at the heel. */ thick: number; heel?: number; /** Metres above the ankle. */ high: number; room?: number; shaft?: number; laces?: Fabric; toecap?: Fabric; open?: boolean };
export function shoes(f: Fitting, d: Shoe): Garment | undefined {
  const high = clampHigh(d.high, f.over ?? false), room = d.room ?? 0.0055;
  f.pieces.push(solid("soles", d.sole, soleOf(f, d.thick, d.heel ?? 0, room * 0.5 + 0.002))); f.sole = d.thick;
  if (d.open) return undefined;
  const { upper, cap } = upperOf(f, { high, room, shaft: d.shaft ?? 0.004 });
  f.pieces.push(fitted("shoes", d.leather, upper)); f.covers.push(upper);
  if (d.toecap) f.pieces.push(solid("toecaps", d.toecap, cap));
  if (d.laces) f.pieces.push(solid("laces", d.laces, laces(f, upper, f.m.ankle + high)));
  return upper;
}
/** Laces across the instep and up the shaft. */
/** The farthest point of a surface on a line, and the bones that hold it. */
export function farthest(g: Skin, o: THREE.Vector3, d: THREE.Vector3): { at: THREE.Vector3; i: number } | undefined {
  const P = g.points, [a, e, f, h, q, c] = [V(), V(), V(), V(), V(), V()]; let best = -Infinity, i = 0;
  for (let t = 0; t < g.tris.length; t += 3) {
    a.fromArray(P, g.tris[t]! * 3); e.fromArray(P, g.tris[t + 1]! * 3).sub(a); f.fromArray(P, g.tris[t + 2]! * 3).sub(a); h.crossVectors(d, f); const det = e.dot(h); if (abs(det) < 1e-12) continue;
    c.subVectors(o, a); const u = c.dot(h) / det; if (u < 0 || u > 1) continue; q.crossVectors(c, e); const v = d.dot(q) / det; if (v < 0 || u + v > 1) continue;
    const far = f.dot(q) / det; if (far > best) { best = far; i = g.tris[t + (u > 0.5 ? 1 : v > 0.5 ? 2 : 0)]!; }
  }
  return best > 0 ? { at: o.clone().addScaledVector(d, best), i } : undefined;
}
/** A flat strap over one shoulder, from low in front to low behind, `wide` metres and lying on the cloth. Angles are from straight ahead, upwards. */
export function sling(g: Skin, c: THREE.Vector3, z: (share: number) => number, wide: number, thick: number, from = -0.6, to = PI + 0.5, lean = 0): Skin {
  // `lean` tips the strap from upright: it then goes from that shoulder to the other hip.
  const up = V(0, Math.cos(lean), sin(lean)), side = V(0, -sin(lean), Math.cos(lean)), rows = to - from > 5 ? 84 : 44, cols = 6, pts: number[] = [], tri: number[] = [], bi: number[] = [], bw: number[] = [], lines = Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: cols + 1 }, (_, k) => { const t = i / rows, a = from + (to - from) * t, o = c.clone().addScaledVector(side, z(t) + (k / cols - 0.5) * wide); return farthest(g, o, V(Math.cos(a), 0, 0).addScaledVector(up, sin(a))) ?? { at: o, i: 0 }; }));
  for (let i = 0; i <= rows; i++) for (let k = 0; k <= cols; k++) {
    const middle = c.clone().addScaledVector(side, z(i / rows) + (k / cols - 0.5) * wide), near = [-2, -1, 0, 1, 2].map(j => { const o = lines[max(0, min(rows, i + j))]![k]!.at.clone().sub(c); return o.addScaledVector(side, -o.dot(side)).length(); }), a = from + (to - from) * (i / rows), self = lines[i]![k]!, edge = k === 0 || k === cols;
    // Taut over hollows.
    const reach = max(near[2]!, near.reduce((x, y) => x + y, 0) / 5) + (edge ? 0.0015 : thick + 0.0025), tie = tieAt(g, self.i); pts.push(...middle.addScaledVector(side, (k === 1 ? -0.9 : k === cols - 1 ? 0.9 : 0) * (wide / cols)).add(V(Math.cos(a) * reach, 0, 0)).addScaledVector(up, sin(a) * reach).toArray()); bi.push(...tie.boneIndex); bw.push(...tie.boneWeight);
  }
  for (let i = 0; i < rows; i++) for (let k = 0; k < cols; k++) { const a = i * (cols + 1) + k, b = a + cols + 1; tri.push(a, b, a + 1, a + 1, b, b + 1); }
  const points = new Float32Array(pts), tris = new Uint32Array(tri); return { points, tris, normals: normalsOf(points, tris, pts.length / 3), boneIndex: new Uint8Array(bi), boneWeight: new Float32Array(bw) };
}
function laces(f: Fitting, g: Skin, up: number): Skin {
  const all: Skin[] = [];
  for (const { at, across } of acrossShoe(f)) {
    const put = (p: readonly ({ at: THREE.Vector3; i: number } | undefined)[], lift: THREE.Vector3) => { if (p.some(q => !q)) return; all.push(tied(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => q!.at.clone().addScaledVector(lift, 0.0016))), 12, 0.0021, 6), tieAt(g, p[1]!.i))); };
    for (const t of [0.71, 0.66, 0.61, 0.56]) put([-1, -0.5, 0, 0.5, 1].map(k => farthest(g, at(t + 0.012 * k).addScaledVector(across, 0.02 * k), UP)), V(0.25, 1, 0));
    for (const y of steps(f.m.ankle + 0.035, up - 0.015, max(0, Math.round((up - f.m.ankle - 0.03) / 0.02)))) put([-1, -0.5, 0, 0.5, 1].map(k => farthest(g, at(0.3).addScaledVector(across, 0.02 * k).setY(y + 0.004 * k), FRONT)), V(1, 0, 0));
  }
  return joined(all);
}
/** Straps over a bare foot: each goes over at `x` metres behind the toes, `wide` metres wide, or round the leg at a height. */
export function straps(f: Fitting, fabric: Fabric, over: readonly (readonly [number, number])[], rounds: readonly (readonly [number, number])[] = []) {
  const { s, m } = f, toe = max(...[0, 1].map(i => s.rig.tail[bone(`toe1-1.${i ? "L" : "R"}`)]!.x));
  const g = grow(s, { fine: true, sharp: true, inside: p => (p.arm > 0.1 || p.y > m.ankle + 0.4 ? -1 : max(...over.map(([x, w]) => (p.y > m.ankle + 0.01 ? -1 : w / 2 - abs(p.x + p.y * 0.35 - (toe - x)))), ...rounds.map(([y, w]) => w / 2 - abs(p.y - m.ankle - y)))), ease: () => 0.0035, smooth: 6, folds: () => 0 });
  f.pieces.push(fitted("straps", fabric, rimmed(g, 0.002, 0.003)));
}
