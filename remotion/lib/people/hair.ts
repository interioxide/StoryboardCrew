/** Hair as locks laid along the head, and short hairs that move with the face. Pure and the same on every run. */
import * as THREE from "three";
import { shapeBody } from "./figure.ts";
import { at, grow, shapeOf, type Garment, type Shape } from "./fit.ts";
import type { PeopleModel } from "./model.ts";
import { bone, rigOf } from "./rig.ts";

export type Locks = { points: Float32Array; normals: Float32Array; tris: Uint32Array; lock: Float32Array; tone: Float32Array;
  /** How much each point rests on the chest and not on the head. */
  chest?: Float32Array;
  /** 0 lies on the head to 1 hangs free and swings. */
  loose?: Float32Array };
export type HairKind = "short" | "long" | "topknot" | "braid" | "curly" | "bob" | "slick" | "bald" | "tonsure" | "ponytail" | "wavy" | "spiky" | "bun" | "pigtails" | "long-layered" | "half-up" | "pixie" | "side-braid" | "pompadour" | "side-part" | "buzz" | "afro" | "side-swept" | "curtains" | "loose-bun";

/** Even, repeatable numbers from 0 to 1. */
export const chance = (n: number, k = 0): number => { const x = Math.sin(n * 127.1 + k * 311.7 + 74.7) * 43758.5453; return x - Math.floor(x); };
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export type Skull = { middle: THREE.Vector3; eye: THREE.Vector3; radius: (dir: THREE.Vector3) => number };
/** The head as distances from its middle, for laying things on it. */
export function skullOf(s: Shape): Skull {
  const eye = s.rig.eyes[0]!.middle.clone().add(s.rig.eyes[1]!.middle).multiplyScalar(0.5), middle = V(eye.x - 0.085, eye.y + 0.025, 0), h = bone("head");
  const A = 48, E = 24, far = new Float32Array(A * (E + 1));
  const cell = (d: THREE.Vector3): [number, number] => [((Math.atan2(d.z, d.x) / (2 * Math.PI) + 1) % 1) * A, ((Math.asin(Math.max(-1, Math.min(1, d.y))) / Math.PI) + 0.5) * E];
  for (let i = 0; i < s.count; i++) {
    let w = 0; for (let k = 0; k < 4; k++) if (s.model.boneIndex[i * 4 + k] === h) w += s.model.boneWeight[i * 4 + k]!;
    const p = at(s, i);
    // Ears would push hair out.
    if (w < 0.5 || p.ear) continue;
    const d = V(p.x, p.y, p.z).sub(middle), r = d.length(), [a, e] = cell(d.normalize());
    for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) { const k = Math.min(E, Math.floor(e) + y) * A + ((Math.floor(a) + x) % A); far[k] = Math.max(far[k]!, r); }
  }
  for (let round = 0; round < 40; round++) for (let e = 0; e <= E; e++) for (let a = 0; a < A; a++) if (!far[e * A + a]) { const near = [[1, 0], [A - 1, 0], [0, 1], [0, -1]].map(([x, y]) => far[Math.max(0, Math.min(E, e + y!)) * A + ((a + x!) % A)]!).filter(Boolean); if (near.length) far[e * A + a] = near.reduce((x, y) => x + y, 0) / near.length; }
  return {
    middle, eye,
    radius: d => { const [a, e] = cell(d), [i, j] = [Math.floor(a), Math.floor(e)], [u, v] = [a - i, e - j], g = (x: number, y: number) => far[Math.min(E, y) * A + (x % A)]!; return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; },
  };
}

/** Height of the hairline above the eyes, going from the forehead (0) round to the nape (180). */
const LINE: [number, number][] = [[0, 0.064], [28, 0.062], [46, 0.053], [58, 0.034], [70, -0.006], [79, -0.022], [87, 0.014], [95, 0.022], [104, -0.008], [113, -0.046], [135, -0.073], [180, -0.08]];
export function hairline(turn: number): number {
  const t = Math.abs(turn);
  for (let k = 1; k < LINE.length; k++) if (t <= LINE[k]![0]) { const [a, b] = [LINE[k - 1]!, LINE[k]!]; return a[1] + (b[1] - a[1]) * smooth(a[0], b[0], t); }
  return LINE.at(-1)![1];
}
const turnOf = (k: Skull, x: number, z: number) => (Math.atan2(z, x - k.middle.x + 0.012) * 180) / Math.PI;
/** The part of the head that hair covers, just off the skin. */
export function scalp(s: Shape, k: Skull, kind: HairKind = "short"): Garment {
  const cap = grow(s, { inside: p => (p.y < k.eye.y - 0.12 ? -1 : p.ear ? -0.012 : Math.min(p.y - k.eye.y - hairline(turnOf(k, p.x, p.z)) + 0.002, kind === "tonsure" ? k.middle.y + 0.056 - p.y : 1)), ease: p => 0.0012 + (kind === "buzz" ? 0.0012 : kind === "slick" ? 0.0028 : 0.0032 + 0.0032 * smooth(64, 84, Math.abs(turnOf(k, p.x, p.z)))) * smooth(0, 0.03, p.y - k.eye.y - hairline(turnOf(k, p.x, p.z))), smooth: 3, gap: 0.0005 });
  // Nowhere under the skin: `grow` starts from a body without small forms, which is a little narrower at the sides.
  const q = cap.points, d = V();
  for (let v = 0; v < q.length; v += 3) { d.fromArray(q, v).sub(k.middle); const far = d.length(), n = d.divideScalar(far), least = k.radius(n) + (kind === "buzz" || kind === "slick" ? 0.0008 : 0.0016); if (far < least) n.multiplyScalar(least).add(k.middle).toArray(q, v); }
  return cap;
}

