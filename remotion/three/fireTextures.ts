import * as THREE from "three";

const flameCache = new Map<string, THREE.CanvasTexture>();
const haloCache = new Map<string, THREE.CanvasTexture>();
const smokeWispCache = new Map<string, THREE.CanvasTexture>();

/** Deterministic pseudo-random helper in [0, 1) for repeatable flame turbulence. */
function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Draws a single curved, organic flame tongue using cubic Beziers.
 * Coordinates are in normalized [0..1] canvas space (x=0.5 center, y=1 bottom, y=0 top).
 */
function traceFlameTongue(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseX: number,
  baseY: number,
  tipX: number,
  tipY: number,
  halfWidth: number,
  lean: number,
): void {
  const bx = baseX * w;
  const by = baseY * h;
  const tx = tipX * w;
  const ty = tipY * h;
  const hw = halfWidth * w;
  const midY = by - (by - ty) * 0.48;
  const upperY = by - (by - ty) * 0.78;
  const bend = lean * w;

  ctx.beginPath();
  ctx.moveTo(bx, by + hw * 0.22);
  // Left belly curving up into a sinuous licking tip
  ctx.bezierCurveTo(
    bx - hw * 1.15,
    by - (by - ty) * 0.14,
    bx - hw * 0.85 + bend * 0.5,
    midY,
    tx - hw * 0.14 + bend,
    upperY,
  );
  ctx.quadraticCurveTo(tx + bend * 0.35, ty + (by - ty) * 0.08, tx, ty);
  // Right edge sweeping back down to base
  ctx.quadraticCurveTo(tx + hw * 0.22 + bend * 0.2, upperY, bx + hw * 0.92 + bend * 0.35, midY);
  ctx.bezierCurveTo(
    bx + hw * 1.12,
    by - (by - ty) * 0.15,
    bx + hw * 0.65,
    by + hw * 0.18,
    bx,
    by + hw * 0.22,
  );
  ctx.closePath();
}

/**
 * Generates a rich, organic, textured 256×256 flame plume texture (cached per variant).
 * Layered from deep crimson-orange outer licks -> turbulent molten amber -> incandescent white-gold core,
 * plus detached upper wisps so fire never reads as a flat geometric cone.
 */
