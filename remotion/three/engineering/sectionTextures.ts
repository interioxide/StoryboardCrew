/** Computed pictures for the cut-open dam: ground cover, water in pipes, steel, foam and spray. None are loaded. */
import * as THREE from "three";
import { tileFbm2D, tileRidged2D } from "../../lib/noise";

type RGB = [number, number, number];
export const clamp = (n: number) => Math.min(1, Math.max(0, n));
export const smooth = (n: number) => { const x = clamp(n); return x * x * (3 - 2 * x); };
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const rgb = (hex: string): RGB => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as RGB;
/** Noise that repeats at the tile's edge, `fx` by `fy` lumps to a tile. */
const fbm = (u: number, v: number, fx: number, fy: number, octaves: number, seed: number) => tileFbm2D(u * fx, v * fy, fx, fy, octaves, seed);

const cache = new Map<string, THREE.CanvasTexture>();

/** Paints each pixel from (u, v), v running down the picture; made once per browser tab. */
function painted(key: string, w: number, h: number, repeat: [number, number], paint: (u: number, v: number) => [number, number, number, number?]): THREE.CanvasTexture {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  const image = g.createImageData(w, h);
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i += 4) {
      const p = paint(x / w, y / h);
      image.data[i] = p[0];
      image.data[i + 1] = p[1];
      image.data[i + 2] = p[2];
      image.data[i + 3] = (p[3] ?? 1) * 255;
    }
  }
  g.putImageData(image, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  // A cut-out's clear top must not take colour from its foot.
  if (paint(0, 0)[3] !== undefined) t.wrapT = THREE.ClampToEdgeWrapping;
  t.repeat.set(...repeat);
  cache.set(key, t);
  return t;
}

/** Forest floor and grass seen from far off, near white so that it tints what lies under it. One tile is 90 m. */
export const groundTexture = () => painted("ground", 512, 512, [1, 1], (u, v) => {
  const k = 150 + (fbm(u, v, 7, 7, 5, 1) - 0.5) * 120 + (fbm(u, v, 90, 90, 2, 7) - 0.5) * 110;
  return [k + 26, k + 26, k + 8];
});

/** Water rushing along a pipe: dark at the walls, bright streaks along the middle. u runs along it. */
export const pipeWaterTexture = () => painted("pipe", 512, 64, [1, 1], (u, v) => {
  const round = Math.sin(Math.PI * v);
  const streak = smooth((fbm(u, v, 5, 9, 4, 6) - 0.5) * 4.4);
  const c = mix(mix(rgb("#0F5C86"), rgb("#2E9CCB"), round), rgb("#EAF9FF"), streak * (0.3 + 0.5 * round));
  return [...c];
});

/** A round steel wall lit from above; v runs across it. */
export const steelTexture = () => painted("steel", 128, 64, [1, 1], (u, v) => {
  const k = 62 + 118 * Math.exp(-(((v - 0.12) / 0.1) ** 2)) + 34 * (1 - v) + (fbm(u, v, 20, 4, 3, 2) - 0.5) * 26 - (u % 1 < 0.03 ? 26 : 0);
  return [k * 0.92, k * 0.98, k * 1.03];
});

/** White water: torn streaks with darker gaps, running down the picture. */
export const foamTexture = () => painted("foam", 512, 512, [1, 1], (u, v) => {
  const streak = fbm((u + (fbm(u, v, 6, 6, 3, 2) - 0.5) * 0.05 + 1) % 1, v, 52, 5, 4, 7);
  const lace = tileRidged2D(u * 14, v * 10, 14, 10, 4, 5);
  return [...mix(rgb("#5FA9C4"), rgb("#F7FCFF"), smooth((streak * 0.75 + lace * 0.4 - 0.3) * 2))];
});

/** One soft puff of spray. */
export const sprayTexture = () => painted("spray", 128, 128, [1, 1], (u, v) => {
  const r = Math.hypot(u - 0.5, v - 0.5) * 2;
  return [246, 251, 254, smooth((1 - r) * 1.5) * clamp(0.25 + (fbm(u, v, 5, 5, 4, 3) - 0.3) * 1.7)];
});
