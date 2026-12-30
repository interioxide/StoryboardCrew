import * as THREE from "three";
import { geoEquirectangular, geoPath } from "d3-geo";
import { fbm3, hash3, smooth, srgbBytes, type V3 } from "../lib/scienceShapes";
import { CITIES } from "../lib/cosmos";
import { worldCountries } from "../maps/globe3dTextures";

const spaceTexCache = new Map<string, THREE.CanvasTexture>();

/** Cached sRGB canvas texture; null outside a browser. */
function canvasTexture(key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const hit = spaceTexCache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  draw(ctx);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  spaceTexCache.set(key, tex);
  return tex;
}

/** Fills a canvas pixel by pixel with sRGB bytes. */
function paint(ctx: CanvasRenderingContext2D, w: number, h: number, at: (x: number, y: number) => [number, number, number, number?]) {
  const img = ctx.createImageData(w, h);
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      const p = at(x, y);
      img.data[i] = p[0];
      img.data[i + 1] = p[1];
      img.data[i + 2] = p[2];
      img.data[i + 3] = p[3] ?? 255;
    }
  ctx.putImageData(img, 0, 0);
}

/** Direction on the unit sphere for a map pixel; matches three's sphere UVs, so noise has no seam or pole smear. */
function dirAt(x: number, y: number, w: number, h: number): V3 {
  const lon = (x / w) * Math.PI * 2, th = (y / h) * Math.PI;
  return [-Math.cos(lon) * Math.sin(th), Math.cos(th), Math.sin(lon) * Math.sin(th)];
}

const mix3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Angle in degrees between two longitude/latitude points. */
function degBetween(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const r = Math.PI / 180;
  const c = Math.sin(lat1 * r) * Math.sin(lat2 * r) + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.cos((lon1 - lon2) * r);
  return Math.acos(Math.max(-1, Math.min(1, c))) / r;
}

/** Deep-space backdrop: a faint Milky Way with dust lanes. The stars are drawn as sharp points, not painted here. */
export function getSpaceDomeTexture(topColor: string, midColor: string, accentColor: string): THREE.CanvasTexture | null {
  const w = 512, h = 256;
  const top = srgbBytes(topColor), mid = srgbBytes(midColor), accent = srgbBytes(accentColor);
  return canvasTexture(`space-dome-v3:${topColor}:${midColor}:${accentColor}`, w, h, ctx =>
    paint(ctx, w, h, (x, y) => {
      const d = dirAt(x, y, w, h);
      const off = d[0] * 0.42 + d[1] * 0.86 + d[2] * 0.28;
      const cloud = fbm3(d[0] * 3 + 7, d[1] * 3, d[2] * 3, 5);
      const lane = smooth(0.48, 0.62, fbm3(d[0] * 5 + 2, d[1] * 5 + 9, d[2] * 5, 4)) * Math.exp(-((off / 0.1) ** 2));
      const band = Math.exp(-((off / 0.24) ** 2)) * smooth(0.25, 0.75, cloud) * (1 - lane * 0.75);
      const base = mix3(top, mid, 0.35);
      const glow = mix3([150, 146, 160], accent, 0.18);
      return mix3(base, glow, band * 0.3);
    }));
}

export type PlanetStyle = "earth" | "mars" | "gas-giant" | "ice" | "ringed" | "exoplanet";

/** The big deserts: longitude, latitude, half-width and half-height in degrees. */
const DESERTS: Array<[number, number, number, number]> = [
  [0, 23, 22, 10], [24, 23, 16, 10], [46, 23, 12, 10], [60, 31, 10, 7], [72, 27, 6, 4], [62, 43, 12, 5], [85, 39, 10, 4],
  [104, 42, 12, 4], [132, -25, 14, 8], [-112, 32, 7, 6], [20, -24, 6, 6], [-69, -24, 3, 8], [-68, -44, 4, 7],
];

/** 0 = wet, 1 = bare desert. */
const dryness = (lon: number, lat: number) =>
  DESERTS.reduce((m, [a, b, rx, ry]) => Math.max(m, Math.exp(-(((lon - a) / rx) ** 4) - ((lat - b) / ry) ** 4)), 0);

