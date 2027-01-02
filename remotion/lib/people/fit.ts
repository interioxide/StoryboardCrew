/** Clothes that follow the body: grown from its surface, cut to a clean edge, and given thickness. Pure. */
import * as THREE from "three";
import { BONES } from "./bones.ts";
import { shapeBody, normalsOf, type Body } from "./figure.ts";
import type { PeopleModel } from "./model.ts";
import type { Rig } from "./rig.ts";
import { bone } from "./rig.ts";

/** A surface tied to bones: up to four for each point. */
export type Skin = { points: Float32Array; normals: Float32Array; tris: Uint32Array; boneIndex: Uint8Array; boneWeight: Float32Array;
  /** The point of the body that each point of cloth was grown from. */
  from?: Int32Array };

const ARM = BONES.map(b => /^(upperarm|lowerarm|wrist|metacarpal|finger)/.test(b));
const SIDE = BONES.map(b => (b.endsWith(".R") ? 0 : b.endsWith(".L") ? 1 : -1));

export type Shape = {
  model: PeopleModel; body: Body; rig: Rig; count: number;
  /** How much of a point belongs to an arm, and on which side. */
  arm: Float32Array; side: Int8Array;
  /** 1 for the points of an ear. */
  ear: Uint8Array;
  /** The way out from the bone of the arm, for points of an arm. */
  round: Float32Array;
  /** Metres along the arm from the shoulder joint, for points of an arm. */
  along: Float32Array;
  near: number[][];
  /** The body without its small forms: what cloth lies on. */
  form: Float32Array; formNormals: Float32Array;
};

const ears = new WeakMap<PeopleModel, Uint8Array>();
/** The points of the ears are the same in everyone. They stand out from the side of a plain head, wider than the cheek in front of them. */
function earsOf(model: PeopleModel, near: number[][]): Uint8Array {
  const had = ears.get(model); if (had) return had;
  const { points: q } = shapeBody(model, { gender: "male", age: "young", build: "average", heritage: "southeast-asian", face: "oval", height: 1.7 }), eye = new THREE.Vector3().fromArray(q, model.meta.eyes[0]!.middle * 3), back = eye.x - 0.085, count = near.length;
  let out = new Uint8Array(count), cheek = 0; const x = (i: number) => q[i * 3]! - back, up = (i: number) => q[i * 3 + 1]! - eye.y, z = (i: number) => Math.abs(q[i * 3 + 2]!);
  for (let i = 0; i < count; i++) if (Math.abs(x(i) - 0.047) < 0.009 && Math.abs(up(i) + 0.01) < 0.03) cheek = Math.max(cheek, z(i));
  for (let i = 0; i < count; i++) { const t = (x(i) + 0.04) / 0.075; if (t > 0 && t < 1 && up(i) > -0.062 && up(i) < 0.028 && z(i) < 0.12 && z(i) > cheek * (0.87 + 0.14 * t) + 0.0065) out[i] = 1; }
  // The folds between.
  for (let round = 0; round < 3; round++) { const next = new Uint8Array(out); for (let i = 0; i < count; i++) if (!out[i] && near[i]!.filter(n => out[n]).length >= (round ? 2 : 1) && up(i) < 0.022 && x(i) > -0.02 && x(i) < 0.036) next[i] = 1; out = next; }
  ears.set(model, out); return out;
}