class Weaver {
  p: number[] = []; n: number[] = []; t: number[] = []; l: number[] = []; tone: number[] = []; free: number[] = [];
  /** A flat lock along `path`, facing `out`, `width` wide at each step. */
  card(path: THREE.Vector3[], out: THREE.Vector3[], width: (v: number) => number, tone: number, tilt = 0, free = 0) {
    const first = this.p.length / 3, last = path.length - 1;
    path.forEach((q, i) => {
      const along = path[Math.min(last, i + 1)]!.clone().sub(path[Math.max(0, i - 1)]!).normalize(), side = V().crossVectors(along, out[i]!).normalize(), v = i / last, w = width(v) / 2;
      for (const s of [-1, 0, 1]) { const o = q.clone().addScaledVector(side, s * w).addScaledVector(out[i]!, (s ? 0 : 0.16 * w) + s * tilt * w), n = out[i]!.clone().addScaledVector(side, s * 0.55).normalize(); this.p.push(o.x, o.y, o.z); this.n.push(n.x, n.y, n.z); this.l.push((s + 1) / 2, v); this.tone.push(tone); this.free.push(free * Math.min(1, Math.max(0, path[0]!.y - q.y - 0.05) / 0.4)); }
      if (i) for (const c of [0, 1]) { const b = first + i * 3 + c, a = b - 3; this.t.push(a, a + 1, b, b, a + 1, b + 1); }
    });
  }
  /** `rests` says from a height how much a point lies on the shoulders; a loose tail mostly goes with the head. */
  done(rests?: (y: number) => number, loose = false): Locks {
    return { points: new Float32Array(this.p), normals: new Float32Array(this.n), tris: new Uint32Array(this.t), lock: new Float32Array(this.l), tone: new Float32Array(this.tone), loose: new Float32Array(this.free), ...(rests ? { chest: Float32Array.from({ length: this.p.length / 3 }, (_, i) => rests(this.p[i * 3 + 1]!) * (loose ? 0.7 : 1)) } : {}) };
  }
}

/** Places on the scalp, evenly spread, with how far each is inside the hairline. */
function roots(k: Skull, many: number): { d: THREE.Vector3; in: number; id: number }[] {
  const out: { d: THREE.Vector3; in: number; id: number }[] = [];
  for (let i = 0; i < many; i++) {
    const y = 1 - (2 * (i + 0.5)) / many, a = i * 2.39996 + chance(i) * 0.3, r = Math.sqrt(1 - y * y), d = V(Math.cos(a) * r, y, Math.sin(a) * r), p = d.clone().multiplyScalar(k.radius(d)).add(k.middle);
    const inside = p.y - k.eye.y - hairline(turnOf(k, p.x, p.z)) + (chance(i, 31) - 0.5) * 0.006;
    if (inside > 0.001) out.push({ d, in: inside, id: i });
  }
  return out;
}

const slerp = (a: THREE.Vector3, b: THREE.Vector3, t: number) => { const q = new THREE.Quaternion().setFromUnitVectors(a, b); return a.clone().applyQuaternion(new THREE.Quaternion().slerp(q, t)); };
/** The part of a direction that lies along the head. */
const along = (v: THREE.Vector3, d: THREE.Vector3) => v.clone().addScaledVector(d, -v.dot(d)).normalize();
const FACE = 60;
/** Raises a direction to the hairline, so that hair goes round the face and not across it. */
function offFace(k: Skull, d: THREE.Vector3): THREE.Vector3 {
  const o = d.clone();
  for (let n = 0; n < 8; n++) { const r = k.radius(o), turn = turnOf(k, k.middle.x + o.x * r, o.z * r); if (Math.abs(turn) > 96) break; const under = k.eye.y + hairline(turn) + 0.003 - (o.y * r + k.middle.y); if (under <= 0.0005) break; o.y += under / 0.1; o.normalize(); }
  return o;
}

/** The neck, shoulders and chest as distances from an upright line, for hair to lie on. */
function trunkOf(s: Shape): (p: THREE.Vector3) => number {
  const neck = s.rig.head[bone("neck01")]!, A = 36, H = 26, low = neck.y - 0.45, far = new Float32Array(A * H);
  for (let i = 0; i < s.count; i++) { const p = at(s, i); if (s.arm[i]! > 0.6 || p.y < low || p.y > neck.y + 0.12) continue; const a = Math.floor(((Math.atan2(p.z, p.x - neck.x) / (2 * Math.PI) + 1) % 1) * A) % A, h = Math.min(H - 1, Math.floor(((p.y - low) / 0.57) * H)); far[h * A + a] = Math.max(far[h * A + a]!, Math.hypot(p.x - neck.x, p.z)); }
  for (let round = 0; round < 3; round++) for (let h = 0; h < H; h++) for (let a = 0; a < A; a++) { const near = [[1, 0], [A - 1, 0], [0, 1], [0, -1]].map(([x, y]) => far[Math.max(0, Math.min(H - 1, h + y!)) * A + ((a + x!) % A)]!); if (!far[h * A + a]) far[h * A + a] = Math.max(...near); }
  return p => { if (p.y > neck.y + 0.12) return 0; const a = Math.floor(((Math.atan2(p.z, p.x - neck.x) / (2 * Math.PI) + 1) % 1) * A) % A, h = Math.max(0, Math.min(H - 1, Math.floor(((p.y - low) / 0.57) * H))); return far[h * A + a]!; };
}

/** How each style behaves. Lengths are in metres; `length` in a script multiplies them. */
type Style =
  | { way: "lies"; long: number; lift: number; flow: (d: THREE.Vector3) => THREE.Vector3; top?: number; count?: number; wide?: number }
  | { way: "stands"; long: number; curl: number; out: number; count: number; wide: number }
  | { way: "falls"; long: number; part: number; wave: number; vary: number; lift: number }
  | { way: "gathers"; knots: { at: [number, number, number]; end: "bun" | "knot" | "tail" | "braid"; long: number }[]; puff: number; below?: number; /** Soft, curly hair: it waves on the way, and short curls come loose round the face and the neck. */ curls?: number };
