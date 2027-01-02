/** Pure geometry building blocks for library objects. All sizes in metres; y up. */
import * as THREE from "three";

/** Points along one axis of a rounded box: fine at the two rounded ends, even (about `step`) in between. */
function axisStops(half: number, r: number, step: number): number[] {
  const inner = half - r;
  const n = Math.max(1, Math.ceil((inner * 2) / step));
  const mid = Array.from({ length: n + 1 }, (_, i) => -inner + (inner * 2 * i) / n);
  return [-half, -half + r * 0.3, ...mid, half - r * 0.3, half];
}

/** A box with softened edges, subdivided enough for shading to vary across its faces. */
export function roundedBox(w: number, h: number, d: number, radius = 0.025, step = 0.18): THREE.BufferGeometry {
  const r = Math.min(radius, w * 0.45, h * 0.45, d * 0.45);
  const stops = [w, h, d].map(len => axisStops(len / 2, r, step));
  const geo = new THREE.BoxGeometry(1, 1, 1, stops[0]!.length - 1, stops[1]!.length - 1, stops[2]!.length - 1);
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const nor = geo.getAttribute("normal") as THREE.BufferAttribute;
  const half = [w / 2, h / 2, d / 2];
  const p = [0, 0, 0];
  for (let i = 0; i < pos.count; i++) {
    for (let a = 0; a < 3; a++) {
      const list = stops[a]!;
      p[a] = list[Math.round((pos.getComponent(i, a) + 0.5) * (list.length - 1))]!;
    }
    const core = p.map((v, a) => Math.max(-half[a]! + r, Math.min(half[a]! - r, v)));
    const n = new THREE.Vector3(p[0]! - core[0]!, p[1]! - core[1]!, p[2]! - core[2]!).normalize();
    pos.setXYZ(i, core[0]! + n.x * r, core[1]! + n.y * r, core[2]! + n.z * r);
    nor.setXYZ(i, n.x, n.y, n.z);
  }
  return geo;
}

/** A turned shape from [radius, height] pairs, bottom to top. */
export function turned(profile: [number, number][], segments = 24): THREE.BufferGeometry {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)), segments);
}

/** A rod of varying thickness along a path. */
export function rod(points: [number, number, number][], radius: number, segments = 12, sides = 8): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, "centripetal");
  return new THREE.TubeGeometry(curve, segments, radius, sides, false);
}

/** A flat outline in the x/y plane given thickness along z, centred on z = 0. */
export function slab(outline: [number, number][], depth: number, bevel = 0.012): THREE.BufferGeometry {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 });
  geo.translate(0, 0, -depth / 2 + bevel);
  return geo;
}

/** Moves and turns a geometry (rotation applied first). */
export function place<T extends THREE.BufferGeometry>(geo: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T {
  if (rx || ry || rz) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  geo.translate(x, y, z);
  return geo;
}

/** Repeatable random numbers in 0..1. */
export function seeded(seed: number): () => number {
  let s = (seed * 2654435761 + 1) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** `hex` lighter (factor above 1) or darker. */
export function tone(hex: string, factor: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.round(Math.max(0, Math.min(255, factor > 1 ? v + (255 - v) * (factor - 1) : v * factor)));
  return `#${((1 << 24) | (ch((n >> 16) & 255) << 16) | (ch((n >> 8) & 255) << 8) | ch(n & 255)).toString(16).slice(1)}`;
}
