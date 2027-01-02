/** Cloth that hangs from a ring: skirts, robes and loose shirt tails. Worked out for each frame from the legs alone. Pure. */
import * as THREE from "three";
import { bone, type Pose } from "./rig.ts";

export type Drape = {
  /** Length down from the ring, in metres, and how much wider the hem is than the hips. */
  long: number; flare: number;
  /** Deep folds round the hem, and how deep they are in metres. */
  pleats: number; depth: number;
  /** Room round the legs. */
  ease: number;
  rows: number;
  /** How quickly it goes back in under its widest place: metres for each metre down. */
  tuck?: number;
  /** Metres from the middle to the body under the cloth, at rest, for each row and direction. */
  room?: Float32Array;
  /** How thick the legs are with what is on them. */
  girth?: Girth; rest?: readonly THREE.Vector3[];
};
/** Metres from the bone to the outside of each leg, for places down the thigh and then the shin, and directions round it. */
export type Girth = Float32Array;
const PLACES = 8, ROUND = 12, LEG = (["R", "L"] as const).map(s => [[`upperleg01.${s}`, `lowerleg01.${s}`], [`lowerleg01.${s}`, `foot.${s}`]].map(([a, b]) => [bone(a!), bone(b!)] as const));
/** Across a bone: forwards and to the side, at rest. */
const acrossBone = (a: THREE.Vector3, b: THREE.Vector3) => { const down = b.clone().sub(a).normalize(), x = new THREE.Vector3(1, 0, 0).addScaledVector(down, -down.x).normalize(); return [x, new THREE.Vector3().crossVectors(down, x)] as const; };
export function girthOf(rest: readonly THREE.Vector3[], points: Float32Array, use: (i: number) => boolean): Girth {
  const out = new Float32Array(2 * 2 * PLACES * ROUND), p = new THREE.Vector3();
  for (let i = 0; i < points.length / 3; i++) {
    if (!use(i)) continue; p.fromArray(points, i * 3); const leg = p.z >= 0 ? 0 : 1;
    LEG[leg]!.forEach(([m, n], half) => {
      const a = rest[m]!, b = rest[n]!, line = b.clone().sub(a), long = line.length(), o = p.clone().sub(a), t = o.dot(line) / (long * long); if (t < 0 || t > 1) return;
      o.addScaledVector(line, -t); const [x, y] = acrossBone(a, b), u = Math.round(((Math.atan2(o.dot(y), o.dot(x)) / (2 * Math.PI) + 1) % 1) * ROUND) % ROUND, r = o.length(), at = Math.min(PLACES - 1, Math.floor(t * PLACES));
      for (const k of [u, (u + 1) % ROUND, (u + ROUND - 1) % ROUND]) { const c = ((leg * 2 + half) * PLACES + at) * ROUND + k; out[c] = Math.max(out[c]!, k === u ? r : r * 0.93); }
    });
  }
  return out;
}
/** For a pose: how deep a point is inside a leg, in metres; 0 and less is outside. */
function legsIn(pose: Pose, g: Girth, rest: readonly THREE.Vector3[]): (p: THREE.Vector3) => number {
  const parts = LEG.flatMap((leg, l) => leg.map(([m, n], half) => { const [x, y] = acrossBone(rest[m]!, rest[n]!), a = pose.at[m]!, line = pose.at[n]!.clone().sub(a); return { a, line, long2: line.lengthSq(), x: x.clone().applyQuaternion(pose.turn[m]!), y: y.clone().applyQuaternion(pose.turn[m]!), from: (l * 2 + half) * PLACES * ROUND }; })), o = new THREE.Vector3();
  const bent = LEG.map(([t, s]) => { const [a, b, c] = [pose.at[t![0]]!, pose.at[s![0]]!, pose.at[s![1]]!]; return smooth(0.3, 1, b.clone().sub(a).angleTo(c.clone().sub(b))); });
  return p => {
    let most = -1;
    for (const q of parts) {
      o.subVectors(p, q.a); const t = Math.max(0, Math.min(1, o.dot(q.line) / q.long2)); o.addScaledVector(q.line, -t); const d = o.length(); if (d > 0.3) continue;
      const u = ((Math.atan2(o.dot(q.y), o.dot(q.x)) / (2 * Math.PI) + 1) % 1) * ROUND, v = Math.max(0, Math.min(PLACES - 1, t * PLACES - 0.5)), [i, j] = [Math.floor(u), Math.floor(v)], at = (a: number, b: number) => g[q.from + Math.min(PLACES - 1, b) * ROUND + (a % ROUND)]!;
      const [fu, fv] = [u - i, v - j], r = (at(i, j) * (1 - fu) + at(i + 1, j) * fu) * (1 - fv) + (at(i, j + 1) * (1 - fu) + at(i + 1, j + 1) * fu) * fv;
      // A bent knee stands out further than a straight one.
      most = Math.max(most, r - d + 0.02 * smooth(0.72, 0.95, q.from / (PLACES * ROUND) % 2 ? 1 - t : t) * bent[q.from >= 2 * PLACES * ROUND ? 1 : 0]!);
    }
    return most;
  };
}
/** The same cloth on a grid of half as many points each way, for people in a large crowd. */
export function halved<T>(ring: readonly T[], d: Drape): { ring: T[]; drape: Drape } {
  const n = ring.length, m = n >> 1, rows = Math.max(4, d.rows >> 1), from = (i: number) => Math.round((i * n) / m) % n;
  const room = d.room && Float32Array.from({ length: m * (rows + 1) }, (_, k) => d.room![Math.round((Math.floor(k / m) * d.rows) / rows) * n + from(k % m)]!);
  return { ring: Array.from({ length: m }, (_, i) => ring[from(i)]!), drape: { ...d, rows, pleats: Math.min(d.pleats, Math.max(3, Math.floor(m / 5))), ...(room ? { room } : {}) } };
}
export type Hanging = { points: Float32Array; normals: Float32Array };