/** Earth's real coastlines (bundled Natural Earth data), coloured by climate. */
function paintEarth(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const project = geoEquirectangular().scale(w / (2 * Math.PI)).translate([w / 2, h / 2]).precision(0.2);
  const path = geoPath(project, ctx);
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, w, h);
  for (const f of worldCountries("50m")) {
    const icy = f.properties?.name === "Greenland" || f.properties?.name === "Antarctica";
    ctx.fillStyle = icy ? "#FFFF00" : "#FF0000";
    ctx.beginPath();
    path(f);
    ctx.fill();
  }
  const mask = ctx.getImageData(0, 0, w, h).data;
  // Shallow seas: how much land lies nearby.
  const small = document.createElement("canvas");
  small.width = w / 16;
  small.height = h / 16;
  const sctx = small.getContext("2d")!;
  sctx.drawImage(ctx.canvas, 0, 0, small.width, small.height);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(small, 0, 0, w, h);
  const near = ctx.getImageData(0, 0, w, h).data;
  paint(ctx, w, h, (x, y) => {
    const i = (y * w + x) * 4;
    const lon = (x / w) * 360 - 180, lat = 90 - (y / h) * 180, abs = Math.abs(lat);
    const d = dirAt(x, y, w, h);
    const n = fbm3(d[0] * 9, d[1] * 9, d[2] * 9, 4);
    const land = mask[i]! / 255, ice = mask[i + 1]! / 255;
    const sea = mix3([9, 32, 74], [28, 92, 128], smooth(0.1, 0.8, near[i]! / 255) * 0.8 + (n - 0.5) * 0.12);
    const seaIce = smooth(77, 82, lat + (n - 0.5) * 12);
    const dry = Math.min(1, dryness(lon, lat) * (0.75 + n * 0.5));
    let g = mix3([34, 78, 34], [96, 112, 58], smooth(6, 28, abs + (n - 0.5) * 16));
    g = mix3(g, [52, 82, 46], smooth(42, 56, abs + (n - 0.5) * 8));
    g = mix3(g, [128, 122, 100], smooth(62, 72, abs + (n - 0.5) * 8));
    g = mix3(g, [201, 170, 118], dry);
    g = mix3(g, [150, 138, 120], smooth(0.62, 0.78, n) * 0.6);
    g = g.map(v => v * (0.84 + n * 0.32)) as V3;
    g = mix3(g, [238, 243, 247], Math.max(ice, smooth(74, 80, abs)));
    return mix3(mix3(sea, [232, 240, 246], seaIce), g, land);
  });
}