const shapes = new WeakMap<Body, Shape>();
/** What every garment needs to know about a body; worked out once. */
export function shapeOf(model: PeopleModel, body: Body, rig: Rig): Shape {
  const had = shapes.get(body);
  if (had) return had;
  const { from, to } = model.meta.parts.body!, count = to - from;
  const arm = new Float32Array(count), side = new Int8Array(count), along = new Float32Array(count), round = new Float32Array(count * 3);
  const joints = (["R", "L"] as const).map(s => ["upperarm01", "lowerarm01", "wrist"].map(b => rig.head[bone(`${b}.${s}`)]!));
  const p = new THREE.Vector3(), line = new THREE.Line3(), q = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    let sideOf = 0;
    for (let k = 0; k < 4; k++) {
      const b = model.boneIndex[i * 4 + k]!, w = model.boneWeight[i * 4 + k]!;
      if (ARM[b]) arm[i]! += w;
      if (SIDE[b]! >= 0) sideOf += SIDE[b] ? -w : w;
    }
    side[i] = sideOf >= 0 ? 0 : 1;
    p.fromArray(body.points, i * 3);
    const [a, b, c] = joints[side[i]!]!;
    line.set(a!, b!); const t1 = line.closestPointToPointParameter(p, false);
    line.set(b!, c!); const t2 = line.closestPointToPointParameter(p, false);
    const [d1, d2] = [line.set(a!, b!).at(Math.min(1, t1), q).distanceTo(p), line.set(b!, c!).at(Math.max(0, t2), q).distanceTo(p)];
    line.set(...((d1 < d2 ? [a!, b!] : [b!, c!]) as [THREE.Vector3, THREE.Vector3])).at(d1 < d2 ? t1 : t2, q); p.sub(q).normalize().toArray(round, i * 3);
    along[i] = d1 < d2 ? t1 * a!.distanceTo(b!) : a!.distanceTo(b!) + t2 * b!.distanceTo(c!);
  }
  const sets: Set<number>[] = Array.from({ length: count }, () => new Set());
  const [t0, t1] = model.meta.parts.body!.tris;
  for (let t = t0 * 3; t < t1 * 3; t += 3) for (const [x, y] of [[0, 1], [1, 2], [2, 0]] as const) { const [i, j] = [model.tris[t + x]!, model.tris[t + y]!]; sets[i]!.add(j); sets[j]!.add(i); }
  const near = sets.map(n => [...n]), formed = plain(model, body, rig, count, arm, near);
  const ear = earsOf(model, near);
  const made = { model, body, rig, count, arm, side, along, near, ear, round, ...formed };
  shapes.set(body, made);
  return made;
}

/** The body with toes and the smallest forms of the chest evened out, because cloth and leather span them. */
function plain(model: PeopleModel, body: Body, rig: Rig, count: number, arm: Float32Array, near: number[][]): { form: Float32Array; formNormals: Float32Array } {
  const neck = rig.head[bone("neck01")]!, toe = rig.head[bone("toe1-1.R")]!, p = body.points, tris = model.tris.subarray(model.meta.parts.body!.tris[0] * 3, model.meta.parts.body!.tris[1] * 3);
  const relax = (q: Float32Array, use: number[], rounds: number) => {
    for (let round = 0; round < rounds; round++) {
      const next = use.map(i => [0, 1, 2].map(k => near[i]!.reduce((sum, j) => sum + q[j * 3 + k]!, 0) / near[i]!.length));
      use.forEach((i, n) => q.set(next[n]!, i * 3));
    }
  };
  const q = new Float32Array(p.subarray(0, count * 3)), chest: number[] = [], toes: number[] = [];
  // The point of each half of the chest that stands out most from the skin round it, and that skin.
  const front: number[] = []; for (let i = 0; i < count; i++) if (arm[i]! < 0.3 && Math.abs(p[i * 3 + 2]!) > 0.045 && Math.abs(p[i * 3 + 2]!) < 0.16 && p[i * 3 + 1]! > neck.y - 0.34 && p[i * 3 + 1]! < neck.y - 0.1 && body.normals[i * 3]! > 0.35) front.push(i);
  const even = new Float32Array(q); relax(even, front, 12);
  const tips = [1, -1].map(side => { let [tip, most] = [-1, -1]; for (const i of front) { const by = q[i * 3]! - even[i * 3]!; if (p[i * 3 + 2]! * side > 0 && by > most) { most = by; tip = i; } } return new THREE.Vector3().fromArray(p, Math.max(0, tip) * 3); });
  const o = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    o.fromArray(p, i * 3);
    if (arm[i]! < 0.3 && tips.some(t => t.distanceTo(o) < 0.088)) chest.push(i);
    if (o.y < 0.09 && o.x > toe.x - 0.03) toes.push(i);
  }
  relax(q, chest, 420);
  relax(q, toes, 40);
  // Cloth and leather go outside what they span, evenly.
  const spread = [...chest, ...toes], n = normalsOf(q, tris, count), out = new Float32Array(count);
  for (const i of spread) for (const j of [i, ...near[i]!]) out[i] = Math.min(0.022, Math.max(out[i]!, (p[j * 3]! - q[j * 3]!) * n[i * 3]! + (p[j * 3 + 1]! - q[j * 3 + 1]!) * n[i * 3 + 1]! + (p[j * 3 + 2]! - q[j * 3 + 2]!) * n[i * 3 + 2]!));
  const round = (part: number[], next: (i: number, mean: number) => number) => { const all = part.map(i => next(i, near[i]!.reduce((sum, j) => sum + out[j]!, 0) / near[i]!.length)); part.forEach((i, k) => { out[i] = all[k]!; }); };
  for (let k = 0; k < 20; k++) round(toes, (i, mean) => Math.max(out[i]! * 0.9, mean));
  // Over the chest the room is the same all round, so that no single point shows.
  for (let k = 0; k < 150; k++) round(chest, (_, mean) => mean);
  for (const i of spread) for (let k = 0; k < 3; k++) q[i * 3 + k]! += n[i * 3 + k]! * out[i]!;
  return { form: q, formNormals: normalsOf(q, tris, count) };
}

