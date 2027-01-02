/** Finds skin or trousers that show through what is worn over them, in any pose: the person is drawn from six sides, and each dot where something from under a cloth lies in front of the outer face of that cloth counts. */
import * as THREE from "three";
import { bag, bagTris, hang, hangTris } from "../../remotion/lib/people/drape.js";
import { shapeBody, usualHeight } from "../../remotion/lib/people/figure.js";
import { shapeOf, type Shape } from "../../remotion/lib/people/fit.js";
import { rigOf, type Pose } from "../../remotion/lib/people/rig.js";
import type { Dressed } from "../../remotion/lib/people/wardrobe/dress.js";
import { skinned } from "../../remotion/three/people/skeleton.js";
import { model } from "./shared.js";

export const shaped = (gender: "female" | "male", age: "child" | "young" | "middle" | "elder", build: "average" | "slim" | "stocky", more: object = {}): Shape => {
  const body = shapeBody(model, { gender, age, build, heritage: "southeast-asian", face: "oval", height: usualHeight(gender, age, build), ...more }); return shapeOf(model, body, rigOf(model, body));
};
const DOT = 0.008, NEAR = 0.045, LEGS = /trousers|jeans|suit legs|hose|breeches|leggings|hakama|shorts/;
/** `inside`: for each point, whether a cloth is meant to cover it. */
type Layer = { name: string; points: Float32Array; tris: ArrayLike<number>; under: (cloth: number, point: number) => boolean };
export type Poke = { what: string; cloth: string; /** Square centimetres that show, in the worst view. */ area: number; at: THREE.Vector3 };