/** Half the width of a shoe, and room round it. */
const SHOE = 0.075;
const V = () => new THREE.Vector3();
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** `ring` starts in front and goes to the left. `sway` moves the hem, in metres. `floor` is the lowest the cloth goes. */
export function hang(ring: readonly THREE.Vector3[], ringOut: readonly THREE.Vector3[], pose: Pose, d: Drape, sway: readonly [number, number], floor: number, seen?: (r: number, i: number, centre: THREE.Vector3, dir: THREE.Vector3, down: THREE.Vector3) => void): Hanging {
  const n = ring.length, rows = d.rows, points = new Float32Array(n * (rows + 1) * 3);
  const middle = ring.reduce((m, p) => m.add(p), V()).multiplyScalar(1 / n);
  const joints = (["R", "L"] as const).map(s => [pose.at[bone(`upperleg01.${s}`)]!, pose.at[bone(`lowerleg01.${s}`)]!, pose.at[bone(`foot.${s}`)]!]);
  const hips = joints[0]![0]!.clone().add(joints[1]![0]!).multiplyScalar(0.5), drop = middle.distanceTo(hips);
  const legAt = (leg: THREE.Vector3[], s: number): THREE.Vector3 => {
    const [a, b, c] = leg as [THREE.Vector3, THREE.Vector3, THREE.Vector3], thigh = a.distanceTo(b), shin = b.distanceTo(c);
    // Rounded over the knee, as cloth is.
    const straight = (t: number) => (t < thigh ? a.clone().lerp(b, Math.max(0, t) / thigh) : b.clone().lerp(c, (t - thigh) / shin));
    return straight(s - 0.05).add(straight(s)).add(straight(s + 0.05)).multiplyScalar(1 / 3);
  };
  // Someone who sits has a seat under them: cloth rests on it as far as the knees, then falls.
  const level = joints.map(([h, k]) => 1 - Math.abs(h!.y - k!.y) / h!.distanceTo(k!)).reduce((a, b) => a + b, 0) / 2, sits = smooth(0.45, 0.8, level), knee = (joints[0]![1]!.x + joints[1]![1]!.x) / 2;
  const thick = d.girth ? Math.max(0.088, ...[0, 2].flatMap(l => [2, 3, 4, 5].map(k => d.girth![(l * PLACES + k) * ROUND + ROUND / 2]! + 0.006))) : 0.088;
  const seat = (x: number) => (sits > 0 ? hips.y - thick - (1 - sits) * 0.9 - 1.2 * Math.max(0, x - knee + 0.04) * 8 : -9);
  // Over someone who lies down it sinks onto the legs and between them, and spreads a little on the bed.
  const shins = joints.map(([, k, f]) => 1 - Math.abs(k!.y - f!.y) / k!.distanceTo(f!)).reduce((a, b) => a + b, 0) / 2;
  const lies = smooth(0.25, 0.55, shins) * smooth(0.7, 0.95, level) * smooth(0.6, 0.9, 1 - Math.abs(middle.y - hips.y) / drop);
  const side = joints[0]![0]!.clone().sub(joints[1]![0]!).normalize();
  // Shoes, heel to toe: the cloth goes round them.
  const shoes = (["R", "L"] as const).flatMap(s => { const ankle = pose.at[bone(`foot.${s}`)]!, along = pose.at[bone(`toe1-1.${s}`)]!.clone().sub(ankle); return [-0.45, -0.1, 0.3, 0.7, 1.05, 1.4].map(k => ankle.clone().addScaledVector(along, k)); });
  // How far out the row above was: cloth falls from the widest place and does not tuck back in.
  const above = new Float32Array(n), ways: THREE.Vector3[] = [];
  for (let r = 0; r <= rows; r++) {
    const s = (r / rows) * d.long, below = s - drop, share = r / rows;
    const legs = joints.map(j => legAt(j, below)), next = joints.map(j => legAt(j, below + 0.06)), before = joints.map(j => legAt(j, below - 0.06));
    const mean = legs[0]!.clone().add(legs[1]!).multiplyScalar(0.5);
    const centre = below < 0 ? middle.clone().lerp(hips, s / drop).add(mean).sub(hips) : mean;
    const down = below < 0.12 ? hips.clone().sub(middle).normalize().lerp(next[0]!.clone().add(next[1]!).sub(before[0]!).sub(before[1]!).normalize(), smooth(-0.1, 0.12, below)).normalize() : next[0]!.clone().add(next[1]!).sub(before[0]!).sub(before[1]!).normalize();
    const right = side.clone().addScaledVector(down, -side.dot(down)).normalize(), front = V().crossVectors(right, down);
    const leg = 0.085 - 0.03 * smooth(0.1, 0.75, below), grown = d.flare * share ** 1.15;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI, dir = front.clone().multiplyScalar(Math.cos(a)).addScaledVector(right, -Math.sin(a));
      // As far out as either leg, rounded where they meet.
      const [x, y] = legs.map(l => l.clone().sub(centre).dot(dir) + leg + d.ease) as [number, number];
      seen?.(r, i, centre, dir, down);
      const legsOut = Math.log(Math.exp(x * 40) + Math.exp(y * 40)) / 40, body = d.room && below < 0.12 ? d.room[r * n + i]! * (1 - smooth(0.02, 0.12, below)) : 0;
      const reach = body ? Math.log(Math.exp(legsOut * 60) + Math.exp(body * 60)) / 60 : legsOut;
      const wave = Math.cos(a * d.pleats + 1.3 * Math.sin(a * 2 + 0.7)) * 0.6 + Math.cos(a * (d.pleats * 1.7) + 2.1) * 0.4;
      const steady = Math.max(reach, above[i]! - (d.long / rows) * ((d.tuck ?? 0.12) + 3 * (1 - Math.max(0, -down.y)))), most = r && below > 0.2 && sits < 1 ? above[i]! + (d.long / rows) * (0.42 + 4 * sits + 3 * (1 - Math.max(0, -down.y))) : 9, held = Math.min(steady, most), out = held + grown + wave * d.depth * smooth(0.05, 0.9, share);
      above[i] = held;
      const p = centre.clone().addScaledVector(dir, out);
      // It leaves the ring in the ring's own direction, then falls.
      const near = ring[i]!.clone().addScaledVector(down, s).addScaledVector(ringOut[i]!, 0.1 * s);
      const w = smooth(0, Math.max(0.12, drop * 1.15), s);
      p.lerp(near, 1 - w);
      // A full belly starts right under the ring.
      if (body) { const short = body - 0.008 - p.clone().sub(centre).dot(dir); if (short > 0) p.addScaledVector(dir, short * smooth(0, 0.07, s)); }
      if (lies > 0) {
        const at = legs.map(l => l.clone().sub(centre).dot(right)), wide = Math.max(...at.map(Math.abs)) + leg + 0.03 + 0.3 * grown, u = -Math.sin(a) * wide, bed = Math.min(legs[0]!.y, legs[1]!.y) - leg;
        const belly = centre.y + 0.135 * (1 - smooth(0.1, 0.36, below)) - 1.6 * u * u, thigh = 0.035 * (1 - smooth(0.15, 0.45, below));
        const top = Math.max(belly, ...at.map((l, k) => legs[k]!.y + leg + thigh + 0.008 - 6 * (u - l) ** 2)), y = dir.y > 0 ? Math.max(bed + 0.006 * (1 + wave), top + 0.004 * wave) : bed;
        const flat = centre.clone().addScaledVector(right, u); flat.y = Math.max(y, floor); p.lerp(flat, lies * smooth(0.02, Math.max(0.14, drop * 1.3), s));
      }
      p.x += sway[0] * share * share; p.z += sway[1] * share * share;
      p.y = Math.max(p.y, floor + 0.004 * (1 + wave), seat(p.x) + 0.003 * (1 + wave));
      if (below > 0.4 && sits < 1 && lies < 1) {
        const away = V().set(dir.x, 0, dir.z).normalize(); let push = 0;
        for (const q of shoes.map(v => [v, v.dot(away)] as const).sort((v, w) => v[1] - w[1])) { const o = p.clone().addScaledVector(away, push).sub(q[0]), b = o.dot(away), in2 = SHOE * SHOE - o.lengthSq() + b * b; if (in2 > 0) push = Math.max(push, push - b + Math.sqrt(in2)); }
        p.addScaledVector(away, push * (1 - sits) * (1 - lies));
      }
      points.set([p.x, p.y, p.z], (r * n + i) * 3); ways.push(dir);
    }
  }
  if (d.girth && d.rest && lies < 0.5) {
    // Whatever a leg does, the cloth lies over it: out from the middle until it is clear, and the cloth beside it goes along.
    const deep = legsIn(pose, d.girth, d.rest), p = V(); let push = new Float32Array(n * (rows + 1));
    for (let k = n; k < push.length; k++) { let by = 0; for (let go = 0; go < 24; go++) { const more = deep(p.fromArray(points, k * 3).addScaledVector(ways[k]!, by)) + 0.006; if (more <= 0) break; by += more + 0.002; } push[k] = Math.min(by, 0.45); }
    for (let round = 0; round < 3; round++) { const was = push; push = new Float32Array(was); for (let r = 1; r <= rows; r++) for (let i = 0; i < n; i++) { const c = (a: number, b: number) => was[Math.min(rows, Math.max(0, a)) * n + ((b + n) % n)]!; push[r * n + i] = Math.max(was[r * n + i]!, (c(r - 1, i) + c(r + 1, i) + c(r, i - 1) + c(r, i + 1)) / 4); } }
    for (let k = n; k < push.length; k++) if (push[k]! > 0) { p.fromArray(points, k * 3).addScaledVector(ways[k]!, push[k]! * (1 - 2 * lies)); p.y = Math.max(p.y, floor + 0.004); p.toArray(points, k * 3); }
  }
  return seamed(points, gridNormals(points, n, rows, ringOut), n, rows);
}