/** The point of the body as the maker of a garment sees it. */
export type At = { i: number; x: number; y: number; z: number; arm: number; side: 0 | 1; along: number; ear: boolean };
export const at = (s: Shape, i: number): At => ({ i, x: s.body.points[i * 3]!, y: s.body.points[i * 3 + 1]!, z: s.body.points[i * 3 + 2]!, arm: s.arm[i]!, side: s.side[i] as 0 | 1, along: s.along[i]!, ear: s.ear[i] === 1 });

export type Cut = {
  /** Metres inside the garment's edge; below 0 is outside. */
  inside: (p: At) => number;
  /** Room between skin and cloth. */
  ease: (p: At) => number;
  /** Cloth spans the body's hollows: more rounds, flatter. */
  smooth: number;
  /** Extra relief for folds, in metres. */
  folds?: (p: At) => number;
  /** Never nearer to the skin than this. */
  gap?: number;
  /** Metres past the edge that are still evened out, 0.05 unless given: more keeps a loose edge where it was cut. */
  past?: number;
  /** Cloth falls from the widest place above instead of following the body back in: metres in for each metre down. `legs`: round each leg, else round the trunk. */
  fall?: { tuck: number; legs?: boolean; /** Where it starts and ends. */ from: number; to: number };
  /** Cut on a mesh twice as fine, so that an edge runs where it is drawn. */
  fine?: boolean;
  /** The edge has corners that must stay. */
  sharp?: boolean;
  /** The edges are plain rounds without any corner. */
  plain?: boolean;
};

export type Garment = Skin & {
  /** For each point of the body, how far inside the garment it is. */
  covers: Float32Array;
  /** Cut edges, as pairs of points. */
  edges: [number, number][];
  /** Metres in from the nearest cut edge, for each point of the garment. */
  hem: Float32Array;
};

