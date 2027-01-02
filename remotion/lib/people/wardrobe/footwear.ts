/** Shoes and boots, built on a last as a shoemaker does, so that they look like shoes and not like feet. The foot inside is not drawn. Pure. */
import * as THREE from "three";
import { normalsOf } from "../figure.ts";
import { grow, slice, type Garment, type Skin } from "../fit.ts";
import { bone } from "../rig.ts";
import type { Fitting } from "./cut.ts";
import { FRONT, joined, round, smooth, UP, V } from "./tools.ts";

const N = 56, { cos, max, min, PI, sin, sqrt } = Math;
/** Half the width of a shoe at each place from heel (0) to toe (1), as a share of the widest. */
const WIDTH = [[0, 0.76], [0.2, 0.74], [0.4, 0.78], [0.62, 0.98], [0.72, 1], [0.86, 0.94], [1, 0.86]] as const;
const body = (t: number) => { let k = 1; while (k < WIDTH.length - 1 && t > WIDTH[k]![0]) k++; const [a, b] = [WIDTH[k - 1]!, WIDTH[k]!]; return a[1] + (b[1] - a[1]) * smooth(a[0], b[0], t); };
const half = (t: number) => body(t) * (t < 0.16 ? sqrt(max(0, 1 - (1 - t / 0.16) ** 2)) : t > 0.76 ? sqrt(max(0, 1 - ((t - 0.76) / 0.24) ** 2.3)) : 1);

type Last = { side: 0 | 1; heel: THREE.Vector3; along: THREE.Vector3; across: THREE.Vector3; long: number; wide: number; ball: number; toe: number; foot: number };
const lasts = new WeakMap<Fitting["s"], Last[]>();
function lastsOf(f: Fitting): Last[] {
  const { s } = f; let all = lasts.get(s);
  if (!all) lasts.set(s, all = ([0, 1] as const).map(side => {
    const k = side ? "L" : "R", ankle = s.rig.head[bone(`foot.${k}`)]!, tip = s.rig.tail[bone(`toe1-1.${k}`)]!, along = V(tip.x - ankle.x, 0, tip.z - ankle.z).normalize(), across = V(-along.z, 0, along.x);
    let [back, front, left, right] = [9, -9, 9, -9]; const P = s.body.points;
    for (let i = 0; i < s.count; i++) { if (s.side[i] !== side || s.arm[i]! > 0.1 || P[i * 3 + 1]! > 0.05) continue; const o = V(P[i * 3]! - ankle.x, 0, P[i * 3 + 2]! - ankle.z), a = o.dot(along), b = o.dot(across); back = min(back, a); front = max(front, a); left = min(left, b); right = max(right, b); }
    const middle = (left + right) / 2, heel = V(ankle.x, 0, ankle.z).addScaledVector(along, back).addScaledVector(across, middle);
    return { side, heel, along, across, long: front - back, wide: (right - left) / 2, ball: s.rig.head[bone(`toe1-1.${k}`)]!.clone().sub(heel).dot(along), toe: bone(`toe1-1.${k}`), foot: bone(`foot.${k}`) };
  }));
  return all;
}
/** The line round the sole: in front first, then to the left. `t` is where it is from heel to toe. */
function outline(l: Last, grown: number): { at: THREE.Vector3; t: number }[] {
  const L = l.long + 0.014 + grown * 2, W = l.wide + grown;
  return Array.from({ length: N }, (_, j) => { const a = (j / N) * 2 * PI, t = 0.5 + 0.5 * cos(a), b = (sin(a) > 0 ? -1 : 1) * half(t) * W, inner = (l.side ? 1 : -1) * 0.1 * W * smooth(0.55, 1, t); return { t, at: l.heel.clone().addScaledVector(l.along, t * L - 0.004 - grown).addScaledVector(l.across, b + inner) }; });
}
const bent = (l: Last, p: THREE.Vector3): [number[], number[]] => { const w = smooth(l.ball - 0.015, l.ball + 0.03, p.clone().sub(l.heel).dot(l.along)); return [[l.foot, l.toe, 0, 0], [1 - w, w, 0, 0]]; };
type Row = { at: THREE.Vector3; held: [number[], number[]] }[];
function rowsOf(rows: readonly Row[], from = 0, to = N, ends: "none" | "both" = "none"): Skin {
  const points: number[] = [], bi: number[] = [], bw: number[] = [], tris: number[] = [], whole = to - from >= N, c = whole ? N : to - from + 1;
  for (const r of rows) for (let k = 0; k < c; k++) { const p = r[((from + k) % N + N) % N]!; points.push(p.at.x, p.at.y, p.at.z); bi.push(...p.held[0]); bw.push(...p.held[1]); }
  for (let r = 0; r + 1 < rows.length; r++) for (let k = 0; k < (whole ? N : c - 1); k++) { const [a, b] = [r * c + k, r * c + ((k + 1) % c)]; tris.push(a, b, a + c, b, b + c, a + c); }
  if (ends === "both") { const top = (rows.length - 1) * c; for (let k = 1; k < c - 1; k++) tris.push(0, k + 1, k, top, top + k, top + k + 1); }
  const p = new Float32Array(points), t = new Uint32Array(tris); return { points: p, tris: t, normals: normalsOf(p, t, points.length / 3), boneIndex: new Uint8Array(bi), boneWeight: new Float32Array(bw) };
}

