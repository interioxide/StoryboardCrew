import * as THREE from "three";
import { heightfieldToNormalRGBA, tileFbm2D, tileRidged2D, tileWorley2D } from "../lib/noise.ts";

const texCache = new Map<string, THREE.CanvasTexture>();

const LOGICAL = 256;

/** Draws on a 256-unit logical grid at `res` px, so texture detail doubles without changing any draw code. */
function drawCanvas(res: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = res;
  canvas.height = res;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.scale(res / LOGICAL, res / LOGICAL);
    draw(ctx, LOGICAL, LOGICAL);
  }
  return canvas;
}

function toTexture(canvas: HTMLCanvasElement, srgb: boolean, repeat?: [number, number]): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function cachedCanvasTexture(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeat?: [number, number],
): THREE.CanvasTexture {
  const existing = texCache.get(key);
  if (existing) return existing;
  const canvas = width === height && width >= LOGICAL ? drawCanvas(width, draw) : (() => {
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    const ctx = c.getContext("2d");
    if (ctx) draw(ctx, width, height);
    return c;
  })();
  const tex = toTexture(canvas, true, repeat);
  texCache.set(key, tex);
  return tex;
}

/** Greyscale copy of a colour canvas: dark grooves/joints become bump-map recesses. */
function greyscale(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  ctx.drawImage(src, 0, 0);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const y = 0.299 * d[i]! + 0.587 * d[i + 1]! + 0.114 * d[i + 2]!;
    d[i] = d[i + 1] = d[i + 2] = y;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/** Repeat count so one texture tile covers `tileMetres` of a `planeSize` (metres) surface. */
export function worldRepeat(planeSize: [number, number], tileMetres: number): [number, number] {
  return [planeSize[0] / tileMetres, planeSize[1] / tileMetres];
}

/** Deterministic fast hash for subtle surface grain (no Math.random). */
function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

/** Smooth illustrated vertical sky gradient dome texture with horizon Mie glow and subtle high-altitude cirrus streaks. */
export function getSkyGradientTexture(zenith: string, horizon: string, nadir: string): THREE.CanvasTexture {
  return cachedCanvasTexture(`sky:${zenith}:${horizon}:${nadir}`, 256, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, zenith);
    grad.addColorStop(0.36, zenith);
    grad.addColorStop(0.51, horizon);
    grad.addColorStop(0.57, horizon);
    grad.addColorStop(0.68, nadir);
    grad.addColorStop(1.0, nadir);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle atmospheric horizon Mie scatter band
    const mie = ctx.createLinearGradient(0, h * 0.42, 0, h * 0.58);
    mie.addColorStop(0, "rgba(255,255,255,0)");
    mie.addColorStop(0.55, "rgba(255,250,240,0.16)");
    mie.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = mie;
    ctx.fillRect(0, h * 0.42, w, h * 0.16);

    // Delicate wispy high-altitude cirrus streaks in the upper sky dome (y: 12%..44%)
    for (let i = 0; i < 22; i++) {
      const cx = hash2(i, 91) * w;
      const cy = h * (0.14 + hash2(i, 92) * 0.28);
      const cw = 34 + hash2(i, 93) * 68;
      const ch = 4 + hash2(i, 94) * 8;
      const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, cw * 0.5);
      g.addColorStop(0, "rgba(255,255,255,0.11)");
      g.addColorStop(0.6, "rgba(255,255,255,0.04)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ch / Math.max(4, cw * 0.5));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, cw * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  });
}

/** Soft translucent horizontal mist ribbon texture for atmospheric mountain valleys. */
export function getValleyMistTexture(tint = "#E2E8F0"): THREE.CanvasTexture {
  return cachedCanvasTexture(`valley-mist:${tint}`, 256, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const base = new THREE.Color(tint);
    const r = Math.round(base.r * 255);
    const g = Math.round(base.g * 255);
    const b = Math.round(base.b * 255);
    const vGrad = ctx.createLinearGradient(0, 0, 0, h);
    vGrad.addColorStop(0, `rgba(${r},${g},${b},0)`);
    vGrad.addColorStop(0.45, `rgba(${r},${g},${b},0.34)`);
    vGrad.addColorStop(0.75, `rgba(${r},${g},${b},0.22)`);
    vGrad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, w, h);

    // Soft rolling mist puffs
    for (let i = 0; i < 14; i++) {
      const px = hash2(i, 101) * w;
      const py = h * (0.35 + hash2(i, 102) * 0.35);
      const pr = 26 + hash2(i, 103) * 34;
      const pg = ctx.createRadialGradient(px, py, 2, px, py, pr);
      pg.addColorStop(0, `rgba(${r},${g},${b},0.24)`);
      pg.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export type GroundKind = "asphalt" | "water" | "wood" | "tile" | "cobble" | "sand" | "grass" | "dirt" | "tissue" | "seabed";

/** Real-world metres covered by one ground texture tile (wood: 8 planks of 0.25 m). */
export const GROUND_TILE_METRES: Record<GroundKind, number> = {
  wood: 2.0,
  tile: 2.4,
  cobble: 1.6,
  asphalt: 4.0,
  water: 6.0,
  sand: 3.5,
  grass: 3.0,
  dirt: 3.0,
  tissue: 2.6,
  seabed: 3.6,
};

/** Tangent-space normal map derived from a colour canvas's luminance heightfield. */
function canvasToNormalTexture(src: HTMLCanvasElement, strength: number, repeat?: [number, number]): THREE.DataTexture {
  const w = src.width;
  const h = src.height;
  const ctx = src.getContext("2d");
  const heights = new Float32Array(w * h);
  if (ctx) {
    const img = ctx.getImageData(0, 0, w, h).data;
    for (let i = 0; i < w * h; i++) {
      const r = img[i * 4]! / 255;
      const g = img[i * 4 + 1]! / 255;
      const b = img[i * 4 + 2]! / 255;
      heights[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    }
  } else {
    heights.fill(0.5);
  }
  const rgba = heightfieldToNormalRGBA(heights, w, h, strength);
  const tex = new THREE.DataTexture(rgba, w, h, THREE.RGBAFormat);
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

const groundCache = new Map<
  string,
  {
    map: THREE.CanvasTexture;
    bumpMap: THREE.CanvasTexture | null;
    normalMap: THREE.DataTexture | null;
    roughnessMap: THREE.DataTexture | null;
  }
>();

/** World-scaled 512px ground texture plus paired tangent-space normal, roughness, and legacy bump maps covering `planeSize` metres. */
export function getGroundTextures(
  kind: GroundKind,
  baseColor: string,
  planeSize: [number, number],
): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture | null;
  normalMap: THREE.DataTexture | null;
  roughnessMap: THREE.DataTexture | null;
} {
  const repeat = worldRepeat(planeSize, GROUND_TILE_METRES[kind]);
  const key = `${kind}:${baseColor}:${repeat.join("x")}`;
  const hit = groundCache.get(key);
  if (hit) return hit;
  const canvas = drawCanvas(512, (ctx, w, h) => drawGround(ctx, w, h, kind, baseColor));
  const normalStrength = kind === "cobble" || kind === "wood" ? 2.4 : kind === "asphalt" || kind === "dirt" ? 1.8 : 1.4;
  const roughKind =
    kind === "wood"
      ? "wood"
      : kind === "cobble"
        ? "stone"
        : kind === "asphalt"
          ? "asphalt"
          : kind === "sand" || kind === "seabed"
            ? "sand"
            : kind === "grass"
              ? "foliage"
              : "rock";
  const out = {
    map: toTexture(canvas, true, repeat),
    bumpMap: kind === "water" ? null : toTexture(greyscale(canvas), false, repeat),
    normalMap: kind === "water" ? null : canvasToNormalTexture(canvas, normalStrength, repeat),
    roughnessMap: kind === "water" ? null : getSurfaceRoughnessMap(roughKind),
  };
  groundCache.set(key, out);
  return out;
}

/** Procedural illustrated ground textures (asphalt, water ripples, wood planks, architectural tiles, cobblestone). */
function drawGround(ctx: CanvasRenderingContext2D, w: number, h: number, kind: GroundKind, baseColor: string): void {
  {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, w, h);

    if (kind === "water") {
      // Painterly stylized water bands + gentle bright wave streaks
      for (let y = 0; y < h; y += 16) {
        ctx.fillStyle = y % 32 === 0 ? "rgba(255,255,255,0.08)" : "rgba(10,20,38,0.08)";
        ctx.fillRect(0, y, w, 6);
      }
      ctx.strokeStyle = "rgba(224,242,254,0.28)";
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 18; i++) {
        const rx = hash2(i, 1) * w;
        const ry = hash2(i, 2) * h;
        const rw = 24 + hash2(i, 3) * 42;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.quadraticCurveTo(rx + rw * 0.5, ry - 4, rx + rw, ry);
        ctx.stroke();
      }
      return;
    }

    if (kind === "wood") {
      const plankH = 32;
      for (let row = 0; row < h / plankH; row++) {
        const y = row * plankH;
        const shade = (hash2(row, 4) - 0.5) * 0.14;
        ctx.fillStyle = shade > 0 ? `rgba(255,245,230,${shade})` : `rgba(15,10,5,${-shade})`;
        ctx.fillRect(0, y, w, plankH);
        ctx.strokeStyle = "rgba(25,15,8,0.28)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
        // Plank end joint
        const jx = ((row * 97) % (w - 40)) + 20;
        ctx.beginPath();
        ctx.moveTo(jx, y);
        ctx.lineTo(jx, y + plankH);
        ctx.stroke();
      }
      return;
    }

    if (kind === "tile") {
      const step = 64;
      for (let gx = 0; gx < w; gx += step) {
        for (let gy = 0; gy < h; gy += step) {
          const checker = ((gx / step) + (gy / step)) % 2 === 0;
          ctx.fillStyle = checker ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.05)";
          ctx.fillRect(gx, gy, step, step);
        }
      }
      ctx.strokeStyle = "rgba(15,23,42,0.16)";
      ctx.lineWidth = 2;
      for (let i = 0; i <= w; i += step) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }
      return;
    }

    if (kind === "sand") {
      // Low-frequency wind-drift tonal patches to break up tiling
      for (let i = 0; i < 14; i++) {
        const cx = hash2(i, 27) * w;
        const cy = hash2(i, 28) * h;
        const r = 36 + hash2(i, 29) * 52;
        const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
        g.addColorStop(0, i % 2 === 0 ? "rgba(255,248,225,0.12)" : "rgba(135,96,48,0.11)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Soft wind-blown sand ripples + subtle warm grain
      ctx.strokeStyle = "rgba(255,250,235,0.22)";
      ctx.lineWidth = 5;
      for (let y = 16; y < h; y += 36) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(w * 0.28, y - 9, w * 0.68, y + 9, w, y);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(120,85,40,0.12)";
      ctx.lineWidth = 3;
      for (let y = 22; y < h; y += 36) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(w * 0.28, y - 8, w * 0.68, y + 8, w, y);
        ctx.stroke();
      }
      for (let i = 0; i < 220; i++) {
        const px = hash2(i, 31) * w;
        const py = hash2(i, 32) * h;
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.14)" : "rgba(110,75,35,0.14)";
        ctx.fillRect(px, py, 2.5, 2.5);
      }
      return;
    }

    if (kind === "grass") {
      // Soft meadow tonal patches + multi-scale organic variation
      for (let i = 0; i < 24; i++) {
        const cx = hash2(i, 41) * w;
        const cy = hash2(i, 42) * h;
        const r = 30 + hash2(i, 43) * 52;
        const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
        g.addColorStop(0, i % 3 === 0 ? "rgba(235,255,190,0.12)" : i % 3 === 1 ? "rgba(15,50,25,0.12)" : "rgba(130,115,65,0.08)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      for (let i = 0; i < 110; i++) {
        const bx = hash2(i, 44) * w;
        const by = hash2(i, 45) * h;
        ctx.strokeStyle = i % 3 === 0 ? "rgba(230,255,190,0.24)" : "rgba(15,45,20,0.24)";
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx - 3.5, by - 10);
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + 3.5, by - 9);
        ctx.stroke();
      }
      return;
    }

    if (kind === "seabed") {
      // Soft undulating sandy ocean floor ripples
      for (let y = 12; y < h; y += 26) {
        ctx.strokeStyle = "rgba(8,32,52,0.14)";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(w * 0.3, y - 8, w * 0.7, y + 8, w, y);
        ctx.stroke();
        ctx.strokeStyle = "rgba(186,230,253,0.10)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, y + 4);
        ctx.bezierCurveTo(w * 0.3, y - 4, w * 0.7, y + 12, w, y + 4);
        ctx.stroke();
      }
      // Soft dappled underwater caustic light patches (no hard circle outlines)
      for (let i = 0; i < 24; i++) {
        const cx = hash2(i, 71) * w;
        const cy = hash2(i, 72) * h;
        const r = 18 + hash2(i, 73) * 30;
        const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
        grad.addColorStop(0, "rgba(186,230,253,0.16)");
        grad.addColorStop(0.6, "rgba(125,211,252,0.06)");
        grad.addColorStop(1, "rgba(125,211,252,0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Fine seabed pebbles & shell grit
      for (let i = 0; i < 75; i++) {
        const px = hash2(i, 76) * w;
        const py = hash2(i, 77) * h;
        ctx.fillStyle = i % 2 === 0 ? "rgba(224,242,254,0.16)" : "rgba(12,38,60,0.18)";
        ctx.beginPath();
        ctx.arc(px, py, 1.4 + hash2(i, 78) * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (kind === "tissue") {
      // Organic cellular / mucosal surface with soft rounded cushions and fine capillaries
      for (let i = 0; i < 32; i++) {
        const cx = hash2(i, 61) * w;
        const cy = hash2(i, 62) * h;
        const r = 18 + hash2(i, 63) * 28;
        const grad = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r);
        grad.addColorStop(0, "rgba(255,240,245,0.18)");
        grad.addColorStop(0.65, "rgba(255,210,220,0.03)");
        grad.addColorStop(1, "rgba(65,12,24,0.20)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(85,14,28,0.18)";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      for (let i = 0; i < 12; i++) {
        const sx = hash2(i, 64) * w;
        const sy = hash2(i, 65) * h;
        const mx = sx + (hash2(i, 66) - 0.5) * 80;
        const my = sy + (hash2(i, 67) - 0.5) * 80;
        const ex = mx + (hash2(i, 68) - 0.5) * 60;
        const ey = my + (hash2(i, 69) - 0.5) * 60;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(mx, my, ex, ey);
        ctx.stroke();
      }
      return;
    }

    if (kind === "dirt") {
      // Organic packed soil patches + scattered pebbles
      for (let i = 0; i < 20; i++) {
        const cx = hash2(i, 51) * w;
        const cy = hash2(i, 52) * h;
        const r = 28 + hash2(i, 53) * 42;
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,235,205,0.07)" : "rgba(25,15,8,0.1)";
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 90; i++) {
        const px = hash2(i, 54) * w;
        const py = hash2(i, 55) * h;
        const pr = 2 + hash2(i, 56) * 4.5;
        ctx.fillStyle = i % 3 === 0 ? "rgba(210,195,175,0.22)" : "rgba(35,22,12,0.24)";
        ctx.beginPath();
        ctx.ellipse(px, py, pr, pr * 0.7, hash2(i, 57) * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (kind === "cobble") {
      const rowH = 32;
      const colW = 48;
      for (let row = 0; row < h / rowH; row++) {
        const offset = (row % 2) * (colW / 2);
        for (let col = -1; col <= w / colW + 1; col++) {
          const x = col * colW + offset;
          const y = row * rowH;
          const tint = (hash2(col + 10, row + 10) - 0.5) * 0.14;
          ctx.fillStyle = tint > 0 ? `rgba(255,248,235,${tint})` : `rgba(40,25,15,${-tint})`;
          ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
          ctx.strokeStyle = "rgba(45,30,18,0.2)";
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 1, y + 1, colW - 2, rowH - 2);
        }
      }
      return;
    }

    // Default "asphalt": clean weathered charcoal tarmac/concrete aggregate (never tiles yellow highway stripes)
    for (let i = 0; i < 650; i++) {
      const gx = hash2(i, 7) * w;
      const gy = hash2(i, 11) * h;
      const bright = hash2(i, 13) > 0.5;
      ctx.fillStyle = bright ? "rgba(255,255,255,0.06)" : "rgba(10,15,25,0.09)";
      ctx.fillRect(gx, gy, 3, 3);
    }
    // Subtle concrete/tarmac expansion joints
    ctx.strokeStyle = "rgba(15,23,42,0.11)";
    ctx.lineWidth = 2;
    for (let i = 0; i <= w; i += 256) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(w, i);
      ctx.stroke();
    }
  }
}

/** Procedural roof texture (overlapping clay tiles, weathered wood shingles, or layered nipa thatch). */
export function getRoofTexture(
  style: "tile" | "shingle" | "thatch",
  baseColor: string,
): THREE.CanvasTexture {
  return cachedCanvasTexture(
    `roof:${style}:${baseColor}`,
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = baseColor;
      ctx.fillRect(0, 0, w, h);

      if (style === "tile") {
        const rowH = 32;
        const colW = 32;
        for (let r = 0; r < h / rowH; r++) {
          const y = r * rowH;
          for (let c = 0; c < w / colW; c++) {
            const x = c * colW;
            const tint = (hash2(c + 3, r + 7) - 0.5) * 0.16;
            ctx.fillStyle = tint > 0 ? `rgba(255,245,230,${tint})` : `rgba(20,10,5,${-tint})`;
            ctx.fillRect(x, y, colW, rowH);
            // Curved barrel highlight
            const g = ctx.createLinearGradient(x, y, x + colW, y);
            g.addColorStop(0, "rgba(0,0,0,0.22)");
            g.addColorStop(0.45, "rgba(255,255,255,0.14)");
            g.addColorStop(1, "rgba(0,0,0,0.22)");
            ctx.fillStyle = g;
            ctx.fillRect(x, y, colW, rowH);
          }
          // Row overlap shadow lip
          ctx.fillStyle = "rgba(15,10,8,0.32)";
          ctx.fillRect(0, y + rowH - 5, w, 5);
        }
      } else if (style === "shingle") {
        const rowH = 28;
        const colW = 42;
        for (let r = 0; r < Math.ceil(h / rowH); r++) {
          const y = r * rowH;
          const off = (r % 2) * (colW * 0.5);
          for (let c = -1; c <= w / colW + 1; c++) {
            const x = c * colW + off;
            const tint = (hash2(c + 11, r + 13) - 0.5) * 0.18;
            ctx.fillStyle = tint > 0 ? `rgba(255,250,240,${tint})` : `rgba(15,15,20,${-tint})`;
            ctx.fillRect(x + 1, y + 1, colW - 2, rowH - 2);
            ctx.strokeStyle = "rgba(15,15,20,0.26)";
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 1, y + 1, colW - 2, rowH - 2);
          }
          ctx.fillStyle = "rgba(10,12,18,0.24)";
          ctx.fillRect(0, y + rowH - 3, w, 3);
        }
      } else {
        // Layered nipa / straw thatch tiers
        for (let y = 0; y < h; y += 22) {
          ctx.fillStyle = "rgba(25,16,8,0.24)";
          ctx.fillRect(0, y + 18, w, 4);
          ctx.lineWidth = 2;
          for (let x = 0; x < w; x += 6) {
            const jitter = (hash2(x, y) - 0.5) * 4;
            ctx.strokeStyle = x % 12 === 0 ? "rgba(255,240,200,0.16)" : "rgba(35,20,10,0.26)";
            ctx.beginPath();
            ctx.moveTo(x + jitter, y);
            ctx.lineTo(x + jitter * 0.5 + 2, y + 21);
            ctx.stroke();
          }
        }
      }
    },
    [2, 2],
  );
}

/** Procedural architectural exterior wall texture with weathering and subtle bottom foundation AO. */
export function getBuildingWallTexture(
  style: "stucco" | "brick" | "siding" | "bamboo" | "adobe",
  baseColor: string,
): THREE.CanvasTexture {
  return cachedCanvasTexture(`bwall:${style}:${baseColor}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, w, h);

    if (style === "brick") {
      const rowH = 18;
      const colW = 42;
      for (let r = 0; r < Math.ceil(h / rowH); r++) {
        const y = r * rowH;
        const off = (r % 2) * (colW / 2);
        for (let c = -1; c <= w / colW + 1; c++) {
          const x = c * colW + off;
          const tint = (hash2(c + 5, r + 9) - 0.5) * 0.16;
          ctx.fillStyle = tint > 0 ? `rgba(255,240,220,${tint})` : `rgba(25,10,5,${-tint})`;
          ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
        }
        ctx.fillStyle = "rgba(230,222,208,0.28)";
        ctx.fillRect(0, y, w, 2);
      }
    } else if (style === "siding") {
      for (let y = 0; y < h; y += 22) {
        const g = ctx.createLinearGradient(0, y, 0, y + 22);
        g.addColorStop(0, "rgba(255,255,255,0.08)");
        g.addColorStop(0.82, "rgba(0,0,0,0)");
        g.addColorStop(1, "rgba(15,23,42,0.24)");
        ctx.fillStyle = g;
        ctx.fillRect(0, y, w, 22);
      }
    } else if (style === "bamboo") {
      // Woven sawali / bamboo strips
      for (let y = 0; y < h; y += 16) {
        for (let x = 0; x < w; x += 16) {
          const alt = ((x / 16) + (y / 16)) % 2 === 0;
          ctx.fillStyle = alt ? "rgba(255,245,215,0.12)" : "rgba(45,28,12,0.16)";
          ctx.fillRect(x + 1, y + 1, 14, 14);
        }
      }
    } else {
      // Stucco / adobe mottled plaster trowel patches
      for (let i = 0; i < 48; i++) {
        const px = hash2(i, 121) * w;
        const py = hash2(i, 122) * h;
        const pr = 18 + hash2(i, 123) * 34;
        const g = ctx.createRadialGradient(px, py, 2, px, py, pr);
        g.addColorStop(0, i % 2 === 0 ? "rgba(255,250,240,0.11)" : "rgba(45,32,20,0.09)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Subtle ground-contact weathering / ambient occlusion at base of wall
    const baseAo = ctx.createLinearGradient(0, h * 0.72, 0, h);
    baseAo.addColorStop(0, "rgba(20,18,16,0)");
    baseAo.addColorStop(1, "rgba(20,18,16,0.26)");
    ctx.fillStyle = baseAo;
    ctx.fillRect(0, h * 0.72, w, h * 0.28);
  });
}

/** Procedural illustrated building facade with curtain-wall mullions, glass reflections, sills, and cornice lines. */
export function getFacadeTexture(
  baseColor: string,
  litWindows: boolean,
  windowGlow = "#FDE68A",
): THREE.CanvasTexture {
  return cachedCanvasTexture(`facade:${baseColor}:${litWindows}:${windowGlow}`, 512, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, baseColor);
    grad.addColorStop(1, baseColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle top sunlit rim + bottom ambient occlusion gradient
    const topLight = ctx.createLinearGradient(0, 0, 0, h * 0.25);
    topLight.addColorStop(0, "rgba(255,255,255,0.14)");
    topLight.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = topLight;
    ctx.fillRect(0, 0, w, h * 0.25);

    const ao = ctx.createLinearGradient(0, h * 0.68, 0, h);
    ao.addColorStop(0, "rgba(15,23,42,0)");
    ao.addColorStop(1, "rgba(15,23,42,0.34)");
    ctx.fillStyle = ao;
    ctx.fillRect(0, 0, w, h);

    const cols = 4;
    const rows = 5;
    const padX = 18;
    const padY = 20;
    const cellW = (w - padX * 2) / cols;
    const cellH = (h - padY * 2) / rows;

    // Vertical architectural pilasters between window columns
    ctx.fillStyle = "rgba(15,23,42,0.12)";
    for (let c = 0; c <= cols; c++) {
      ctx.fillRect(padX + c * cellW - 2, 0, 4, h);
    }

    for (let r = 0; r < rows; r++) {
      // Floor cornice / spandrel band
      ctx.fillStyle = "rgba(15,23,42,0.2)";
      ctx.fillRect(0, padY + r * cellH - 5, w, 4);
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fillRect(0, padY + r * cellH - 1, w, 2);

      for (let c = 0; c < cols; c++) {
        const wx = padX + c * cellW + 7;
        const wy = padY + r * cellH + 6;
        const ww = cellW - 14;
        const wh = cellH - 15;
        const isLit = litWindows && hash2(c + 3, r + 5) > 0.38;

        // Window pane base (warm lit interior or cool sky-reflective dark glass)
        ctx.fillStyle = isLit ? windowGlow : "rgba(15,23,42,0.52)";
        ctx.fillRect(wx, wy, ww, wh);

        // Diagonal glass reflection highlight
        ctx.fillStyle = isLit ? "rgba(255,255,255,0.28)" : "rgba(186,230,253,0.18)";
        ctx.beginPath();
        ctx.moveTo(wx + 2, wy + wh * 0.72);
        ctx.lineTo(wx + ww * 0.72, wy + 2);
        ctx.lineTo(wx + ww - 2, wy + 2);
        ctx.lineTo(wx + 2, wy + wh - 2);
        ctx.closePath();
        ctx.fill();

        // Recessed dark window reveal + vertical mullion + transom + sunlit lower sill
        ctx.fillStyle = "rgba(15,23,42,0.34)";
        ctx.fillRect(wx - 2, wy - 2, ww + 4, 4);
        ctx.fillStyle = "rgba(29,29,31,0.48)";
        ctx.fillRect(wx, wy + wh * 0.52, ww, 2);
        ctx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
        // Subtle balcony railing / concrete sill ledge below each window
        ctx.fillStyle = "rgba(255,255,255,0.28)";
        ctx.fillRect(wx - 3, wy + wh, ww + 6, 4);
        ctx.fillStyle = "rgba(15,23,42,0.22)";
        ctx.fillRect(wx - 3, wy + wh + 4, ww + 6, 2);

        // Crisp dark window frame
        ctx.strokeStyle = "rgba(29,29,31,0.68)";
        ctx.lineWidth = 2.2;
        ctx.strokeRect(wx, wy, ww, wh);
      }
    }

    // Ground-floor commercial plinth & storefront cornice band at the base
    ctx.fillStyle = "rgba(15,23,42,0.18)";
    ctx.fillRect(0, h - 22, w, 22);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillRect(0, h - 24, w, 3);
  });
}

/** Procedural interior wall texture with subtle paneling and wainscoting. */
export function getWallPanelTexture(baseColor: string, trimColor: string): THREE.CanvasTexture {
  return cachedCanvasTexture(`wall:${baseColor}:${trimColor}`, 512, 512, (ctx, w, h) => {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, w, h);

    // Upper soft gradient
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "rgba(255,255,255,0.08)");
    grad.addColorStop(0.65, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(15,23,42,0.18)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Wainscoting panels in lower third
    ctx.fillStyle = trimColor;
    ctx.fillRect(0, h * 0.68, w, 8);
    ctx.strokeStyle = "rgba(29,29,31,0.32)";
    ctx.lineWidth = 3;
    for (let x = 16; x < w; x += 64) {
      ctx.strokeRect(x, h * 0.74, 48, h * 0.2);
    }
  }, [3, 1]);
}

export interface WindowPaneTextureOpts {
  lighting: string;
  backdrop?: string;
  weather?: string;
  skyTop?: string;
  skyBottom?: string;
  variant?: number;
}

/**
 * Illustrated exterior-view window glass texture with lighting-aware sky gradient,
 * clouds/stars/moon, backdrop silhouettes (skyline/mountains/town/forest/palms),
 * weather effects (rain/snow/mist), recessed shadow vignette, and diagonal glass sheen.
 */
export function getWindowPaneTexture(opts: WindowPaneTextureOpts): THREE.CanvasTexture {
  const {
    lighting,
    backdrop = "none",
    weather = "none",
    skyTop = "",
    skyBottom = "",
    variant = 0,
  } = opts;
  const v = ((variant % 5) + 5) % 5;
  const key = `winpane:${lighting}:${backdrop}:${weather}:${skyTop}:${skyBottom}:${v}`;

  return cachedCanvasTexture(key, 512, 512, (ctx, w, h) => {
    const isNight = lighting === "night" || lighting === "noir";
    const isGolden = lighting === "golden";
    const isDramatic = lighting === "dramatic";

    // 1. Sky gradient
    const defaultStops: [string, string, string] =
      lighting === "night"
        ? ["#070D1F", "#152546", "#233C63"]
        : lighting === "noir"
          ? ["#0A0F1C", "#1B263B", "#334155"]
          : lighting === "golden"
            ? ["#48538A", "#E98A3E", "#FDE68A"]
            : lighting === "dramatic"
              ? ["#1E293B", "#475569", "#C5895A"]
              : ["#3B82F6", "#7CC4FA", "#E0F2FE"];

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, skyTop || defaultStops[0]);
    grad.addColorStop(0.55, defaultStops[1]);
    grad.addColorStop(1, skyBottom || defaultStops[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 2. Celestial & cloud layer (varied per window index so bays read as one continuous view)
    if (isNight) {
      // Twinkling starfield
      for (let i = 0; i < 22; i++) {
        const sx = hash2(i + v * 13, 7) * (w - 20) + 10;
        const sy = hash2(i + v * 13, 19) * (h * 0.58) + 8;
        const sr = 0.8 + hash2(i, v + 3) * 1.4;
        ctx.fillStyle = `rgba(241, 245, 249, ${0.45 + hash2(i, 31) * 0.5})`;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      // Glowing crescent moon on one bay
      if (v === 1 || v === 3) {
        const mx = v === 1 ? w * 0.68 : w * 0.34;
        const my = h * 0.24;
        const glow = ctx.createRadialGradient(mx, my, 4, mx, my, 38);
        glow.addColorStop(0, "rgba(254, 249, 195, 0.32)");
        glow.addColorStop(1, "rgba(254, 249, 195, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(mx, my, 38, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#FEF9C3";
        ctx.beginPath();
        ctx.arc(mx, my, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = skyTop || defaultStops[0];
        ctx.beginPath();
        ctx.arc(mx + 6, my - 3, 13, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Soft golden sun glow on center/side bay
      if (isGolden && (v === 0 || v === 2)) {
        const sunX = v === 2 ? w * 0.52 : w * 0.72;
        const sunY = h * 0.56;
        const sg = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 72);
        sg.addColorStop(0, "rgba(255, 251, 235, 0.85)");
        sg.addColorStop(0.35, "rgba(253, 224, 71, 0.38)");
        sg.addColorStop(1, "rgba(251, 146, 60, 0)");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(sunX, sunY, 72, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft illustrated clouds
      const cloudColor = isDramatic
        ? "rgba(203, 213, 225, 0.32)"
        : isGolden
          ? "rgba(254, 240, 199, 0.62)"
          : "rgba(255, 255, 255, 0.76)";
      const cloudShift = (v * 57) % w;
      const drawCloud = (cx: number, cy: number, s: number) => {
        ctx.fillStyle = cloudColor;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 34 * s, 12 * s, 0, 0, Math.PI * 2);
        ctx.ellipse(cx - 18 * s, cy + 3 * s, 20 * s, 9 * s, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 20 * s, cy + 4 * s, 22 * s, 9 * s, 0, 0, Math.PI * 2);
        ctx.fill();
      };
      drawCloud(((cloudShift + 45) % (w + 60)) - 30, h * (0.22 + (v % 2) * 0.08), 1.0);
      drawCloud(((cloudShift + 170) % (w + 60)) - 30, h * (0.38 - (v % 3) * 0.04), 0.78);
    }

    // 3. Exterior backdrop silhouette along the lower third
    const silFar = isNight ? "#0F172A" : isGolden ? "#6B4258" : isDramatic ? "#334155" : "#7BA3C7";
    const silNear = isNight ? "#090E1A" : isGolden ? "#4A2C40" : isDramatic ? "#1E293B" : "#567EA3";

    if (backdrop === "skyline") {
      // Distant high-rise skyline with tiny lit windows
      const cols = 6;
      const bw = w / cols;
      for (let i = 0; i < cols; i++) {
        const bh = 55 + hash2(i + v * 7, 11) * 78;
        const bx = i * bw - 2;
        const by = h - bh;
        ctx.fillStyle = i % 2 === 0 ? silNear : silFar;
        ctx.fillRect(bx, by, bw + 4, bh);
        // Rooftop spire/antenna on tallest towers
        if (bh > 105) {
          ctx.fillRect(bx + bw * 0.45, by - 14, 3, 14);
        }
        // Lit office windows
        const winCol = isNight || isGolden || isDramatic ? "rgba(253, 224, 130, 0.78)" : "rgba(224, 242, 254, 0.42)";
        ctx.fillStyle = winCol;
        for (let wy = by + 8; wy < h - 8; wy += 10) {
          for (let wx = bx + 6; wx < bx + bw - 6; wx += 9) {
            if (hash2(wx + v * 17, wy) > (isNight ? 0.42 : 0.55)) {
              ctx.fillRect(wx, wy, 4, 5);
            }
          }
        }
      }
    } else if (backdrop === "mountains") {
      // Two layered mountain ridges
      ctx.fillStyle = silFar;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 32) {
        const peak = h * 0.64 - Math.abs(Math.sin((x + v * 48) * 0.022)) * 44;
        ctx.lineTo(x, peak);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = silNear;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 28) {
        const peak = h * 0.76 - Math.abs(Math.cos((x + v * 64) * 0.028)) * 30;
        ctx.lineTo(x, peak);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    } else if (backdrop === "town") {
      // Historic gabled rooftops + occasional church spire
      const houses = 5;
      const hw = w / houses;
      for (let i = 0; i < houses; i++) {
        const hx = i * hw;
        const wallH = 34 + hash2(i + v * 5, 13) * 26;
        const roofH = 18 + hash2(i + v * 5, 29) * 16;
        ctx.fillStyle = i % 2 === 0 ? silNear : silFar;
        ctx.fillRect(hx - 1, h - wallH, hw + 2, wallH);
        ctx.beginPath();
        ctx.moveTo(hx - 3, h - wallH);
        ctx.lineTo(hx + hw * 0.5, h - wallH - roofH);
        ctx.lineTo(hx + hw + 3, h - wallH);
        ctx.closePath();
        ctx.fill();
        if (isNight || isGolden) {
          ctx.fillStyle = "rgba(253, 224, 130, 0.72)";
          ctx.fillRect(hx + hw * 0.38, h - wallH + 10, 6, 8);
        }
      }
    } else if (backdrop === "forest" || backdrop === "palms") {
      // Organic foliage / treetop silhouettes along lower horizon
      ctx.fillStyle = isNight ? "#0B1F1A" : isGolden ? "#3D3B30" : "#3E6B52";
      ctx.fillRect(0, h * 0.82, w, h * 0.18);
      for (let i = 0; i < 9; i++) {
        const tx = (i * 32 + v * 19) % (w + 24) - 12;
        const tr = 18 + hash2(i + v, 41) * 16;
        ctx.beginPath();
        ctx.arc(tx, h * 0.82 - tr * 0.35, tr, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Soft atmospheric horizon glow band so even "none" backdrop feels grounded
      const hGrad = ctx.createLinearGradient(0, h * 0.74, 0, h);
      hGrad.addColorStop(0, "rgba(255,255,255,0)");
      hGrad.addColorStop(1, isNight ? "rgba(15,23,42,0.48)" : "rgba(255,255,255,0.28)");
      ctx.fillStyle = hGrad;
      ctx.fillRect(0, h * 0.74, w, h * 0.26);
    }

    // 4. Weather effects on the glass
    if (weather === "rain") {
      ctx.strokeStyle = "rgba(226, 232, 240, 0.42)";
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 34; i++) {
        const rx = hash2(i + v * 11, 3) * w;
        const ry = hash2(i + v * 11, 17) * h;
        const len = 14 + hash2(i, 23) * 18;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - len * 0.22, ry + len);
        ctx.stroke();
      }
    } else if (weather === "snow") {
      ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
      for (let i = 0; i < 30; i++) {
        const sx = hash2(i + v * 9, 5) * w;
        const sy = hash2(i + v * 9, 19) * h;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.5 + hash2(i, 7) * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle frosted lower corner glow
      const frost = ctx.createLinearGradient(0, h * 0.82, 0, h);
      frost.addColorStop(0, "rgba(255,255,255,0)");
      frost.addColorStop(1, "rgba(241,245,249,0.52)");
      ctx.fillStyle = frost;
      ctx.fillRect(0, h * 0.82, w, h * 0.18);
    } else if (weather === "mist") {
      const mist = ctx.createLinearGradient(0, h * 0.45, 0, h);
      mist.addColorStop(0, "rgba(226,232,240,0)");
      mist.addColorStop(1, "rgba(226,232,240,0.58)");
      ctx.fillStyle = mist;
      ctx.fillRect(0, h * 0.45, w, h * 0.55);
    }

    // 5. Diagonal illustrated glass reflection streaks
    ctx.fillStyle = isNight ? "rgba(186, 230, 253, 0.09)" : "rgba(255, 255, 255, 0.22)";
    ctx.beginPath();
    ctx.moveTo(w * 0.08, h * 0.88);
    ctx.lineTo(w * 0.72, h * 0.04);
    ctx.lineTo(w * 0.88, h * 0.04);
    ctx.lineTo(w * 0.24, h * 0.88);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = isNight ? "rgba(186, 230, 253, 0.06)" : "rgba(255, 255, 255, 0.14)";
    ctx.beginPath();
    ctx.moveTo(w * 0.42, h * 0.96);
    ctx.lineTo(w * 0.94, h * 0.28);
    ctx.lineTo(w * 0.99, h * 0.28);
    ctx.lineTo(w * 0.49, h * 0.96);
    ctx.closePath();
    ctx.fill();

    // 6. Soft recessed inner-edge shadow vignette
    const edge = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.28, w * 0.5, h * 0.5, w * 0.72);
    edge.addColorStop(0, "rgba(0,0,0,0)");
    edge.addColorStop(1, "rgba(15,23,42,0.28)");
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, w, h);
  });
}

/**
 * Illustrated stained-glass window texture with jewel-toned leaded mosaic panels,
 * central gothic medallion rose, and lighting-reactive backlit glow.
 */
export function getStainedGlassTexture(
  lighting: string,
  variant = 0,
): THREE.CanvasTexture {
  const v = ((variant % 3) + 3) % 3;
  return cachedCanvasTexture(`stained-glass:${lighting}:${v}`, 512, 512, (ctx, w, h) => {
    const isNight = lighting === "night" || lighting === "noir" || lighting === "candlelit" || lighting === "storm";
    const isGolden = lighting === "golden" || lighting === "sunset";

    const palette = isNight
      ? ["#1E3A8A", "#4C1D95", "#7F1D1D", "#115E59", "#78350F"]
      : isGolden
        ? ["#D97706", "#DC2626", "#2563EB", "#F59E0B", "#059669"]
        : ["#2563EB", "#DC2626", "#EAB308", "#0D9488", "#7C3AED"];

    // Deep base fill
    ctx.fillStyle = isNight ? "#0F172A" : "#1E293B";
    ctx.fillRect(0, 0, w, h);

    // Outer jewel border tiles
    const border = 26;
    const step = 28;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const isEdge = x < border || x >= w - border || y < border || y >= h - border;
        const idx = (Math.floor(x / step) + Math.floor(y / step) + v) % palette.length;
        ctx.fillStyle = isEdge ? palette[(idx + 2) % palette.length]! : palette[idx]!;
        ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      }
    }

    // Inner vertical lancet panels
    const panelGrad = ctx.createLinearGradient(0, 0, 0, h);
    panelGrad.addColorStop(0, isGolden ? "rgba(254, 240, 138, 0.35)" : isNight ? "rgba(96, 165, 250, 0.12)" : "rgba(255, 255, 255, 0.24)");
    panelGrad.addColorStop(0.5, "rgba(0,0,0,0)");
    panelGrad.addColorStop(1, "rgba(15, 23, 42, 0.35)");
    ctx.fillStyle = panelGrad;
    ctx.fillRect(border, border, w - border * 2, h - border * 2);

    // Central gothic rose medallion
    const cx = w * 0.5;
    const cy = h * 0.34;
    const rOuter = 54;
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter + 5, 0, Math.PI * 2);
    ctx.fill();

    // 8 stained-glass petals around the medallion
    for (let i = 0; i < 8; i++) {
      const a0 = (i * Math.PI) / 4;
      const a1 = a0 + Math.PI / 4;
      ctx.fillStyle = palette[(i + v) % palette.length]!;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, rOuter, a0, a1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    // Glowing center jewel
    ctx.fillStyle = isNight ? "#60A5FA" : "#FDE047";
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 4;
    ctx.stroke();

    // Lower gothic diamond lancet tracery
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 5;
    ctx.strokeRect(border, border, w - border * 2, h - border * 2);
    ctx.beginPath();
    ctx.moveTo(w * 0.5, cy + rOuter + 5);
    ctx.lineTo(w * 0.5, h - border);
    ctx.moveTo(border, h * 0.68);
    ctx.lineTo(w - border, h * 0.68);
    ctx.stroke();

    // Subtle sunlit diagonal sheen
    ctx.fillStyle = isNight ? "rgba(186, 230, 253, 0.08)" : "rgba(255, 255, 255, 0.2)";
    ctx.beginPath();
    ctx.moveTo(w * 0.1, h * 0.85);
    ctx.lineTo(w * 0.78, h * 0.08);
    ctx.lineTo(w * 0.9, h * 0.08);
    ctx.lineTo(w * 0.22, h * 0.85);
    ctx.closePath();
    ctx.fill();
  });
}

const proceduralMapCache = new Map<string, THREE.DataTexture>();

/**
 * Deterministic tileable surface height/grain sample in [0, 1] for procedural normal, bump, and roughness maps.
 * Works identically in Node and browser without DOM dependencies.
 */
export function proceduralSurfaceSample(kind: string, x: number, y: number, size = 256): number {
  const u = (x / size) * 8;
  const v = (y / size) * 8;
  if (kind === "wood") {
    const warp = tileFbm2D(u * 0.5, v * 0.5, 4, 4, 3, 11) * 2.2;
    const rings = 0.5 + 0.34 * Math.sin((v * 3.2 + warp) * Math.PI) + 0.12 * tileFbm2D(u * 2, v * 0.5, 16, 4, 3, 19);
    const seam = y % Math.max(16, Math.round(size / 8)) <= 1 ? -0.38 : 0;
    return Math.max(0, Math.min(1, rings + seam));
  }
  if (kind === "bark") {
    const furrow = tileRidged2D(u * 2.5, v * 0.45, 20, 4, 4, 31);
    const fine = tileFbm2D(u * 2, v * 1.5, 16, 12, 3, 37);
    return Math.max(0, Math.min(1, furrow * 0.72 + fine * 0.28));
  }
  if (kind === "rock") {
    const strata = tileRidged2D(u * 0.75, v * 1.5, 6, 12, 4, 43);
    const crag = tileWorley2D(u * 1.0, v * 1.0, 8, 8, 47);
    const grit = tileFbm2D(u * 2, v * 2, 16, 16, 3, 53);
    return Math.max(0, Math.min(1, strata * 0.5 + (1 - crag) * 0.28 + grit * 0.22));
  }
  if (kind === "stone" || kind === "brick") {
    const rowH = Math.max(12, Math.round(size / (kind === "brick" ? 10 : 8)));
    const colW = Math.max(20, Math.round(size / (kind === "brick" ? 5 : 4)));
    const row = Math.floor(y / rowH);
    const shift = (row % 2) * Math.floor(colW / 2);
    const mortar = y % rowH <= 2 || (x + shift) % colW <= 2;
    if (mortar) return 0.14 + tileFbm2D(u * 2, v * 2, 16, 16, 2, 61) * 0.1;
    const blockVar = hash2(Math.floor(((x + shift) % size) / colW), row) * 0.16;
    const grain = tileFbm2D(u * 2, v * 2, 16, 16, 3, 67);
    return Math.max(0, Math.min(1, 0.48 + blockVar + (grain - 0.5) * 0.36));
  }
  if (kind === "roof-tile") {
    const rowH = Math.max(16, Math.round(size / 8));
    const colW = Math.max(16, Math.round(size / 8));
    const ly = (y % rowH) / rowH;
    const lx = (x % colW) / colW;
    // Overlapping Spanish/terracotta barrel curve + lower lip shadow step
    const arch = Math.sin(lx * Math.PI);
    const overlap = ly < 0.14 ? 0.18 : 0.45 + ly * 0.28;
    const clay = tileFbm2D(u * 2, v * 2, 16, 16, 2, 73) * 0.12;
    return Math.max(0, Math.min(1, overlap + arch * 0.26 + clay));
  }
  if (kind === "stucco" || kind === "plaster") {
    const trowel = tileFbm2D(u * 1.25, v * 1.25, 10, 10, 4, 83);
    const pits = tileWorley2D(u * 2.5, v * 2.5, 20, 20, 89);
    return Math.max(0, Math.min(1, trowel * 0.78 + pits * 0.22));
  }
  if (kind === "asphalt") {
    const agg = tileWorley2D(u * 3, v * 3, 24, 24, 97);
    const wear = tileFbm2D(u * 1.5, v * 1.5, 12, 12, 4, 101);
    return Math.max(0, Math.min(1, (1 - agg) * 0.45 + wear * 0.55));
  }
  if (kind === "sand") {
    const ripple = 0.5 + 0.32 * Math.sin(v * Math.PI * 2 + tileFbm2D(u * 0.5, v * 0.5, 4, 4, 2, 107) * 2.2);
    const grains = tileFbm2D(u * 3, v * 3, 24, 24, 2, 109) * 0.22;
    return Math.max(0, Math.min(1, ripple * 0.78 + grains));
  }
  if (kind === "snow") {
    const drift = tileFbm2D(u * 0.75, v * 0.75, 6, 6, 3, 113);
    const sparkle = tileFbm2D(u * 3, v * 3, 24, 24, 2, 127) * 0.16;
    return Math.max(0, Math.min(1, 0.42 + drift * 0.42 + sparkle));
  }
  if (kind === "fabric" || kind === "cloth" || kind === "thatch") {
    if (kind === "thatch") {
      const reeds = tileRidged2D(u * 3, v * 0.75, 24, 6, 3, 131);
      const tier = (y % Math.max(20, Math.round(size / 6))) < 3 ? -0.25 : 0;
      return Math.max(0, Math.min(1, reeds * 0.85 + 0.1 + tier));
    }
    const warp = Math.sin(x * 1.1) * 0.2;
    const weft = Math.sin(y * 1.1) * 0.2;
    const grain = tileFbm2D(u * 2, v * 2, 16, 16, 2, 137) * 0.16;
    return Math.max(0, Math.min(1, 0.5 + warp + weft + grain));
  }
  if (kind === "metal") {
    const streak = hash2(0, y) * 0.2 + tileFbm2D(u * 0.5, v * 3, 4, 24, 2, 149) * 0.22;
    return Math.max(0, Math.min(1, 0.42 + streak));
  }
  if (kind === "foliage") {
    const leaves = 1 - tileWorley2D(u * 2, v * 2, 16, 16, 151);
    const clump = tileFbm2D(u * 1, v * 1, 8, 8, 3, 157);
    return Math.max(0, Math.min(1, leaves * 0.55 + clump * 0.45));
  }
  if (kind === "paper") {
    const soft = tileFbm2D(u * 1.5, v * 1.5, 12, 12, 3, 163);
    return Math.max(0, Math.min(1, 0.35 + soft * 0.3));
  }
  if (kind === "terracotta") {
    // Unglazed wheel-thrown clay: subtle horizontal wheel rings + fine mineral grit
    const rings = 0.5 + 0.16 * Math.sin(v * Math.PI * 5 + tileFbm2D(u * 0.5, v * 0.5, 4, 4, 2, 173) * 1.2);
    const grit = tileFbm2D(u * 3, v * 3, 24, 24, 3, 179) * 0.24;
    const pores = tileWorley2D(u * 3.5, v * 3.5, 28, 28, 181) * 0.14;
    return Math.max(0, Math.min(1, rings * 0.68 + grit + pores));
  }
  if (kind === "ceramic-glazed") {
    // Smooth glazed porcelain with subtle kiln micro-undulation
    const glaze = tileFbm2D(u * 0.75, v * 0.75, 6, 6, 2, 191);
    const speckle = tileFbm2D(u * 4, v * 4, 32, 32, 2, 193) * 0.08;
    return Math.max(0, Math.min(1, 0.44 + glaze * 0.14 + speckle));
  }
  if (kind === "wicker") {
    // Woven rattan/bamboo basket weave: alternating over-under strips with crevice AO
    const cell = Math.max(12, Math.round(size / 12));
    const gx = Math.floor(x / cell);
    const gy = Math.floor(y / cell);
    const lx = (x % cell) / cell;
    const ly = (y % cell) / cell;
    const horiz = (gx + gy) % 2 === 0;
    const arch = horiz ? Math.sin(lx * Math.PI) * (0.65 + 0.35 * Math.sin(ly * Math.PI)) : Math.sin(ly * Math.PI) * (0.65 + 0.35 * Math.sin(lx * Math.PI));
    const fiber = tileFbm2D(u * 2.5, v * 2.5, 20, 20, 2, 197) * 0.14;
    return Math.max(0, Math.min(1, 0.16 + arch * 0.72 + fiber));
  }
  if (kind === "food-grain") {
    // Steamed rice / fine grains: tight Worley cellular pellets with rounded glossy crowns
    const grains = 1 - tileWorley2D(u * 3.5, v * 3.5, 28, 28, 199);
    const clump = tileFbm2D(u * 1.5, v * 1.5, 12, 12, 2, 211) * 0.2;
    return Math.max(0, Math.min(1, Math.pow(grains, 0.75) * 0.78 + clump));
  }
  if (kind === "food-baked") {
    // Baked bread/cookie crust: porous cellular bubbles + toasted surface variation
    const crumb = tileWorley2D(u * 3, v * 3, 24, 24, 223);
    const crust = tileFbm2D(u * 2, v * 2, 16, 16, 4, 227);
    return Math.max(0, Math.min(1, crust * 0.62 + crumb * 0.38));
  }
  if (kind === "food-fruit") {
    // Organic fruit peel: fine botanical pores and subtle longitudinal fibers
    const fibers = tileFbm2D(u * 0.75, v * 2.5, 6, 20, 3, 229);
    const pores = tileWorley2D(u * 4, v * 4, 32, 32, 233) * 0.18;
    return Math.max(0, Math.min(1, 0.38 + fibers * 0.42 + pores));
  }
  if (kind === "food-sauce") {
    // Thick glossy sauce/ketchup: smooth organic surface ripples
    const ripple = tileFbm2D(u * 1.25, v * 1.25, 10, 10, 3, 239);
    return Math.max(0, Math.min(1, 0.42 + ripple * 0.24));
  }
  if (kind === "brushed-metal") {
    // Fine horizontal directional brush streaks for stainless cutlery and cookware
    const streak = hash2(0, y) * 0.24 + tileFbm2D(u * 0.35, v * 4, 4, 32, 2, 241) * 0.22;
    return Math.max(0, Math.min(1, 0.4 + streak));
  }
  return 0.5 + (hash2(x, y) - 0.5) * 0.1;
}

const SURFACE_MAP_KINDS = new Set([
  "wood",
  "stone",
  "brick",
  "fabric",
  "cloth",
  "thatch",
  "metal",
  "plaster",
  "paper",
  "foliage",
  "rock",
  "bark",
  "roof-tile",
  "stucco",
  "asphalt",
  "snow",
  "sand",
  "terracotta",
  "ceramic-glazed",
  "wicker",
  "food-grain",
  "food-baked",
  "food-fruit",
  "food-sauce",
  "brushed-metal",
]);

function buildProceduralDataTexture(cacheKey: string, kind: string, mode: "bump" | "roughness" | "normal"): THREE.DataTexture {
  const hit = proceduralMapCache.get(cacheKey);
  if (hit) return hit;
  const size = 256;
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      heights[y * size + x] = proceduralSurfaceSample(kind, x, y, size);
    }
  }

  let data: Uint8Array;
  if (mode === "normal") {
    const strength =
      kind === "rock" || kind === "bark" || kind === "brick" || kind === "roof-tile" || kind === "wicker"
        ? 2.6
        : kind === "paper" || kind === "metal" || kind === "brushed-metal" || kind === "ceramic-glazed" || kind === "food-sauce"
          ? 1.1
          : 1.9;
    data = heightfieldToNormalRGBA(heights, size, size, strength);
  } else {
    data = new Uint8Array(size * size * 4);
    for (let i = 0; i < size * size; i++) {
      const s = heights[i]!;
      // Roughness map modulates material.roughness (keep near 0.76..1.0 so presets stay predictable)
      const val = mode === "roughness" ? 0.76 + (1 - s) * 0.24 : s;
      const byte = Math.max(0, Math.min(255, Math.round(val * 255)));
      const idx = i * 4;
      data[idx] = byte;
      data[idx + 1] = byte;
      data[idx + 2] = byte;
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  proceduralMapCache.set(cacheKey, tex);
  return tex;
}

/** Cached deterministic procedural tangent-space normal map for core PBR surface kinds. */
export function getSurfaceNormalMap(kind: string): THREE.DataTexture | null {
  if (!SURFACE_MAP_KINDS.has(kind)) return null;
  return buildProceduralDataTexture(`normal:${kind}`, kind, "normal");
}

/** Cached deterministic procedural bump map for core PBR surface kinds (null for smooth/non-textured kinds). */
export function getSurfaceBumpMap(kind: string): THREE.DataTexture | null {
  if (!SURFACE_MAP_KINDS.has(kind)) return null;
  return buildProceduralDataTexture(`bump:${kind}`, kind, "bump");
}

/** Cached deterministic procedural roughness map for core PBR surface kinds (null for smooth/non-textured kinds). */
export function getSurfaceRoughnessMap(kind: string): THREE.DataTexture | null {
  if (!SURFACE_MAP_KINDS.has(kind)) return null;
  return buildProceduralDataTexture(`rough:${kind}`, kind, "roughness");
}

export type ProceduralPbrSet = {
  /** Neutral white-centered albedo modulation map (multiplies material.color for tonal & crevice depth). */
  map: THREE.DataTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  aoMap: THREE.DataTexture;
};

const pbrSetCache = new Map<string, ProceduralPbrSet>();

/**
 * Single-pass cached procedural PBR texture bundle: evaluates the 256x256 surface heightfield once
 * per (kind, finish) and builds synchronized albedo-variation, normal, roughness, and AO DataTextures.
 */
export function getSurfacePbrSet(
  kind: string,
  finish: "clean" | "worn" | "aged" | "wet" = "clean",
): ProceduralPbrSet | null {
  if (!SURFACE_MAP_KINDS.has(kind)) return null;
  const key = `pbrset:${kind}:${finish}`;
  const hit = pbrSetCache.get(key);
  if (hit) return hit;

  const size = 256;
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      heights[y * size + x] = proceduralSurfaceSample(kind, x, y, size);
    }
  }

  const normalStrengthBase =
    kind === "rock" || kind === "bark" || kind === "brick" || kind === "roof-tile"
      ? 2.6
      : kind === "paper" || kind === "metal"
        ? 1.1
        : 1.9;
  const normalStrength =
    finish === "aged" ? normalStrengthBase * 1.2 : finish === "worn" ? normalStrengthBase * 1.1 : normalStrengthBase;
  const normalRGBA = heightfieldToNormalRGBA(heights, size, size, normalStrength);

  const albedoData = new Uint8Array(size * size * 4);
  const roughData = new Uint8Array(size * size * 4);
  const aoData = new Uint8Array(size * size * 4);

  const albedoDarken = finish === "wet" ? 0.84 : finish === "aged" ? 0.91 : finish === "worn" ? 0.95 : 1.0;
  const contrast = finish === "aged" ? 0.24 : finish === "worn" ? 0.19 : 0.14;

  for (let i = 0; i < size * size; i++) {
    const h = heights[i]!;
    const idx = i * 4;

    // Neutral-centered tonal variation with darkened heightfield valleys (crevices/grooves/grain)
    const tonal = Math.max(0.62, Math.min(1.0, (0.94 + (h - 0.5) * contrast * 2) * albedoDarken));
    // Subtle warm/cool shift across ridges vs. recesses for illustrated richness
    const warmR = Math.min(1, tonal * (1 + (h - 0.5) * 0.04));
    const warmG = tonal;
    const warmB = Math.min(1, tonal * (1 - (h - 0.5) * 0.04));
    albedoData[idx] = Math.round(warmR * 255);
    albedoData[idx + 1] = Math.round(warmG * 255);
    albedoData[idx + 2] = Math.round(warmB * 255);
    albedoData[idx + 3] = 255;

    // Roughness modulation (wet increases contrast between glossy flats and rougher crevices)
    const rVal =
      finish === "wet"
        ? 0.52 + (1 - h) * 0.44
        : finish === "aged"
          ? 0.72 + (1 - h) * 0.28
          : 0.76 + (1 - h) * 0.24;
    const rByte = Math.max(0, Math.min(255, Math.round(rVal * 255)));
    roughData[idx] = roughData[idx + 1] = roughData[idx + 2] = rByte;
    roughData[idx + 3] = 255;

    // Micro-AO map: recesses darken subtly while ridges stay 1.0
    const aoVal = Math.max(0.55, Math.min(1.0, 0.72 + h * 0.28));
    const aoByte = Math.round(aoVal * 255);
    aoData[idx] = aoData[idx + 1] = aoData[idx + 2] = aoByte;
    aoData[idx + 3] = 255;
  }

  const makeTex = (data: Uint8Array, srgb: boolean): THREE.DataTexture => {
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1);
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 4;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    return tex;
  };

  const bundle: ProceduralPbrSet = {
    map: makeTex(albedoData, true),
    normalMap: makeTex(normalRGBA, false),
    roughnessMap: makeTex(roughData, false),
    aoMap: makeTex(aoData, false),
  };
  pbrSetCache.set(key, bundle);
  return bundle;
}

let cachedContactShadowTex: THREE.DataTexture | null = null;

/** Deterministic 64x64 radial-gradient alpha texture for grounded contact shadows (zero DOM/network deps). */
export function getContactShadowTexture(): THREE.DataTexture {
  if (cachedContactShadowTex) return cachedContactShadowTex;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  const half = (size - 1) / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const r = Math.min(1, Math.hypot(dx, dy));
      const falloff = (1 - r * r) * (1 - r);
      const alpha = Math.max(0, Math.min(255, Math.round(falloff * 255)));
      const idx = (y * size + x) * 4;
      data[idx] = 18;
      data[idx + 1] = 19;
      data[idx + 2] = 24;
      data[idx + 3] = alpha;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  cachedContactShadowTex = tex;
  return tex;
}

let cachedRectContactShadowTex: THREE.DataTexture | null = null;

/** Deterministic 64x64 rounded-rectangle SDF alpha texture for rectangular furniture/prop contact shadows. */
export function getRectContactShadowTexture(): THREE.DataTexture {
  if (cachedRectContactShadowTex) return cachedRectContactShadowTex;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  const half = (size - 1) / 2;
  const innerHalf = 0.62;
  const cornerR = 0.16;
  const feather = 0.22;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = Math.abs((x - half) / half);
      const py = Math.abs((y - half) / half);
      const qx = Math.max(0, px - (innerHalf - cornerR));
      const qy = Math.max(0, py - (innerHalf - cornerR));
      const dist = Math.hypot(qx, qy) - cornerR;
      const t = Math.max(0, Math.min(1, dist / feather));
      const falloff = (1 - t * t) * (1 - t);
      const alpha = Math.max(0, Math.min(255, Math.round(falloff * 255)));
      const idx = (y * size + x) * 4;
      data[idx] = 18;
      data[idx + 1] = 19;
      data[idx + 2] = 24;
      data[idx + 3] = alpha;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  cachedRectContactShadowTex = tex;
  return tex;
}
