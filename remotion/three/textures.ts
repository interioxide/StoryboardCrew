import * as THREE from "three";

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

/** Smooth illustrated vertical sky gradient dome texture. */
export function getSkyGradientTexture(zenith: string, horizon: string, nadir: string): THREE.CanvasTexture {
  return cachedCanvasTexture(`sky:${zenith}:${horizon}:${nadir}`, 32, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, zenith);
    grad.addColorStop(0.42, zenith);
    grad.addColorStop(0.56, horizon);
    grad.addColorStop(0.68, nadir);
    grad.addColorStop(1.0, nadir);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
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

const groundCache = new Map<string, { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture | null }>();

/** World-scaled 512px ground texture plus a matching bump map (none for water) covering `planeSize` metres. */
export function getGroundTextures(kind: GroundKind, baseColor: string, planeSize: [number, number]): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture | null } {
  const repeat = worldRepeat(planeSize, GROUND_TILE_METRES[kind]);
  const key = `${kind}:${baseColor}:${repeat.join("x")}`;
  const hit = groundCache.get(key);
  if (hit) return hit;
  const canvas = drawCanvas(512, (ctx, w, h) => drawGround(ctx, w, h, kind, baseColor));
  const out = {
    map: toTexture(canvas, true, repeat),
    bumpMap: kind === "water" ? null : toTexture(greyscale(canvas), false, repeat),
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
      for (let i = 0; i < 160; i++) {
        const px = hash2(i, 31) * w;
        const py = hash2(i, 32) * h;
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.12)" : "rgba(110,75,35,0.12)";
        ctx.fillRect(px, py, 3, 3);
      }
      return;
    }

    if (kind === "grass") {
      // Soft meadow tonal patches + illustrated grass blade tufts
      for (let i = 0; i < 18; i++) {
        const cx = hash2(i, 41) * w;
        const cy = hash2(i, 42) * h;
        const r = 34 + hash2(i, 43) * 44;
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,220,0.08)" : "rgba(15,50,25,0.09)";
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.lineWidth = 2.5;
      ctx.lineCap = "round";
      for (let i = 0; i < 70; i++) {
        const bx = hash2(i, 44) * w;
        const by = hash2(i, 45) * h;
        ctx.strokeStyle = i % 3 === 0 ? "rgba(230,255,190,0.24)" : "rgba(15,45,20,0.22)";
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx - 4, by - 11);
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + 4, by - 10);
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
  lighting: "day" | "golden" | "night" | "dramatic" | "noir";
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
  lighting: "day" | "golden" | "night" | "dramatic" | "noir",
  variant = 0,
): THREE.CanvasTexture {
  const v = ((variant % 3) + 3) % 3;
  return cachedCanvasTexture(`stained-glass:${lighting}:${v}`, 512, 512, (ctx, w, h) => {
    const isNight = lighting === "night" || lighting === "noir";
    const isGolden = lighting === "golden";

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
 * Deterministic surface height/grain sample in [0, 1] for procedural bump and roughness maps.
 * Works identically in Node and browser without DOM dependencies.
 */
export function proceduralSurfaceSample(kind: string, x: number, y: number): number {
  const n = hash2(x, y);
  if (kind === "wood") {
    const grain = 0.5 + 0.32 * Math.sin(y * 0.45 + Math.sin(x * 0.08) * 2.2) + 0.14 * Math.sin(y * 1.35);
    const seam = y % 32 === 0 ? -0.35 : 0;
    return Math.max(0, Math.min(1, grain + (n - 0.5) * 0.12 + seam));
  }
  if (kind === "stone" || kind === "brick") {
    const row = Math.floor(y / 16);
    const shift = (row % 2) * 16;
    const mortar = y % 16 <= 1 || (x + shift) % 32 <= 1;
    if (mortar) return 0.18 + n * 0.08;
    const blockVar = hash2(Math.floor((x + shift) / 32), row) * 0.18;
    return Math.max(0, Math.min(1, 0.55 + blockVar + (n - 0.5) * 0.24));
  }
  if (kind === "fabric" || kind === "cloth" || kind === "thatch") {
    const warp = Math.sin(x * 1.57) * 0.22;
    const weft = Math.sin(y * 1.57) * 0.22;
    return Math.max(0, Math.min(1, 0.55 + warp + weft + (n - 0.5) * 0.14));
  }
  if (kind === "metal") {
    // Subtle anisotropic brushed-metal streaks
    const streak = hash2(0, y) * 0.22 + (n - 0.5) * 0.06;
    return Math.max(0, Math.min(1, 0.45 + streak));
  }
  if (kind === "plaster" || kind === "paper" || kind === "foliage") {
    const soft = 0.5 + 0.18 * Math.sin(x * 0.23) * Math.cos(y * 0.23);
    return Math.max(0, Math.min(1, soft + (n - 0.5) * 0.22));
  }
  return 0.5 + (n - 0.5) * 0.1;
}

const SURFACE_MAP_KINDS = new Set(["wood", "stone", "brick", "fabric", "cloth", "thatch", "metal", "plaster", "paper", "foliage"]);

function buildProceduralDataTexture(cacheKey: string, kind: string, mode: "bump" | "roughness"): THREE.DataTexture {
  const hit = proceduralMapCache.get(cacheKey);
  if (hit) return hit;
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const s = proceduralSurfaceSample(kind, x, y);
      // Roughness map modulates material.roughness (keep near 0.78..1.0 so presets stay predictable)
      const val = mode === "roughness" ? 0.78 + (1 - s) * 0.22 : s;
      const byte = Math.max(0, Math.min(255, Math.round(val * 255)));
      const idx = (y * size + x) * 4;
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
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  proceduralMapCache.set(cacheKey, tex);
  return tex;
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