export function grow(s: Shape, cut: Cut): Garment {
  const { model, count, form, formNormals } = s, gap = cut.gap ?? 0.0025;
  const inside = new Float32Array(count), use: number[] = [];
  for (let i = 0; i < count; i++) { inside[i] = cut.inside(at(s, i)); if (inside[i]! > -(cut.past ?? 0.05)) use.push(i); }
  if (cut.fine) even(s, inside);
  // Normals that ignore small features, so cloth does not repeat every crease.
  let n = new Float32Array(formNormals);
  for (let round = 0; round < Math.min(6, cut.smooth); round++) {
    const next = new Float32Array(n);
    for (const i of use) { let [x, y, z] = [n[i * 3]!, n[i * 3 + 1]!, n[i * 3 + 2]!]; for (const j of s.near[i]!) { x += n[j * 3]!; y += n[j * 3 + 1]!; z += n[j * 3 + 2]!; } const l = Math.hypot(x, y, z) || 1; next.set([x / l, y / l, z / l], i * 3); }
    n = next;
  }
  let q = new Float32Array(form);
  for (const i of use) { const e = cut.ease(at(s, i)); for (let k = 0; k < 3; k++) q[i * 3 + k]! += n[i * 3 + k]! * e; }
  const used = new Uint8Array(count); for (const i of use) used[i] = 1;
  for (let round = 0; round < cut.smooth; round++) {
    const next = new Float32Array(q);
    for (const i of use) {
      let [x, y, z, c] = [0, 0, 0, 0];
      for (const j of s.near[i]!) if (used[j]) { x += q[j * 3]!; y += q[j * 3 + 1]!; z += q[j * 3 + 2]!; c++; }
      if (c < 3) continue;
      const v = [x / c, y / c, z / c].map((w, k) => q[i * 3 + k]! + (w - q[i * 3 + k]!) * 0.55);
      const out = (v[0]! - form[i * 3]!) * formNormals[i * 3]! + (v[1]! - form[i * 3 + 1]!) * formNormals[i * 3 + 1]! + (v[2]! - form[i * 3 + 2]!) * formNormals[i * 3 + 2]!;
      const least = Math.min(cut.ease(at(s, i)) * 0.7, 0.02) + gap * 0.3;
      if (out < least) for (let k = 0; k < 3; k++) v[k]! += formNormals[i * 3 + k]! * (least - out);
      next.set(v, i * 3);
    }
    q = next;
  }
  if (cut.fall) falls(s, q, use, cut.fall);
  if (cut.folds) for (const i of use) { const f = cut.folds(at(s, i)); for (let k = 0; k < 3; k++) q[i * 3 + k]! += n[i * 3 + k]! * f; }

  // Cut each triangle where the edge runs through it.
  const points: number[] = [], bi: number[] = [], bw: number[] = [], tris: number[] = [], hem: number[] = [], from: number[] = [], edges: [number, number][] = [];
  type Point = { at: readonly [number, number, number]; in: number; bones: readonly (readonly [number, number])[]; from: number; k?: number };
  const known = new Map<number, Point>(), halves = new Map<number, Point>(), splits = new Map<Point, Map<Point, number>>();
  const point = (i: number): Point => { let p = known.get(i); if (!p) { p = { at: [q[i * 3]!, q[i * 3 + 1]!, q[i * 3 + 2]!], in: inside[i]!, from: i, bones: [0, 1, 2, 3].map(b => [model.boneIndex[i * 4 + b]!, model.boneWeight[i * 4 + b]!] as const) }; known.set(i, p); } return p; };
  const mixed = (a: Point, b: Point, t: number): Pick<Point, "at" | "bones" | "from"> => {
    const share = new Map<number, number>(); for (const [v, w] of [[a, 1 - t], [b, t]] as const) for (const [x, y] of v.bones) share.set(x, (share.get(x) ?? 0) + y * w);
    const top = [...share].sort((x, y) => y[1] - x[1]).slice(0, 4), all = top.reduce((sum, [, w]) => sum + w, 0);
    return { at: [0, 1, 2].map(c => a.at[c]! * (1 - t) + b.at[c]! * t) as unknown as Point["at"], from: a.in > b.in ? a.from : b.from, bones: [0, 1, 2, 3].map(c => [top[c]?.[0] ?? 0, (top[c]?.[1] ?? 0) / all] as const) };
  };
  const half = (i: number, j: number): Point => {
    const [a, b] = i < j ? [i, j] : [j, i], key = a * count + b; let p = halves.get(key);
    if (!p) { const [x, y] = [at(s, a), at(s, b)], near = inside[a]! > inside[b]! ? x : y; const mean = (inside[a]! + inside[b]!) / 2; p = { ...mixed(point(a), point(b), 0.5), in: Math.max(mean - 0.004, Math.min(mean + 0.004, cut.inside({ ...near, x: (x.x + y.x) / 2, y: (x.y + y.y) / 2, z: (x.z + y.z) / 2, arm: (x.arm + y.arm) / 2, along: (x.along + y.along) / 2 }))) }; halves.set(key, p); }
    return p;
  };
  const put = (p: Pick<Point, "at" | "bones" | "from">, h: number) => { const k = points.length / 3; points.push(...p.at); from.push(p.from); hem.push(h); for (const [b, w] of p.bones) { bi.push(b); bw.push(w); } return k; };
  const keep = (p: Point) => (p.k ??= put(p, p.in));
  const between = (i: Point, j: Point) => { const [a, b] = i.in < j.in ? [i, j] : [j, i], m = splits.get(a) ?? splits.set(a, new Map()).get(a)!; let k = m.get(b); if (k === undefined) { k = put(mixed(a, b, a.in / (a.in - b.in)), 0); m.set(b, k); } return k; };
  const trim = (v: readonly [Point, Point, Point]) => {
    if (v[0].in < 0 && v[1].in < 0 && v[2].in < 0) return;
    const poly: number[] = [], cuts: number[] = [];
    for (let k = 0; k < 3; k++) {
      const [i, j] = [v[k]!, v[(k + 1) % 3]!];
      if (i.in >= 0) poly.push(keep(i));
      if (i.in >= 0 !== j.in >= 0) { const c = between(i, j); poly.push(c); cuts.push(c); }
    }
    for (let k = 2; k < poly.length; k++) tris.push(poly[0]!, poly[k - 1]!, poly[k]!);
    if (cuts.length === 2) { const a = poly.indexOf(cuts[0]!), order = poly[(a + 1) % poly.length] === cuts[1]; edges.push(order ? [cuts[0]!, cuts[1]!] : [cuts[1]!, cuts[0]!]); }
  };
  const [t0, t1] = model.meta.parts.body!.tris;
  for (let t = t0 * 3; t < t1 * 3; t += 3) {
    const [a, b, c] = [model.tris[t]!, model.tris[t + 1]!, model.tris[t + 2]!];
    if (inside[a]! < -0.045 && inside[b]! < -0.045 && inside[c]! < -0.045) continue;
    if (!cut.fine) { trim([point(a), point(b), point(c)]); continue; }
    const [x, y, z] = [half(a, b), half(b, c), half(c, a)]; trim([point(a), x, z]); trim([x, point(b), y]); trim([z, y, point(c)]); trim([x, y, z]);
  }
  evenEdge(points, edges, !cut.fine || cut.sharp ? 14 : cut.plain ? 2400 : 240, !cut.fine || cut.sharp ? 0.52 : cut.plain ? 0.501 : 0.505);
  if (cut.fine) { follow(points, tris, edges); border(points, hem, edges); }
  const skin = { points: new Float32Array(points), tris: new Uint32Array(tris), boneIndex: new Uint8Array(bi), boneWeight: new Float32Array(bw) };
  return { ...skin, normals: normalsOf(skin.points, skin.tris, points.length / 3), covers: inside, edges, hem: new Float32Array(hem), from: new Int32Array(from) };
}