/** Equirectangular planet surface; `fine` multiplies its resolution. */
export function getPlanetTexture(style: PlanetStyle, baseColor?: string, fine = 1): THREE.CanvasTexture | null {
  const [w, h] = (style === "earth" ? [1024, 512] : [640, 320]).map(v => v * fine);
  const tint = srgbBytes(baseColor ?? "#7040C4");
  return canvasTexture(`planet-v3:${style}:${baseColor ?? "default"}:${fine}`, w!, h!, ctx => {
    if (style === "earth") return paintEarth(ctx, w!, h!);
    paint(ctx, w!, h!, (x, y) => {
      const d = dirAt(x, y, w!, h!);
      const lat = d[1], lon = (x / w!) * 360 - 180, deg = 90 - (y / h!) * 180;
      const n = fbm3(d[0] * 2.6 + 3, d[1] * 2.6, d[2] * 2.6, 5);
      const fine = fbm3(d[0] * 11 + 5, d[1] * 11, d[2] * 11, 4);
      if (style === "mars") {
        let c = mix3([150, 78, 44], [214, 142, 92], n * 0.7 + fine * 0.35);
        c = mix3(c, [84, 52, 40], smooth(0.5, 0.64, fbm3(d[0] * 2.1 + 20, d[1] * 3.2, d[2] * 2.1, 5)) * 0.75 * (1 - smooth(0.55, 0.8, Math.abs(lat))));
        // Valles Marineris and the Tharsis volcanoes.
        const canyon = Math.exp(-(((deg + 9 + Math.sin(lon * 0.12) * 2) / 1.8) ** 2)) * smooth(-92, -80, lon) * (1 - smooth(-48, -36, lon));
        c = mix3(c, [70, 36, 26], canyon * 0.8);
        for (const [a, b] of [[-134, 18], [-113, 1], [-120, -9], [-104, 11]] as const) c = mix3(c, [226, 164, 118], Math.exp(-((degBetween(lon, deg, a, b) / 4) ** 2)) * 0.6);
        return mix3(c, [240, 236, 230], smooth(0.965, 0.985, Math.abs(lat) + (n - 0.5) * 0.05));
      }
      if (style === "gas-giant" || style === "ringed") {
        const soft = style === "ringed";
        const warp = (fbm3(d[0] * 5, d[1] * 16, d[2] * 5, 4) - 0.5) * (soft ? 0.025 : 0.07);
        const v = lat + warp;
        const band = fbm3(3.1, v * (soft ? 7 : 9) + 40, 1.7, 3) * 0.8 + fbm3(d[0] * 3, v * 26, d[2] * 3, 3) * 0.2;
        const t = smooth(0.3, 0.7, band);
        let c: V3 = soft ? mix3([196, 170, 122], [232, 214, 172], t) : mix3([156, 98, 62], [236, 222, 198], t);
        c = mix3(c, soft ? [170, 156, 128] : [150, 136, 124], smooth(0.72, 0.98, Math.abs(lat)) * 0.6);
        if (!soft) {
          const q = ((lon - 28) / 13) ** 2 + ((deg + 22) / 7) ** 2;
          c = mix3(c, [240, 226, 206], Math.exp(-((q - 1.5) ** 2) * 3) * 0.6);
          c = mix3(c, [190, 84, 54], (1 - smooth(0.7, 1.15, q)) * (0.75 + fine * 0.3));
        }
        return c;
      }
      if (style === "ice") {
        const v = lat + (n - 0.5) * 0.06;
        const c = mix3([62, 118, 190], [112, 172, 222], fbm3(8, v * 4 + 20, 2, 3) * 0.8 + 0.1);
        const spot = Math.exp(-(((lon + 20) / 11) ** 2) - ((deg + 20) / 6) ** 2);
        const wisp = smooth(0.62, 0.74, fbm3(d[0] * 3, d[1] * 22, d[2] * 3 + 4, 4)) * 0.5;
        return mix3(mix3(c, [30, 66, 128], spot * 0.8), [236, 246, 252], wisp * (1 - spot));
      }
      const swirl = fbm3(d[0] * 2 + n * 2.2, d[1] * 7 + n * 1.6, d[2] * 2, 4);
      const c = mix3(tint.map(q => q * 0.38) as V3, tint, smooth(0.25, 0.62, swirl));
      return mix3(c, [255, 255, 255], smooth(0.58, 0.85, swirl) * 0.5);
    });
  });
}

/** Weather systems: streaky, curling cloud bands with clear air over the subtropical deserts. */
export function getEarthCloudsTexture(): THREE.CanvasTexture | null {
  const w = 1024, h = 512;
  return canvasTexture("earth-clouds-v3", w, h, ctx =>
    paint(ctx, w, h, (x, y) => {
      const d = dirAt(x, y, w, h), deg = Math.abs(90 - (y / h) * 180);
      const q = fbm3(d[0] * 2.4 + 4, d[1] * 3.4, d[2] * 2.4, 3) - 0.5;
      const n = fbm3(d[0] * 4 + q * 3.2, d[1] * 8 + q * 3.4, d[2] * 4 - q * 3.2, 5);
      const clear = Math.exp(-(((deg - 23) / 9) ** 2)) * 0.1;
      return [250, 252, 255, Math.round(smooth(0.52 + clear, 0.74 + clear, n) * 225)];
    }));
}

