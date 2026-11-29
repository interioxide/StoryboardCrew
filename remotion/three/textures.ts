import * as THREE from "three";

const texCache = new Map<string, THREE.CanvasTexture>();

function cachedCanvasTexture(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeat?: [number, number],
): THREE.CanvasTexture {
  const existing = texCache.get(key);
  if (existing) return existing;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.needsUpdate = true;
  texCache.set(key, tex);
  return tex;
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

export type GroundKind = "asphalt" | "water" | "wood" | "tile" | "cobble";

/** Procedural illustrated ground textures (asphalt, water ripples, wood planks, architectural tiles, cobblestone). */
export function getGroundTexture(kind: GroundKind, baseColor: string): THREE.CanvasTexture {
  return cachedCanvasTexture(`ground:${kind}:${baseColor}`, 256, 256, (ctx, w, h) => {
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

    // Default "asphalt": subtle concrete/pavement grain + faint sidewalk grid
    for (let i = 0; i < 420; i++) {
      const gx = hash2(i, 7) * w;
      const gy = hash2(i, 11) * h;
      const bright = hash2(i, 13) > 0.5;
      ctx.fillStyle = bright ? "rgba(255,255,255,0.06)" : "rgba(10,15,25,0.08)";
      ctx.fillRect(gx, gy, 3, 3);
    }
    ctx.strokeStyle = "rgba(15,23,42,0.12)";
    ctx.lineWidth = 2;
    for (let i = 0; i <= w; i += 128) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(w, i);
      ctx.stroke();
    }
  }, [14, 14]);
}

/** Procedural illustrated building facade with recessed windows, lit panes, and cornice lines. */
export function getFacadeTexture(
  baseColor: string,
  litWindows: boolean,
  windowGlow = "#FDE68A",
): THREE.CanvasTexture {
  return cachedCanvasTexture(`facade:${baseColor}:${litWindows}:${windowGlow}`, 256, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, baseColor);
    grad.addColorStop(1, baseColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle bottom shadow gradient for grounded depth
    const ao = ctx.createLinearGradient(0, h * 0.65, 0, h);
    ao.addColorStop(0, "rgba(15,23,42,0)");
    ao.addColorStop(1, "rgba(15,23,42,0.28)");
    ctx.fillStyle = ao;
    ctx.fillRect(0, 0, w, h);

    const cols = 4;
    const rows = 5;
    const padX = 20;
    const padY = 22;
    const cellW = (w - padX * 2) / cols;
    const cellH = (h - padY * 2) / rows;

    for (let r = 0; r < rows; r++) {
      // Subtle floor cornice line
      ctx.fillStyle = "rgba(15,23,42,0.14)";
      ctx.fillRect(0, padY + r * cellH - 4, w, 3);

      for (let c = 0; c < cols; c++) {
        const wx = padX + c * cellW + 7;
        const wy = padY + r * cellH + 6;
        const ww = cellW - 14;
        const wh = cellH - 14;
        const isLit = litWindows && hash2(c + 3, r + 5) > 0.38;

        ctx.fillStyle = isLit ? windowGlow : "rgba(15,23,42,0.42)";
        ctx.fillRect(wx, wy, ww, wh);

        // Window mullion highlight
        ctx.strokeStyle = "rgba(29,29,31,0.55)";
        ctx.lineWidth = 2;
        ctx.strokeRect(wx, wy, ww, wh);
      }
    }
  });
}

/** Procedural interior wall texture with subtle paneling and wainscoting. */
export function getWallPanelTexture(baseColor: string, trimColor: string): THREE.CanvasTexture {
  return cachedCanvasTexture(`wall:${baseColor}:${trimColor}`, 256, 256, (ctx, w, h) => {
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
    ctx.strokeStyle = "rgba(29,29,31,0.18)";
    ctx.lineWidth = 3;
    for (let x = 16; x < w; x += 64) {
      ctx.strokeRect(x, h * 0.74, 48, h * 0.2);
    }
  }, [3, 1]);
}
