/** Glasses that rest on the nose and ears of any face. Pure. */
import * as THREE from "three";
import { normalsOf } from "../figure.ts";
import { at, type Shape, type Skin } from "../fit.ts";
import type { Skull } from "../hair.ts";
import { bone } from "../rig.ts";
import { joined } from "./tools.ts";
import type { Fabric } from "./pieces.ts";

export const EYEWEAR = ["none", "round", "square", "monocle", "sunglasses", "cyber-visor"] as const;
export type Eyewear = (typeof EYEWEAR)[number];
export type Glass = { colour: string; opacity: number; /** Light of its own, 0 to 1. */ glow: number };
export type Glasses = { frame: Skin; fabric: Fabric; lens: Skin; glass: Glass };

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type Tie = (p: THREE.Vector3) => [number, number][];

function skinOf(points: THREE.Vector3[], tris: number[], tie: Tie): Skin {
  const p = Float32Array.from(points.flatMap(q => q.toArray())), t = new Uint32Array(tris), boneIndex = new Uint8Array(points.length * 4), boneWeight = new Float32Array(points.length * 4);
  points.forEach((q, i) => tie(q).forEach(([b, w], k) => { boneIndex[i * 4 + k] = b; boneWeight[i * 4 + k] = w; }));
  return { points: p, normals: normalsOf(p, t, points.length), tris: t, boneIndex, boneWeight };
}
/** A bar along a path: `high` and `deep` are half its size up and outwards. */
function bar(path: THREE.Vector3[], high: number, deep: number, closed: boolean, tie: Tie): Skin {
  const N = 8, points: THREE.Vector3[] = [], tris: number[] = [], last = path.length;
  path.forEach((p, i) => {
    const go = (closed ? path[(i + 1) % last]! : path[Math.min(last - 1, i + 1)]!).clone().sub(closed ? path[(i + last - 1) % last]! : path[Math.max(0, i - 1)]!).normalize();
    // For a rim, "high" lies in the plane of the lens.
    const flat = closed ? V(1, 0, 0) : V(0, 1, 0), u = flat.addScaledVector(go, -flat.dot(go)).normalize(), v = V().crossVectors(go, u);
    for (let k = 0; k < N; k++) { const a = (k / N) * 2 * Math.PI; points.push(p.clone().addScaledVector(u, Math.cos(a) * (closed ? deep : high)).addScaledVector(v, Math.sin(a) * (closed ? high : deep))); }
  });
  for (let i = 0; i < (closed ? last : last - 1); i++) for (let k = 0; k < N; k++) { const a = i * N + k, b = i * N + ((k + 1) % N), c = ((i + 1) % last) * N + k, d = ((i + 1) % last) * N + ((k + 1) % N); tris.push(a, b, c, b, d, c); }
  if (!closed) for (const [ring, way] of [[0, 1], [last - 1, 0]] as const) for (let k = 1; k < N - 1; k++) { const o = ring * N; tris.push(...(way ? [o, o + k + 1, o + k] : [o, o + k, o + k + 1])); }
  return skinOf(points, tris, tie);
}