/** Saturn-like rings: dim inner C ring, bright B ring, dark Cassini gap, grey A ring with the thin Encke gap. */
export function getPlanetaryRingTexture(): THREE.CanvasTexture | null {
  const size = 1024, half = size / 2;
  return canvasTexture("planet-ring-v3", size, size, ctx =>
    paint(ctx, size, size, (x, y) => {
      const r = Math.hypot(x + 0.5 - half, y + 0.5 - half) / half;
      // Ring radius in planet radii: the plane is 4.1 wide around a planet of radius 0.92.
      const R = (r * 2.05) / 0.92;
      if (R < 1.22 || R > 2.21) return [0, 0, 0, 0];
      const fine = 0.7 + 0.3 * (hash3(Math.floor(r * 420), 3, 1) * 0.5 + hash3(Math.floor(r * 170), 8, 2) * 0.5);
      const c = smooth(1.22, 1.3, R) * 0.22;
      const b = smooth(1.5, 1.56, R) * 0.95;
      const gap = smooth(1.93, 1.95, R) * (1 - smooth(2.01, 2.03, R));
      const encke = Math.exp(-(((R - 2.17) / 0.008) ** 2));
      const a = (R > 1.97 ? 0.62 : Math.max(c, b)) * (1 - gap * 0.93) * (1 - encke * 0.9) * (1 - smooth(2.19, 2.21, R)) * fine;
      const col = mix3([150, 134, 112], [226, 206, 170], smooth(1.4, 1.7, R) * (R > 1.97 ? 0.6 : 1) * fine);
      return [col[0], col[1], col[2], Math.round(a * 255)];
    }));
}

/** Dark lava plains on the Moon's near side: longitude, latitude, radius in degrees. */
const MARIA: Array<[number, number, number]> = [
  [-16, 33, 18], [18, 28, 11], [31, 8, 13], [59, 17, 8], [-57, 20, 17], [-50, 2, 15], [-38, -24, 7], [-16, -21, 11], [34, -15, 6], [51, -8, 11], [-23, -10, 6], [0, 57, 9], [-28, 57, 9],
];
/** Bright young craters with long rays. */
const RAYED: Array<[number, number, number]> = [[-11, -43, 2.6], [-20, 10, 2.8], [-38, 8, 1.5], [-47, 24, 1.4]];

