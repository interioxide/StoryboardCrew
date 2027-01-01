/** Straps that carry something: they run from one point of a bag to another, and lie taut on whatever is under them, cloth or skin. Pure. */
import * as THREE from "three";
import { normalsOf } from "../figure.ts";
import { grow, type Skin } from "../fit.ts";
import { farthest, type Fitting } from "./cut.ts";
import { joined, smooth, V } from "./tools.ts";

type Tie = { boneIndex: ArrayLike<number>; boneWeight: ArrayLike<number> };
const { max, min, abs } = Math;

/** The trunk as a strap feels it: the outermost cloth, and the skin where a neckline leaves it open. Without the arms. */
export type Ground = { all: Skin; layers: Skin[] };
export function groundOf(f: Fitting, hang = 0.022): Ground {
  const s = f.s, trim = (g: Skin): Skin => {
    const arm = (i: number) => g.from !== undefined && s.arm[g.from[i]!]! > 0.45, tris: number[] = [];
    for (let t = 0; t < g.tris.length; t += 3) if (!arm(g.tris[t]!) && !arm(g.tris[t + 1]!) && !arm(g.tris[t + 2]!)) tris.push(g.tris[t]!, g.tris[t + 1]!, g.tris[t + 2]!);
    return { ...g, tris: new Uint32Array(tris) };
  };
  // Below the waist it stands off by `hang` metres, for the skirt or shirt tail there.
  const m = f.m, skin = trim(grow(s, { inside: p => (p.arm > 0.45 ? -1 : min(p.y - (m.hip - 0.12), m.neck.y + 0.06 - p.y)), ease: p => 0.003 + (hang && f.under + hang) * smooth(m.waist + 0.05, m.waist - 0.02, p.y), smooth: 6, folds: () => 0 })), cloth = trim(f.trunk ?? f.covers[0] ?? skin);
  // A hood is pulled out over the strap, so that goes under it.
  return { layers: [cloth, skin], all: joined([cloth, skin]) };
}

/** Points of a surface that are used, in cells, for quick looks round a place. */
function cellsOf(g: Skin) {
  const size = 0.03, key = (x: number, y: number, z: number) => (Math.floor(x / size) + 500) * 1e6 + (Math.floor(y / size) + 500) * 1e3 + Math.floor(z / size) + 500, cells = new Map<number, number[]>();
  for (const i of new Set(g.tris)) { const k = key(g.points[i * 3]!, g.points[i * 3 + 1]!, g.points[i * 3 + 2]!); (cells.get(k) ?? cells.set(k, []).get(k)!).push(i); }
  return (p: THREE.Vector3): number[] => { const out: number[] = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) out.push(...(cells.get(key(p.x + a * size, p.y + b * size, p.z + c * size)) ?? [])); return out; };
}
/** How high a place is over a surface, the way out there, and the bones that hold it. Undefined far from it. */
function over(g: Skin, near: (p: THREE.Vector3) => number[], p: THREE.Vector3) {
  let [w, h, close] = [0, 0, Infinity]; const out = V(), bones = new Map<number, number>();
  for (const i of near(p)) {
    const x = p.x - g.points[i * 3]!, y = p.y - g.points[i * 3 + 1]!, z = p.z - g.points[i * 3 + 2]!, d = x * x + y * y + z * z, a = g.normals[i * 3]!, b = g.normals[i * 3 + 1]!, c = g.normals[i * 3 + 2]!, k = 1 / (d + 2e-5) ** 2;
    close = min(close, d); w += k; h += k * (x * a + y * b + z * c); out.x += k * a; out.y += k * b; out.z += k * c;
    for (let j = 0; j < 4; j++) { const q = g.boneWeight[i * 4 + j]!; if (q) bones.set(g.boneIndex[i * 4 + j]!, (bones.get(g.boneIndex[i * 4 + j]!) ?? 0) + q * k); }
  }
  return w && close < 0.03 ** 2 ? { high: h / w, out: out.normalize(), bones, all: w } : undefined;
}
/** The four bones that hold something most; the sum of their shares is 1. */
function four(bones: Map<number, number>): Tie { const top = [...bones].sort((a, b) => b[1] - a[1]).slice(0, 4), all = top.reduce((a, b) => a + b[1], 0); while (top.length < 4) top.push([0, 0]); return { boneIndex: top.map(b => b[0]), boneWeight: top.map(b => b[1] / all) }; }

