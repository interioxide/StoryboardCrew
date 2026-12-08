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

        // Center transom bar + sill
        ctx.fillStyle = "rgba(29,29,31,0.45)";
        ctx.fillRect(wx, wy + wh * 0.52, ww, 2);
        ctx.fillStyle = "rgba(255,255,255,0.22)";
        ctx.fillRect(wx - 2, wy + wh, ww + 4, 3);

        // Crisp dark window frame
        ctx.strokeStyle = "rgba(29,29,31,0.65)";
        ctx.lineWidth = 2;
        ctx.strokeRect(wx, wy, ww, wh);
      }
    }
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
