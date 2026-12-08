import * as THREE from "three";

const uwTexCache = new Map<string, THREE.CanvasTexture>();

/** Smooth vertical ocean-depth gradient dome (sunlit surface zenith -> mid ocean -> deep abyss). */
export function getUnderwaterDomeTexture(topColor: string, midColor: string, deepColor: string): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `uw-dome:${topColor}:${midColor}:${deepColor}`;
  const hit = uwTexCache.get(key);
  if (hit) return hit;

  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, topColor);
  grad.addColorStop(0.32, midColor);
  grad.addColorStop(0.68, deepColor);
  grad.addColorStop(1.0, deepColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  uwTexCache.set(key, tex);
  return tex;
}

/** Soft feathered volumetric sunbeam / god-ray plane texture filtering down from the ocean surface. */
export function getGodRayTexture(color = "#7DD3FC"): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `uw-godray:${color}`;
  const hit = uwTexCache.get(key);
  if (hit) return hit;

  const w = 128;
  const h = 256;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  const img = ctx.createImageData(w, h);
  const d = img.data;
  const col = new THREE.Color(color);
  for (let y = 0; y < h; y++) {
    const v = y / h;
    const vertFade = Math.pow(1 - v, 1.5) * Math.min(1, v * 12);
    for (let x = 0; x < w; x++) {
      const u = Math.abs((x / w) - 0.5) * 2;
      const horizFade = Math.pow(Math.max(0, 1 - u), 2.1);
      const alpha = vertFade * horizFade;
      const idx = (y * w + x) * 4;
      d[idx] = Math.round(col.r * 255);
      d[idx + 1] = Math.round(col.g * 255);
      d[idx + 2] = Math.round(col.b * 255);
      d[idx + 3] = Math.round(alpha * 165);
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  uwTexCache.set(key, tex);
  return tex;
}

/** Soft smoky radial puff texture for hydrothermal black-smoker plumes and bioluminescent glows. */
export function getUnderwaterGlowTexture(color: string): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `uw-glow:${color}`;
  const hit = uwTexCache.get(key);
  if (hit) return hit;

  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0.0, `${color}DD`);
  g.addColorStop(0.4, `${color}55`);
  g.addColorStop(1.0, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  uwTexCache.set(key, tex);
  return tex;
}

/** Procedural sea-turtle hexagonal scute shell pattern texture. */
export function getTurtleShellTexture(baseColor = "#15803D"): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `uw-turtle:${baseColor}`;
  const hit = uwTexCache.get(key);
  if (hit) return hit;

  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  const r = 28;
  const dx = r * 1.5;
  const dy = r * Math.sqrt(3);
  for (let row = -1; row < size / dy + 2; row++) {
    for (let col = -1; col < size / dx + 2; col++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 === 0 ? 0 : dy / 2);
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const px = cx + Math.cos(a) * (r - 2);
        const py = cy + Math.sin(a) * (r - 2);
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = (row + col) % 2 === 0 ? "rgba(132,204,22,0.22)" : "rgba(20,83,45,0.28)";
      ctx.fill();
      ctx.strokeStyle = "rgba(254,240,138,0.34)";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  uwTexCache.set(key, tex);
  return tex;
}

/** Procedural mottled marine skin texture for octopus & deep-sea creatures. */
export function getOctopusSkinTexture(baseColor = "#EA580C"): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `uw-octo:${baseColor}`;
  const hit = uwTexCache.get(key);
  if (hit) return hit;

  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 65; i++) {
    const x = (((Math.sin(i * 127.1) * 43758.5453) % 1) + 1) % 1 * size;
    const y = (((Math.sin(i * 311.7) * 43758.5453) % 1) + 1) % 1 * size;
    const r = 6 + (i % 5) * 4;
    ctx.fillStyle = i % 3 === 0 ? "rgba(254,215,170,0.22)" : "rgba(124,45,18,0.28)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  uwTexCache.set(key, tex);
  return tex;
}

/** Procedural weathered timber-plank texture with algae staining for sunken shipwrecks. */
export function getShipwreckWoodTexture(baseColor = "#57412F"): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `uw-wood:${baseColor}`;
  const hit = uwTexCache.get(key);
  if (hit) return hit;

  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? "rgba(0,0,0,0.14)" : "rgba(255,255,255,0.05)";
    ctx.fillRect(0, y, size, 30);
    ctx.fillStyle = "rgba(15,10,6,0.55)";
    ctx.fillRect(0, y + 30, size, 2);
  }
  for (let i = 0; i < 18; i++) {
    const x = (((Math.sin(i * 91.3) * 43758.5453) % 1) + 1) % 1 * size;
    const y = (((Math.sin(i * 213.7) * 43758.5453) % 1) + 1) % 1 * size;
    const r = 14 + (i % 4) * 10;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, "rgba(20,83,45,0.42)");
    g.addColorStop(1, "rgba(20,83,45,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  uwTexCache.set(key, tex);
  return tex;
}
