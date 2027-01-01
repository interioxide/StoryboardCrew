/** Fewer points for the same shape, for people who are small on screen. Pure. */

export type Simple = {
  /** For each point of the original, its number in the simpler shape. */
  into: Int32Array; count: number;
  /** One original point for each new one: the one nearest to its middle. */
  from: Uint32Array; tris: Uint32Array;
};
/**
 * Draws the points of one small cube together, apart by the side they face, so that thin things keep both their sides.
 * `cell` is the size of the cube at a point, in metres; 0 keeps the point. `sides` off: both sides of a thin thing become one, as for hair.
 */
export function simplify(points: ArrayLike<number>, normals: ArrayLike<number>, tris: ArrayLike<number>, cell: (i: number) => number, sides = true): Simple {
  const n = points.length / 3, into = new Int32Array(n).fill(-1), used = new Uint8Array(n), ids = new Map<string, number>(), sum: number[] = [], many: number[] = [];
  for (let t = 0; t < tris.length; t++) used[tris[t]!] = 1;
  for (let i = 0; i < n; i++) {
    if (!used[i]) continue;
    const c = cell(i), [x, y, z] = [points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!], [a, b, d] = [normals[i * 3]!, normals[i * 3 + 1]!, normals[i * 3 + 2]!], [p, q, r] = [Math.abs(a), Math.abs(b), Math.abs(d)];
    const side = !sides ? 0 : p >= q && p >= r ? (a > 0 ? 0 : 1) : q >= r ? (b > 0 ? 2 : 3) : d > 0 ? 4 : 5, key = c > 0 ? `${c} ${Math.floor(x / c)} ${Math.floor(y / c)} ${Math.floor(z / c)} ${side}` : `own ${i}`;
    let id = ids.get(key); if (id === undefined) { id = many.length; ids.set(key, id); many.push(0); sum.push(0, 0, 0); }
    into[i] = id; many[id]!++; sum[id * 3]! += x; sum[id * 3 + 1]! += y; sum[id * 3 + 2]! += z;
  }
  const count = many.length, from = new Uint32Array(count), least = new Float32Array(count).fill(Infinity);
  for (let i = 0; i < n; i++) {
    const id = into[i]!; if (id < 0) continue;
    const d = Math.hypot(points[i * 3]! - sum[id * 3]! / many[id]!, points[i * 3 + 1]! - sum[id * 3 + 1]! / many[id]!, points[i * 3 + 2]! - sum[id * 3 + 2]! / many[id]!); if (d < least[id]!) { least[id] = d; from[id] = i; }
  }
  const out: number[] = [], seen = new Set<string>();
  for (let t = 0; t < tris.length; t += 3) {
    const [a, b, c] = [into[tris[t]!]!, into[tris[t + 1]!]!, into[tris[t + 2]!]!]; if (a === b || b === c || a === c) continue;
    const m = Math.min(a, b, c), key = a === m ? `${a},${b},${c}` : b === m ? `${b},${c},${a}` : `${c},${a},${b}`; if (seen.has(key)) continue; seen.add(key); out.push(a, b, c);
  }
  return { into, count, from, tris: new Uint32Array(out) };
}
/** The mean of some numbers of the original's points, for each new point. */
export function averaged(s: Simple, of: ArrayLike<number>, size: number): Float32Array {
  const out = new Float32Array(s.count * size), many = new Float32Array(s.count);
  for (let i = 0; i < s.into.length; i++) { const id = s.into[i]!; if (id < 0) continue; many[id]!++; for (let k = 0; k < size; k++) out[id * size + k]! += of[i * size + k]!; }
  for (let id = 0; id < s.count; id++) for (let k = 0; k < size; k++) out[id * size + k]! /= many[id]!;
  return out;
}