export function getFlameTexture(variant: 0 | 1 | 2, tintHex?: string): THREE.CanvasTexture {
  const key = `${variant}:${tintHex ?? "default"}`;
  const hit = flameCache.get(key);
  if (hit) return hit;

  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");

  if (ctx) {
    ctx.clearRect(0, 0, size, size);

    const outerTip = tintHex ?? "#B91C1C";
    const outerMid = tintHex ? tintHex : "#EA580C";

    // 1. Soft feathered crimson/orange base heat aura
    const aura = ctx.createRadialGradient(size * 0.5, size * 0.74, size * 0.04, size * 0.5, size * 0.66, size * 0.44);
    aura.addColorStop(0, "rgba(251, 146, 60, 0.55)");
    aura.addColorStop(0.55, "rgba(220, 38, 38, 0.24)");
    aura.addColorStop(1, "rgba(153, 27, 27, 0)");
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, size, size);

    // Variant-specific multi-tongue silhouettes (central tall lick + curling side tongues)
    const tongues: Array<[number, number, number, number, number, number]> =
      variant === 0
        ? [
            [0.50, 0.90, 0.48, 0.08, 0.23, 0.06],
            [0.34, 0.88, 0.24, 0.26, 0.15, -0.07],
            [0.66, 0.88, 0.75, 0.22, 0.15, 0.08],
            [0.44, 0.86, 0.36, 0.16, 0.14, -0.04],
          ]
        : variant === 1
          ? [
              [0.45, 0.90, 0.34, 0.10, 0.21, -0.08],
              [0.58, 0.90, 0.68, 0.14, 0.20, 0.07],
              [0.28, 0.87, 0.18, 0.34, 0.13, -0.06],
              [0.72, 0.87, 0.82, 0.32, 0.12, 0.06],
            ]
          : [
              [0.52, 0.90, 0.62, 0.09, 0.22, 0.09],
              [0.38, 0.89, 0.32, 0.22, 0.17, -0.05],
              [0.68, 0.88, 0.80, 0.28, 0.13, 0.07],
              [0.48, 0.86, 0.44, 0.18, 0.14, 0.03],
            ];

    // 2. Outer roaring flame tongues (crimson tip -> deep orange -> bright amber base)
    const outerGrad = ctx.createLinearGradient(0, size * 0.08, 0, size * 0.94);
    outerGrad.addColorStop(0.0, "rgba(153, 27, 27, 0.15)");
    outerGrad.addColorStop(0.16, outerTip);
    outerGrad.addColorStop(0.45, outerMid);
    outerGrad.addColorStop(0.75, "#F97316");
    outerGrad.addColorStop(0.95, "#FACC15");
    outerGrad.addColorStop(1.0, "rgba(250, 204, 21, 0)");

    ctx.save();
    ctx.shadowColor = "rgba(234, 88, 12, 0.7)";
    ctx.shadowBlur = 10;
    ctx.fillStyle = outerGrad;
    for (const [bx, by, tx, ty, hw, lean] of tongues) {
      traceFlameTongue(ctx, size, size, bx, by, tx, ty, hw, lean);
      ctx.fill();
    }
    ctx.restore();

    // 3. Internal fiery convection streaks (darker amber/crimson turbulence inside the flame)
    ctx.save();
    ctx.globalCompositeOperation = "source-atop";
    for (let i = 0; i < 14; i++) {
      const rx = 0.28 + hash(variant * 31 + i * 3.1) * 0.44;
      const ry = 0.26 + hash(variant * 47 + i * 5.7) * 0.48;
      const rw = 0.04 + hash(variant * 19 + i * 2.3) * 0.06;
      const rh = 0.12 + hash(variant * 23 + i * 4.1) * 0.18;
      const streak = ctx.createRadialGradient(rx * size, ry * size, 1, rx * size, ry * size, rh * size);
      const isHot = i % 3 !== 0;
      streak.addColorStop(0, isHot ? "rgba(254, 240, 138, 0.55)" : "rgba(185, 28, 28, 0.42)");
      streak.addColorStop(1, "rgba(234, 88, 12, 0)");
      ctx.fillStyle = streak;
      ctx.beginPath();
      ctx.ellipse(rx * size, ry * size, rw * size, rh * size, (hash(i + variant) - 0.5) * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 4. Mid molten gold tongues
    const midGrad = ctx.createLinearGradient(0, size * 0.24, 0, size * 0.92);
    midGrad.addColorStop(0.0, "rgba(249, 115, 22, 0.25)");
    midGrad.addColorStop(0.28, "#F59E0B");
    midGrad.addColorStop(0.65, "#FDE047");
    midGrad.addColorStop(0.95, "#FEF9C3");
    midGrad.addColorStop(1.0, "rgba(254, 249, 195, 0)");

    ctx.save();
    ctx.fillStyle = midGrad;
    traceFlameTongue(ctx, size, size, 0.50, 0.91, 0.50 + (variant - 1) * 0.05, 0.26, 0.17, (variant - 1) * 0.04);
    ctx.fill();
    traceFlameTongue(ctx, size, size, 0.39, 0.90, 0.34, 0.42, 0.11, -0.04);
    ctx.fill();
    traceFlameTongue(ctx, size, size, 0.61, 0.90, 0.66, 0.40, 0.11, 0.04);
    ctx.fill();
    ctx.restore();

    // 5. Incandescent white-yellow core at the heart of the fire
    const coreGrad = ctx.createRadialGradient(size * 0.5, size * 0.78, size * 0.02, size * 0.5, size * 0.73, size * 0.22);
    coreGrad.addColorStop(0, "rgba(255, 255, 255, 0.96)");
    coreGrad.addColorStop(0.38, "rgba(254, 249, 195, 0.88)");
    coreGrad.addColorStop(0.72, "rgba(250, 204, 21, 0.45)");
    coreGrad.addColorStop(1, "rgba(249, 115, 22, 0)");
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.ellipse(size * 0.5, size * 0.75, size * 0.16, size * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();

    // 6. Detached rising flame wisps & floating ember sparks near top tips
    for (let i = 0; i < 8; i++) {
      const sx = (0.24 + hash(variant * 71 + i * 11.3) * 0.52) * size;
      const sy = (0.06 + hash(variant * 53 + i * 7.9) * 0.24) * size;
      const r = (2.2 + hash(variant * 17 + i * 4.7) * 4.5);
      const sg = ctx.createRadialGradient(sx, sy, 0.5, sx, sy, r * 2.2);
      sg.addColorStop(0, i % 2 === 0 ? "rgba(254, 240, 138, 0.95)" : "rgba(251, 146, 60, 0.9)");
      sg.addColorStop(0.5, "rgba(234, 88, 12, 0.5)");
      sg.addColorStop(1, "rgba(185, 28, 28, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(sx, sy, r * 1.1, r * 2.0, (hash(i) - 0.5) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  flameCache.set(key, tex);
  return tex;
}

/** Soft radial warm glow texture used with AdditiveBlending for atmospheric fire bloom. */
export function getFireHaloTexture(tintHex?: string): THREE.CanvasTexture {
  const key = tintHex ?? "default";
  const hit = haloCache.get(key);
  if (hit) return hit;

  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    g.addColorStop(0.0, "rgba(255, 243, 176, 0.72)");
    g.addColorStop(0.28, "rgba(251, 146, 60, 0.42)");
    g.addColorStop(0.62, "rgba(220, 38, 38, 0.14)");
    g.addColorStop(1.0, "rgba(153, 27, 27, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  haloCache.set(key, tex);
  return tex;
}

/** Soft multi-lobe dark charcoal combustion smoke wisp texture for rising fire smoke. */
export function getSmokeWispTexture(dark = true): THREE.CanvasTexture {
  const key = dark ? "dark" : "light";
  const hit = smokeWispCache.get(key);
  if (hit) return hit;

  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (ctx) {
    const lobes: Array<[number, number, number]> = [
      [0.50, 0.52, 0.34],
      [0.36, 0.56, 0.25],
      [0.64, 0.54, 0.26],
      [0.48, 0.36, 0.24],
      [0.54, 0.66, 0.22],
    ];
    for (const [lx, ly, lr] of lobes) {
      const g = ctx.createRadialGradient(lx * size, ly * size, 2, lx * size, ly * size, lr * size);
      if (dark) {
        g.addColorStop(0, "rgba(32, 28, 26, 0.62)");
        g.addColorStop(0.55, "rgba(58, 52, 48, 0.32)");
        g.addColorStop(1, "rgba(58, 52, 48, 0)");
      } else {
        g.addColorStop(0, "rgba(203, 213, 225, 0.58)");
        g.addColorStop(0.6, "rgba(148, 163, 184, 0.26)");
        g.addColorStop(1, "rgba(148, 163, 184, 0)");
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx * size, ly * size, lr * size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  smokeWispCache.set(key, tex);
  return tex;
}

/** Deterministic multi-harmonic firelight flicker intensity & subtle warm color temperature shift. */
export function computeFireLightFlicker(frame: number, seed: number, scale = 1): {
  primaryIntensity: number;
  coreIntensity: number;
  distance: number;
} {
  const f = frame * 0.38 + seed * 2.1;
  const harmonic =
    Math.sin(f) * 0.55 +
    Math.sin(f * 2.31 + 1.1) * 0.28 +
    Math.sin(f * 4.17 + 2.4) * 0.14;
  const scaleBoost = Math.min(2.4, Math.max(0.75, Math.sqrt(scale)));
  return {
    primaryIntensity: Math.max(1.8, (4.4 + harmonic * 1.15) * scaleBoost),
    coreIntensity: Math.max(0.9, (2.2 + Math.sin(f * 1.9 + 0.6) * 0.55) * scaleBoost),
    distance: 16 * Math.min(2.2, Math.max(0.85, scale * 0.65)),
  };
}
