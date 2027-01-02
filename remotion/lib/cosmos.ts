/** Data behind the realistic space objects: a tiling noise volume, cities at night and cratered rock. Pure. */
import { fbm3, hash3, sculptSphere, type V3 } from "./scienceShapes.ts";
import type { BufferGeometry } from "three";

export const NOISE_SIZE = 64;
/** A volume of noise that repeats without a seam. Red, green and alpha: three different clouds; blue: bright cells with dark lanes. */
export function noiseVolume(): Uint8Array {
  const n = NOISE_SIZE;
  const out = new Uint8Array(n * n * n * 4);
  const cloud = new Float32Array(n * n * n);
  for (const [channel, seed] of [[0, 1], [1, 2], [3, 3]] as const) {
    cloud.fill(0);
    for (const [cells, amp] of [[4, 0.5], [8, 0.27], [16, 0.15], [32, 0.08]] as const) {
      const grid = Float32Array.from({ length: cells ** 3 }, (_, i) => hash3(i % 977, Math.floor(i / 977) + cells, seed * 7));
      const at = Array.from({ length: n }, (_, i) => { const p = (i * cells) / n, k = Math.floor(p), f = p - k; return [k, (k + 1) % cells, f * f * (3 - 2 * f)] as const; });
      let i = 0;
      for (const [z0, z1, fz] of at) for (const [y0, y1, fy] of at) for (const [x0, x1, fx] of at) {
        const g = (x: number, y: number, z: number) => grid[(z * cells + y) * cells + x]!;
        const near = (g(x0, y0, z0) * (1 - fx) + g(x1, y0, z0) * fx) * (1 - fy) + (g(x0, y1, z0) * (1 - fx) + g(x1, y1, z0) * fx) * fy;
        const far = (g(x0, y0, z1) * (1 - fx) + g(x1, y0, z1) * fx) * (1 - fy) + (g(x0, y1, z1) * (1 - fx) + g(x1, y1, z1) * fx) * fy;
        cloud[i++]! += amp * (near * (1 - fz) + far * fz);
      }
    }
    let [lo, hi] = [1, 0];
    for (const v of cloud) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    for (let i = 0; i < cloud.length; i++) out[i * 4 + channel] = Math.round(((cloud[i]! - lo) / (hi - lo)) * 255);
  }
  const cells = 8;
  const seeds = Array.from({ length: cells ** 3 }, (_, i) => [hash3(i, 1, 9), hash3(i, 2, 9), hash3(i, 3, 9)] as const);
  for (let i = 0; i < n ** 3; i++) {
    const p = [i % n, Math.floor(i / n) % n, Math.floor(i / (n * n))].map(v => (v * cells) / n);
    const k = p.map(Math.floor);
    let [a, b] = [9, 9];
    for (let z = -1; z <= 1; z++) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
      const c = [k[0]! + x, k[1]! + y, k[2]! + z];
      const s = seeds[(((c[2]! + cells) % cells) * cells + ((c[1]! + cells) % cells)) * cells + ((c[0]! + cells) % cells)]!;
      const d = Math.hypot(c[0]! + s[0] - p[0]!, c[1]! + s[1] - p[1]!, c[2]! + s[2] - p[2]!);
      if (d < a) [a, b] = [d, a]; else if (d < b) b = d;
    }
    out[i * 4 + 2] = Math.round(Math.min(1, (b - a) * 1.9) * 255);
  }
  return out;
}

