/** Soft and turned shapes for furniture and rooms, added to a house `Builder`. Pure, in metres. */
import * as THREE from "three";
import { type Builder, type Mat, type V, v } from "./realisticHouse.ts";

const matrix = (mid: V, turn: V = [0, 0, 0]) =>
  new THREE.Matrix4().compose(v(mid), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1));

/** A grid of points with smooth normals. `laid` is where each point lies on the cloth, in metres. */
export function sheet(b: Builder, m: Mat, cols: number, rows: number, at: (i: number, j: number) => THREE.Vector3, laid: (i: number, j: number) => readonly [number, number], tone = 1): void {
  const f = b.on(m);
  const p = Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: cols + 1 }, (_, i) => at(i, j)));
  const pick = (i: number, j: number) => p[Math.min(rows, Math.max(0, j))]![Math.min(cols, Math.max(0, i))]!;
  const ids = p.map((row, j) => row.map((q, i) => {
    const n = pick(i + 1, j).clone().sub(pick(i - 1, j)).cross(pick(i, j + 1).clone().sub(pick(i, j - 1)));
    if (n.lengthSq() < 1e-14) n.set(0, 1, 0);
    return f.vertex(q, n.normalize(), ...laid(i, j), tone);
  }));
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const [a, c, d, e] = [ids[j]![i]!, ids[j]![i + 1]!, ids[j + 1]![i + 1]!, ids[j + 1]![i]!];
    f.index.push(a, c, d, a, d, e);
  }
}