const F = (x: number, y: number, z: number) => () => V(x, y, z);
const fromPart = (part: number, back: number) => (d: THREE.Vector3) => V(-back, 0, Math.sign(d.z - part) || 1);
const STYLES: Record<Exclude<HairKind, "bald" | "short">, Style> = {
  buzz: { way: "lies", long: 0.012, lift: 0.0012, flow: d => V(-0.6, 0.1, d.z), count: 4200, wide: 0.006 },
  tonsure: { way: "lies", long: 0.024, lift: 0.005, flow: F(-0.1, -1, 0), top: 0.5, count: 3400 },
  slick: { way: "lies", long: 0.075, lift: 0.0025, flow: d => V(-1, 0.1 - 0.35 * smooth(0.3, -0.1, d.y), d.z * 0.3), count: 2900, wide: 0.012 },
  pompadour: { way: "lies", long: 0.085, lift: 0.034, flow: d => V(-1, 0.2, d.z * 0.35), count: 2600, wide: 0.012 },
  "side-part": { way: "lies", long: 0.07, lift: 0.011, flow: fromPart(-0.38, 0.35), count: 2800 },
  "side-swept": { way: "lies", long: 0.085, lift: 0.017, flow: d => V(d.x > 0.3 ? 0.35 : -0.5, 0, d.y > 0.25 ? 1 : d.z), count: 2800 },
  pixie: { way: "lies", long: 0.056, lift: 0.009, flow: d => V(d.x > 0 ? 0.75 : -0.4, -0.35, d.y > 0.4 ? 0.75 : d.z), count: 3000 },
  spiky: { way: "stands", long: 0.05, curl: 0, out: 0.85, count: 1500, wide: 0.013 },
  curly: { way: "stands", long: 0.05, curl: 0.0075, out: 0.55, count: 2900, wide: 0.005 },
  afro: { way: "stands", long: 0.074, curl: 0.006, out: 1, count: 5200, wide: 0.007 },
  curtains: { way: "falls", long: 0.17, part: 0, wave: 0.003, vary: 0.25, lift: 0.014 },
  bob: { way: "falls", long: 0.25, part: -0.2, wave: 0, vary: 0.05, lift: 0.014 },
  long: { way: "falls", long: 0.5, part: 0.05, wave: 0.002, vary: 0.1, lift: 0.011 },
  wavy: { way: "falls", long: 0.46, part: -0.25, wave: 0.02, vary: 0.15, lift: 0.016 },
  "long-layered": { way: "falls", long: 0.52, part: 0.2, wave: 0.006, vary: 0.45, lift: 0.015 },
  bun: { way: "gathers", knots: [{ at: [-0.72, 0.62, 0], end: "bun", long: 0 }], puff: 0.024 },
  "loose-bun": { way: "gathers", knots: [{ at: [-0.62, 0.74, 0], end: "bun", long: 0 }], puff: 0.021, curls: 1 },
  topknot: { way: "gathers", knots: [{ at: [-0.18, 0.98, 0], end: "knot", long: 0 }], puff: 0.006 },
  ponytail: { way: "gathers", knots: [{ at: [-0.86, 0.45, 0], end: "tail", long: 0.34 }], puff: 0.01 },
  pigtails: { way: "gathers", knots: [{ at: [-0.42, 0.1, 0.9], end: "tail", long: 0.24 }, { at: [-0.42, 0.1, -0.9], end: "tail", long: 0.24 }], puff: 0.008 },
  braid: { way: "gathers", knots: [{ at: [-0.95, -0.1, 0], end: "braid", long: 0.42 }], puff: 0.012 },
  "side-braid": { way: "gathers", knots: [{ at: [-0.55, -0.42, 0.72], end: "braid", long: 0.36 }], puff: 0.016 },
  "half-up": { way: "gathers", knots: [{ at: [-0.92, 0.38, 0], end: "tail", long: 0.3 }], puff: 0.014, below: 0.42 },
};
export const HAIR_KINDS: readonly HairKind[] = ["bald", "short", ...(Object.keys(STYLES) as HairKind[])];

export type HairCut = { kind: HairKind; length?: number | undefined; /** Something closed is worn on the head: hair lies flat under it. */ covered?: boolean | undefined };

