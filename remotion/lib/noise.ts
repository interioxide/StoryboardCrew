/**
 * Deterministic, zero-dependency 2D tileable noise and tangent-space normal synthesis.
 * Pure math (Node + browser safe) — never uses Math.random().
 */

function positiveMod(n: number, m: number): number {
  const r = n % m;
  return r < 0 ? r + m : r;
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/** Deterministic integer-grid hash in [0, 1). */
export function hash2i(ix: number, iy: number, seed = 0): number {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

/** Smooth periodic 2D value noise in [0, 1] wrapping cleanly at (periodX, periodY). */
export function tileValueNoise2D(
  x: number,
  y: number,
  periodX: number,
  periodY = periodX,
  seed = 0,
): number {
  const px = Math.max(1, Math.round(periodX));
  const py = Math.max(1, Math.round(periodY));
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = fade(x - x0);
  const fy = fade(y - y0);

  const ix0 = positiveMod(x0, px);
  const iy0 = positiveMod(y0, py);
  const ix1 = (ix0 + 1) % px;
  const iy1 = (iy0 + 1) % py;

  const v00 = hash2i(ix0, iy0, seed);
  const v10 = hash2i(ix1, iy0, seed);
  const v01 = hash2i(ix0, iy1, seed);
  const v11 = hash2i(ix1, iy1, seed);

  const nx0 = v00 + (v10 - v00) * fx;
  const nx1 = v01 + (v11 - v01) * fx;
  return nx0 + (nx1 - nx0) * fy;
}

/** Multi-octave seamless fractional Brownian motion in [0, 1]. */
export function tileFbm2D(
  x: number,
  y: number,
  periodX: number,
  periodY = periodX,
  octaves = 4,
  seed = 0,
  gain = 0.5,
): number {
  let sum = 0;
  let norm = 0;
  let amp = 1;
  let freq = 1;
  const count = Math.max(1, Math.min(8, Math.round(octaves)));
  for (let i = 0; i < count; i++) {
    sum += amp * tileValueNoise2D(x * freq, y * freq, periodX * freq, periodY * freq, seed + i * 97);
    norm += amp;
    amp *= gain;
    freq *= 2;
  }
  return norm > 0 ? sum / norm : 0.5;
}

/** Seamless ridged multifractal noise in [0, 1] — sharp mountain crests and rock strata. */
export function tileRidged2D(
  x: number,
  y: number,
  periodX: number,
  periodY = periodX,
  octaves = 4,
  seed = 0,
  gain = 0.5,
): number {
  let sum = 0;
  let norm = 0;
  let amp = 1;
  let freq = 1;
  let weight = 1;
  const count = Math.max(1, Math.min(8, Math.round(octaves)));
  for (let i = 0; i < count; i++) {
    const n = tileValueNoise2D(x * freq, y * freq, periodX * freq, periodY * freq, seed + i * 131);
    let r = 1 - Math.abs(n * 2 - 1);
    r = r * r * weight;
    weight = Math.max(0.25, Math.min(1, r * 1.4));
    sum += r * amp;
    norm += amp;
    amp *= gain;
    freq *= 2;
  }
  return Math.max(0, Math.min(1, norm > 0 ? sum / norm : 0.5));
}

/** Seamless Worley cellular F1 distance in [0, 1] — useful for foam lace, stone cells, and pebbles. */
export function tileWorley2D(
  x: number,
  y: number,
  periodX: number,
  periodY = periodX,
  seed = 0,
): number {
  const px = Math.max(1, Math.round(periodX));
  const py = Math.max(1, Math.round(periodY));
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  let minDistSq = 4;

  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const gx = cx + dx;
      const gy = cy + dy;
      const wx = positiveMod(gx, px);
      const wy = positiveMod(gy, py);
      const fx = gx + hash2i(wx, wy, seed + 17);
      const fy = gy + hash2i(wx, wy, seed + 53);
      const ddx = fx - x;
      const ddy = fy - y;
      const d2 = ddx * ddx + ddy * ddy;
      if (d2 < minDistSq) minDistSq = d2;
    }
  }
  return Math.max(0, Math.min(1, Math.sqrt(minDistSq)));
}

/**
 * Converts a periodic [0, 1] heightfield (width * height) into a tangent-space normal map RGBA buffer.
 * Uses wrapped 3x3 Sobel gradients so tile edges remain seamless.
 */
export function heightfieldToNormalRGBA(
  heights: ArrayLike<number>,
  width: number,
  height: number,
  strength = 2.0,
): Uint8Array {
  const out = new Uint8Array(width * height * 4);
  const sample = (x: number, y: number): number => {
    const wx = positiveMod(x, width);
    const wy = positiveMod(y, height);
    return heights[wy * width + wx] ?? 0.5;
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dY = (bl + 2 * b + br) - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * width + x) * 4;
      out[idx] = Math.max(0, Math.min(255, Math.round((nx * 0.5 + 0.5) * 255)));
      out[idx + 1] = Math.max(0, Math.min(255, Math.round((ny * 0.5 + 0.5) * 255)));
      out[idx + 2] = Math.max(0, Math.min(255, Math.round((nz * 0.5 + 0.5) * 255)));
      out[idx + 3] = 255;
    }
  }
  return out;
}