/** The pattern of the cloth meets itself behind: one more column there. */
function seamed(p: Float32Array, q: Float32Array, n: number, rows: number): Hanging {
  const c = n + 1, points = new Float32Array(c * (rows + 1) * 3), normals = new Float32Array(points.length);
  for (let r = 0; r <= rows; r++) for (let i = 0; i < c; i++) { const from = (r * n + ((i + (n >> 1)) % n)) * 3, to = (r * c + i) * 3; for (let k = 0; k < 3; k++) { points[to + k] = p[from + k]!; normals[to + k] = q[from + k]!; } }
  return { points, normals };
}
/** `n` as in the ring; the cloth has one more column. */
export function hangTris(n: number, rows: number, parts?: readonly (readonly [number, number])[]): Uint32Array {
  const out: number[] = [], c = n + 1, there = (i: number) => !parts || parts.some(([m, half]) => { const d = Math.abs((((i + 0.5 + (n >> 1)) / n - m + 1.5) % 1) - 0.5); return d < half; });
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
    if (!there(i)) continue;
    const [a, b] = [r * c + i, r * c + i + 1]; out.push(a, a + c, b, b, a + c, b + c); }
  return new Uint32Array(out);
}
function gridNormals(p: Float32Array, n: number, rows: number, first: readonly THREE.Vector3[]): Float32Array {
  const out = new Float32Array(p.length), at = (r: number, i: number) => V().fromArray(p, (r * n + ((i + n) % n)) * 3);
  for (let r = 0; r <= rows; r++) for (let i = 0; i < n; i++) {
    const across = at(r, i + 1).sub(at(r, i - 1)), along = at(Math.min(rows, r + 1), i).sub(at(Math.max(0, r - 1), i));
    const q = V().crossVectors(along, across).normalize();
    if (r === 0) q.copy(first[i]!);
    out.set([q.x, q.y, q.z], (r * n + i) * 3);
  }
  return out;
}