/** A box with round edges whose faces swell by `puff`, like a cushion. A small `round` and no `puff` gives a soft-edged board. */
export function soft(b: Builder, m: Mat, size: V, mid: V, o: { turn?: V; round?: number; puff?: number; base?: THREE.Matrix4; tone?: number } = {}): void {
  const half = size.map(n => n / 2);
  const round = Math.min(o.round ?? 0.05, ...half);
  const to = matrix(mid, o.turn);
  if (o.base) to.premultiply(o.base);
  const spin = new THREE.Matrix3().getNormalMatrix(to);
  const f = b.on(m);
  const tone = o.tone ?? 0.94 + 0.12 * b.rand();
  const start = b.rand() * 9;
  const long = size.indexOf(Math.max(...size));
  const flat = o.puff ? 8 : 1;
  // Steps along an edge: the rounded corner, the flat middle, the other corner.
  const steps = (h: number) => {
    const corner = [0, 0.3, 0.6, 1].map(t => -h + round * (1 - Math.cos((t * Math.PI) / 2)));
    const middle = Array.from({ length: flat - 1 }, (_, i) => -h + round + ((i + 1) / flat) * 2 * (h - round));
    return [...corner, ...middle, ...corner.map(n => -n).reverse()];
  };
  const swell = (p: number[]) => {
    if (!o.puff) return;
    const thin = size.indexOf(Math.min(...size));
    const k = [0, 1, 2].filter(a => a !== thin).reduce((n, a) => n * (1 - (p[a]! / half[a]!) ** 4), 1);
    p[thin]! += Math.sign(p[thin]!) * o.puff * Math.max(0, k) * Math.min(1, Math.abs(p[thin]!) / (half[thin]! * 0.5));
  };
  const place = (raw: number[]) => {
    const inner = raw.map((n, a) => Math.min(half[a]! - round, Math.max(-half[a]! + round, n)));
    const out = new THREE.Vector3(raw[0]! - inner[0]!, raw[1]! - inner[1]!, raw[2]! - inner[2]!);
    if (out.lengthSq() < 1e-12) out.set(0, 0, 0); else out.normalize();
    const p = inner.map((n, a) => n + out.getComponent(a) * round);
    swell(p);
    return p;
  };
  for (let axis = 0; axis < 3; axis++) for (const s of [-1, 1]) {
    const [a, c] = [(axis + 1) % 3, (axis + 2) % 3];
    const [us, ws] = [steps(half[a]!), steps(half[c]!)];
    const grid = ws.map(w => us.map(u => { const raw = [0, 0, 0]; raw[axis] = s * half[axis]!; raw[a] = u; raw[c] = w; return place(raw); }));
    const ids = grid.map((row, j) => row.map((p, i) => {
      const e = 1e-3;
      const near = (du: number, dw: number) => { const raw = [0, 0, 0]; raw[axis] = s * half[axis]!; raw[a] = us[i]! + du; raw[c] = ws[j]! + dw; return v(place(raw) as unknown as V); };
      const n = near(e, 0).sub(near(-e, 0)).cross(near(0, e).sub(near(0, -e))).multiplyScalar(s);
      if (n.lengthSq() < 1e-20) n.set(0, 0, 0).setComponent(axis, s);
      const l = [p[a]! + start, p[c]! + start] as const;
      return f.vertex(v(p as unknown as V).applyMatrix4(to), n.normalize().applyMatrix3(spin).normalize(), ...(c === long ? [l[1], l[0]] as const : l), tone);
    }));
    for (let j = 0; j + 1 < ws.length; j++) for (let i = 0; i + 1 < us.length; i++) {
      const q = [ids[j]![i]!, ids[j]![i + 1]!, ids[j + 1]![i + 1]!, ids[j + 1]![i]!] as const;
      if (s > 0) f.index.push(q[0], q[1], q[2], q[0], q[2], q[3]); else f.index.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  }
}

/** Turned on a lathe: `[radius, height]` from the bottom up. */
export function turned(b: Builder, m: Mat, profile: readonly (readonly [number, number])[], mid: V, seg = 24, base?: THREE.Matrix4): void {
  const f = b.on(m);
  const to = matrix(mid);
  if (base) to.premultiply(base);
  const spin = new THREE.Matrix3().getNormalMatrix(to);
  // Each stretch has its own normals, so edges stay crisp.
  for (let k = 0; k + 1 < profile.length; k++) {
    const [[r0, y0], [r1, y1]] = [profile[k]!, profile[k + 1]!];
    if (Math.hypot(r1 - r0, y1 - y0) < 1e-6) continue;
    const ids = Array.from({ length: seg + 1 }, (_, i) => {
      const t = (i / seg) * Math.PI * 2;
      const [x, z] = [Math.cos(t), Math.sin(t)];
      const n = new THREE.Vector3(x * (y1 - y0), r0 - r1, z * (y1 - y0)).normalize().applyMatrix3(spin).normalize();
      return ([[r0, y0], [r1, y1]] as const).map(([r, y]) => f.vertex(new THREE.Vector3(x * r, y, z * r).applyMatrix4(to), n, t * Math.max(r0, r1), y + (y0 === y1 ? r : 0), 1));
    });
    for (let i = 0; i < seg; i++) f.index.push(ids[i]![0]!, ids[i]![1]!, ids[i + 1]![1]!, ids[i]![0]!, ids[i + 1]![1]!, ids[i + 1]![0]!);
  }
}

/** One leaf blade from `foot`, leaving at `lean` from upright towards `way`, and drooping under its own weight. */
export function leaf(b: Builder, m: Mat, foot: V, way: number, lean: number, long: number, wide: number, droop: number): void {
  const n = 9;
  const dir = new THREE.Vector3(Math.cos(way), 0, Math.sin(way));
  const side = new THREE.Vector3(-dir.z, 0, dir.x);
  const spine: THREE.Vector3[] = [v(foot)];
  for (let i = 1; i <= n; i++) {
    const a = lean + droop * (i / n) ** 1.5;
    spine.push(spine[i - 1]!.clone().addScaledVector(dir, (Math.sin(a) * long) / n).addScaledVector(new THREE.Vector3(0, 1, 0), (Math.cos(a) * long) / n));
  }
  const half = (t: number) => (t < 0.12 ? 0.05 : Math.sin(Math.PI * ((t - 0.12) / 0.88) ** 0.72) ** 0.8) * (wide / 2) + 0.004;
  sheet(b, m, 4, n, (i, j) => {
    const u = i / 2 - 1;
    return spine[j]!.clone().addScaledVector(side, u * half(j / n)).add(new THREE.Vector3(0, Math.abs(u) * half(j / n) * 0.35, 0));
  }, (i, j) => [(i / 2 - 1) * half(j / n), (j / n) * long], 0.8 + 0.4 * b.rand());
}

/** Hanging cloth in pleats, gathered at `tie` (0 top to 1 bottom) when given. `x0` is the edge it is drawn to. */
export function curtain(b: Builder, m: Mat, x0: number, wide: number, top: number, tall: number, z: number, tie?: number): void {
  const pleats = Math.max(4, Math.round(Math.abs(wide) / 0.13));
  const [cols, rows] = [pleats * 6, 16];
  const phase = b.rand() * 6;
  sheet(b, m, cols, rows, (i, j) => {
    const [u, t] = [i / cols, 1 - j / rows];
    const pinch = tie === undefined ? 1 : 1 - 0.55 * Math.exp(-(((t - tie) / 0.2) ** 2)) - (t > tie ? 0.12 : 0);
    const sway = Math.sin(u * pleats * Math.PI * 2 + 0.5 * Math.sin(t * 3 + phase + u * 7));
    return new THREE.Vector3(x0 + wide * u * pinch, top - tall * t, z + 0.045 * sway * (0.55 + 0.45 * t) + 0.01 * Math.sin(u * 23 + t * 5));
  }, (i, j) => [(i / cols) * Math.abs(wide) * 1.8, (j / rows) * tall]);
}

/** A round bar along `path`. `radius` takes the turn round it (0 to 1) and the way along (0 to 1). */
export function tube(b: Builder, m: Mat, path: readonly THREE.Vector3[], radius: number | ((round: number, along: number) => number), o: { cols?: number; wide?: number; tone?: number; /** Lay the pattern along the bar, for the grain of a mast. */ grain?: boolean } = {}): void {
  const [cols, rows] = [o.cols ?? 8, path.length - 1];
  const way = path.map((_, j) => path[Math.min(rows, j + 1)]!.clone().sub(path[Math.max(0, j - 1)]!).normalize());
  // The frame is carried along the bar, so nothing twists.
  let side = new THREE.Vector3(1, 0, 0);
  if (Math.abs(way[0]!.x) > 0.9) side = new THREE.Vector3(0, 0, 1);
  const long = [0];
  const frame = path.map((p, j) => {
    if (j) long.push(long[j - 1]! + p.distanceTo(path[j - 1]!));
    side = side.clone().addScaledVector(way[j]!, -side.dot(way[j]!)).normalize();
    return [side, new THREE.Vector3().crossVectors(way[j]!, side)] as const;
  });
  const r = typeof radius === "number" ? () => radius : radius;
  const wide = o.wide ?? Math.PI * 2 * r(0, 0.5);
  sheet(b, m, cols, rows, (i, j) => {
    const [t, k] = [(i / cols) * Math.PI * 2, r(i / cols, j / rows)];
    return path[j]!.clone().addScaledVector(frame[j]![0], Math.cos(t) * k).addScaledVector(frame[j]![1], Math.sin(t) * k);
  }, (i, j) => (o.grain ? [long[j]!, (i / cols) * wide] : [(i / cols) * wide, long[j]!]), o.tone ?? 0.94 + 0.12 * b.rand());
}
/** A smooth line through points, for `tube`. */
export const bend = (points: readonly V[], n: number): THREE.Vector3[] => new THREE.CatmullRomCurve3(points.map(v), false, "centripetal").getPoints(n);