/** Moves cloth out to where it hangs from the widest place above it. */
function falls(s: Shape, q: Float32Array, use: readonly number[], f: NonNullable<Cut["fall"]>): void {
  const A = 40, H = 0.012, rows = Math.ceil((f.from - f.to) / H) + 2, { rig } = s, joint = (n: string) => rig.head[bone(n)]!;
  for (const side of f.legs ? [0, 1] : [0]) {
    const k = side ? "L" : "R", line = f.legs ? [joint(`upperleg01.${k}`), joint(`lowerleg01.${k}`), joint(`foot.${k}`)] : [joint("neck01"), new THREE.Vector3(joint("spine05").x + 0.02, joint("upperleg01.R").y, 0)];
    const centre = (y: number): [number, number] => { let j = 1; while (j < line.length - 1 && y < line[j]!.y) j++; const [a, b] = [line[j - 1]!, line[j]!], t = Math.max(0, Math.min(1, (a.y - y) / (a.y - b.y))); return [(a.x + (b.x - a.x) * t), (a.z + (b.z - a.z) * t)]; };
    const far = new Float32Array(rows * A), mine: [number, number, number, number, number][] = [];
    for (const i of use) {
      const y = q[i * 3 + 1]!, arm = s.arm[i]!; if (y > f.from + 0.02 || y < f.to - 0.02 || arm > 0.6 || (f.legs && (s.side[i] !== side || Math.abs(s.body.points[i * 3 + 2]!) < 0.004))) continue;
      const [cx, cz] = centre(y), dx = q[i * 3]! - cx, dz = q[i * 3 + 2]! - cz, a = ((Math.atan2(dz, dx) / (2 * Math.PI) + 1) % 1) * A, r = Math.hypot(dx, dz), row = (f.from - y) / H; mine.push([i, a, row, r, arm]);
      if (arm < 0.35) for (const [u, v] of [[Math.floor(a), Math.round(row)], [Math.floor(a) + 1, Math.round(row)]] as const) if (v >= 0 && v < rows) { const c = v * A + (u % A); far[c] = Math.max(far[c]!, r); }
    }
    // Gaps between the points, then hollows on the way round, then the fall.
    for (let n = 0; n < 6; n++) { const was = new Float32Array(far); for (let v = 0; v < rows; v++) for (let u = 0; u < A; u++) { if (was[v * A + u]) continue; const near = [was[v * A + ((u + 1) % A)]!, was[v * A + ((u + A - 1) % A)]!, v ? was[(v - 1) * A + u]! : 0, v < rows - 1 ? was[(v + 1) * A + u]! : 0].filter(Boolean); if (near.length) far[v * A + u] = near.reduce((x, y) => x + y, 0) / near.length; } }
    for (const wide of [1, 2, 3]) for (let v = 0; v < rows; v++) { const row = far.slice(v * A, v * A + A); for (let u = 0; u < A; u++) { const [x, y] = [row[(u + wide) % A]!, row[(u + A - wide) % A]!], chord = x && y ? (2 * x * y * Math.cos((wide * 2 * Math.PI) / A)) / (x + y) : 0; far[v * A + u] = Math.max(row[u]!, chord); } }
    for (let v = 1; v < rows; v++) for (let u = 0; u < A; u++) far[v * A + u] = Math.max(far[v * A + u]!, far[(v - 1) * A + u]! - f.tuck * H);
    for (let n = 0; n < 3; n++) { const was = new Float32Array(far); for (let v = 1; v < rows - 1; v++) for (let u = 0; u < A; u++) far[v * A + u] = (was[v * A + u]! * 2 + was[v * A + ((u + 1) % A)]! + was[v * A + ((u + A - 1) % A)]! + was[(v - 1) * A + u]! + was[(v + 1) * A + u]!) / 6; }
    for (const [i, a, row, r, arm] of mine) {
      const v = Math.max(0, Math.min(rows - 1.001, row)), [v0, u0] = [Math.floor(v), Math.floor(a)], g = (x: number, y: number) => far[y * A + (x % A)]!, want = (g(u0, v0) * (1 - a + u0) + g(u0 + 1, v0) * (a - u0)) * (1 - v + v0) + (g(u0, v0 + 1) * (1 - a + u0) + g(u0 + 1, v0 + 1) * (a - u0)) * (v - v0);
      // Near an arm, and at the top, it still follows the body.
      const w = Math.max(0, 1 - arm / 0.4) * Math.max(0, Math.min(1, row * H / 0.05)), grown = Math.max(r, r + (want - r) * w), [cx, cz] = centre(q[i * 3 + 1]!); if (r < 1e-4) continue;
      q[i * 3] = cx + ((q[i * 3]! - cx) * grown) / r; q[i * 3 + 2] = cz + ((q[i * 3 + 2]! - cz) * grown) / r;
      // The legs of trousers do not cross the middle.
      if (f.legs) { const z = q[i * 3 + 2]!; q[i * 3 + 2] = side ? Math.min(-0.004, z) : Math.max(0.004, z); }
    }
  }
}