/** Longitude, latitude and brightness of the places that light the Earth at night. */
export const CITIES: ReadonlyArray<readonly [number, number, number]> = [
  // North America
  [-74, 40.7, 1], [-71, 42.3, 0.7], [-75.2, 40, 0.7], [-77, 38.9, 0.7], [-79.4, 43.7, 0.7], [-73.6, 45.5, 0.6], [-83, 42.3, 0.7], [-87.7, 41.9, 0.9], [-93.2, 45, 0.5], [-90.2, 38.6, 0.5], [-94.6, 39.1, 0.45], [-84.4, 33.7, 0.7], [-80.8, 35.2, 0.5], [-81.4, 28.5, 0.6], [-80.2, 25.8, 0.7], [-90, 30, 0.45], [-95.4, 29.8, 0.8], [-96.8, 32.8, 0.8], [-98.5, 29.4, 0.45], [-105, 39.7, 0.55], [-111.9, 40.7, 0.4], [-112, 33.5, 0.6], [-115.1, 36.2, 0.45], [-118.2, 34, 1], [-117.1, 32.7, 0.6], [-122.3, 37.7, 0.8], [-122.3, 47.6, 0.6], [-123.1, 49.2, 0.45], [-114, 51, 0.35], [-81.7, 41.4, 0.5], [-86.2, 39.8, 0.45], [-86.8, 36.2, 0.4], [-99.1, 19.4, 0.9], [-103.3, 20.7, 0.5], [-100.3, 25.7, 0.5], [-82.4, 23.1, 0.35], [-90.5, 14.6, 0.35], [-79.5, 9, 0.3], [-69.9, 18.5, 0.4],
  // South America
  [-74.1, 4.7, 0.6], [-75.6, 6.2, 0.4], [-66.9, 10.5, 0.5], [-78.5, -0.2, 0.35], [-77, -12, 0.6], [-46.6, -23.5, 1], [-43.2, -22.9, 0.8], [-43.9, -19.9, 0.5], [-47.9, -15.8, 0.45], [-38.5, -13, 0.4], [-34.9, -8, 0.45], [-38.5, -3.7, 0.4], [-51.2, -30, 0.45], [-49.3, -25.4, 0.45], [-58.4, -34.6, 0.9], [-64.2, -31.4, 0.35], [-70.7, -33.5, 0.6],
  // Europe
  [-0.1, 51.5, 1], [-2.2, 53.5, 0.7], [-3.2, 55.9, 0.4], [-6.3, 53.3, 0.4], [2.35, 48.9, 1], [4.9, 52.4, 0.8], [4.4, 50.9, 0.8], [7, 51.4, 0.9], [8.7, 50.1, 0.6], [10, 53.6, 0.55], [13.4, 52.5, 0.6], [11.6, 48.1, 0.55], [9.2, 45.5, 0.8], [12.5, 41.9, 0.65], [14.3, 40.8, 0.6], [5.4, 43.3, 0.45], [4.8, 45.8, 0.45], [2.2, 41.4, 0.65], [-3.7, 40.4, 0.8], [-9.1, 38.7, 0.55], [-6, 37.4, 0.4], [16.4, 48.2, 0.5], [14.4, 50.1, 0.45], [19, 47.5, 0.5], [21, 52.2, 0.55], [19, 50.2, 0.55], [26.1, 44.4, 0.5], [23.7, 38, 0.55], [23.3, 42.7, 0.35], [20.5, 44.8, 0.4], [12.6, 55.7, 0.45], [18.1, 59.3, 0.45], [10.8, 59.9, 0.4], [24.9, 60.2, 0.4], [30.3, 59.9, 0.6], [37.6, 55.8, 1], [30.5, 50.5, 0.55], [36.2, 50, 0.4], [44.5, 48.7, 0.35], [49.1, 55.8, 0.35], [60.6, 56.8, 0.4], [82.9, 55, 0.35], [29, 41, 0.9], [32.9, 39.9, 0.5],
  // Africa
  [31.2, 30.1, 1], [31.3, 28.1, 0.45], [31.7, 26.6, 0.45], [32.7, 25.7, 0.4], [32.9, 24.1, 0.3], [29.9, 31.2, 0.5], [31, 30.9, 0.6], [3.1, 36.7, 0.5], [10.2, 36.8, 0.45], [-7.6, 33.6, 0.5], [13.2, 32.9, 0.4], [3.4, 6.5, 0.7], [7, 4.8, 0.4], [-0.2, 5.6, 0.4], [-4, 5.3, 0.4], [-17.4, 14.7, 0.35], [15.3, -4.3, 0.35], [36.8, -1.3, 0.4], [38.7, 9, 0.35], [28, -26.2, 0.85], [31, -29.9, 0.45], [18.4, -33.9, 0.5], [13.2, -8.8, 0.3], [32.5, 15.6, 0.35],
  // Middle East and Asia
  [35, 31.9, 0.6], [35.5, 33.9, 0.4], [44.4, 33.3, 0.6], [47.8, 30, 0.6], [46.7, 24.7, 0.7], [39.2, 21.5, 0.55], [50.1, 26.4, 0.6], [51.5, 25.3, 0.55], [55.3, 25.2, 0.8], [51.4, 35.7, 0.75], [59.6, 36.3, 0.35], [69.3, 41.3, 0.4], [76.9, 43.2, 0.35], [67, 24.9, 0.75], [74.3, 31.5, 0.75], [73.1, 33.6, 0.5], [77.2, 28.6, 1], [80.9, 26.8, 0.5], [85.1, 25.6, 0.45], [88.4, 22.6, 0.8], [90.4, 23.8, 0.75], [72.8, 19.1, 0.9], [72.6, 23, 0.6], [73.9, 18.5, 0.5], [78.5, 17.4, 0.65], [77.6, 13, 0.7], [80.3, 13.1, 0.65], [76.3, 10, 0.45], [79.9, 6.9, 0.35], [96.2, 16.8, 0.35], [100.5, 13.8, 0.85], [105.8, 21, 0.55], [106.7, 10.8, 0.65], [101.7, 3.1, 0.65], [103.8, 1.35, 0.75], [106.8, -6.2, 0.9], [110.4, -7, 0.5], [112.7, -7.3, 0.6], [98.7, 3.6, 0.4], [121, 14.6, 0.75], [123.9, 10.3, 0.4], [125.6, 7.1, 0.3], [114.1, 22.4, 0.9], [113.3, 23.1, 0.95], [118.1, 24.5, 0.5], [121.5, 25, 0.7], [120.3, 22.7, 0.5], [121.5, 31.2, 1], [120.2, 30.3, 0.65], [118.8, 32.1, 0.65], [117.2, 34.3, 0.4], [113.6, 34.8, 0.5], [114.3, 30.6, 0.6], [104.1, 30.7, 0.6], [106.6, 29.6, 0.55], [108.9, 34.3, 0.5], [120.4, 36.1, 0.5], [116.4, 39.9, 0.95], [117.2, 39.1, 0.7], [123.4, 41.8, 0.5], [126.6, 45.8, 0.45], [127, 37.6, 0.95], [129.1, 35.2, 0.6], [139.7, 35.7, 1], [136.9, 35.2, 0.7], [135.5, 34.7, 0.85], [130.4, 33.6, 0.5], [141.4, 43.1, 0.4], [132.5, 34.4, 0.4],
  // Oceania
  [151.2, -33.9, 0.65], [145, -37.8, 0.65], [153, -27.5, 0.45], [115.9, -32, 0.4], [138.6, -34.9, 0.35], [174.8, -36.8, 0.35],
];