export function pokes(s: Shape, d: Dressed, pose: Pose, from = 6): Poke[] {
  const { points: rest } = s.body, layers: Layer[] = [], cover: ((place: { y: number; arm: number; side: number; along: number }, body: number) => boolean)[] = [() => false];
  const follow = (p: Float32Array, index: ArrayLike<number>, weight: ArrayLike<number>) => { const out = new Float32Array(p.length), v = new THREE.Vector3(); for (let i = 0; i < p.length / 3; i++) skinned(s.rig, pose, p, index, weight, i, v).toArray(out, i * 3); return out; };
  const place = (i: number) => ({ y: rest[i * 3 + 1]!, arm: s.arm[i]!, side: s.side[i]!, along: s.along[i]! });
  const [t0, t1] = model.meta.parts.body!.tris, shown: number[] = [], hidden = (i: number) => d.covers.some(c => c.covers[i]! > 0.014);
  for (let t = t0 * 3; t < t1 * 3; t += 3) { const v = [model.tris[t]!, model.tris[t + 1]!, model.tris[t + 2]!]; if (!v.every(hidden)) shown.push(...v); }
  layers.push({ name: "skin", points: follow(rest.subarray(0, s.count * 3), model.boneIndex, model.boneWeight), tris: shown, under: (c, i) => cover[c]!(place(i), i) });
  for (const p of d.pieces) {
    if (p.form === "solid") continue;
    if (p.form === "fitted") {
      const mine = p.skin.from && new Uint8Array(s.count); p.skin.from?.forEach((b, k) => { if (b >= 0 && (p.hem?.[k] ?? 0) > 0.012) mine![b] = 1; });
      if (!mine?.some(Boolean)) continue;
      const leg = LEGS.test(p.name), y = p.skin.points;
      cover.push((_, b) => b >= 0 && mine![b] === 1);
      layers.push({ name: p.name, points: follow(p.skin.points, p.skin.boneIndex, p.skin.boneWeight), tris: p.skin.tris, under: (c, i) => leg && layers[c]!.name !== p.name && cover[c]!({ y: y[i * 3 + 1]!, arm: 0, side: 0, along: 0 }, -1) });
    } else if (p.form === "sleeve") {
      const { from: a, to: b, side } = p.sleeve; cover.push((q, i) => i >= 0 && q.arm > 0.9 && q.side === side && q.along > Math.min(a, b) + 0.03 && q.along < Math.max(a, b) - 0.04);
      layers.push({ name: p.name, points: bag(pose, p.sleeve, [0, 0]).points, tris: bagTris(p.sleeve), under: () => false });
    } else {
      const ring = p.ring.map(q => skinned(s.rig, pose, q.at.toArray(), q.boneIndex, q.boneWeight, 0)), outs = p.ring.map(q => q.out.clone().applyQuaternion(pose.turn[q.boneIndex[0]!]!)), high = Math.max(...p.ring.map(q => q.at.y)), low = high - p.drape.long;
      cover.push(q => q.arm < 0.05 && q.y < high - 0.03 && q.y > low + 0.04);
      layers.push({ name: p.name, points: hang(ring, outs, pose, p.drape, [0, 0], -d.sole + 0.004).points, tris: hangTris(p.ring.length, p.drape.rows, p.parts), under: () => false });
    }
  }
  const out = new Map<string, Poke>(), N = 320;
  for (let view = 0; view < from; view++) {
    const a = (view / from) * Math.PI * 2, [cx, cz] = [Math.cos(a), Math.sin(a)], tilt = view % 2 ? 0.35 : 0.05, [ct, st] = [Math.cos(tilt), Math.sin(tilt)];
    // Every face that a dot sees, nearest first.
    const first = new Int32Array(N * N).fill(-1), next: number[] = [], depth: number[] = [], layer: number[] = [], point: number[] = [], out1: number[] = [];
    layers.forEach((l, k) => {
      const n = l.points.length / 3, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const x = l.points[i * 3]!, y = l.points[i * 3 + 1]! - 0.8, z = l.points[i * 3 + 2]!, f = x * cx + z * cz; p[i * 3] = (-x * cz + z * cx) / DOT + N / 2; p[i * 3 + 1] = (y * ct - f * st) / DOT + N / 2; p[i * 3 + 2] = f * ct + y * st; }
      for (let t = 0; t < l.tris.length; t += 3) {
        const [i, j, m] = [l.tris[t]! * 3, l.tris[t + 1]! * 3, l.tris[t + 2]! * 3], [ax, ay, bx, by, ex, ey] = [p[i]!, p[i + 1]!, p[j]!, p[j + 1]!, p[m]!, p[m + 1]!], area = (bx - ax) * (ey - ay) - (by - ay) * (ex - ax); if (Math.abs(area) < 1e-9) continue;
        for (let y = Math.max(0, Math.ceil(Math.min(ay, by, ey))); y <= Math.min(N - 1, Math.max(ay, by, ey)); y++) for (let x = Math.max(0, Math.ceil(Math.min(ax, bx, ex))); x <= Math.min(N - 1, Math.max(ax, bx, ex)); x++) {
          const v = ((x - ax) * (ey - ay) - (y - ay) * (ex - ax)) / area, w = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / area; if (v < 0 || w < 0 || v + w > 1) continue;
          const at = y * N + x; next.push(first[at]!); first[at] = depth.length; depth.push(p[i + 2]! * (1 - v - w) + p[j + 2]! * v + p[m + 2]! * w); layer.push(k); point.push((v > w ? (v > 0.5 ? j : i) : w > 0.5 ? m : i) / 3); out1.push(area < 0 ? 1 : 0);
        }
      }
    });
    const seen = new Map<string, { n: number; x: THREE.Vector3 }>();
    for (let at = 0; at < N * N; at++) {
      let top = -1; for (let f = first[at]!; f >= 0; f = next[f]!) if (top < 0 || depth[f]! > depth[top]!) top = f;
      if (top < 0) continue; const l = layers[layer[top]!]!;
      for (let f = first[at]!; f >= 0; f = next[f]!) if (f !== top && out1[f] && layer[f] && depth[top]! - depth[f]! < NEAR && depth[top]! - depth[f]! > 0.0006 && l.under(layer[f]!, point[top]!)) { const key = `${l.name} through ${layers[layer[f]!]!.name}`, had = seen.get(key) ?? { n: 0, x: new THREE.Vector3() }; had.n++; had.x.add(new THREE.Vector3().fromArray(l.points, point[top]! * 3)); seen.set(key, had); break; }
    }
    for (const [key, { n, x }] of seen) { const area = n * DOT * DOT * 1e4, [what, cloth] = key.split(" through ") as [string, string]; if (area > (out.get(key)?.area ?? 0)) out.set(key, { what, cloth, area, at: x.multiplyScalar(1 / n) }); }
  }
  return [...out.values()].sort((a, b) => b.area - a.area);
}