/** Where rules for an arm and for the trunk meet, the distance to the edge can jump: it is made to run on. */
function even(s: Shape, inside: Float32Array): void {
  for (let i = 0; i < inside.length; i++) inside[i] = Math.max(-0.06, Math.min(0.06, inside[i]!));
  for (let n = 0; n < 4; n++) {
    const was = new Float32Array(inside);
    for (let i = 0; i < inside.length; i++) { const near = s.near[i]!; if (!near.length) continue; let sum = 0; for (const j of near) sum += was[j]!; const mean = sum / near.length; if (Math.abs(was[i]! - mean) > 0.006) inside[i] = was[i]! + (mean - was[i]!) * 0.6; }
  }
}

/** The cloth beside an edge comes along when the edge is evened out, so that it does not fold over. */
function follow(points: number[], tris: readonly number[], edges: readonly (readonly [number, number])[]): void {
  const near = new Map<number, Set<number>>(), add = (a: number, b: number) => { (near.get(a) ?? near.set(a, new Set()).get(a)!).add(b); };
  for (let t = 0; t < tris.length; t += 3) for (let k = 0; k < 3; k++) { const [a, b] = [tris[t + k]!, tris[t + ((k + 1) % 3)]!]; add(a, b); add(b, a); }
  const ring = new Map<number, number>(); let last = new Set<number>(edges.flat()); for (const i of last) ring.set(i, 0);
  for (let n = 1; n <= 5; n++) { const next = new Set<number>(); for (const i of last) for (const j of near.get(i) ?? []) if (!ring.has(j)) { ring.set(j, n); next.add(j); } last = next; }
  const free = [...ring].filter(([, n]) => n > 0);
  for (let round = 0; round < 24; round++) {
    const moved = free.map(([i, n]) => { const of = [...near.get(i)!], k = 0.6 * (1 - (n - 1) / 5); return [i, [0, 1, 2].map(c => points[i * 3 + c]! + k * (of.reduce((sum, j) => sum + points[j * 3 + c]!, 0) / of.length - points[i * 3 + c]!))] as const; });
    for (const [i, p] of moved) for (let c = 0; c < 3; c++) points[i * 3 + c] = p[c]!;
  }
}
/** How far each point is from the edge, as a tape would measure it: borders and seams keep one width. */
function border(points: readonly number[], hem: number[], edges: readonly (readonly [number, number])[]): void {
  const cell = 0.03, key = (x: number, y: number, z: number) => Math.floor(x / cell) * 1e6 + Math.floor(y / cell) * 1e3 + Math.floor(z / cell), cells = new Map<number, number[]>(), rim = new Set(edges.flat());
  for (const i of rim) { const k = key(points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!); (cells.get(k) ?? cells.set(k, []).get(k)!).push(i); }
  for (let i = 0; i < hem.length; i++) {
    const [x, y, z] = [points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!]; let far = 0.06;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let c = -2; c <= 2; c++) for (const j of cells.get(key(x + a * cell, y + b * cell, z + c * cell)) ?? []) far = Math.min(far, Math.hypot(points[j * 3]! - x, points[j * 3 + 1]! - y, points[j * 3 + 2]! - z));
    hem[i] = rim.has(i) ? 0 : far;
  }
}

