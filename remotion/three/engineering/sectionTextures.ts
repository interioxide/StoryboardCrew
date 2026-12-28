/** Painted surfaces of the cut-open dam: rock, concrete, water, forest floor, far hills and cloud. All computed, none loaded. */
import * as THREE from "three";
import { hash2i, tileFbm2D, tileRidged2D, tileValueNoise2D, tileWorley2D } from "../../lib/noise";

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

/** Layered bedrock: beds of uneven thickness, a few long fractures, and rough grain lit from the upper left. One tile is 240 m. */
export const rockTexture = () => {
  const beds = 11;
  const tones = ["#85766A", "#6F6257", "#94836F", "#5F554D", "#7B6C5D", "#A08F7B", "#6A5D52"].map(rgb);
  const at = (u: number, v: number) => {
    const y = v * beds + (fbm(u, v, 2, 2, 5, 5) - 0.5) * 4 + (fbm(u, v, 24, 24, 3, 15) - 0.5) * 0.34;
    const bed = Math.floor(y);
    const id = ((bed % beds) + beds) % beds;
    const seam = Math.min(y - bed, 1 - (y - bed));
    // Bent out of line, or the grain shows the grid it is made on.
    const [bend, sway] = [(fbm(u, v, 30, 30, 3, 51) - 0.5) * 5, (fbm(u, v, 30, 30, 3, 52) - 0.5) * 5];
    // Thin laminae run through each bed; some beds are massive and show none.
    const laminae = tileValueNoise2D(u * 6, (((y * 9) % 99) + 99) % 99, 6, 99, id) * hash2i(id, 2, 5);
    const fault = Math.abs(fbm(u, v, 5, 3, 5, 60) - 0.5);
    const broken = Math.abs(fbm(u, v, 17, 11, 4, 90) - 0.5);
    return { id, y, seam, laminae, fault, broken, rough: 0.55 * tileRidged2D(u * 26 + bend, v * 40 + sway, 26, 40, 5, 12) + 0.45 * fbm(u, v, 34, 62, 5, 44), grain: fbm(u, v, 170, 170, 2, 3) };
  };
  const relief = (h: ReturnType<typeof at>) => h.rough * 0.8 + h.laminae * 0.35 + smooth(h.seam * 14) * 0.12;
  return painted("rock", 1024, 1024, [1 / 240, 1 / 240], (u, v) => {
    const h = at(u, v);
    const lit = relief(h) - relief(at((u + 1 / 620) % 1, (v + 1 / 620) % 1));
    const tone = mix(tones[h.id % tones.length]!, tones[(h.id * 3 + 2) % tones.length]!, fbm(u, v, 5, 12, 4, 40));
    const crack = 1 - 0.5 * (1 - smooth(h.fault * 130)) - 0.22 * (1 - smooth(h.broken * 60)) * smooth((h.rough - 0.3) * 4);
    const k = (0.74 + h.rough * 0.26 + h.laminae * 0.16 + (h.grain - 0.5) * 0.3) * crack * (0.86 + 0.14 * smooth(h.seam * 16)) + lit * 0.55;
    return [tone[0] * k, tone[1] * k, tone[2] * k];
  });
};

/** The sawn face of mass concrete: stones of every size in grey paste, poured in lifts. One tile is 40 m. */
export const cutConcreteTexture = () => painted("cut", 1024, 1024, [1 / 40, 1 / 40], (u, v) => {
  const stone = tileWorley2D(u * 74, v * 74, 74, 74, 4);
  const id = tileValueNoise2D(u * 74, v * 74, 74, 74, 9);
  const base = 186 + (fbm(u, v, 5, 5, 5, 2) - 0.5) * 46 + (fbm(u, v, 128, 128, 2, 6) - 0.5) * 24;
  const lift = Math.abs(((v * 5 + (fbm(u, v, 8, 8, 3, 21) - 0.5) * 0.05) % 1) - 0.5);
  const k = base + (stone < 0.32 ? (id - 0.5) * 62 : 0) - (lift > 0.488 ? 26 : 0);
  return [k, k * 0.985, k * 0.945];
});

/** Weathered outside concrete: formwork panels, blotches and long rain stains. One tile is 40 m. */
export const wallTexture = () => painted("wall", 512, 512, [1 / 40, 1 / 40], (u, v) => {
  const panel = Math.min(Math.abs(((u * 6) % 1) - 0.5), Math.abs(((v * 10) % 1) - 0.5));
  const seam = Math.max(Math.abs(((u * 6) % 1) - 0.5), Math.abs(((v * 10) % 1) - 0.5)) > 0.485 ? 16 : 0;
  const stain = Math.max(0, fbm(u, v, 46, 3, 4, 14) - 0.5) * 120;
  const k = 180 + (fbm(u, v, 6, 6, 5, 3) - 0.5) * 60 - stain - seam + panel * 4;
  return [k, k * 0.98, k * 0.93];
});

