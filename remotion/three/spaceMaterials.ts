import * as THREE from "three";

const spaceTexCache = new Map<string, THREE.CanvasTexture>();

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

/** Smooth deterministic 2D value noise (0..1) for realistic organic planetary terrain & clouds. */
function noise2(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Multi-octave fractal Brownian motion (fBm) for realistic coastlines, craters, plasma, and nebulae. */
function fbm(x: number, y: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * noise2(x * freq, y * freq);
    freq *= 2.05;
    amp *= 0.5;
  }
  return val;
}

/** Deep-cosmos spherical backdrop with realistic Milky Way dust band, subtle nebulae, and multi-magnitude stars. */
export function getSpaceDomeTexture(topColor: string, midColor: string, accentColor: string): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `space-dome-v2:${topColor}:${midColor}:${accentColor}`;
  const hit = spaceTexCache.get(key);
  if (hit) return hit;

  const w = 1024;
  const h = 512;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, topColor);
  grad.addColorStop(0.5, midColor);
  grad.addColorStop(1.0, topColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle diagonal Milky Way galactic dust & glow band
  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.rotate(-0.28);
  for (let i = 0; i < 24; i++) {
    const cx = (hash2(i, 11) - 0.5) * w * 1.1;
    const cy = (hash2(i, 12) - 0.5) * 90;
    const rx = 90 + hash2(i, 13) * 180;
    const ry = 28 + hash2(i, 14) * 58;
    const col = i % 3 === 0 ? accentColor : i % 3 === 1 ? "#6366F1" : "#0EA5E9";
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, rx);
    g.addColorStop(0, `${col}26`);
    g.addColorStop(0.55, `${col}0E`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Multi-magnitude crisp realistic starfield (600 stars with spectral color temperatures)
  const spectral = ["#FFFFFF", "#E0F2FE", "#FEF9C3", "#FFEDD5", "#C7D2FE"];
  for (let i = 0; i < 620; i++) {
    const sx = hash2(i, 21) * w;
    const sy = hash2(i, 22) * h;
    const mag = Math.pow(hash2(i, 23), 3.2);
    const sr = 0.45 + mag * 1.75;
    const alpha = 0.25 + mag * 0.75;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = spectral[i % spectral.length]!;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  spaceTexCache.set(key, tex);
  return tex;
}

export type PlanetStyle = "earth" | "mars" | "gas-giant" | "ice" | "ringed" | "exoplanet";

/** Procedural 512x256 realistic equirectangular planet surface texture using fBm noise. */
export function getPlanetTexture(style: PlanetStyle, baseColor?: string): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `planet-v2:${style}:${baseColor ?? "default"}`;
  const hit = spaceTexCache.get(key);
  if (hit) return hit;

  const w = 512;
  const h = 256;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  const img = ctx.createImageData(w, h);
  const d = img.data;
  const baseRgb = baseColor ? new THREE.Color(baseColor) : null;

  for (let y = 0; y < h; y++) {
    const v = y / h;
    const lat = Math.abs(v - 0.5) * 2; // 0 at equator, 1 at poles
    for (let x = 0; x < w; x++) {
      const u = x / w;
      // Tile seamlessly horizontally using cylindrical coordinates
      const ang = u * Math.PI * 2;
      const nx = Math.cos(ang) * 1.8 + 4.0;
      const nz = Math.sin(ang) * 1.8 + 4.0;
      const ny = v * 3.6;
      const n = fbm(nx + ny * 0.35, nz + ny * 1.15, 4);
      const detail = fbm(nx * 2.4 + 11, nz * 2.4 + ny * 2.2, 3);

      let r = 30, g = 80, b = 180;

      if (style === "earth") {
        if (lat > 0.84 + (n - 0.5) * 0.12) {
          // Polar ice caps
          r = 236; g = 244; b = 250;
        } else if (n > 0.52) {
          // Realistic continents: lush green lowlands -> arid ochre -> high snow/mountain peaks
          const elev = (n - 0.52) / 0.48;
          if (elev > 0.55) {
            r = 160 + elev * 70; g = 152 + elev * 68; b = 140 + elev * 65;
          } else if (lat < 0.38 && detail > 0.54) {
            // Subtropical desert belts (Sahara/Arabia feel)
            r = 194; g = 166; b = 114;
          } else {
            r = 38 + detail * 42; g = 104 + detail * 58; b = 46 + detail * 24;
          }
        } else {
          // Deep abyssal ocean -> bright coastal turquoise shelf
          const depth = Math.max(0, (0.52 - n) / 0.52);
          r = 12 + (1 - depth) * 24;
          g = 44 + (1 - depth) * 76;
          b = 112 + (1 - depth) * 86;
        }
      } else if (style === "mars") {
        if (lat > 0.88 + (n - 0.5) * 0.08) {
          r = 238; g = 232; b = 226;
        } else {
          const t = n * 0.72 + detail * 0.28;
          r = 126 + t * 98;
          g = 52 + t * 58;
          b = 32 + t * 34;
        }
      } else if (style === "gas-giant" || style === "ringed") {
        // Turbulent zonal atmospheric bands with swirling shear
        const turb = (n - 0.5) * 0.14 + (detail - 0.5) * 0.05;
        const band = Math.sin((v + turb) * Math.PI * (style === "ringed" ? 11 : 14));
        const band2 = Math.cos((v * 2.1 + turb * 1.4) * Math.PI * 7);
        const mix = 0.5 + 0.35 * band + 0.15 * band2;
        if (style === "ringed") {
          r = 182 + mix * 58;
          g = 154 + mix * 58;
          b = 106 + mix * 52;
        } else {
          r = 158 + mix * 84;
          g = 96 + mix * 96;
          b = 54 + mix * 74;
          // Great Red Spot storm oval
          const dx = (u - 0.58) / 0.075;
          const dy = (v - 0.6) / 0.065;
          const dist = dx * dx + dy * dy;
          if (dist < 1) {
            const spot = 1 - dist;
            r = r * (1 - spot * 0.75) + 205 * (spot * 0.75);
            g = g * (1 - spot * 0.75) + 64 * (spot * 0.75);
            b = b * (1 - spot * 0.75) + 42 * (spot * 0.75);
          }
        }
      } else if (style === "ice") {
        const turb = (n - 0.5) * 0.1;
        const band = 0.5 + 0.5 * Math.sin((v + turb) * Math.PI * 8);
        r = 36 + band * 68;
        g = 124 + band * 88;
        b = 196 + band * 54;
      } else {
        // Exoplanet with baseColor tint + alien atmospheric swirls
        const br = baseRgb ? baseRgb.r * 255 : 112;
        const bg = baseRgb ? baseRgb.g * 255 : 64;
        const bb = baseRgb ? baseRgb.b * 255 : 196;
        const swirl = 0.55 + 0.45 * Math.sin((v * 6 + n * 2.4) * Math.PI);
        r = Math.min(255, br * (0.55 + swirl * 0.65) + detail * 40);
        g = Math.min(255, bg * (0.55 + swirl * 0.65) + detail * 35);
        b = Math.min(255, bb * (0.55 + swirl * 0.65) + detail * 45);
      }

      const idx = (y * w + x) * 4;
      d[idx] = Math.max(0, Math.min(255, r));
      d[idx + 1] = Math.max(0, Math.min(255, g));
      d[idx + 2] = Math.max(0, Math.min(255, b));
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  spaceTexCache.set(key, tex);
  return tex;
}

/** Separate translucent swirling cloud layer texture for realistic Earth-like planets. */
export function getEarthCloudsTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = "earth-clouds-v2";
  const hit = spaceTexCache.get(key);
  if (hit) return hit;

  const w = 512;
  const h = 256;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const ang = (x / w) * Math.PI * 2;
      const nx = Math.cos(ang) * 2.3 + 9.1;
      const nz = Math.sin(ang) * 2.3 + 3.7;
      const n = fbm(nx + v * 0.8, nz + v * 3.1, 4);
      const alpha = Math.max(0, Math.min(1, (n - 0.51) * 3.6));
      const idx = (y * w + x) * 4;
      d[idx] = 248;
      d[idx + 1] = 252;
      d[idx + 2] = 255;
      d[idx + 3] = Math.round(alpha * 225);
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  spaceTexCache.set(key, tex);
  return tex;
}

/** Realistic radial Saturn-style planetary ring texture with fine concentric ringlets & Cassini division. */
export function getPlanetaryRingTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = "planet-ring-v2";
  const hit = spaceTexCache.get(key);
  if (hit) return hit;

  const size = 512;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  const cx = size / 2;
  const cy = size / 2;
  for (let r = Math.round(size * 0.27); r < Math.round(size * 0.495); r++) {
    const u = (r - size * 0.27) / (size * 0.225); // 0 = inner, 1 = outer
    // Cassini Division gap around u = 0.62..0.69
    const cassini = u > 0.61 && u < 0.69 ? 0.08 : 1;
    const fine = 0.62 + 0.38 * Math.sin(u * 95) * Math.cos(u * 31);
    const fade = Math.sin(Math.min(1, u * 7) * (Math.PI / 2)) * Math.sin(Math.min(1, (1 - u) * 7) * (Math.PI / 2));
    const alpha = Math.max(0, Math.min(0.88, fine * cassini * fade * 0.85));
    const warm = 200 + Math.round(Math.sin(u * 22) * 32);
    const mid = 175 + Math.round(Math.cos(u * 18) * 28);
    const cool = 135 + Math.round(Math.sin(u * 15) * 24);
    ctx.strokeStyle = `rgba(${warm},${mid},${cool},${alpha.toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  spaceTexCache.set(key, tex);
  return tex;
}

/** Realistic cratered lunar surface texture with subtle maria & sunlit crater rims. */
export function getMoonSurfaceTexture(baseColor = "#CBD5E1"): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `moon-surf-v2:${baseColor}`;
  const hit = spaceTexCache.get(key);
  if (hit) return hit;

  const w = 512;
  const h = 256;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  const img = ctx.createImageData(w, h);
  const d = img.data;
  const base = new THREE.Color(baseColor);
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const ang = (x / w) * Math.PI * 2;
      const n = fbm(Math.cos(ang) * 2.2 + 5, Math.sin(ang) * 2.2 + v * 3.8, 4);
      const maria = n < 0.46 ? 0.68 + n * 0.5 : 0.86 + (n - 0.46) * 0.4;
      const idx = (y * w + x) * 4;
      d[idx] = Math.min(255, base.r * 255 * maria);
      d[idx + 1] = Math.min(255, base.g * 255 * maria);
      d[idx + 2] = Math.min(255, base.b * 255 * maria);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Multi-scale impact craters with bright ejecta rim and shaded bowl
  for (let i = 0; i < 46; i++) {
    const cx = hash2(i, 65) * w;
    const cy = 18 + hash2(i, 66) * (h - 36);
    const r = 3.5 + Math.pow(hash2(i, 67), 2) * 18;
    const g = ctx.createRadialGradient(cx + r * 0.18, cy + r * 0.18, r * 0.1, cx, cy, r);
    g.addColorStop(0, "rgba(42,50,62,0.45)");
    g.addColorStop(0.75, "rgba(70,80,95,0.28)");
    g.addColorStop(0.92, "rgba(248,250,252,0.48)");
    g.addColorStop(1, "rgba(248,250,252,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  spaceTexCache.set(key, tex);
  return tex;
}

/** Realistic boiling solar photosphere granulation texture with dark sunspots & hot plasma cells. */
export function getSunSurfaceTexture(baseColor = "#F59E0B"): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `sun-surf-v2:${baseColor}`;
  const hit = spaceTexCache.get(key);
  if (hit) return hit;

  const w = 512;
  const h = 256;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const ang = (x / w) * Math.PI * 2;
      const n1 = fbm(Math.cos(ang) * 4.5 + 3, Math.sin(ang) * 4.5 + v * 7.5, 4);
      const n2 = fbm(Math.cos(ang) * 10 + 17, Math.sin(ang) * 10 + v * 16, 3);
      const heat = Math.max(0, Math.min(1, n1 * 0.65 + n2 * 0.55 - 0.1));
      const idx = (y * w + x) * 4;
      d[idx] = Math.min(255, 215 + heat * 40);
      d[idx + 1] = Math.min(255, 92 + heat * 158);
      d[idx + 2] = Math.min(255, 10 + Math.pow(heat, 2.4) * 195);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  spaceTexCache.set(key, tex);
  return tex;
}

/** Realistic swirling filamentary plasma accretion disk texture for black holes (smooth alpha fade). */
export function getAccretionDiskTexture(color = "#F97316"): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `accretion-v2:${color}`;
  const hit = spaceTexCache.get(key);
  if (hit) return hit;

  const size = 512;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const d = img.data;
  const accent = new THREE.Color(color);
  const half = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const r = Math.sqrt(dx * dx + dy * dy);
      const idx = (y * size + x) * 4;
      if (r < 0.27 || r > 0.99) {
        d[idx + 3] = 0;
        continue;
      }
      const u = (r - 0.27) / 0.72; // 0 = white-hot inner ISCO, 1 = outer dusty edge
      const theta = Math.atan2(dy, dx);
      // Logarithmic spiral plasma filaments
      const spiral = fbm(u * 7.5 + Math.cos(theta + u * 5.2) * 1.4, Math.sin(theta + u * 5.2) * 1.4 + u * 3.5, 3);
      const streak = 0.55 + 0.45 * Math.sin(u * 42 + theta * 2 + spiral * 5);
      // Doppler beaming: one side slightly hotter/brighter
      const doppler = 0.85 + 0.22 * Math.cos(theta - 0.6);
      const heat = Math.max(0, Math.min(1, (1 - u) * 0.95 + streak * 0.22)) * doppler;
      const innerFade = Math.min(1, u * 14);
      const outerFade = Math.pow(Math.max(0, 1 - u), 1.45);
      const alpha = Math.max(0, Math.min(1, innerFade * outerFade * (0.55 + streak * 0.45)));

      // White-hot -> gold -> orange -> deep ember
      const cr = Math.min(255, (accent.r * 255) * (0.45 + heat * 0.75) + Math.pow(Math.max(0, 1 - u), 2.2) * 140);
      const cg = Math.min(255, (accent.g * 255) * (0.28 + heat * 0.85) + Math.pow(Math.max(0, 1 - u), 2.0) * 175);
      const cb = Math.min(255, (accent.b * 255) * 0.35 + Math.pow(Math.max(0, 1 - u), 2.8) * 215);

      d[idx] = cr;
      d[idx + 1] = cg;
      d[idx + 2] = cb;
      d[idx + 3] = Math.round(alpha * 245);
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  spaceTexCache.set(key, tex);
  return tex;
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
  g.addColorStop(0, "#1E3A8A");
  g.addColorStop(0.5, "#1D4ED8");
  g.addColorStop(1, "#0F172A");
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

/** Soft radial wispy sprite texture for 3D nebula clouds, comet coma, and solar/black-hole halos. */
export function getNebulaPuffTexture(color: string): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `nebula-puff-v2:${color}`;
  const hit = spaceTexCache.get(key);
  if (hit) return hit;

  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  const g = ctx.createRadialGradient(128, 128, 6, 128, 128, 126);
  g.addColorStop(0.0, `${color}DD`);
  g.addColorStop(0.32, `${color}66`);
  g.addColorStop(0.68, `${color}1C`);
  g.addColorStop(1.0, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  spaceTexCache.set(key, tex);
  return tex;
}

/** Soft feathered linear gradient tail texture for realistic comets. */
export function getCometTailTexture(color = "#38BDF8"): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `comet-tail-v2:${color}`;
  const hit = spaceTexCache.get(key);
  if (hit) return hit;

  const w = 256;
  const h = 128;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  const img = ctx.createImageData(w, h);
  const d = img.data;
  const col = new THREE.Color(color);
  for (let y = 0; y < h; y++) {
    const vy = Math.abs((y / h) - 0.5) * 2; // 0 at center axis, 1 at edge
    for (let x = 0; x < w; x++) {
      const ux = x / w; // 0 at nucleus, 1 at far tip
      // Fan widens slightly as ux increases
      const halfWidth = 0.16 + ux * 0.78;
      const radial = Math.max(0, 1 - vy / halfWidth);
      const along = Math.pow(1 - ux, 1.55) * Math.min(1, ux * 16);
      const alpha = Math.pow(radial, 1.8) * along;
      const core = Math.pow(radial, 4) * (1 - ux);
      const idx = (y * w + x) * 4;
      d[idx] = Math.min(255, col.r * 255 + core * 140);
      d[idx + 1] = Math.min(255, col.g * 255 + core * 140);
      d[idx + 2] = Math.min(255, col.b * 255 + core * 140);
      d[idx + 3] = Math.round(Math.max(0, Math.min(1, alpha)) * 230);
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  spaceTexCache.set(key, tex);
  return tex;
}