/** Moon colour (`kind: "map"`) or height (`kind: "height"`), with the near side centred on longitude 0. */
export function getMoonSurfaceTexture(baseColor = "#BDB8AE", kind: "map" | "height" = "map", fine = 1): THREE.CanvasTexture | null {
  const w = 1024 * fine, h = 512 * fine;
  const base = srgbBytes(baseColor);
  const tex = canvasTexture(`moon-v3:${kind}:${baseColor}:${fine}`, w, h, ctx => {
    const height = new Float32Array(w * h).fill(0.5);
    const pits: Array<[number, number, number]> = RAYED.map(r => [...r]);
    for (let i = 0; i < 620; i++) pits.push([hash3(i, 1, 0) * 360 - 180, (Math.asin(hash3(i, 2, 0) * 2 - 1) * 180) / Math.PI, 0.7 + hash3(i, 3, 0) ** 7 * 5.5]);
    // Thousands more small craters where there is room to draw them.
    if (fine > 1) for (let i = 0; i < 5200; i++) pits.push([hash3(i, 1, 4) * 360 - 180, (Math.asin(hash3(i, 2, 4) * 2 - 1) * 180) / Math.PI, 0.28 + hash3(i, 3, 4) ** 6 * 1.6]);
    for (const [lon, lat, r] of pits) {
      const reach = r * 1.7, cos = Math.max(0.12, Math.cos((lat * Math.PI) / 180));
      const y0 = Math.max(0, Math.floor(((90 - lat - reach) / 180) * h)), y1 = Math.min(h - 1, Math.ceil(((90 - lat + reach) / 180) * h));
      const xc = ((lon + 180) / 360) * w, rx = Math.min(w / 2, Math.ceil((reach / cos / 360) * w));
      for (let y = y0; y <= y1; y++) for (let k = -rx; k <= rx; k++) {
        const x = (Math.round(xc + k) + w) % w;
        const q = degBetween((x / w) * 360 - 180, 90 - (y / h) * 180, lon, lat) / r;
        if (q > 1.7) continue;
        const bowl = q < 1 ? -0.2 + 0.32 * q ** 3 : 0.12 * Math.exp(-(((q - 1) / 0.28) ** 2));
        height[y * w + x]! += bowl * Math.min(1, 0.45 + r * 0.14);
      }
    }
    paint(ctx, w, h, (x, y) => {
      const e = height[y * w + x]!, d = dirAt(x, y, w, h);
      const fine = fbm3(d[0] * 14, d[1] * 14, d[2] * 14, 4);
      if (kind === "height") {
        const v = Math.max(0, Math.min(255, (e * 0.75 + fine * 0.25) * 255));
        return [v, v, v];
      }
      const lon = (x / w) * 360 - 180, lat = 90 - (y / h) * 180;
      const wob = (fbm3(d[0] * 5, d[1] * 5, d[2] * 5, 4) - 0.5) * 26;
      const sea = MARIA.reduce((m, [a, b, r]) => Math.max(m, 1 - smooth(r * 0.7, r * 1.45, degBetween(lon, lat, a, b) + wob)), 0);
      let k = (0.88 + (fine - 0.5) * 0.3 + (e - 0.5) * 0.5) * (1 - sea * 0.36);
      for (const [a, b, r] of RAYED) {
        const q = degBetween(lon, lat, a, b);
        const ang = Math.atan2(lat - b, lon - a);
        const ray = smooth(0.55, 0.8, fbm3(Math.cos(ang) * 6 + a, Math.sin(ang) * 6 + b, 0, 3));
        k += 0.26 * Math.exp(-q / (r * 5)) * (0.3 + ray) + 0.12 * Math.exp(-((q / r) ** 2));
      }
      return base.map(v => Math.min(255, v * k)) as V3;
    });
  });
  if (tex && kind === "height") tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/** Sun surface: fine granules, brighter patches and a few sunspot groups near the equator. */
export function getSunSurfaceTexture(baseColor = "#FFB02E"): THREE.CanvasTexture | null {
  const w = 1024, h = 512;
  const base = srgbBytes(baseColor);
  const spots = Array.from({ length: 9 }, (_, i) => [hash3(i, 5, 1) * 360 - 180, (i % 2 ? 1 : -1) * (9 + hash3(i, 6, 1) * 18), 1.2 + hash3(i, 7, 1) * 2.4] as const);
  return canvasTexture(`sun-surf-v3:${baseColor}`, w, h, ctx =>
    paint(ctx, w, h, (x, y) => {
      const d = dirAt(x, y, w, h), lon = (x / w) * 360 - 180, lat = 90 - (y / h) * 180;
      const grain = fbm3(d[0] * 34, d[1] * 34, d[2] * 34, 2), big = fbm3(d[0] * 4, d[1] * 4, d[2] * 4, 4);
      let c = mix3(base, [255, 236, 170], smooth(0.3, 0.75, grain * 0.55 + big * 0.45));
      c = mix3(c, base.map(v => v * 0.82) as V3, smooth(0.55, 0.35, big) * 0.6);
      for (const [a, b, r] of spots) {
        const q = degBetween(lon, lat, a, b) / r + (grain - 0.5) * 0.6;
        if (q < 2) c = mix3(mix3(c, [176, 84, 20], 1 - smooth(0.9, 1.25, q)), [60, 24, 10], 1 - smooth(0.4, 0.65, q));
      }
      return c;
    }));
}

/** Realistic solar photovoltaic panel grid texture for space stations & satellites. */
export function getSolarPanelTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = "solar-panel-v2";
  const hit = spaceTexCache.get(key);
  if (hit) return hit;

  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  const g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, "#27408B");
  g.addColorStop(0.5, "#3457B0");
  g.addColorStop(1, "#1E2F66");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Fine photovoltaic cell grid lines
  ctx.strokeStyle = "rgba(186,230,253,0.45)";
  ctx.lineWidth = 2;
  for (let i = 0; i <= size; i += 32) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
  }
  // Copper/gold busbar divider
  ctx.fillStyle = "#D97706";
  ctx.fillRect(0, size / 2 - 4, size, 8);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  spaceTexCache.set(key, tex);
  return tex;
}