/** Forest floor and grass seen from far off, near white so that it tints what lies under it. One tile is 90 m. */
export const groundTexture = () => painted("ground", 512, 512, [1, 1], (u, v) => {
  const k = 150 + (fbm(u, v, 7, 7, 5, 1) - 0.5) * 120 + (fbm(u, v, 90, 90, 2, 7) - 0.5) * 110;
  return [k + 26, k + 26, k + 8];
});

/** The lake seen through its cut side: sunlit green-blue at the top, murky and dark at the bed. One tile is the full depth. */
export const lakeTexture = () => painted("lake", 1024, 512, [1, 1], (u, v) => {
  const stops: [number, RGB][] = [[0, rgb("#5CB7C9")], [0.1, rgb("#3295B4")], [0.36, rgb("#1D6E96")], [0.72, rgb("#124A6F")], [1, rgb("#0B2D47")]];
  const y = clamp(v + (fbm(u, v, 5, 3, 4, 3) - 0.5) * 0.12);
  const i = Math.max(1, stops.findIndex(s => s[0] >= y));
  const [a, b] = [stops[i - 1]!, stops[i]!];
  const c = mix(a[1], b[1], (y - a[0]) / (b[0] - a[0]));
  const murk = 0.9 + fbm(u, v, 9, 5, 5, 19) * 0.2;
  const mote = tileValueNoise2D(u * 420, v * 210, 420, 210, 5) > 0.93 ? 13 * (1 - v * 0.7) : 0;
  return [c[0] * murk + mote, c[1] * murk + mote, c[2] * murk + mote];
});

/** Slanting sunlight under the surface, fading with depth; laid over the lake. */
export const shaftTexture = () => painted("shafts", 512, 256, [1, 1], (u, v) => {
  const beam = fbm((u + v * 0.13) % 1, 0, 15, 1, 4, 8);
  return [205, 243, 250, smooth((beam - 0.47) * 4.2) * (1 - v) ** 1.7 * 0.42];
});

/** Water from above at a low angle: long bands of sky and hillside broken up by ripples. */
export const surfaceTexture = () => painted("surface", 512, 512, [1, 1], (u, v) => {
  const band = fbm(u, v, 5, 34, 4, 11);
  const c = mix(rgb("#2F6F80"), rgb("#8FC0CF"), smooth((band - 0.3) * 2.3));
  const glint = fbm(u, v, 26, 170, 2, 4) > 0.73 ? 42 : 0;
  return [c[0] + glint, c[1] + glint, c[2] + glint];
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

/** Cloud: `cover` 0 is a fair day, 1 a sky shut by storm. */
export const cloudTexture = (cover: 0 | 1) => painted(`cloud${cover}`, 1024, 512, [1, 1], (u, v) => {
  const puff = fbm(u, v, 5, 6, 6, 12 + cover);
  const above = fbm(u, (v + 0.985) % 1, 5, 6, 6, 12 + cover);
  // Bright where the cloud thins toward the sun, grey beneath.
  const lit = clamp(0.72 + (puff - above) * 5);
  const edge = cover ? 0.92 : smooth(Math.min(v, 1 - v) * 5);
  const base = cover ? 74 + puff * 86 : 196;
  const k = base + lit * (cover ? 24 : 58);
  return [k * (cover ? 0.93 : 0.985), k * (cover ? 0.98 : 0.995), Math.min(255, k * 1.03), (cover ? 1 : smooth((puff - 0.47) * 5.5)) * edge];
});

/** A forested ridge far off, cut out against the sky. `haze` 0 to 1 fades it into the air. One picture is the whole ridge. */
export const ridgeTexture = (seed: number, haze: number) => painted(`ridge${seed}`, 2048, 512, [1, 1], (u, v) => {
  const crest = 0.1 + (1 - tileRidged2D(u * 4, 0.5, 4, 2, 5, seed)) * 0.42 + (fbm(u, 0, 240, 1, 2, seed) - 0.5) * 0.016;
  const inside = smooth((v - crest) * 260);
  const spur = tileRidged2D(u * 10 + v * 1.6, v * 2, 10, 2, 5, seed + 9);
  const wood = 0.62 + spur * 0.62 + (fbm(u, v, 260, 64, 2, seed + 3) - 0.5) * 0.42;
  const tree = rgb("#41663F");
  const near: RGB = [tree[0] * wood, tree[1] * wood, tree[2] * wood];
  return [...mix(near, rgb("#B7CFDD"), clamp(haze + (v - crest) * 0.45)), inside];
});
