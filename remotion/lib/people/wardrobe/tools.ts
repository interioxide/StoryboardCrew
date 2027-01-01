/** What garments are made with: marks on the body, bands, buttons, turned shapes. Pure. */
import * as THREE from "three";
import { girthOf, roomFor, type Drape } from "../drape.ts";
import { normalsOf } from "../figure.ts";
import { at, type Garment, type Loop, type Shape, type Skin } from "../fit.ts";
import { bone } from "../rig.ts";

export const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const UP = V(0, 1, 0), FRONT = V(1, 0, 0);

export type Marks = { neck: THREE.Vector3; waist: number; hip: number; ankle: number; arm: number; top: number };
export function marksOf(s: Shape): Marks {
  const neck = s.rig.head[bone("neck01")]!, hip = s.rig.hip;
  let top = 0; for (let i = 0; i < s.count; i++) top = Math.max(top, s.body.points[i * 3 + 1]!);
  return { neck, waist: hip + (neck.y - hip) * 0.33, hip, ankle: s.rig.ankle, arm: s.rig.arm, top };
}

export const round = (loop: Loop) => loop.map(p => ({ ...p, out: p.out.clone() }));
/** The nearest point of a garment to a place, with the way out of it. */
export function on(g: Skin, p: THREE.Vector3): { at: THREE.Vector3; out: THREE.Vector3; i: number } {
  let [i, best] = [0, Infinity];
  for (let k = 0; k < g.points.length / 3; k++) { const d = (g.points[k * 3]! - p.x) ** 2 + (g.points[k * 3 + 1]! - p.y) ** 2 + (g.points[k * 3 + 2]! - p.z) ** 2; if (d < best) { best = d; i = k; } }
  return { at: V().fromArray(g.points, i * 3), out: V().fromArray(g.normals, i * 3), i };
}
/** The front of a garment at a height and a distance to the side. */
export function frontAt(g: Skin, y: number, z: number): { at: THREE.Vector3; i: number } {
  let [i, x, all, best] = [0, 0, 0, Infinity];
  for (let k = 0; k < g.points.length / 3; k++) {
    if (g.normals[k * 3]! < 0.2) continue;
    const d = (g.points[k * 3 + 1]! - y) ** 2 + (g.points[k * 3 + 2]! - z) ** 2;
    if (d < best) { best = d; i = k; }
    if (d < 0.0009) { const w = 1 / (d + 2e-6) ** 2; x += w * g.points[k * 3]!; all += w; }
  }
  return { at: V(all ? x / all : g.points[i * 3]!, y, z), i };
}
/** A round thing with a profile of [radius, height], standing on `at` along `up`, tied to the same bones as a point of a garment. */
export function turned(profile: readonly (readonly [number, number])[], place: THREE.Vector3, up: THREE.Vector3, tie: { boneIndex: ArrayLike<number>; boneWeight: ArrayLike<number> }, n = 20): Skin {
  const points: number[] = [], tris: number[] = [], bi: number[] = [], bw: number[] = [], q = new THREE.Quaternion().setFromUnitVectors(UP, up.clone().normalize());
  for (const [r, h] of profile) for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI, p = V(r * Math.cos(a), h, -r * Math.sin(a)).applyQuaternion(q).add(place); points.push(p.x, p.y, p.z); for (let k = 0; k < 4; k++) { bi.push(tie.boneIndex[k]!); bw.push(tie.boneWeight[k]!); } }
  for (let r = 0; r + 1 < profile.length; r++) for (let i = 0; i < n; i++) { const [a, b] = [r * n + i, r * n + ((i + 1) % n)]; tris.push(a, b, a + n, b, b + n, a + n); }
  const out = { points: new Float32Array(points), tris: new Uint32Array(tris), boneIndex: new Uint8Array(bi), boneWeight: new Float32Array(bw) };
  return { ...out, normals: normalsOf(out.points, out.tris, points.length / 3) };
}
export const tieAt = (g: Skin, i: number) => ({ boneIndex: g.boneIndex.subarray(i * 4, i * 4 + 4), boneWeight: g.boneWeight.subarray(i * 4, i * 4 + 4) });
export const held = (b: number) => ({ boneIndex: [b, 0, 0, 0], boneWeight: [1, 0, 0, 0] });
export function joined(all: Skin[]): Skin {
  const n = all.reduce((a, s) => a + s.points.length / 3, 0), out: Skin = { points: new Float32Array(n * 3), normals: new Float32Array(n * 3), tris: new Uint32Array(all.reduce((a, s) => a + s.tris.length, 0)), boneIndex: new Uint8Array(n * 4), boneWeight: new Float32Array(n * 4) };
  let [p, t] = [0, 0];
  for (const s of all) { out.points.set(s.points, p * 3); out.normals.set(s.normals, p * 3); out.boneIndex.set(s.boneIndex, p * 4); out.boneWeight.set(s.boneWeight, p * 4); s.tris.forEach((v, k) => { out.tris[t + k] = v + p; }); p += s.points.length / 3; t += s.tris.length; }
  return out;
}
/** A flat band that lies against cloth: `wide` metres, `thick` proud of it. */
export const band = (wide: number, thick: number) => () => [[-wide / 2, -0.001], [-wide / 2, thick], [-wide / 4, thick * 1.15], [wide / 4, thick * 1.15], [wide / 2, thick], [wide / 2, -0.001]] as const;

export const wristAxis = (s: Shape, i: number) => { const side = i ? "L" : "R", a = s.rig.head[bone(`lowerarm01.${side}`)]!, b = s.rig.head[bone(`wrist.${side}`)]!; return { from: a, to: b, axis: a.clone().sub(b).normalize() }; };

/** A place on the bone of an arm, metres from the shoulder; `axis` becomes the way back up. */
export function armAt(s: Shape, i: number, far: number, axis: THREE.Vector3): THREE.Vector3 {
  const side = i ? "L" : "R", [a, b, c] = ["upperarm01", "lowerarm01", "wrist"].map(n => s.rig.head[bone(`${n}.${side}`)]!) as [THREE.Vector3, THREE.Vector3, THREE.Vector3], upper = a.distanceTo(b), [p, q, t] = far < upper ? [a, b, far] : [b, c, far - upper];
  axis.copy(p).sub(q).normalize(); return p.clone().addScaledVector(axis, -t);
}
export const withRoom = (s: Shape, ring: Loop, d: Drape, ease: number, under?: Float32Array): Drape => {
  const all = under ? new Float32Array([...s.form, ...under]) : s.form, use = (i: number) => i >= s.count || s.arm[i]! < 0.2;
  return { ...d, room: roomFor(ring, d, { at: s.rig.head.map(h => h.clone()), turn: s.rig.head.map(() => new THREE.Quaternion()) }, all, use, ease), girth: girthOf(s.rig.head, all, use), rest: s.rig.head };
};