/** Asteroid and comet rock: broad dents, hundreds of craters of every size, and loose boulders. `lobes` pinches it into two. */
export function spaceRock(seed: number, detail: [number, number], lobes = 0): BufferGeometry {
  const spot = (i: number, k: number): V3 => {
    const y = hash3(i, seed, k) * 2 - 1, a = hash3(i, seed, k + 1) * Math.PI * 2, q = Math.sqrt(1 - y * y);
    return [Math.cos(a) * q, y, Math.sin(a) * q];
  };
  const pits = Array.from({ length: 150 }, (_, i) => ({ d: spot(i, 2), r: 0.035 + hash3(i, seed, 4) ** 4 * 0.42, old: 0.35 + 0.65 * hash3(i, seed, 5) }));
  const stones = Array.from({ length: 90 }, (_, i) => ({ d: spot(i, 12), r: 0.016 + hash3(i, seed, 14) ** 4 * 0.05 }));
  return sculptSphere(d => {
    const [x, y, z] = d;
    let r = 0.8 + (fbm3(x * 1.3 + seed, y * 1.3, z * 1.3, 2) - 0.5) * 0.46 + (fbm3(x * 5, y * 5 + seed, z * 5, 4) - 0.5) * 0.13 + (fbm3(x * 24, y * 24, z * 24 + seed, 3) - 0.5) * 0.022;
    if (lobes) r *= 1 - lobes * Math.exp(-(((x + 0.12) / 0.3) ** 2)) + 0.25 * lobes * Math.max(0, x);
    let shade = 0.72 + fbm3(x * 3, y * 3, z * 3 + seed, 4) * 0.42 + (fbm3(x * 30, y * 30 + seed, z * 30, 2) - 0.5) * 0.18;
    for (const p of pits) {
      const near = x * p.d[0] + y * p.d[1] + z * p.d[2];
      if (near < 1 - p.r * p.r * 1.45) continue;
      const q = Math.acos(Math.min(1, near)) / p.r;
      if (q > 1.7) continue;
      r += p.r * p.old * (q < 1 ? -0.3 + 0.41 * q ** 2.6 : 0.11 * Math.exp(-(((q - 1) / 0.26) ** 2)));
      shade *= q < 0.8 ? 1 - 0.13 * p.old : q < 1.25 ? 1 + 0.08 * p.old : 1;
    }
    for (const s of stones) {
      const near = x * s.d[0] + y * s.d[1] + z * s.d[2];
      if (near < 1 - s.r * s.r * 0.6) continue;
      const q = Math.acos(Math.min(1, near)) / s.r;
      if (q < 1) { r += s.r * 0.75 * Math.sqrt(1 - q * q); shade *= 1.1; }
    }
    return { p: [x * r * 0.7, y * r * 0.5, z * r * 0.57], shade: Math.min(1.25, shade) };
  }, detail);
}