/** The sole under a shoe, flat on the ground with a lower front than heel. */
export function soleOf(f: Fitting, thick: number, heel: number, grown: number): Skin {
  return joined(lastsOf(f).map(l => {
    const row = (g: number, y: (t: number) => number): Row => outline(l, grown + g).map(({ at, t }) => { const p = at.clone(); p.y = y(t); return { at: p, held: bent(l, p) }; }), low = (t: number) => -thick + heel * smooth(0.3, 0.34, t) + 0.004 * smooth(0.88, 1, t) ** 2;
    return rowsOf([row(-0.005, low), row(-0.0015, low), row(0, t => low(t) + 0.0015), row(0, () => -0.0025), row(-0.001, () => 0.0), row(-0.004, () => 0.0012)], 0, N, "both");
  }));
}

const RISE = [0, 0.03, 0.08, 0.15, 0.24, 0.35, 0.47, 0.59, 0.71, 0.82, 0.92, 1];
export type Upper = { upper: Garment; cap: Skin; /** Height of the opening. */ rim: number };
/** The upper of a shoe, or of a boot `high` metres above the ankle. */
export function upperOf(f: Fitting, d: { high: number; room: number; shaft: number }): Upper {
  const { s, m } = f, k = m.ankle / 0.0715, E = m.ankle + 0.004, parts: Skin[] = [], caps: Skin[] = [], top = m.ankle + d.high, low = d.high < 0.01, legs = grow(s, { inside: p => (p.arm > 0.1 ? -1 : 0.55 - p.y), ease: () => 0, smooth: 0 });
  for (const l of lastsOf(f)) {
    const O = outline(l, d.room * 0.5), ankle = s.rig.head[l.foot]!, L = l.long + 0.014;
    const loop = (y: number) => round(slice(legs, V(s.rig.head[bone(`lowerleg01.${l.side ? "L" : "R"}`)]!.x * smooth(m.ankle, m.ankle + 0.4, y) + ankle.x * (1 - smooth(m.ankle, m.ankle + 0.4, y)), y, ankle.z), UP, FRONT, N, 0.13));
    const R = loop(E).map(q => q.at.clone().addScaledVector(q.out, d.room)), tf = R[0]!.clone().sub(l.heel).dot(l.along) / L, toeHigh = 0.041 * k;
    const over = (t: number) => { const u = max(0, min(1, (t - tf) / (1 - tf))); return toeHigh + (E - toeHigh) * (1 - u) ** 1.55; };
    const rows: Row[] = RISE.map(v => O.map(({ at }, j) => {
      const p = at.clone().lerp(R[j]!, v ** 1.15), t = p.clone().sub(l.heel).dot(l.along) / L, front = smooth(0.2, 0.8, cos((j / N) * 2 * PI)), dip = low ? 0.011 * k * v * v * sin((j / N) * 2 * PI) ** 2 : 0;
      p.y = over(t) * (1 - (1 - v) ** (2.4 + 1.2 * front)) ** (0.62 - 0.1 * front) - dip;
      // A little fuller just over the sole.
      const out = p.clone().sub(l.heel.clone().addScaledVector(l.along, max(0.05, min(l.long - 0.05, t * L)))).setY(0); if (out.lengthSq() > 1e-8) p.addScaledVector(out.normalize(), 0.003 * sin(min(1, v * 3.5) * PI));
      return { at: p, held: bent(l, p) };
    }));
    caps.push(rowsOf(rows.slice(0, 6).map(r => r.map((p, j) => { const o = p.at.clone().sub(l.heel.clone().addScaledVector(l.along, l.long * 0.7)).normalize(); return { ...p, at: p.at.clone().addScaledVector(o, 0.0016 - 0.0022 * smooth(7.2, 8, min(j, N - j))) }; })), -8, 8));
    if (!low) for (let y = E + 0.018; ; y = min(top, y + 0.022)) {
      const t = (y - E) / (top - E), crease = 0.0016 * sin(y * 210) * smooth(E + 0.07, E + 0.02, y); rows.push(loop(y).map((q, j) => ({ at: q.at.clone().addScaledVector(q.out, d.room + d.shaft * smooth(0, 1, t) + crease * (0.6 + 0.4 * cos((j / N) * 2 * PI))), held: [[...q.boneIndex], [...q.boneWeight]] as [number[], number[]] })));
      if (y >= top - 1e-6) break;
    }
    // The edge is as thick as leather, and the inside shows.
    const last = rows.at(-1)!, c = last.reduce((a, p) => a.add(p.at), V()).multiplyScalar(1 / N), inner = (g: number, y: number): Row => last.map(p => { const o = p.at.clone().sub(c).setY(0).normalize(); return { ...p, at: p.at.clone().addScaledVector(o, -g).add(V(0, y, 0)) }; });
    rows.push(inner(0.001, 0.0014), inner(0.003, 0.0012), inner(0.004, -0.002), inner(0.0045, -0.03)); parts.push(rowsOf(rows));
  }
  const skin = joined(parts), count = skin.points.length / 3, covers = new Float32Array(s.count).fill(-1); let under = 0;
  for (let i = 0; i < s.count; i++) { const y = s.body.points[i * 3 + 1]!; if (s.arm[i]! > 0.1 || y > top) continue; covers[i] = y < (low ? E - 0.016 * k : top - 0.03) ? 0.05 : -1; if (covers[i]! > 0) under = i; }
  return { upper: { ...skin, covers, edges: [], hem: new Float32Array(count).fill(0.06), from: new Int32Array(count).fill(under) }, cap: joined(caps), rim: low ? E : top };
}
/** Laces or a strap across the instep: where the middle of the shoe is, `t` from heel to toe. */
export const acrossShoe = (f: Fitting): { side: 0 | 1; at: (t: number) => THREE.Vector3; across: THREE.Vector3 }[] => lastsOf(f).map(l => ({ side: l.side, across: l.across, at: t => l.heel.clone().addScaledVector(l.along, t * (l.long + 0.014)).addScaledVector(l.across, (l.side ? 1 : -1) * 0.1 * l.wide * smooth(0.55, 1, t)) }));
export const clampHigh = (wanted: number, covered: boolean) => (covered ? min(wanted, 0.055) : wanted);