/** White radial glow. Tint it with the sprite's own `color`, so the tint is applied once. */
export function getGlowTexture(): THREE.CanvasTexture | null {
  return canvasTexture("glow-v3", 256, 256, ctx => {
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 127);
    for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, `rgba(255,255,255,${((1 - i / 12) ** 2.6).toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  });
}

/** Wispy nebula layer: folded gas filaments, dark dust lanes and an irregular edge. */
export function getNebulaTexture(color: string, seed: number): THREE.CanvasTexture | null {
  const size = 384;
  const main = srgbBytes(color), pink: V3 = [236, 92, 130], teal: V3 = [72, 178, 200];
  return canvasTexture(`nebula-v3:${color}:${seed}`, size, size, ctx =>
    paint(ctx, size, size, (x, y) => {
      const u = (x / size) * 2 - 1, v = (y / size) * 2 - 1;
      const qx = fbm3(u * 1.8 + seed, v * 1.8, seed, 4) - 0.5, qy = fbm3(u * 1.8, v * 1.8 + seed, seed + 4, 4) - 0.5;
      const n = fbm3(u * 2.2 + qx * 3.4, v * 2.2 + qy * 3.4, seed * 1.7, 6);
      const ridge = 1 - Math.abs(fbm3(u * 3 + qx * 4, v * 3 + qy * 4, seed + 11, 5) * 2 - 1);
      const dust = smooth(0.5, 0.64, fbm3(u * 2.6 - qy * 3, v * 2.6 + qx * 3, seed + 23, 5));
      const rim = Math.hypot(u, v);
      const edge = (1 - smooth(0.25, 0.95, rim + qx * 0.9)) * (1 - smooth(0.75, 0.98, rim));
      const a = edge * (smooth(0.36, 0.7, n) * 0.75 + ridge ** 6 * 0.45) * (1 - dust * 0.8);
      const c = mix3(mix3(main, pink, smooth(0.45, 0.62, n + qx * 0.6)), teal, smooth(0.08, 0.3, qy + 0.1) * 0.7);
      return [...mix3(c, [255, 244, 236], smooth(0.35, 0.9, a) * 0.6), Math.round(Math.min(1, a) * 235)] as [number, number, number, number];
    }));
}

/** Comet tails, head at the left edge: a straight narrow blue gas tail or a broad, curved, pale dust tail. */
export function getCometTailTexture(kind: "gas" | "dust", color: string): THREE.CanvasTexture | null {
  const w = 512, h = 256;
  const col = srgbBytes(color);
  return canvasTexture(`comet-tail-v3:${kind}:${color}`, w, h, ctx =>
    paint(ctx, w, h, (x, y) => {
      const u = x / w, dust = kind === "dust";
      const v = (y / h - (dust ? 0.24 + 0.42 * u * u : 0.5)) * 2;
      const half = dust ? 0.07 + u * 0.42 : 0.05 + u * 0.16;
      const q = Math.abs(v) / half;
      const streak = dust ? 0.85 + 0.15 * fbm3(v / half * 5, u * 1.2, 2, 3) : 0.55 + 0.6 * fbm3(v / half * 9, u * 3, 7, 3);
      const a = Math.exp(-q * q * 1.6) * (1 - u) ** (dust ? 1.5 : 1.1) * smooth(0, 0.03, u) * streak * smooth(1, 0.9, Math.abs(y / h - 0.5) * 2);
      return [...mix3(col, [255, 255, 255], Math.exp(-q * q * 5) * (1 - u) * 0.6), Math.round(Math.min(1, a) * 235)] as [number, number, number, number];
    }));
}

/** Cities and the towns round them, as they glow on the Earth's night side. */
export function getCityLightsTexture(): THREE.CanvasTexture | null {
  const w = 2048, h = 1024;
  return canvasTexture("city-lights", w, h, ctx => {
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    const dot = (lon: number, lat: number, r: number, a: number) => {
      const x = ((lon + 180) / 360) * w, y = ((90 - lat) / 180) * h;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,214,150,${a})`);
      g.addColorStop(0.35, `rgba(255,170,90,${a * 0.4})`);
      g.addColorStop(1, "rgba(255,140,60,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    CITIES.forEach(([lon, lat, k], i) => {
      dot(lon, lat, 4 + 7 * k, 0.55 + 0.45 * k);
      for (let j = 0; j < 26 * k; j++) {
        const a = hash3(i, j, 1) * Math.PI * 2, d = 0.5 + hash3(i, j, 2) ** 1.6 * 5.5;
        dot(lon + (Math.cos(a) * d) / Math.cos((lat * Math.PI) / 180), lat + Math.sin(a) * d * 0.8, 1.6 + hash3(i, j, 3) * 2.2, 0.2 + 0.5 * hash3(i, j, 4));
      }
    });
  });
}