export type Strap = {
  /** Both ends, on the bag. */
  from: THREE.Vector3; to: THREE.Vector3; tie: Tie;
  /** Places on the body it passes, each as a place inside and the way out. */
  by: readonly (readonly [THREE.Vector3, THREE.Vector3])[];
  /** Metres, at each share of its length. */
  wide: (t: number) => number; thick: (t: number) => number;
};
export type Laid = { skin: Skin; /** A place on its outer face, with the way along it and out of it. */ at: (t: number) => { at: THREE.Vector3; along: THREE.Vector3; out: THREE.Vector3; tie: Tie } };
const ROWS = 88, COLS = 6;
export function webbing(g: Ground, s: Strap): Laid {
  const near = g.layers.map(cellsOf);
  /** Over every layer: the lowest of the heights. */
  const feel = (p: THREE.Vector3) => g.layers.map((l, i) => over(l, near[i]!, p)).reduce((a, b) => (a && b ? (a.high <= b.high ? a : b) : (a ?? b)), undefined);
  const through = s.by.map(([o, d]) => { const hit = farthest(g.all, o, d.clone().normalize()); return hit ? hit.at.clone().addScaledVector(d.clone().normalize(), 0.004) : undefined; }).filter(p => p !== undefined);
  let line = new THREE.CatmullRomCurve3([s.from, ...through, s.to], false, "centripetal").getSpacedPoints(ROWS);
  // Pulled tight, and kept out of the body.
  for (let round = 0; round < 14; round++) line = line.map((p, i) => {
    if (i === 0 || i === ROWS) return p;
    const q = p.clone().lerp(line[i - 1]!.clone().add(line[i + 1]!).multiplyScalar(0.5), 0.6), o = feel(q); if (!o) return q;
    return q.addScaledVector(o.out, o.high < 0.002 ? 0.002 - o.high : -0.12 * min(0.02, o.high - 0.002));
  });
  const even = (l: THREE.Vector3[]) => { const c = new THREE.CatmullRomCurve3(l, false, "centripetal"); c.arcLengthDivisions = 400; return c.getSpacedPoints(ROWS); };
  // Stiff: it bridges the edge of a neckline instead of bending round it.
  for (let round = 0; round < 24; round++) { const way = line.map((_, i) => { const d = V(); let n = 0; for (let j = -3; j <= 3; j++) { const q = line[i + j]; if (q) { d.add(q); n++; } } return d.divideScalar(n); }); line = line.map((p, i) => { const e = smooth(0, 5, min(i, ROWS - i)), q = p.clone().lerp(way[i]!, e * 0.7), o = feel(q); return o && o.high < 0.002 ? q.addScaledVector(o.out, (0.002 - o.high) * 0.6) : q; }); if (round % 6 === 5) line = even(line); }
  let outs = line.map(p => feel(p)?.out); const known = outs.map((o, i) => (o ? i : -1)).filter(i => i >= 0);
  outs = outs.map((o, i) => o ?? outs[known.reduce((a, b) => (abs(b - i) < abs(a - i) ? b : a), known[0]!)]!);
  for (let round = 0; round < 6; round++) outs = outs.map((o, i) => o!.clone().add(outs[max(0, i - 1)]!).add(outs[min(ROWS, i + 1)]!).normalize());
  const along = line.map((_, i) => line[min(ROWS, i + 1)]!.clone().sub(line[max(0, i - 1)]!).normalize());
  const ends = (t: number) => 1 - smooth(0, 0.08, min(t, 1 - t)), ties: Tie[] = line.map((p, i) => { const o = feel(p), e = ends(i / ROWS), all = new Map<number, number>(); if (o) for (const [b, w] of o.bones) all.set(b, (w / o.all) * (1 - e)); const mine = o ? e : 1; for (let j = 0; j < 4; j++) all.set(s.tie.boneIndex[j]!, (all.get(s.tie.boneIndex[j]!) ?? 0) + s.tie.boneWeight[j]! * mine); return four(all); });
  const points: number[] = [], tris: number[] = [], bi: number[] = [], bw: number[] = [], RING = 2 * (COLS + 1);
  const frames = line.map((p, i) => { const side = along[i]!.clone().cross(outs[i]!).normalize(), up = side.clone().cross(along[i]!).normalize(); return { side, up, row: Array.from({ length: COLS + 1 }, (_, k) => p.clone().addScaledVector(side, (k / COLS - 0.5) * s.wide(i / ROWS))) }; });
  // What is under each part of it lifts the parts next to that too.
  let lift = frames.map(({ row, up }) => row.map(q => { const o = feel(q); return o ? max(0, min(0.02, (0.0015 - o.high) / max(0.4, o.out.dot(up)))) : 0; }));
  for (let round = 0; round < 5; round++) { const was = lift; lift = was.map((r, i) => r.map((v, k) => max(v * 0.94, ((was[max(0, i - 1)]![k]! + was[min(ROWS, i + 1)]![k]!) / 2 + (r[max(0, k - 1)]! + r[min(COLS, k + 1)]!) / 2) / 2))); }
  line.forEach((_, i) => {
    const t = i / ROWS, { up, row } = frames[i]!, thick = s.thick(t), low = row.map((q, k) => q.addScaledVector(up, lift[i]![k]!));
    const put = (q: THREE.Vector3) => { points.push(q.x, q.y, q.z); bi.push(...Array.from(ties[i]!.boneIndex)); bw.push(...Array.from(ties[i]!.boneWeight)); };
    // Its edges are sewn, so they are thinner than the middle.
    low.forEach((q, k) => put(q.clone().addScaledVector(up, thick * (k === 0 || k === COLS ? 0.55 : 1)))); [...low].reverse().forEach(q => put(q.addScaledVector(up, -0.002)));
  });
  for (let i = 0; i < ROWS; i++) for (let k = 0; k < RING; k++) { const a = i * RING + k, b = i * RING + ((k + 1) % RING); tris.push(a, b, a + RING, b, b + RING, a + RING); }
  const skin = { points: new Float32Array(points), tris: new Uint32Array(tris), boneIndex: new Uint8Array(bi), boneWeight: new Float32Array(bw) };
  return { skin: { ...skin, normals: normalsOf(skin.points, skin.tris, points.length / 3) }, at: t => { const i = Math.round(t * ROWS); return { at: V().fromArray(points, (i * RING + COLS / 2) * 3), along: along[i]!, out: outs[i]!, tie: ties[i]! }; } };
}