/** Radius at scale 1 of the props that show the universe at large, all centred on their `x`, `y`, `z`. */
export const COSMIC_RADIUS: Readonly<Record<string, number>> = {
  "galaxy": 2.4, "galaxy-field": 2.5, "horizon-sphere": 2.5, "cmb-sphere": 2.5, "cosmic-web": 2.5, "light-wave": 2.5, "observable-universe": 2.5, "balloon-universe": 2.5,
};

/** Distances today in billions of light-years (Planck 2018 cosmology): what a look outward passes, nearest first. */
export const UNIVERSE_GLY = { eventHorizon: 16.5, farthestGalaxy: 33.8, firstStars: 37.7, firstLight: 45.3, particleHorizon: 46.5 } as const;

/** Even random numbers in a fixed order (hash3 lines its neighbours up in rows, which shows in a large cloud of points). */
function dice(seed: number): () => number {
  let a = seed;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const inBall = (roll: () => number): V3 => {
  const y = roll() * 2 - 1, a = roll() * Math.PI * 2, q = Math.sqrt(1 - y * y), r = Math.cbrt(roll());
  return [Math.cos(a) * q * r, y * r, Math.sin(a) * q * r];
};

/** Galaxies spread evenly through a ball of radius 1: place, `look` (size, flattening, tilt, 0 smooth or 1 spiral) and warmth. */
export function galaxyField(count: number): { pos: Float32Array; look: Float32Array; tint: Float32Array } {
  const roll = dice(41), pos = new Float32Array(count * 3), look = new Float32Array(count * 4), tint = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos.set(inBall(roll), i * 3);
    // Many small ones and a few large.
    look.set([0.011 + 0.034 * roll() ** 5, 0.22 + 0.78 * roll(), roll() * Math.PI, roll() > 0.42 ? 1 : 0], i * 4);
    tint[i] = roll();
  }
  return { pos, look, tint };
}

/** The cosmic web in a ball of radius 1: knots joined to their nearest neighbours by threads of galaxies. `heat` is 1 in a knot. */
export function cosmicWeb(count: number, knots = 130): { pos: Float32Array; heat: Float32Array } {
  const roll = dice(53), nodes = Array.from({ length: knots }, () => inBall(roll));
  const threads = nodes.flatMap((n, i) => nodes
    .map((m, j) => ({ j, d: Math.hypot(n[0] - m[0], n[1] - m[1], n[2] - m[2]) }))
    .filter(e => e.j !== i).sort((e, f) => e.d - f.d).slice(0, 4)
    .filter(e => e.j > i || e.d > 0.2).map(e => ({ a: n, b: nodes[e.j]!, bow: [roll() - 0.5, roll() - 0.5, roll() - 0.5].map(v => v * e.d * 0.32) })));
  const pos = new Float32Array(count * 3), heat = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const { a, b, bow } = threads[Math.floor(roll() * threads.length)]!;
    // Over half gather near the two ends; the thread bows a little between them.
    const u = roll(), e = roll() < 0.55 ? (u < 0.5 ? u * u : 1 - (1 - u) ** 2) : u;
    const end = 1 - Math.min(1, Math.min(e, 1 - e) * 5), w = 0.012 + 0.02 * end;
    for (let c = 0; c < 3; c++) pos[i * 3 + c] = a[c]! + (b[c]! - a[c]!) * e + (roll() + roll() + roll() - 1.5) * w + Math.sin(e * Math.PI) * bow[c]!;
    heat[i] = end;
  }
  return { pos, heat };
}