/** A sewn edge runs smoothly, whatever triangles it was cut through. */
function evenEdge(points: number[], edges: readonly (readonly [number, number])[], rounds = 14, back = 0.52): void {
  const next = new Map<number, number[]>();
  for (const [a, b] of edges) { (next.get(a) ?? next.set(a, []).get(a)!).push(b); (next.get(b) ?? next.set(b, []).get(b)!).push(a); }
  const use = [...next.keys()], place = new Map(use.map((i, k) => [i, k])), n = use.length, q = new Float64Array(n * 3), to = new Int32Array(n * 2).fill(-1), d = new Float64Array(n * 3);
  use.forEach((i, k) => { for (let c = 0; c < 3; c++) q[k * 3 + c] = points[i * 3 + c]!; const near = next.get(i)!; if (near.length === 2) { to[k * 2] = place.get(near[0]!)! * 3; to[k * 2 + 1] = place.get(near[1]!)! * 3; } });
  for (let r = 0; r < rounds; r++) {
    // In and out by turns, so that the loop keeps its size.
    const pull = r % 2 ? -back : 0.5; d.fill(0);
    for (let k = 0; k < n; k++) { const [a, b] = [to[k * 2]!, to[k * 2 + 1]!]; if (a >= 0) for (let c = 0; c < 3; c++) d[k * 3 + c] = pull * ((q[a + c]! + q[b + c]!) / 2 - q[k * 3 + c]!); }
    for (let k = 0; k < n * 3; k++) q[k]! += d[k]!;
  }
  use.forEach((i, k) => { for (let c = 0; c < 3; c++) points[i * 3 + c] = q[k * 3 + c]!; });
}

/** Turns the cut edges in, so cloth is seen to have a thickness. */
export function rimmed(g: Garment, thick = 0.0022, deep = 0.012): Skin & { hem: Float32Array } {
  const first = new Map<number, number>();
  const points = [...g.points], normals = [...g.normals], tris = [...g.tris], bi = [...g.boneIndex], bw = [...g.boneWeight], hem = [...g.hem], from = [...g.from!];
  // Which way is into the garment, for each point of the edge.
  const inward = new Map<number, THREE.Vector3>();
  const p = (i: number) => new THREE.Vector3().fromArray(g.points, i * 3), nn = (i: number) => new THREE.Vector3().fromArray(g.normals, i * 3);
  for (const [a, b] of g.edges) { const e = p(b).sub(p(a)).normalize(); for (const i of [a, b]) inward.set(i, (inward.get(i) ?? new THREE.Vector3()).add(nn(i).cross(e))); }
  const ring = (i: number) => {
    let k = first.get(i);
    if (k === undefined) {
      k = points.length / 3; first.set(i, k);
      const into = inward.get(i)!.normalize(), out = nn(i), o = p(i);
      const rows: [THREE.Vector3, THREE.Vector3][] = [[o.clone(), into.clone().negate()], [o.clone().addScaledVector(out, -thick), into.clone().negate()], [o.clone().addScaledVector(out, -thick), out.clone().negate()], [o.clone().addScaledVector(out, -thick).addScaledVector(into, deep), out.clone().negate()]];
      for (const [at_, normal] of rows) { from.push(from[i]!); hem.push(0); points.push(at_.x, at_.y, at_.z); normals.push(normal.x, normal.y, normal.z); for (let c = 0; c < 4; c++) { bi.push(g.boneIndex[i * 4 + c]!); bw.push(g.boneWeight[i * 4 + c]!); } }
    }
    return k;
  };
  for (const [a, b] of g.edges) { const [x, y] = [ring(a), ring(b)]; for (const r of [0, 2]) tris.push(y + r, x + r, x + r + 1, y + r, x + r + 1, y + r + 1); }
  return { from: new Int32Array(from), hem: new Float32Array(hem), points: new Float32Array(points), normals: new Float32Array(normals), tris: new Uint32Array(tris), boneIndex: new Uint8Array(bi), boneWeight: new Float32Array(bw) };
}