/** Measures the body under a cloth at rest, so that a belly or hips never come through it. */
export function roomFor(ring: readonly { at: THREE.Vector3; out: THREE.Vector3 }[], d: Drape, rest: Pose, points: Float32Array, use: (i: number) => boolean, ease: number): Float32Array {
  const n = ring.length, out = new Float32Array(n * (d.rows + 1)), mine: THREE.Vector3[] = [];
  for (let i = 0; i < points.length / 3; i++) if (use(i)) mine.push(V().fromArray(points, i * 3));
  const o = V();
  hang(ring.map(p => p.at), ring.map(p => p.out), rest, d, [0, 0], -1, (r, i, centre, dir, down) => {
    let far = 0;
    for (const p of mine) { o.subVectors(p, centre); if (Math.abs(o.dot(down)) < 0.03) far = Math.max(far, o.dot(dir)); }
    out[r * n + i] = far ? far + ease : 0;
  });
  return out;
}

export type Sleeve = {
  side: 0 | 1;
  /** Metres along the arm where it starts and ends, and how wide it is there. */
  from: number; to: number; narrow: number; wide: number;
  /** How far the lower edge falls under a level arm. */
  drop: number; rows: number; round: number;
};
/** A wide sleeve: it lies on the arm, and the rest of it falls by its own weight, whatever the arm does. */
export function bag(pose: Pose, d: Sleeve, sway: readonly [number, number]): Hanging {
  const side = d.side ? "L" : "R", [a, b, c] = ["upperarm01", "lowerarm01", "wrist"].map(n => pose.at[bone(`${n}.${side}`)]!) as [THREE.Vector3, THREE.Vector3, THREE.Vector3], hand = pose.at[bone(`finger3-1.${side}`)]!;
  const upper = a.distanceTo(b), lower = b.distanceTo(c), n = d.round, points = new Float32Array((n + 1) * (d.rows + 1) * 3), normals = new Float32Array(points.length);
  const plain = (s: number) => (s < upper ? a.clone().lerp(b, s / upper) : s < upper + lower ? b.clone().lerp(c, (s - upper) / lower) : c.clone().addScaledVector(hand.clone().sub(c).normalize(), s - upper - lower));
  const at = (s: number) => plain(s - 0.035).add(plain(s)).add(plain(s + 0.035)).multiplyScalar(1 / 3);
  // With the arm straight down the cloth falls back against it.
  const spine = pose.at[bone("spine02")]!, back = spine.clone().sub(a); back.y = 0; back.normalize().multiplyScalar(-0.35).add(V().set(-0.55, 0, 0).applyQuaternion(pose.turn[bone("spine02")]!));
  const centre = V(), along = V(), fall = V(), out = V(), x = V();
  for (let r = 0; r <= d.rows; r++) {
    const t = r / d.rows, s = d.from + (d.to - d.from) * t; centre.copy(at(s)); along.copy(at(s + 0.02)).sub(at(s - 0.02)).normalize();
    fall.set(0, -1, 0).addScaledVector(along, along.y); const level = fall.length(); fall.addScaledVector(back, (1 - level) * 0.8); fall.addScaledVector(along, -fall.dot(along)).normalize(); x.crossVectors(along, fall).normalize();
    const wide = d.narrow + (d.wide - d.narrow) * t, drop = d.drop * smooth(0, 0.85, t) * (0.28 + 0.72 * level);
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * 2 * Math.PI, low = Math.max(0, -Math.cos(u)), fold = 0.006 * Math.sin(u * 5 + t * 4) * smooth(0.2, 1, t) + 0.01 * low * t * Math.sin(t * 9 + u * 3);
      const flat = 1 - 0.55 * low * Math.min(1, drop / 0.12);
      out.copy(x).multiplyScalar(Math.sin(u) * (wide * flat + fold)).addScaledVector(fall, -Math.cos(u) * (wide + fold) + drop * low ** 0.8).add(centre);
      out.x += sway[0] * 0.5 * low * t; out.z += sway[1] * 0.5 * low * t; out.toArray(points, (r * (n + 1) + i) * 3);
    }
  }
  const p = (r: number, i: number) => V().fromArray(points, (Math.max(0, Math.min(d.rows, r)) * (n + 1) + ((i + n) % n)) * 3);
  for (let r = 0; r <= d.rows; r++) for (let i = 0; i <= n; i++) V().crossVectors(p(r + 1, i).sub(p(r - 1, i)), p(r, i + 1).sub(p(r, i - 1))).normalize().toArray(normals, (r * (n + 1) + i) * 3);
  return { points, normals };
}
export function bagTris(d: Sleeve): Uint32Array { const out: number[] = [], c = d.round + 1; for (let r = 0; r < d.rows; r++) for (let i = 0; i < d.round; i++) { const [a, b] = [r * c + i, r * c + i + 1]; out.push(a, a + c, b, b, a + c, b + c); } return new Uint32Array(out); }