export function eyewear(s: Shape, k: Skull, kind: Exclude<Eyewear, "none">, colour?: string): Glasses {
  const head = bone("head"), tie: Tie = () => [[head, 1]], eyes = s.rig.eyes.map(e => e.middle), front: THREE.Vector3[] = [];
  for (let i = 0; i < s.count; i++) { const p = at(s, i); if (p.x > k.middle.x && Math.abs(p.y - k.eye.y) < 0.05 && !p.ear) front.push(V(p.x, p.y, p.z)); }
  /** How far forward the face comes near a place. */
  const face = (y: number, z: number) => front.reduce((m, p) => (Math.hypot(p.y - y, p.z - z) < 0.009 ? Math.max(m, p.x) : m), k.eye.x - 0.05);
  /** Half the width of the head at a place beside it. */
  const beside = (x: number, y: number) => { let z = 0.07; for (let n = 0; n < 10; n++) { const d = V(x - k.middle.x, y - k.middle.y, z), r = k.radius(d.clone().normalize()); z = Math.sqrt(Math.max(0.0009, r * r - d.x * d.x - d.y * d.y)); } return z; };

  if (kind === "cyber-visor") {
    const N = 40, rows = 5, points: THREE.Vector3[] = [], tris: number[] = [], edge: THREE.Vector3[][] = [[], []];
    for (let i = 0; i <= N; i++) {
      const a = ((i / N) * 2 - 1) * 1.45;
      // Flat from top to bottom, so that it stands clear of the nose and does not follow it.
      const far = Math.max(...[0.018, 0.008, -0.002, -0.01].map(up => { const y = k.eye.y + up, d = V(Math.cos(a) * 0.1, y - k.middle.y, Math.sin(a) * 0.1).normalize(); return Math.max(k.radius(d) * Math.hypot(d.x, d.z), Math.abs(a) < 0.5 ? face(y, Math.sin(a) * 0.1) - k.middle.x : 0); })) + 0.0065;
      for (let r = 0; r < rows; r++) {
        const y = k.eye.y + 0.021 - (0.036 * r) / (rows - 1) * (1 - 0.35 * Math.abs(a / 1.45) ** 3), flat = V(Math.cos(a), 0, Math.sin(a)), p = V(k.middle.x + flat.x * far, y, flat.z * far); points.push(p); if (r === 0) edge[0]!.push(p); if (r === rows - 1) edge[1]!.push(p);
        if (i && r) { const q = points.length - 1; tris.push(q - rows - 1, q - rows, q - 1, q - rows, q, q - 1); }
      }
    }
    const arms = [-1, 1].map(side => { const x0 = k.middle.x + 0.018; return bar([0, 1, 2, 3].map(i => V(x0 - i * 0.014, k.eye.y + 0.006, side * (beside(x0 - i * 0.014, k.eye.y + 0.012) + 0.006))), 0.009, 0.003, false, tie); });
    return { frame: joined([...edge.map(e => bar(e, 0.0022, 0.0022, false, tie)), ...arms]), fabric: { colour: colour ?? "#2A2E33", kind: "metal" }, lens: skinOf(points, tris, tie), glass: { colour: "#19C4E6", opacity: 0.72, glow: 0.35 } };
  }

  const square = kind === "square", dark = kind === "sunglasses", wide = kind === "monocle" ? 0.0205 : square ? 0.0255 : dark ? 0.0275 : 0.0225, high = kind === "monocle" ? 0.0205 : square ? 0.0175 : dark ? 0.0215 : 0.0225;
  const N = 44, rim = (i: number, side: number, x: number) => { const a = (i / N) * 2 * Math.PI, n = square ? 5 : dark ? 2.8 : 2, c = Math.cos(a), t = Math.sin(a), sq = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / n); const e = eyes[side]!, out = Math.sign(e.z); const w = sq(c) * wide, h = sq(t) * high * (dark && t < 0 ? 1 - 0.18 * (1 - c) * 0.5 : 1); return V(x - 0.0026 * Math.max(0, c) ** 2 * 1.6, e.y - 0.003 + h, e.z + out * (w + (dark ? 0.0015 : 0.001))); };
  const which = kind === "monocle" ? [0] : [0, 1];
  // One plane that clears the lashes, the brows and the cheeks.
  const flat = Math.min(k.eye.x + 0.032, Math.max(k.eye.x + 0.0205, ...which.flatMap(e => Array.from({ length: N }, (_, i) => rim(i, e, 0)).filter(p => Math.abs(p.z) > 0.015).map(p => face(p.y, p.z) + 0.0028))));
  const thin = square || dark ? 0.0019 : 0.0011, rims = which.map(e => bar(Array.from({ length: N }, (_, i) => rim(i, e, flat)), thin, thin * 1.1, true, tie)), parts = [...rims];
  const points: THREE.Vector3[] = [], tris: number[] = [];
  for (const e of which) { const o = points.length, edge = Array.from({ length: N }, (_, i) => rim(i, e, flat)), mid = edge.reduce((m, p) => m.add(p), V()).multiplyScalar(1 / N); points.push(mid.clone().add(V(0.0022, 0, 0)), ...edge); for (let i = 0; i < N; i++) tris.push(...(eyes[e]!.z > 0 ? [o, o + 1 + ((i + 1) % N), o + 1 + i] : [o, o + 1 + i, o + 1 + ((i + 1) % N)])); }
  if (kind === "monocle") {
    // A cord from the rim down to the chest: its lower end stays with the body.
    const chest = bone("spine01"), start = rim(2, 0, flat), neck = s.rig.head[bone("neck01")]!, end = V(neck.x + 0.115, neck.y - 0.13, 0.055), cord: Tie = p => { const t = Math.max(0, Math.min(1, (start.y - p.y) / (start.y - end.y))); return [[head, 1 - t], [chest, t]]; };
    parts.push(bar(Array.from({ length: 22 }, (_, i) => { const t = i / 21; return start.clone().lerp(end, t).add(V(0.012 * Math.sin(Math.PI * t), -0.02 * Math.sin(Math.PI * t), 0.026 * Math.sin(Math.PI * t))); }), 0.0008, 0.0008, false, cord));
  } else {
    const inner = which.map(e => rim(N / 2 - 5, e, flat));
    parts.push(bar([0, 1, 2, 3, 4, 5, 6].map(i => { const t = i / 6; return inner[0]!.clone().lerp(inner[1]!, t).add(V(0.004 * Math.sin(Math.PI * t), 0.0035 * Math.sin(Math.PI * t), 0)); }), thin, thin, false, tie));
    for (const e of which) {
      const out = Math.sign(eyes[e]!.z), hinge = rim(4, e, flat), earX = k.middle.x - 0.004, earY = k.eye.y + 0.008, path: THREE.Vector3[] = [hinge];
      for (let i = 1; i <= 9; i++) { const t = i / 9, x = hinge.x + (earX - hinge.x) * t, y = hinge.y + (earY - hinge.y) * t; path.push(V(x, y, out * Math.max(Math.abs(hinge.z) + 0.003 * Math.min(1, t * 4), beside(x, y) + 0.0022))); }
      // Behind the ear it bends down.
      for (const [dx, dy] of [[-0.012, -0.004], [-0.02, -0.014], [-0.024, -0.026]] as const) path.push(V(earX + dx, earY + dy, out * (beside(earX + dx, earY + dy) + 0.003)));
      parts.push(bar(path, square || dark ? 0.0024 : 0.0012, 0.0011, false, tie));
    }
  }
  const metal = kind === "round" || kind === "monocle";
  return { frame: joined(parts), fabric: { colour: colour ?? (metal ? "#B08D4C" : dark ? "#15140F" : "#2A1D16"), kind: metal ? "metal" : "horn" }, lens: skinOf(points, tris, tie), glass: dark ? { colour: "#0E0F10", opacity: 0.93, glow: 0 } : { colour: "#DDE9EC", opacity: 0.1, glow: 0 } };
}