export type Loop = { at: THREE.Vector3; out: THREE.Vector3; boneIndex: number[]; boneWeight: number[] }[];
/** Where a plane goes through a surface, as `n` points round `origin`, starting at `front` and going to the left. */
export function slice(g: Skin, origin: THREE.Vector3, axis: THREE.Vector3, front: THREE.Vector3, n: number, reach = 1, whole = 0): Loop {
  const y = axis.clone().normalize(), x = front.clone().addScaledVector(y, -front.dot(y)).normalize(), z = new THREE.Vector3().crossVectors(x, y);
  const hits: { a: number; r: number; at: THREE.Vector3; tri: [number, number, number] }[] = [];
  const v = [0, 1, 2].map(() => new THREE.Vector3());
  for (let t = 0; t < g.tris.length; t += 3) {
    const d = v.map((p, k) => p.fromArray(g.points, g.tris[t + k]! * 3).sub(origin).dot(y));
    if ((d[0]! > 0 && d[1]! > 0 && d[2]! > 0) || (d[0]! <= 0 && d[1]! <= 0 && d[2]! <= 0)) continue;
    for (let k = 0; k < 3; k++) {
      const j = (k + 1) % 3;
      if (d[k]! > 0 === d[j]! > 0) continue;
      const o = v[k]!.clone().lerp(v[j]!, d[k]! / (d[k]! - d[j]!)), r = Math.hypot(o.dot(x), o.dot(z));
      if (r < reach) hits.push({ a: Math.atan2(-o.dot(z), o.dot(x)), r, at: o.clone().add(origin), tri: [g.tris[t]!, g.tris[t + 1]!, g.tris[t + 2]!] });
    }
  }
  if (!hits.length || (whole && new Set(hits.map(h => Math.floor(((h.a / (2 * Math.PI) + 1) % 1) * 16))).size < 16 * whole)) throw new Error("nothing to go round here");
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 2 * Math.PI, off = (h: { a: number }) => Math.abs(Math.atan2(Math.sin(h.a - a), Math.cos(h.a - a)));
    const width = Math.PI / n, wide = hits.filter(h => off(h) < width * 1.6);
    const best = (wide.length ? wide : [hits.reduce((m, h) => (off(h) < off(m) ? h : m))]).reduce((m, h) => (h.r > m.r ? h : m));
    const out = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z, -Math.sin(a));
    const nearest = best.tri.reduce((m, p) => (new THREE.Vector3().fromArray(g.points, p * 3).distanceTo(best.at) < new THREE.Vector3().fromArray(g.points, m * 3).distanceTo(best.at) ? p : m));
    return { at: origin.clone().addScaledVector(out, best.r), out, boneIndex: [0, 1, 2, 3].map(k => g.boneIndex[nearest * 4 + k]!), boneWeight: [0, 1, 2, 3].map(k => g.boneWeight[nearest * 4 + k]!) };
  });
}

/** The first full loop at or below a place near the edge of cloth, where the edge may be uneven. */
export function sliceBelow(g: Skin, origin: THREE.Vector3, axis: THREE.Vector3, front: THREE.Vector3, n: number, reach: number, around = axis): Loop {
  for (let k = 0; k < 14; k++) try { return slice(g, origin.clone().addScaledVector(axis, -0.003 * k), around, front, n, reach, 0.95); } catch { /* lower */ }
  return slice(g, origin.clone().addScaledVector(axis, -0.02), around, front, n, reach);
}

/** A strip that goes round a loop with a cross-section of its own: along the axis, and outwards. `profile` may change on the way round. */
export function strip(loop: Loop, axis: THREE.Vector3, profile: (turn: number) => readonly (readonly [number, number])[], closed = true, from = 0, to = loop.length): Skin {
  const points: number[] = [], bi: number[] = [], bw: number[] = [], tris: number[] = [], y = axis.clone().normalize();
  const rows = closed ? loop.length : to - from;
  const smooth = loop.map((_, i) => { const l = loop.length, m = new THREE.Vector3(); for (const k of [-2, -1, 0, 1, 2]) m.add(loop[(i + k + l) % l]!.at); return m.multiplyScalar(1 / 5); });
  let wide = 0;
  for (let r = 0; r < rows; r++) {
    const i = (closed ? r : r + from) % loop.length, p = loop[i]!, section = profile(i / loop.length);
    wide = section.length;
    for (const [up, out] of section) { const q = smooth[i]!.clone().addScaledVector(y, up).addScaledVector(p.out, out); points.push(q.x, q.y, q.z); bi.push(...p.boneIndex); bw.push(...p.boneWeight); }
  }
  for (let r = 0; r < (closed ? rows : rows - 1); r++) for (let k = 0; k + 1 < wide; k++) { const [a, b] = [r * wide + k, ((r + 1) % rows) * wide + k]; tris.push(a, b, a + 1, a + 1, b, b + 1); }
  const out = { points: new Float32Array(points), tris: new Uint32Array(tris), boneIndex: new Uint8Array(bi), boneWeight: new Float32Array(bw) };
  return { ...out, normals: normalsOf(out.points, out.tris, points.length / 3) };
}

/** The same surface held by one bone. */
export function heldBy(points: Float32Array, normals: Float32Array, tris: Uint32Array, b: number): Skin {
  const n = points.length / 3, boneIndex = new Uint8Array(n * 4), boneWeight = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { boneIndex[i * 4] = b; boneWeight[i * 4] = 1; }
  return { points, normals, tris, boneIndex, boneWeight };
}