export function locksOf(cut: HairCut, k: Skull, s: Shape): Locks {
  const w = new Weaver(), kind = cut.kind, scale = cut.length ?? 1, brow = k.eye.y + 0.05;
  const flat = (y: number) => (cut.covered ? 1 - 0.85 * smooth(brow - 0.02, brow + 0.015, y) : 1);
  const lay = (d: THREE.Vector3, lift: number) => { const n = d.clone().normalize(), r = k.radius(n); return n.multiplyScalar(r + lift * flat(n.y * r + k.middle.y)).add(k.middle); };
  if (kind === "bald") return w.done();
  const style: Style = kind === "short" ? { way: "lies", long: 0, lift: 0, flow: F(0, 0, 0) } : STYLES[kind];
  const chin = k.eye.y - 0.11, neck = s.rig.head[bone("neck01")]!, trunk = trunkOf(s);

  /** A lock that leaves the head and hangs, clear of the face, the neck and the shoulders. */
  const falling = (from: THREE.Vector3, start: THREE.Vector3, long: number, lift: number, wave: number, id: number, steps: number): [THREE.Vector3[], THREE.Vector3[]] => {
    const path = [from.clone()], out: THREE.Vector3[] = [], p = from.clone(), v = start.clone(), step = long / steps, beat = 26 + 8 * chance(id, 51), phase = chance(Math.floor(id / 7), 52) * 6.28;
    const outOf = (q: THREE.Vector3) => { const n = q.clone().sub(k.middle); n.y *= smooth(chin - 0.1, k.eye.y + 0.02, q.y); if (q.y < chin) n.x = q.x - neck.x; return n.normalize(); };
    out.push(outOf(p));
    for (let i = 1; i <= steps; i++) {
      // From the forehead it first goes round to the temple, along the hairline.
      const was = turnOf(k, p.x, p.z), side0 = p.z < 0 ? -1 : 1, front = Math.abs(was) < FACE + 10 && p.y > k.eye.y - 0.03;
      if (front) { const a = Math.atan2(p.z, p.x - k.middle.x), aim = V(-Math.sin(a) * side0, 0, Math.cos(a) * side0).addScaledVector(V(-1, 0, 0), 0.25); v.lerp(aim, 0.75).normalize(); v.y -= 6 * step; } else v.y -= 34 * step;
      v.normalize(); p.addScaledVector(v, step);
      if (front) { const least = k.eye.y + hairline(turnOf(k, p.x, p.z)) + 0.004; if (p.y < least && Math.abs(turnOf(k, p.x, p.z)) < FACE + 6) { p.y = least; v.y = Math.max(v.y, -0.2); } }
      const d = p.clone().sub(k.middle), r = d.length(), n = d.clone().divideScalar(r), turn = turnOf(k, p.x, p.z), side = p.z < 0 ? -1 : 1;
      // Off the face: beside it, never across it.
      if (Math.abs(turn) < FACE + 6 && p.y < k.eye.y + 0.05 && p.y > chin - 0.05) { const a = ((FACE + 6) * side * Math.PI) / 180, far = Math.hypot(p.x - k.middle.x, p.z); p.x = k.middle.x + Math.cos(a) * far; p.z = Math.sin(a) * far; }
      const ear = 0.017 * smooth(0.055, 0.03, Math.abs(p.y - k.eye.y + 0.02)) * smooth(26, 12, Math.abs(Math.abs(turn) - 92));
      if (p.y > chin - 0.02) { const least = (k.radius(n) + lift * flat(p.y) + ear), most = least + 0.004;
        // Down to where the head is widest, hair lies on it.
        if (n.y < -0.02) {
          // From there it falls straight.
          const across = Math.hypot(d.x, d.z), widest = k.radius(V(d.x / across, 0, d.z / across)) + lift * flat(p.y) + 0.004; if (across > widest) { p.x = k.middle.x + (d.x / across) * widest; p.z = (d.z / across) * widest; } v.x *= 0.45; v.z *= 0.45; v.normalize(); } else if (r > most) { p.copy(k.middle).addScaledVector(n, most); v.addScaledVector(n, -v.dot(n) * 0.9).normalize(); }
        if (r < least) { p.copy(k.middle).addScaledVector(n, least); v.addScaledVector(n, -v.dot(n) * 0.9).normalize(); } }
      // Over the shoulders it goes to the front or the back, and rests on what is there.
      if (p.y < chin + 0.03) {
        const cx = p.x - neck.x, far = Math.hypot(cx, p.z), a = Math.atan2(p.z, cx), ahead = Math.abs(turnOf(k, from.x, from.z)) < 84 && chance(id, 53) < 0.55, aim = ahead ? (0.38 + 0.75 * chance(id, 54)) * side : Math.max(1.95, Math.abs(a)) * side, to = a + (aim - a) * Math.min(1, step * 13);
        p.x = neck.x + Math.cos(to) * far; p.z = Math.sin(to) * far;
        const body = p.y < neck.y + 0.1 ? trunk(p) : 0, room = Math.min(body, far + step * 0.55) + (body ? 0.02 + lift * 0.8 : 0);
        if (body && far < room) { p.x = neck.x + Math.cos(to) * room; p.z = Math.sin(to) * room; }
      }
      const o = outOf(p), across = V().crossVectors(v, o).normalize(), s1 = i * step;
      path.push(p.clone().addScaledVector(across, wave * Math.sin(s1 * beat + phase) * smooth(0, 0.12, s1)).addScaledVector(o, wave * 0.5 * Math.cos(s1 * beat + phase) * smooth(0, 0.12, s1))); out.push(o);
    }
    return [path, out];
  };
  /** Three strands over and under each other along a line. */
  const braided = (line: THREE.Vector3[], out: THREE.Vector3[], fat: number, seed: number) => {
    const last = line.length - 1;
    for (let strand = 0; strand < 3; strand++) for (let c = 0; c < 16; c++) {
      const b = (c / 16) * 6.283, path: THREE.Vector3[] = [], o: THREE.Vector3[] = [];
      line.forEach((q, i) => {
        const t = i / last, thin = fat * (1 - 0.45 * t), go = line[Math.min(last, i + 1)]!.clone().sub(line[Math.max(0, i - 1)]!).normalize(), n = along(out[i]!, go), side = V().crossVectors(go, n), a = (t * last) / 3.4 + (strand * 2 * Math.PI) / 3;
        const mid = q.clone().addScaledVector(side, Math.sin(a) * thin * 1.05).addScaledVector(n, Math.sin(2 * a) * thin * 0.55 + thin * 0.8), round = n.clone().multiplyScalar(Math.sin(b)).addScaledVector(side, Math.cos(b));
        path.push(mid.addScaledVector(round, thin * 0.78)); o.push(round);
      });
      w.card(path, o, () => fat * 0.45, chance(seed + c, 61) + 2, 0, 0.8);
    }
    // A tie, then a loose end.
    const end = line[last]!, go = end.clone().sub(line[last - 1]!).normalize();
    for (let c = 0; c < 26; c++) { const a = chance(seed + c, 62) * 6.283, side = along(V(Math.cos(a), 0, Math.sin(a)), go), path = [0, 1, 2, 3].map(i => end.clone().addScaledVector(out[last]!, fat * 0.5).addScaledVector(go, i * 0.014).addScaledVector(side, fat * (0.3 + 0.25 * Math.sin(i)))); w.card(path, path.map(() => side), v => 0.01 * (1 - 0.6 * v), chance(seed + c, 63)); }
  };
  const tied = (base: THREE.Vector3, axis: THREE.Vector3, big: number, fat: number, many: number, seed: number) => {
    const side = Math.abs(axis.y) > 0.9 ? V(1, 0, 0) : along(V(0, 0, 1), axis), up = V().crossVectors(axis, side).normalize();
    for (let c = 0; c < many; c++) {
      const ring = c % 3, r = big * [1, 0.62, 0.24][ring]!, f = fat * [1, 0.9, 0.76][ring]!, a0 = chance(seed + c, 6) * 6.283, turn = 1.5 + chance(seed + c, 7), b0 = chance(seed + c, 8) * 6.283, path: THREE.Vector3[] = [], out: THREE.Vector3[] = [];
      for (let i = 0; i <= 8; i++) { const a = a0 + (turn * i) / 8, b = b0 + (i / 8) * 1.1, dir = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)), o = dir.clone().multiplyScalar(Math.cos(b)).addScaledVector(axis, Math.sin(b)); path.push(base.clone().addScaledVector(dir, r).addScaledVector(axis, ring * 0.2 * big).addScaledVector(o, f)); out.push(o); }
      w.card(path, out, () => fat * 0.8, chance(seed + c, 9) + 2);
    }
  };
  const row = (from: number, to: number, many: number) => Array.from({ length: many }, (_, i) => {
    const turn = from + ((i + chance(i, 41)) / many) * (to - from), a = (turn * Math.PI) / 180, high = k.eye.y + hairline(turn) + 0.001 + 0.003 * chance(i, 42);
    let d = V(Math.cos(a), 0.4, Math.sin(a)).normalize(); for (let n = 0; n < 12; n++) { const y = d.y * k.radius(d) + k.middle.y; d = V(d.x, d.y + (high - y) / 0.1, d.z).normalize(); }
    return { d, in: 0.002, id: 5000 + i };
  });

  if (style.way === "gathers") {
    const N = 9, knots = style.knots.map(n => ({ ...n, dir: V(...n.at).normalize() }));
    // Under a hat, hair is tied low at the back.
    if (cut.covered) for (const n of knots) if (n.dir.y > 0.05) n.dir = V(n.dir.x < -0.2 ? n.dir.x : -0.9, -0.2, n.dir.z).normalize();
    const all = [...roots(k, style.curls ? 3800 : 2200), ...row(-74, 74, style.curls ? 340 : 230)];
    for (const r of all) {
      const loose = style.below !== undefined && r.d.y < style.below - 0.35 * Math.max(0, -r.d.x) && r.d.x < 0.55;
      if (loose) { const flow = along(V(-0.5, -0.8, Math.sign(r.d.z) * 0.4), r.d), [path, out] = falling(lay(r.d, 0.004), flow, 0.42 * scale * (0.85 + 0.2 * chance(r.id, 1)), 0.01, 0.004, r.id, 13); w.card(path, out, v => 0.016 * (0.3 + 0.7 * smooth(0, 0.1, v)) * (1 - 0.4 * v), chance(r.id, 4), 0, 0.7); continue; }
      const knot = knots.reduce((a, b) => (Math.sign(b.dir.z || r.d.z) === Math.sign(r.d.z) && b.dir.z ? b : a)).dir, far = r.d.angleTo(knot); if (far < 0.24) continue;
      const jitter = V(0, (chance(r.id, 1) - 0.5) * 0.3, (chance(r.id, 2) - 0.5) * 0.3), end = knot.clone().add(jitter).normalize(), rise = 0.003 + 0.007 * chance(r.id, 3), puff = style.puff * smooth(0.0, 0.06, k.middle.y + r.d.y * 0.11 - k.eye.y);
      const soft = style.curls ?? 0, beat = chance(Math.floor(r.id / 5), 71) * 6.28, reach = Math.min(1, 1.15 / far + 0.25), path: THREE.Vector3[] = [], out: THREE.Vector3[] = [];
      for (let i = 0; i <= N; i++) { const t = (i / N) * reach, d = offFace(k, slerp(r.d, end, t)); if (soft) d.applyAxisAngle(end, 0.05 * soft * Math.sin(t * 9 + beat) * smooth(0, 0.2, t)).normalize(); path.push(lay(d, rise * smooth(0, 0.12, t + r.in * 2) * (1 + soft * 0.5) + puff * (soft ? 0.82 + 0.36 * chance(Math.floor(r.id / 3), 72) : 1) * Math.sin(Math.PI * Math.min(1, t * 1.05)) + 0.0005)); out.push(d); }
      w.card(path, out, v => (soft ? 0.0105 : 0.017) * (0.12 + 0.88 * smooth(0, 0.22, v)) * (1 - 0.3 * v), chance(r.id, 4), (chance(r.id, 5) - 0.5) * (soft ? 0.8 : 0.3));
    }
    if (style.curls && !cut.covered) for (const r of [...roots(k, 9000), ...row(-116, 116, 700)]) {
      // Most beside the temples, over the ears and at the nape; a few all over.
      const turn = Math.abs(turnOf(k, k.middle.x + r.d.x * k.radius(r.d), r.d.z)), edge = smooth(0.05, 0.0, r.in), beside = smooth(50, 68, turn), share = smooth(0.05, 0.008, r.in) * beside; if (chance(r.id, 73) > share * style.curls) continue;
      const id = r.id + 9000, free = beside * edge, long = (0.02 + 0.022 * free) * (0.6 + 0.8 * chance(id, 1)) * scale, from = lay(r.d, 0.002 + style.puff * 0.9 * smooth(0, 0.05, r.in)), go = r.d.clone().multiplyScalar(0.75).add(V(-0.5, 0.25 - 0.4 * chance(id, 9), (chance(id, 2) - 0.5) * 0.7)).normalize();
      const side = V().crossVectors(go, V(chance(id, 3) - 0.5, 1, chance(id, 4) - 0.5)).normalize(), up = V().crossVectors(side, go), wide = 0.003 + 0.004 * chance(id, 5), winds = 1.4 + 1.3 * chance(id, 6), start = chance(id, 7) * 6.28, path: THREE.Vector3[] = [], out: THREE.Vector3[] = [], M = 16;
      for (let i = 0; i <= M; i++) { const t = i / M, a = start + winds * 6.28 * t, grow = smooth(0, 0.3, t) * wide, swing = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)); path.push(from.clone().addScaledVector(go, long * t).addScaledVector(swing, grow).add(V(0, -long * 0.25 * t * t, 0))); out.push(swing.multiplyScalar(0.5).add(r.d).normalize()); }
      w.card(path, out, v => 0.0023 * (1 - 0.5 * v), chance(id, 8), 0, 0.25);
    }
    knots.forEach((n, which) => {
      const seed = which * 400, long = n.long * scale;
      if (n.end === "bun" || n.end === "knot") { if (n.end === "bun") tied(lay(n.dir, style.curls ? 0.04 : 0.03), n.dir, 0.034 * Math.sqrt(scale), 0.0185, 150, seed); else tied(lay(n.dir, 0.02), n.dir, 0.017 * Math.sqrt(scale), 0.014, 110, seed); return; }
      const base = lay(n.dir, 0.016); tied(base, n.dir, 0.011, 0.0095, 60, seed + 200);
      if (n.end === "braid") { const [line, out] = falling(base, n.dir.clone().add(V(0, -0.8, 0)).normalize(), long, 0.012, 0, seed, 26); braided(line, out, 0.0155, seed); return; }
      for (let c = 0; c < 230; c++) {
        const a = chance(seed + c, 71) * 6.283, off = Math.sqrt(chance(seed + c, 72)), side = along(V(Math.cos(a), Math.sin(a), Math.sin(a * 2)), n.dir);
        const [path, out] = falling(base.clone().addScaledVector(side, 0.011 * off), n.dir.clone().multiplyScalar(1.3).addScaledVector(side, 0.35 * off).add(V(0, 0.25, 0)).normalize(), long * (0.8 + 0.25 * chance(seed + c, 73)), 0.012 + 0.014 * off, 0.004, seed + c, 13);
        w.card(path, path.map((_, i) => (i > 1 ? out[i]!.clone().multiplyScalar(0.5).add(side).normalize() : side)), v => 0.014 * (0.5 + 0.5 * smooth(0, 0.2, v)) * (1 - 0.5 * v), chance(seed + c, 74), 0, 1);
      }
    });
  } else if (style.way === "falls") {
    for (const r of [...roots(k, 2300), ...row(-78, 78, 160)]) {
      const side = Math.sign(r.d.z - style.part * Math.max(0, r.d.y)) || 1, crown = smooth(0.2, -0.6, r.d.x), flow = along(V(-0.32 - 0.9 * crown, -0.25, side * (1 - 0.75 * crown)), r.d);
      const start = lay(r.d, 0.002 + 0.004 * chance(r.id, 3)), below = smooth(k.eye.y + 0.1, k.eye.y - 0.08, start.y), long = style.long * scale * (1 - style.vary * chance(r.id, 1)) * (1 - 0.32 * below);
      const [path, out] = falling(start, flow, long, style.lift * (0.35 + 0.65 * chance(r.id, 2)), style.wave, r.id, style.long > 0.3 ? 16 : 11);
      w.card(path, out, v => 0.0175 * (0.12 + 0.88 * smooth(0, 0.12, v)) * (1 - 0.45 * v * v), chance(r.id, 4), (chance(r.id, 5) - 0.5) * 0.25, 0.7);
    }
  } else if (style.way === "stands") {
    for (const r of roots(k, style.count)) {
      const p0 = lay(r.d, 0), over = Math.abs(turnOf(k, p0.x, p0.z)); if (over > 66 && over < 112 && r.in < 0.01) continue;
      const back = along(V(-0.6, 0.35, 0), r.d), lean = r.d.clone().multiplyScalar(style.out).addScaledVector(back, 1 - style.out).addScaledVector(V(chance(r.id, 1) - 0.5, chance(r.id, 2) - 0.5, chance(r.id, 6) - 0.5), style.curl ? 0.5 : 0.35).normalize();
      const top = smooth(-0.25, 0.55, r.d.y), long = style.long * scale * (kind === "afro" ? 0.8 + 0.2 * top : 0.55 + 0.45 * top) * (0.75 + 0.4 * chance(r.id, 3)) * (0.45 + 0.55 * smooth(0, 0.03, r.in)), u = along(V(chance(r.id, 7), 1, chance(r.id, 8)), lean), x = V().crossVectors(lean, u), N = style.curl ? 9 : 4, spin = 2.1 * Math.PI, path: THREE.Vector3[] = [], out: THREE.Vector3[] = [];
      for (let i = 0; i <= N; i++) { const t = i / N, a = t * spin * (1 + chance(r.id, 9)) + chance(r.id, 10) * 6, c = style.curl * smooth(0, 0.3, t), q = p0.clone().addScaledVector(lean, long * t * flat(p0.y) * (style.curl && style.out < 1 ? 0.75 : 1)).addScaledVector(u, Math.cos(a) * c).addScaledVector(x, Math.sin(a) * c), d = q.clone().sub(k.middle), n = d.clone().normalize(), least = k.radius(n) + 0.001; if (d.length() < least) q.copy(k.middle).addScaledVector(n, least); path.push(q); out.push(style.curl ? u.clone().multiplyScalar(Math.cos(a)).addScaledVector(x, Math.sin(a)).addScaledVector(n, 0.9).normalize() : n); }
      w.card(path, out, v => style.wide * (style.curl ? 1 - 0.3 * v : (0.6 + 0.4 * smooth(0, 0.2, v)) * (1 - 0.85 * v)), chance(r.id, 4) + (style.curl ? 2 : 0), (chance(r.id, 5) - 0.5) * 0.5);
    }
  } else {
    // Combed from a crown a little to one side.
    const crown = V(-0.42, 0.88, 0.16).normalize(), N = 5;
    for (const r of [...roots(k, style.count ?? 3000), ...row(-64, 64, 300)]) {
      if (style.top !== undefined && r.d.y > style.top) continue;
      const away = r.d.clone().sub(crown.clone().multiplyScalar(r.d.dot(crown))).normalize(), top = smooth(0.35, 0.8, r.d.y), front = smooth(0.1, 0.7, r.d.x);
      const fall = r.d.clone().multiplyScalar(k.radius(r.d)).add(k.middle), over = Math.abs(turnOf(k, fall.x, fall.z)); if (over > 66 && over < 112 && r.in < 0.012) continue;
      let flow: THREE.Vector3, long: number, lift: number;
      if (kind === "short") {
        const comb = V(-0.25 * front, 0.1, 0.95 * front * top); flow = away.clone().multiplyScalar(1 - 0.55 * front * top).add(comb).normalize();
        long = (0.018 + 0.036 * top) * scale * (0.8 + 0.4 * chance(r.id, 1)) * (0.6 + 0.4 * smooth(0, 0.02, r.in)); lift = (0.004 + 0.012 * top) * (0.5 + chance(r.id, 3));
      } else {
        // Styled on top; cut short and lying down at the sides and back.
        const styled = kind === "buzz" || kind === "tonsure" ? 1 : kind === "slick" ? smooth(-0.45, -0.1, r.d.y) : smooth(0.12, 0.5, r.d.y); flow = along(style.flow(r.d).multiplyScalar(styled).add(V(-0.35, -0.8, 0).multiplyScalar(1 - styled)), r.d);
        long = (style.long * styled + 0.022 * (1 - styled)) * scale * (0.8 + 0.35 * chance(r.id, 1)); lift = (style.lift * styled * (0.35 + 0.65 * front) + 0.003) * (0.6 + 0.6 * chance(r.id, 3));
      }
      const axis = V().crossVectors(r.d, flow).normalize(), path: THREE.Vector3[] = [], out: THREE.Vector3[] = [];
      for (let i = 0; i <= N; i++) { const t = i / N, d = r.d.clone().applyAxisAngle(axis, (long * t) / 0.1 + 0.0001 * i); path.push(lay(d, 0.0006 + lift * Math.sin(Math.PI * (kind === "pompadour" ? 0.9 : 0.62) * t))); out.push(d.clone().addScaledVector(flow, 0.25 * t).normalize()); }
      w.card(path, out, v => (style.wide ?? 0.0115) * (r.id >= 5000 ? 0.5 : 1) * (0.25 + 0.75 * smooth(0, 0.3, v)) * (1 - 0.55 * v * v), chance(r.id, 4), (chance(r.id, 5) - 0.5) * 0.4);
    }
  }
  // Nothing under a hat stands off the head, whatever the style; below the brow it is free again.
  if (cut.covered) { const d = V(); for (let i = 0; i < w.p.length; i += 3) { d.fromArray(w.p, i).sub(k.middle); const y = d.y + k.middle.y, far = d.length(), most = k.radius(d.divideScalar(far)) + 0.008 + 0.16 * smooth(k.eye.y + 0.07, k.eye.y + 0.015, y); if (far > most) { d.multiplyScalar(most).add(k.middle); w.p[i] = d.x; w.p[i + 1] = d.y; w.p[i + 2] = d.z; } } }
  return w.done(p => smooth(chin - 0.01, neck.y + 0.03, p), kind === "ponytail" || kind === "pigtails");
}

