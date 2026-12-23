import * as THREE from "three";

const bioTexCache = new Map<string, THREE.CanvasTexture>();

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * Procedural organic tissue / mucosal texture (overlapping soft cellular cushions + subtle capillaries).
 * Cached by color and repeat so CPU renders stay fast.
 */
export function getTissueTexture(color: string, repeat?: [number, number]): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `tissue:${color}:${repeat ? repeat.join("x") : "1x1"}`;
  const hit = bioTexCache.get(key);
  if (hit) return hit;

  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);

  // Repeat each mark across the tile's edges so neighbouring tiles join without a seam.
  const wrapped = (draw: () => void) => {
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
      ctx.save();
      ctx.translate(dx, dy);
      draw();
      ctx.restore();
    }
  };

  // Soft overlapping organic cell-like cushions
  for (let i = 0; i < 36; i++) {
    const cx = hash2(i, 71) * size;
    const cy = hash2(i, 72) * size;
    const r = 16 + hash2(i, 73) * 26;
    const grad = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r);
    grad.addColorStop(0, "rgba(255,245,245,0.16)");
    grad.addColorStop(0.65, "rgba(255,220,220,0.03)");
    grad.addColorStop(1, "rgba(60,10,20,0.18)");
    ctx.fillStyle = grad;
    wrapped(() => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Subtle branching micro-capillary lines
  ctx.strokeStyle = "rgba(90,12,24,0.16)";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  for (let i = 0; i < 10; i++) {
    const sx = hash2(i, 81) * size;
    const sy = hash2(i, 82) * size;
    const mx = sx + (hash2(i, 83) - 0.5) * 90;
    const my = sy + (hash2(i, 84) - 0.5) * 90;
    const ex = mx + (hash2(i, 85) - 0.5) * 70;
    const ey = my + (hash2(i, 86) - 0.5) * 70;
    wrapped(() => {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(mx, my, ex, ey);
      ctx.stroke();
    });
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (repeat) tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  bioTexCache.set(key, tex);
  return tex;
}

/**
 * Translucent cell-membrane texture: soft pearlescent sheen + subtle lipid speckles.
 */
export function getMembraneTexture(color: string): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `membrane:${color}`;
  const hit = bioTexCache.get(key);
  if (hit) return hit;

  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);

  const g = ctx.createRadialGradient(size * 0.35, size * 0.3, size * 0.06, size * 0.5, size * 0.5, size * 0.65);
  g.addColorStop(0, "rgba(255,255,255,0.42)");
  g.addColorStop(0.5, "rgba(255,255,255,0.10)");
  g.addColorStop(1, "rgba(200,240,255,0.22)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Subtle lipid pore speckles
  for (let i = 0; i < 24; i++) {
    const px = hash2(i, 91) * size;
    const py = hash2(i, 92) * size;
    const r = 2 + hash2(i, 93) * 4;
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.22)" : "rgba(20,40,60,0.08)";
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  bioTexCache.set(key, tex);
  return tex;
}

/**
 * Full-sphere seamless gradient dome for groundless microscopic fluid / dark-field / plasma scenes.
 * Avoids any sharp outdoor horizon line.
 */
export function getFluidDomeTexture(topColor: string, midColor: string, deepColor: string): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `fluid-dome:${topColor}:${midColor}:${deepColor}`;
  const hit = bioTexCache.get(key);
  if (hit) return hit;

  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, topColor);
  grad.addColorStop(0.45, midColor);
  grad.addColorStop(0.75, deepColor);
  grad.addColorStop(1.0, topColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  bioTexCache.set(key, tex);
  return tex;
}
