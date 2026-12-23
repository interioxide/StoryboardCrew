/**
 * Deterministic geometry and motion for the science props (space, body, sea). Pure three.js maths:
 * no DOM, no Math.random, so every frame depends only on its inputs.
 */
import * as THREE from "three";

export type V3 = [number, number, number];

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** 0–255 sRGB bytes of a hex colour, for writing into canvas pixels (`THREE.Color.r/g/b` are linear). */
export function srgbBytes(hex: string): V3 {
  const n = new THREE.Color(hex).getHex(THREE.SRGBColorSpace);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function hash3(x: number, y: number, z: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

/** Shuffled 0..255 table (twice over, so indexes never wrap) and a random height per entry. */
const PERM = (() => {
  const t = Array.from({ length: 256 }, (_, i) => i).sort((a, b) => hash3(a, 1, 2) - hash3(b, 1, 2));
  return Uint8Array.from([...t, ...t]);
})();
const HEIGHT = Float32Array.from({ length: 256 }, (_, i) => hash3(i, 5, 8));

/** Value noise in 3D (0..1). Sampled on a sphere it has no seam and no smearing at the poles. */
export function noise3(x: number, y: number, z: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const X = xi & 255, Y = yi & 255, Z = zi & 255;
  const a = PERM[X]! + Y, b = PERM[(X + 1) & 255]! + Y;
  const aa = PERM[a]! + Z, ab = PERM[a + 1]! + Z, ba = PERM[b]! + Z, bb = PERM[b + 1]! + Z;
  const h = (i: number) => HEIGHT[PERM[i]!]!;
  const near = lerp(lerp(h(aa), h(ba), u), lerp(h(ab), h(bb), u), v);
  const far = lerp(lerp(h(aa + 1), h(ba + 1), u), lerp(h(ab + 1), h(bb + 1), u), v);
  return lerp(near, far, w);
}

export function fbm3(x: number, y: number, z: number, octaves = 4): number {
  let val = 0, amp = 0.5, sum = 0, f = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * noise3(x * f + i * 17.3, y * f + i * 9.1, z * f + i * 5.7);
    sum += amp;
    f *= 2.03;
    amp *= 0.5;
  }
  return val / sum;
}

const WAVES = Array.from({ length: 18 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 18, a = i * 2.399963, q = Math.sqrt(1 - y * y);
  return [Math.cos(a) * q, y, Math.sin(a) * q, hash3(i, 3, 7) * Math.PI * 2] as const;
});
/** Winding folds of even width, as on a brain: 0 along each groove, rising on both sides. `k` sets how fine they are. */
export const folds = (x: number, y: number, z: number, k: number) =>
  Math.abs(WAVES.reduce((s, [a, b, c, ph]) => s + Math.sin(k * (a * x + b * y + c * z) + ph), 0)) / 3;

/** Collects swept tubes and ribbons into one geometry, with optional per-part colours. */
export class ShapeBuilder {
  private pos: number[] = [];
  private col: number[] = [];
  private idx: number[] = [];

  /** Closed tube through `pts`; `radius` is constant or a function of u (0 start, 1 end). Rounded ends. */
  tube(pts: V3[], radius: number | ((u: number) => number), color = "#FFFFFF", radial = 8, segs = Math.max(4, (pts.length - 1) * 4)): this {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, "centripetal");
    const { normals, binormals, tangents } = curve.computeFrenetFrames(segs, false);
    const c = new THREE.Color(color);
    const r = (u: number) => (typeof radius === "number" ? radius : radius(u));
    const base = this.pos.length / 3;
    const rings: Array<{ p: THREE.Vector3; r: number; i: number }> = [];
    const p0 = curve.getPointAt(0), p1 = curve.getPointAt(1);
    rings.push({ p: p0.clone().addScaledVector(tangents[0]!, -r(0) * 0.7), r: 0.001, i: 0 });
    rings.push({ p: p0.clone().addScaledVector(tangents[0]!, -r(0) * 0.45), r: r(0) * 0.75, i: 0 });
    for (let i = 0; i <= segs; i++) rings.push({ p: curve.getPointAt(i / segs), r: r(i / segs), i });
    rings.push({ p: p1.clone().addScaledVector(tangents[segs]!, r(1) * 0.45), r: r(1) * 0.75, i: segs });
    rings.push({ p: p1.clone().addScaledVector(tangents[segs]!, r(1) * 0.7), r: 0.001, i: segs });
    for (const ring of rings) {
      const n = normals[ring.i]!, b = binormals[ring.i]!;
      for (let j = 0; j < radial; j++) {
        const a = (j / radial) * Math.PI * 2;
        const cs = Math.cos(a) * ring.r, sn = Math.sin(a) * ring.r;
        this.pos.push(ring.p.x + n.x * cs + b.x * sn, ring.p.y + n.y * cs + b.y * sn, ring.p.z + n.z * cs + b.z * sn);
        this.col.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < rings.length - 1; i++)
      for (let j = 0; j < radial; j++) {
        const k = (j + 1) % radial;
        const a = base + i * radial + j, d = base + i * radial + k, e = a + radial, f = d + radial;
        this.idx.push(a, d, e, d, f, e);
      }
    return this;
  }

  /** Flat blade along `pts`, `width(u)` wide in direction `across`. Draw it with a double-sided material. */
  ribbon(pts: V3[], width: (u: number) => number, across: V3, color = "#FFFFFF"): this {
    const c = new THREE.Color(color);
    const base = this.pos.length / 3;
    pts.forEach((p, i) => {
      const w = width(i / (pts.length - 1)) / 2;
      for (const s of [-1, 1]) {
        this.pos.push(p[0] + across[0] * w * s, p[1] + across[1] * w * s, p[2] + across[2] * w * s);
        this.col.push(c.r, c.g, c.b);
      }
    });
    for (let i = 0; i < pts.length - 1; i++) {
      const a = base + i * 2;
      this.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    return this;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    return g;
  }
}

/**
 * Unit sphere pushed into another shape: `at(direction)` returns the surface point and, optionally, a
 * 0..1 shade (dark in creases). Normals are welded across the seam.
 */
export function sculptSphere(
  at: (d: V3) => { p: V3; shade?: number; color?: string },
  detail: [number, number] = [48, 32],
): THREE.BufferGeometry {
  const [w, h] = detail;
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const c = new THREE.Color();
  for (let j = 0; j <= h; j++) {
    const th = (j / h) * Math.PI;
    for (let i = 0; i < w; i++) {
      const ph = (i / w) * Math.PI * 2;
      const o = at([-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)]);
      pos.push(...o.p);
      c.set(o.color ?? "#FFFFFF").multiplyScalar(o.shade ?? 1);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = (i + 1) % w;
      const a = j * w + i, b = (j + 1) * w + i, d = (j + 1) * w + k, e = j * w + k;
      if (j > 0) idx.push(a, b, e);
      if (j < h - 1) idx.push(b, d, e);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export type WingSection = { center: V3; chord: number; thick: number };

/** Lofted flipper, wing or fin: thin rounded sections running along X (nose +X), placed by `at(u)`, u 0..1. */
export function loftWing(at: (u: number) => WingSection, spans = 20, around = 12): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= spans; i++) {
    const s = at(i / spans);
    for (let j = 0; j < around; j++) {
      const a = (j / around) * Math.PI * 2;
      pos.push(s.center[0] + Math.cos(a) * s.chord * 0.5, s.center[1] + Math.sin(a) * s.thick * 0.5, s.center[2]);
    }
  }
  const flip = at(1).center[2] < at(0).center[2];
  for (let i = 0; i < spans; i++)
    for (let j = 0; j < around; j++) {
      const k = (j + 1) % around;
      const a = i * around + j, b = i * around + k, c = a + around, d = b + around;
      if (flip) idx.push(a, c, b, b, c, d);
      else idx.push(a, b, c, b, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Smooth union of two distances. */
export const smin = (a: number, b: number, k: number) => {
  const h = clamp01(0.5 + (0.5 * (b - a)) / k);
  return lerp(b, a, h) - k * h * (1 - h);
};

/** Distance to a capsule from `a` (radius `ra`) to `b` (radius `rb`). */
export function sdBone(p: V3, a: V3, b: V3, ra: number, rb: number): number {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2];
  const h = clamp01((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - lerp(ra, rb, h);
}

/** Approximate distance to an axis-aligned ellipsoid. */
export function sdEllipsoid(p: V3, c: V3, r: V3): number {
  const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2];
  const k = Math.hypot(x, y, z);
  return (k - 1) * Math.min(r[0], r[1], r[2]);
}

/** One seamless mesh from a distance function (naive surface nets) inside the box `min`..`max`. */
export function meshFromDistance(sdf: (p: V3) => number, min: V3, max: V3, step: number): THREE.BufferGeometry {
  const n = [0, 1, 2].map(i => Math.ceil((max[i]! - min[i]!) / step) + 1) as V3;
  const id = (i: number, j: number, k: number) => i + n[0] * (j + n[1] * k);
  const val = new Float32Array(n[0] * n[1] * n[2]);
  // Test one point per 4×4×4 block first; blocks clearly far from the surface only need its sign.
  const B = 4, reach = step * B * 1.3;
  for (let kb = 0; kb < n[2]; kb += B) for (let jb = 0; jb < n[1]; jb += B) for (let ib = 0; ib < n[0]; ib += B) {
    const mid = sdf([min[0] + (ib + 1.5) * step, min[1] + (jb + 1.5) * step, min[2] + (kb + 1.5) * step]);
    const far = Math.abs(mid) > reach;
    for (let k = kb; k < Math.min(kb + B, n[2]); k++) for (let j = jb; j < Math.min(jb + B, n[1]); j++) for (let i = ib; i < Math.min(ib + B, n[0]); i++)
      val[id(i, j, k)] = far ? mid : sdf([min[0] + i * step, min[1] + j * step, min[2] + k * step]);
  }
  const vert = new Int32Array(val.length).fill(-1);
  const pos: number[] = [], idx: number[] = [];
  const corner = Array.from({ length: 8 }, (_, c) => [c & 1, (c >> 1) & 1, (c >> 2) & 1] as V3);
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let x = 0, y = 0, z = 0, hits = 0;
    for (let c = 0; c < 8; c++) for (const bit of [1, 2, 4]) {
      if (c & bit) continue;
      const a = corner[c]!, b = corner[c | bit]!;
      const va = val[id(i + a[0], j + a[1], k + a[2])]!, vb = val[id(i + b[0], j + b[1], k + b[2])]!;
      if (va < 0 === vb < 0) continue;
      const t = va / (va - vb);
      x += lerp(a[0], b[0], t); y += lerp(a[1], b[1], t); z += lerp(a[2], b[2], t);
      hits++;
    }
    if (!hits) continue;
    vert[id(i, j, k)] = pos.length / 3;
    pos.push(min[0] + (i + x / hits) * step, min[1] + (j + y / hits) * step, min[2] + (k + z / hits) * step);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c);
    else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const here = val[id(i, j, k)]! < 0;
    if (here !== val[id(i + 1, j, k)]! < 0) quad(vert[id(i, j - 1, k - 1)]!, vert[id(i, j, k - 1)]!, vert[id(i, j, k)]!, vert[id(i, j - 1, k)]!, !here);
    if (here !== val[id(i, j + 1, k)]! < 0) quad(vert[id(i - 1, j, k - 1)]!, vert[id(i - 1, j, k)]!, vert[id(i, j, k)]!, vert[id(i, j, k - 1)]!, !here);
    if (here !== val[id(i, j, k + 1)]! < 0) quad(vert[id(i - 1, j - 1, k)]!, vert[id(i, j - 1, k)]!, vert[id(i, j, k)]!, vert[id(i - 1, j, k)]!, !here);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Base pairs in one full turn of B-form DNA. */
export const DNA_PAIRS_PER_TURN = 10.5;

/**
 * Point on a DNA backbone at base pair `i` of `pairs`. Right-handed, with the strands 145° apart so the
 * wide and narrow grooves show.
 */
export function dnaPoint(i: number, pairs: number, strand: 0 | 1, radius: number, height: number): V3 {
  const a = -((i / DNA_PAIRS_PER_TURN) * Math.PI * 2 + (strand ? (145 * Math.PI) / 180 : 0));
  return [Math.cos(a) * radius, (i / (pairs - 1) - 0.5) * height, Math.sin(a) * radius];
}

/**
 * How squeezed the heart is (0 relaxed, 1 fully contracted): a strong "lub", a weaker "dub" about a third
 * of a beat later, then a rest.
 */
export function heartSqueeze(tSec: number, bpm = 72): number {
  const p = (((tSec * bpm) / 60) % 1 + 1) % 1;
  const bump = (c: number, w: number) => Math.exp(-(((p - c) / w) ** 2));
  return bump(0.14, 0.065) + 0.42 * bump(0.47, 0.055);
}