/** Short hairs on the face: each follows the point of the body it grows from. */
export type FaceHair = Locks & { from: Uint16Array; share: Float32Array };
export type BrowShape = "arched" | "stern";
export const BEARDS = ["none", "mustache", "drooping-mustache", "beard", "goatee", "full-beard", "long-beard", "stubble"] as const;
export type Beard = (typeof BEARDS)[number];
const MOUSTACHE: Partial<Record<Beard, number>> = { mustache: 0.85, "drooping-mustache": 1.15, beard: 0.8, goatee: 0.8, "full-beard": 1.1, "long-beard": 1.2 };
/** How long hair grows at a point of the jaw, in metres; 0 for none. */
function growth(kind: Beard, p: THREE.Vector3, mouth: THREE.Vector3, k: Skull): number {
  if (kind !== "goatee" && kind !== "beard" && kind !== "full-beard" && kind !== "long-beard") return 0;
  const side = Math.abs(p.z), down = mouth.y - p.y;
  // The lower edge of the jaw, from under the chin up to the ear; the neck stays bare.
  const edgeOfJaw = down - 0.054 + 0.05 * smooth(mouth.x - 0.04, mouth.x - 0.105, p.x), above = smooth(0.012, 0.002, edgeOfJaw);
  if (above <= 0) return 0;
  // The chin and the patch below the lip.
  const chin = smooth(0.034, 0.02, side) * smooth(0.013, 0.02, down) * smooth(mouth.x - 0.075, mouth.x - 0.045, p.x) * above;
  if (kind === "goatee") return chin * (0.016 + 0.012 * smooth(0.02, 0.045, down));
  // Up the jaw to the sideburns; the upper edge falls from the ear to the corner of the mouth.
  const edge = mouth.y + 0.002 + 0.056 * Math.max(0, Math.min(1.1, (mouth.x - 0.022 - p.x) / 0.066)) ** 1.7, cheek = smooth(edge + 0.004, edge - 0.006, p.y), corner = side < 0.034 ? smooth(0.012, 0.02, down) : 1;
  const jaw = cheek * corner * smooth(k.middle.x + 0.008, k.middle.x + 0.024, p.x) * above;
  const low = smooth(0.0, 0.05, down);
  return kind === "beard" ? jaw * (0.009 + 0.008 * low) : kind === "full-beard" ? jaw * (0.014 + 0.024 * low) : jaw * (0.014 + 0.026 * low) + chin * 0.11 * smooth(0.03, 0.05, down);
}
export function faceHair(s: Shape, k: Skull, brow: { thick: number; shape?: BrowShape | undefined }, beard: Beard): FaceHair {
  const moustache = MOUSTACHE[beard] ?? 0, droop = beard === "drooping-mustache" ? 1 : 0;
  const w = new Weaver(), from: number[] = [], share: number[] = [], front: number[] = [];
  // A child's face is larger for the body.
  const eye = s.rig.eyes[0]!.radius, big = eye > 0.019 ? eye / 0.0163 : 1;
  for (let i = 0; i < s.count; i++) { const p = at(s, i); if (p.x > k.eye.x - 0.045 && Math.abs(p.y - k.eye.y) < 0.12 && s.body.normals[i * 3]! > 0.15) front.push(i); }
  const hair = (y: number, z: number, dy: number, dz: number, long: number, wide: number, tone: number) => {
    // The skin here, from the points round it.
    const close: [number, number][] = [], sum = V(), nn = V(); let all = 0;
    for (const i of front) { const p = at(s, i), d = Math.hypot(p.y - y, p.z - z); if (d < 0.009 * big) { close.push([d, i]); const f = 1 / (d * d + 1e-6); const n = V().fromArray(s.body.normals, i * 3); sum.x += f * (p.x - (n.y * (y - p.y) + n.z * (z - p.z)) / Math.max(0.3, n.x)); nn.addScaledVector(n, f); all += f; } }
    if (close.length < 4) return;
    const tie = close.sort((a, b) => a[0] - b[0]).slice(0, 4), whole = tie.reduce((t, c) => t + 1 / (c[0] + 1e-4), 0);
    const n = nn.normalize(), root = V(sum.x / all, y, z), along = V(0, dy, dz); along.addScaledVector(n, -along.dot(n)).normalize();
    const path = [0, 1, 2].map(i => root.clone().addScaledVector(along, (long * i) / 2).addScaledVector(n, 0.0007 + 0.0011 * Math.sin((i / 2) * 2.4)));
    const before = w.p.length / 3; w.card(path, path.map(() => n), v => wide * (1 - 0.75 * v), tone);
    for (let i = before; i < w.p.length / 3; i++) { from.push(...tie.map(c => c[1])); share.push(...tie.map(c => 1 / (c[0] + 1e-4) / whole)); }
  };
  for (const side of [-1, 1]) for (let i = 0; i < 300; i++) {
    const t = chance(i, side + 11), up = chance(i, side + 12) - 0.5, thick = 0.0078 * big * brow.thick * (0.75 + 0.5 * smooth(0, 0.25, t)) * (1 - 0.75 * smooth(0.5, 1, t));
    const y = k.eye.y + big * (0.0222 + 0.0058 * Math.sin(Math.PI * 0.62 * Math.min(1, t * 1.12)) - 0.005 * smooth(0.72, 1, t)) + up * thick + big * (brow.shape === "arched" ? 0.0048 * Math.sin(Math.PI * Math.min(1, t ** 1.25)) + 0.0012 : brow.shape === "stern" ? 0.002 - 0.0075 * (1 - smooth(0, 0.6, t)) : 0), z = side * big * (0.0125 + 0.043 * t);
    hair(y, z, 0.75 * (1 - smooth(0, 0.35, t)) - 0.5 * up - 0.15 * t, side * (0.35 + 0.75 * smooth(0, 0.4, t)), 0.0072 * big, 0.00062 * big, 2 + chance(i, 13));
  }
  if (moustache > 0) {
    const lip = mouthOf(s);
    for (const side of [-1, 1]) for (let i = 0; i < 700; i++) { const t = chance(i, side + 21) ** 0.85, up = chance(i, side + 22), end = droop * smooth(0.6, 1, t); hair(lip.y + 0.0058 + 0.0092 * Math.min(1, 0.4 + 0.6 * moustache) * up * (1 - 0.55 * t) - 0.0085 * t * t, side * (0.0012 + 0.0265 * t), -0.75 - 1.4 * end, side * (0.4 + 0.9 * t) * (1 - 0.85 * end), 0.0085 * moustache + 0.03 * end, 0.0007 + 0.0005 * end, 2 + chance(i, 23)); }
  }
  const jawLip = mouthOf(s), trunk = trunkOf(s), neck = s.rig.head[bone("neck01")]!, tris = s.model.tris, [t0, t1] = s.model.meta.parts.body!.tris;
  if (growth(beard, V(jawLip.x, jawLip.y - 0.035, 0), jawLip, k) > 0) for (let t = t0 * 3; t < t1 * 3; t += 3) {
    const i = [tris[t]!, tris[t + 1]!, tris[t + 2]!], [a, b, c] = i.map(v => V().fromArray(s.body.points, v * 3)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    if (a.y > k.eye.y || a.y < jawLip.y - 0.12 || a.x < k.middle.x - 0.03 || i.some(v => s.model.lips[v]! > 90 || s.ear[v])) continue;
    if (Math.max(...[a, b, c].map(p => growth(beard, p, jawLip, k))) <= 0) continue;
    const flat = V().subVectors(b, a).cross(V().subVectors(c, a)), many = flat.length() * 0.5 * 420000;
    for (let n = 0; n < many; n++) {
      const id = t * 17 + n; if (n + 1 > many && chance(id, 80) > many - n) continue;
      let [u, v] = [chance(id, 81), chance(id, 82)]; if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const share3 = [1 - u - v, u, v], root = V().addScaledVector(a, share3[0]!).addScaledVector(b, u).addScaledVector(c, v), long = growth(beard, root, jawLip, k) * (0.65 + 0.6 * chance(id, 83)); if (long < 0.003 || chance(id, 84) > long * 220) continue;
      const nn = V(); i.forEach((q, m) => nn.addScaledVector(V().fromArray(s.body.normals, q * 3), share3[m]!)); nn.normalize();
      const path = [root.clone().addScaledVector(nn, 0.0004)], go = nn.clone().multiplyScalar(0.75).add(V(0, -0.8, (chance(id, 85) - 0.5) * 0.5)).normalize(), steps = long > 0.045 ? 7 : 3;
      for (let m = 1; m <= steps; m++) { go.y -= 0.35 * (long / steps) * 60; go.z -= path[m - 1]!.z * (long > 0.045 ? 3.2 : long > 0.02 ? 1.4 : 0); go.normalize(); const q = path[m - 1]!.clone().addScaledVector(go, long / steps), room = trunk(q); if (room && Math.hypot(q.x - neck.x, q.z) < room + 0.018 && q.y < neck.y + 0.03) q.x = neck.x + Math.sqrt(Math.max(0, (room + 0.018) ** 2 - q.z * q.z)); path.push(q); }
      const before = w.p.length / 3; const last = path.at(-1)!.clone().sub(path[0]!).normalize(), round = along(Math.abs(nn.dot(last)) > 0.8 ? V(1, 0, 0.2) : nn, last).applyAxisAngle(last, (chance(id, 88) - 0.5) * 2.6); w.card(path, path.map(() => round), q => (0.0026 + long * 0.05) * (1 - 0.75 * q), 2 + chance(id, 86));
      for (let m = before; m < w.p.length / 3; m++) { from.push(...i, i[0]!); share.push(...share3, 0); }
    }
  }
  return { ...w.done(), from: new Uint16Array(from), share: new Float32Array(share) };
}

/** Which points are inside the mouth: something of the face is in front of them. */
function lining(s: Shape, mouth: THREE.Vector3): Uint8Array {
  const out = new Uint8Array(s.count), near: number[] = [];
  for (let i = 0; i < s.count; i++) { const p = at(s, i); if (p.x > mouth.x - 0.1 && Math.abs(p.y - mouth.y) < 0.034 && Math.abs(p.z) < 0.034) near.push(i); }
  for (const i of near) {
    const p = at(s, i), off = Math.abs(p.y - mouth.y); if (p.y < mouth.y - 0.026 || (off > 0.013 && p.x > mouth.x - 0.032)) continue; const least = off < 0.013 ? 0.0035 : 0.012;
    if (Math.abs(p.z) < 0.032 && near.some(j => { const q = at(s, j); return q.x > p.x + least && Math.hypot(q.y - p.y, q.z - p.z) < (off < 0.013 ? 0.003 : 0.007); })) out[i] = 1;
  }
  // The lining of the cheeks and lips faces the middle of the mouth.
  for (const i of near) { const p = at(s, i), n = s.body.normals; if (p.y < mouth.y + 0.014 && p.y > mouth.y - 0.026 && s.model.lips[i]! < 90 && n[i * 3]! * (p.x - mouth.x + 0.04) + n[i * 3 + 1]! * (p.y - mouth.y) + n[i * 3 + 2]! * p.z < (Math.abs(p.y - mouth.y) < 0.007 && Math.abs(p.z) < 0.031 ? 0.012 : -0.004)) out[i] = 1; }
  // The line where the lips meet belongs to the inside.
  const lip = (i: number) => s.model.lips[i]! > 60;
  for (const i of near) if (!out[i] && !lip(i) && Math.abs(at(s, i).y - mouth.y) < 0.013 && s.near[i]!.some(j => out[j]) && s.near[i]!.some(lip)) out[i] = 1;
  return out;
}

/** Middle of the mouth, at the front of the lips. */
export function mouthOf(s: Shape): THREE.Vector3 {
  const m = V(); let all = 0;
  for (let i = 0; i < s.count; i++) { const l = s.model.lips[i]! / 255; if (l > 0.5) { m.x += l * s.body.points[i * 3]!; m.y += l * s.body.points[i * 3 + 1]!; all += l; } }
  return m.multiplyScalar(1 / all);
}

const linings = new WeakMap<object, Uint8Array>();
/** The same points in everyone, so they are looked for once, in a face whose lips are easy to tell apart. */
export function insideMouth(model: PeopleModel): Uint8Array {
  const had = linings.get(model); if (had) return had;
  const body = shapeBody(model, { gender: "female", age: "young", build: "average", heritage: "southeast-asian", face: "heart", height: 1.6 }, 0), s = shapeOf(model, body, rigOf(model, body)), made = lining(s, mouthOf(s));
  linings.set(model, made); return made;
}
