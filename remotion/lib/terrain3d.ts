/**
 * Pure-math deterministic 3D terrain, rock, foliage, and island geometry builders.
 * Zero Three.js or DOM dependencies so Node tests and browser renderers share identical math.
 */
import { tileFbm2D, tileRidged2D } from "./noise.ts";

export type TerrainMeshData = {
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
  triangleCount: number;
};

export type RidgeStyle = "alpine" | "temperate" | "tropical" | "arid";

export type RidgeOptions = {
  width: number;
  depth: number;
  maxHeight: number;
  segsX?: number;
  segsZ?: number;
  seed?: number;
  style: RidgeStyle;
  /** Optional sky-haze blend in [0, 1] for distant atmospheric perspective. */
  hazeAmount?: number;
  hazeColor?: string;
};

type Rgb = [number, number, number];

export function hexToRgb(hex: string): Rgb {
  const clean = hex.replace("#", "").trim();
  const n = parseInt(clean.length === 3 ? clean.split("").map(c => c + c).join("") : clean, 16);
  if (Number.isNaN(n)) return [0.5, 0.5, 0.5];
  // Convert sRGB hex to linear-ish RGB for Three.js vertex colors
  const toLin = (c: number) => Math.pow(c / 255, 2.2);
  return [toLin((n >> 16) & 255), toLin((n >> 8) & 255), toLin(n & 255)];
}

function lerpRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-6, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Computes smooth area-weighted vertex normals for an indexed triangle mesh. */
export function computeVertexNormals(positions: Float32Array, indices: Uint32Array): Float32Array {
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < indices.length; i += 3) {
    const ia = indices[i]! * 3;
    const ib = indices[i + 1]! * 3;
    const ic = indices[i + 2]! * 3;

    const ax = positions[ia]!, ay = positions[ia + 1]!, az = positions[ia + 2]!;
    const bx = positions[ib]!, by = positions[ib + 1]!, bz = positions[ib + 2]!;
    const cx = positions[ic]!, cy = positions[ic + 1]!, cz = positions[ic + 2]!;

    const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
    const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;

    normals[ia]! += nx; normals[ia + 1]! += ny; normals[ia + 2]! += nz;
    normals[ib]! += nx; normals[ib + 1]! += ny; normals[ib + 2]! += nz;
    normals[ic]! += nx; normals[ic + 1]! += ny; normals[ic + 2]! += nz;
  }

  for (let i = 0; i < normals.length; i += 3) {
    const len = Math.hypot(normals[i]!, normals[i + 1]!, normals[i + 2]!);
    if (len > 1e-6) {
      normals[i]! /= len;
      normals[i + 1]! /= len;
      normals[i + 2]! /= len;
    } else {
      normals[i] = 0;
      normals[i + 1] = 1;
      normals[i + 2] = 0;
    }
  }
  return normals;
}

/**
 * Builds a deterministic noise-displaced mountain or hill ridge strip with elevation- and slope-driven vertex colors.
 */
export function buildMountainRidgeData(opts: RidgeOptions): TerrainMeshData {
  const segsX = Math.max(8, Math.round(opts.segsX ?? 44));
  const segsZ = Math.max(4, Math.round(opts.segsZ ?? 12));
  const seed = opts.seed ?? 17;
  const vertCount = (segsX + 1) * (segsZ + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);
  const indices = new Uint32Array(segsX * segsZ * 6);

  // 1. Evaluate heightfield
  for (let iz = 0; iz <= segsZ; iz++) {
    const vz = iz / segsZ;
    const z = (vz - 0.5) * opts.depth;
    // Smooth transverse bell envelope so front and back edges anchor below ground (y = -0.35)
    const zEnv = Math.pow(Math.sin(vz * Math.PI), 1.15);

    for (let ix = 0; ix <= segsX; ix++) {
      const ux = ix / segsX;
      const x = (ux - 0.5) * opts.width;
      const xEdge = smoothstep(0, 0.08, ux) * smoothstep(0, 0.08, 1 - ux);

      let hNorm = 0;
      if (opts.style === "alpine") {
        // Dramatic multi-peak alpine silhouette: broad 3-peak macro profile + ridged crags + fBm spurs
        const macro = 0.42 + 0.58 * Math.pow(Math.abs(Math.sin(ux * Math.PI * 2.8 + seed * 0.3)), 0.72);
        const ridge = tileRidged2D(ux * 5.2, vz * 2.4, 16, 8, 4, seed);
        const detail = tileFbm2D(ux * 10.5, vz * 5.0, 24, 12, 3, seed + 41);
        hNorm = Math.pow(macro * (0.48 + 0.52 * ridge) + (detail - 0.5) * 0.14, 1.15);
      } else if (opts.style === "arid") {
        // Stratified terraced mesas & canyon buttes
        const base = tileFbm2D(ux * 4.0, vz * 2.2, 12, 8, 4, seed);
        const raw = 0.35 + 0.65 * base;
        // Soft stair-step plateau terraces
        const steps = 3.5;
        const stepped = (Math.floor(raw * steps) + smoothstep(0.2, 0.8, (raw * steps) % 1)) / steps;
        hNorm = raw * 0.4 + stepped * 0.6;
      } else {
        // Temperate / tropical rolling forested ridges
        const macro = 0.5 + 0.5 * Math.sin(ux * Math.PI * 2.2 + seed * 0.45) * 0.45;
        const roll = tileFbm2D(ux * 3.8, vz * 2.0, 12, 8, 4, seed);
        const crown = tileRidged2D(ux * 6.0, vz * 3.0, 16, 8, 2, seed + 29);
        hNorm = macro * 0.35 + roll * 0.52 + crown * 0.18;
      }

      const y = Math.max(-0.35, hNorm * zEnv * xEdge * opts.maxHeight - 0.35 * (1 - zEnv));
      const vi = iz * (segsX + 1) + ix;
      positions[vi * 3] = x;
      positions[vi * 3 + 1] = y;
      positions[vi * 3 + 2] = z;
      uvs[vi * 2] = ux * 6;
      uvs[vi * 2 + 1] = vz * 2.5;
    }
  }

  // 2. Build triangle indices (CCW facing +Y/+Z)
  let ptr = 0;
  for (let iz = 0; iz < segsZ; iz++) {
    for (let ix = 0; ix < segsX; ix++) {
      const a = iz * (segsX + 1) + ix;
      const b = a + 1;
      const c = a + (segsX + 1);
      const d = c + 1;
      indices[ptr++] = a;
      indices[ptr++] = c;
      indices[ptr++] = b;
      indices[ptr++] = b;
      indices[ptr++] = c;
      indices[ptr++] = d;
    }
  }

  // 3. Compute normals
  const normals = computeVertexNormals(positions, indices);

  // 4. Elevation + slope-driven vertex colors
  const hazeRgb = hexToRgb(opts.hazeColor ?? "#94A3B8");
  const hazeAmt = Math.max(0, Math.min(0.85, opts.hazeAmount ?? 0));

  const rockDark = hexToRgb("#3A4556");
  const rockMid = hexToRgb("#5B687C");
  const meadowLow = hexToRgb("#2D5E3E");
  const meadowHigh = hexToRgb("#477850");
  const snowLit = hexToRgb("#F8FAFC");
  const snowShade = hexToRgb("#CBDDF2");

  const tropLow = hexToRgb("#234E34");
  const tropMid = hexToRgb("#356E48");
  const tropCrest = hexToRgb("#4C8A56");
  const tempLow = hexToRgb("#315443");
  const tempMid = hexToRgb("#486E58");
  const tempCrest = hexToRgb("#63856C");

  const aridBase = hexToRgb("#9E6842");
  const aridStrata = hexToRgb("#BA7D4F");
  const aridTop = hexToRgb("#D4A16A");

  for (let i = 0; i < vertCount; i++) {
    const x = positions[i * 3]!;
    const y = positions[i * 3 + 1]!;
    const z = positions[i * 3 + 2]!;
    const ny = Math.max(0, Math.min(1, normals[i * 3 + 1]!));
    const hFrac = Math.max(0, Math.min(1, y / Math.max(0.5, opts.maxHeight)));
    const patch = tileFbm2D(x * 0.25 + 10, z * 0.25 + 10, 16, 16, 2, seed + 71);

    let rgb: Rgb;
    if (opts.style === "alpine") {
      // Base rock stratified by elevation + noise
      const rock = lerpRgb(rockDark, rockMid, smoothstep(0.2, 0.85, patch * 0.7 + hFrac * 0.4));
      // Lower valley vegetation on gentler slopes
      const vegMask = (1 - smoothstep(0.18, 0.52, hFrac)) * smoothstep(0.52, 0.82, ny);
      const veg = lerpRgb(meadowLow, meadowHigh, patch);
      let col = lerpRgb(rock, veg, vegMask);
      // Slope-aware snowline: sheer cliffs stay rocky, gentler high slopes catch thick snow
      const snowThreshold = 0.54 + (1 - ny) * 0.34 - (patch - 0.5) * 0.12;
      const snowMask = smoothstep(snowThreshold, snowThreshold + 0.14, hFrac);
      const snowCol = lerpRgb(snowShade, snowLit, smoothstep(0.55, 0.92, ny));
      col = lerpRgb(col, snowCol, snowMask);
      rgb = col;
    } else if (opts.style === "arid") {
      const band = 0.5 + 0.5 * Math.sin(hFrac * Math.PI * 6);
      const wall = lerpRgb(aridBase, aridStrata, band * 0.7 + patch * 0.3);
      rgb = lerpRgb(wall, aridTop, smoothstep(0.65, 0.92, ny) * 0.75 + smoothstep(0.6, 0.95, hFrac) * 0.25);
    } else {
      const low = opts.style === "tropical" ? tropLow : tempLow;
      const mid = opts.style === "tropical" ? tropMid : tempMid;
      const crest = opts.style === "tropical" ? tropCrest : tempCrest;
      const base = lerpRgb(low, mid, smoothstep(0.1, 0.7, hFrac * 0.65 + patch * 0.35));
      // Subtle rocky outcrops on steeper slopes
      const col = lerpRgb(rockMid, base, smoothstep(0.45, 0.76, ny));
      rgb = lerpRgb(col, crest, smoothstep(0.55, 0.95, hFrac) * 0.55);
    }

    if (hazeAmt > 0) {
      rgb = lerpRgb(rgb, hazeRgb, hazeAmt);
    }

    colors[i * 3] = rgb[0];
    colors[i * 3 + 1] = rgb[1];
    colors[i * 3 + 2] = rgb[2];
  }

  return {
    positions,
    normals,
    colors,
    uvs,
    indices,
    triangleCount: indices.length / 3,
  };
}

/**
 * Builds a noise-displaced organic foliage canopy puff with vertical & radial vertex AO
 * (darker core/underside, sunlit upper crown).
 */
export function buildFoliageCanopyData(opts: {
  radius: number;
  baseHex: string;
  tipHex?: string;
  shadowHex?: string;
  seed?: number;
}): TerrainMeshData {
  const segsU = 14;
  const segsV = 10;
  const seed = opts.seed ?? 13;
  const vertCount = (segsU + 1) * (segsV + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);
  const indices = new Uint32Array(segsU * segsV * 6);

  const baseRgb = hexToRgb(opts.baseHex);
  const tipRgb = hexToRgb(opts.tipHex ?? "#65C466");
  const shadowRgb = hexToRgb(opts.shadowHex ?? "#143B24");

  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV;
    const phi = v * Math.PI;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU;
      const theta = u * Math.PI * 2;
      const dx = sinP * Math.cos(theta);
      const dy = cosP;
      const dz = sinP * Math.sin(theta);

      const n = tileFbm2D(u * 4, v * 3, 4, 3, 3, seed);
      const r = opts.radius * (0.84 + n * 0.32);
      const vi = iv * (segsU + 1) + iu;
      positions[vi * 3] = dx * r;
      positions[vi * 3 + 1] = dy * r * 0.88;
      positions[vi * 3 + 2] = dz * r;
      uvs[vi * 2] = u * 2;
      uvs[vi * 2 + 1] = v * 2;

      // Vertical + radial AO: underside & recessed crevices darker, upper crown sunlit
      const topT = smoothstep(-0.65, 0.85, dy);
      const ao = smoothstep(0.18, 0.88, n) * 0.45 + topT * 0.55;
      let col = lerpRgb(shadowRgb, baseRgb, smoothstep(0.05, 0.6, ao));
      col = lerpRgb(col, tipRgb, smoothstep(0.62, 0.96, ao) * 0.55);
      colors[vi * 3] = col[0];
      colors[vi * 3 + 1] = col[1];
      colors[vi * 3 + 2] = col[2];
    }
  }

  let ptr = 0;
  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * (segsU + 1) + iu;
      const b = a + 1;
      const c = a + (segsU + 1);
      const d = c + 1;
      indices[ptr++] = a;
      indices[ptr++] = c;
      indices[ptr++] = b;
      indices[ptr++] = b;
      indices[ptr++] = c;
      indices[ptr++] = d;
    }
  }

  const normals = computeVertexNormals(positions, indices);
  return { positions, normals, colors, uvs, indices, triangleCount: indices.length / 3 };
}

/**
 * Builds a scalloped, drooping evergreen pine bough tier (replaces smooth 7-sided cones).
 */
export function buildPineTierData(opts: {
  radius: number;
  height: number;
  baseHex: string;
  tipHex?: string;
  seed?: number;
}): TerrainMeshData {
  const radial = 16;
  const rings = 4;
  const seed = opts.seed ?? 23;
  const vertCount = (radial + 1) * (rings + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);
  const indices = new Uint32Array(radial * rings * 6);

  const baseRgb = hexToRgb(opts.baseHex);
  const tipRgb = hexToRgb(opts.tipHex ?? "#2B9348");
  const deepRgb = hexToRgb("#0D331C");

  for (let ir = 0; ir <= rings; ir++) {
    const v = ir / rings; // 0 = apex, 1 = bottom bough rim
    for (let ia = 0; ia <= radial; ia++) {
      const u = ia / radial;
      const ang = u * Math.PI * 2;
      // Scalloped bough lobes around perimeter
      const lobe = 0.82 + 0.24 * Math.abs(Math.sin(ang * 4 + seed));
      const jitter = 0.92 + 0.16 * tileFbm2D(u * 4, v * 2, 4, 2, 2, seed);
      const r = v === 0 ? 0.01 : opts.radius * Math.pow(v, 0.92) * lobe * jitter;
      const droop = v === 1 ? -0.1 * lobe : 0;
      const y = (0.5 - v) * opts.height + droop;

      const vi = ir * (radial + 1) + ia;
      positions[vi * 3] = Math.cos(ang) * r;
      positions[vi * 3 + 1] = y;
      positions[vi * 3 + 2] = Math.sin(ang) * r;
      uvs[vi * 2] = u * 3;
      uvs[vi * 2 + 1] = v * 2;

      const litT = smoothstep(0.15, 0.95, 1 - v * 0.65 + (lobe - 0.82) * 0.6);
      const col = lerpRgb(lerpRgb(deepRgb, baseRgb, litT), tipRgb, smoothstep(0.65, 1.0, litT) * 0.45);
      colors[vi * 3] = col[0];
      colors[vi * 3 + 1] = col[1];
      colors[vi * 3 + 2] = col[2];
    }
  }

  let ptr = 0;
  for (let ir = 0; ir < rings; ir++) {
    for (let ia = 0; ia < radial; ia++) {
      const a = ir * (radial + 1) + ia;
      const b = a + 1;
      const c = a + (radial + 1);
      const d = c + 1;
      indices[ptr++] = a;
      indices[ptr++] = b;
      indices[ptr++] = c;
      indices[ptr++] = b;
      indices[ptr++] = d;
      indices[ptr++] = c;
    }
  }

  const normals = computeVertexNormals(positions, indices);
  return { positions, normals, colors, uvs, indices, triangleCount: indices.length / 3 };
}

/**
 * Builds an irregular noise-displaced boulder with upward-facing moss or dust tinting.
 */
export function buildBoulderData(opts: {
  radius: number;
  rockHex: string;
  mossHex?: string;
  seed?: number;
}): TerrainMeshData {
  const segsU = 12;
  const segsV = 8;
  const seed = opts.seed ?? 37;
  const vertCount = (segsU + 1) * (segsV + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);
  const indices = new Uint32Array(segsU * segsV * 6);

  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV;
    const phi = v * Math.PI;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU;
      const theta = u * Math.PI * 2;
      const dx = sinP * Math.cos(theta);
      const dy = cosP;
      const dz = sinP * Math.sin(theta);

      const crag = tileRidged2D(u * 3, v * 2, 3, 2, 3, seed);
      const r = opts.radius * (0.76 + crag * 0.38);
      const vi = iv * (segsU + 1) + iu;
      positions[vi * 3] = dx * r;
      positions[vi * 3 + 1] = dy < 0 ? dy * r * 0.55 : dy * r * 0.85;
      positions[vi * 3 + 2] = dz * r;
      uvs[vi * 2] = u * 2;
      uvs[vi * 2 + 1] = v * 2;
    }
  }

  let ptr = 0;
  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * (segsU + 1) + iu;
      const b = a + 1;
      const c = a + (segsU + 1);
      const d = c + 1;
      indices[ptr++] = a;
      indices[ptr++] = c;
      indices[ptr++] = b;
      indices[ptr++] = b;
      indices[ptr++] = c;
      indices[ptr++] = d;
    }
  }

  const normals = computeVertexNormals(positions, indices);
  const rockRgb = hexToRgb(opts.rockHex);
  const darkRock = lerpRgb(rockRgb, [0.06, 0.07, 0.08], 0.42);
  const mossRgb = opts.mossHex ? hexToRgb(opts.mossHex) : null;

  for (let i = 0; i < vertCount; i++) {
    const ny = Math.max(0, Math.min(1, normals[i * 3 + 1]!));
    let col = lerpRgb(darkRock, rockRgb, smoothstep(0.05, 0.85, ny));
    if (mossRgb) {
      const mossMask = smoothstep(0.56, 0.88, ny) * 0.65;
      col = lerpRgb(col, mossRgb, mossMask);
    }
    colors[i * 3] = col[0];
    colors[i * 3 + 1] = col[1];
    colors[i * 3 + 2] = col[2];
  }

  return { positions, normals, colors, uvs, indices, triangleCount: indices.length / 3 };
}

/**
 * Builds a sculpted coastal island landform: sandy beach apron, grassy mid-slope, and rocky ridge peak.
 */
export function buildSculptedIslandData(opts?: {
  radius?: number;
  peakHeight?: number;
  sandHex?: string;
  grassHex?: string;
  rockHex?: string;
  seed?: number;
}): TerrainMeshData {
  const radius = opts?.radius ?? 2.75;
  const peakHeight = opts?.peakHeight ?? 1.85;
  const seed = opts?.seed ?? 61;
  const radial = 24;
  const rings = 10;
  const vertCount = (radial + 1) * (rings + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);
  const indices = new Uint32Array(radial * rings * 6);

  for (let ir = 0; ir <= rings; ir++) {
    const v = ir / rings; // 0 = center peak, 1 = outer shore
    for (let ia = 0; ia <= radial; ia++) {
      const u = ia / radial;
      const ang = u * Math.PI * 2;
      const coastNoise = 0.82 + 0.34 * tileFbm2D(u * 4, v * 2, 4, 2, 3, seed);
      const r = v * radius * coastNoise;
      const ridge = tileRidged2D(u * 3, v * 3, 3, 3, 3, seed + 17);
      // Smooth sandy beach apron near outer rim, rising to craggy central peak
      const beachProfile = Math.pow(Math.max(0, 1 - v), 1.65);
      const y = v === 1 ? -0.06 : beachProfile * peakHeight * (0.65 + 0.55 * ridge);

      const vi = ir * (radial + 1) + ia;
      positions[vi * 3] = Math.cos(ang) * r;
      positions[vi * 3 + 1] = y;
      positions[vi * 3 + 2] = Math.sin(ang) * r;
      uvs[vi * 2] = (Math.cos(ang) * v + 1) * 2;
      uvs[vi * 2 + 1] = (Math.sin(ang) * v + 1) * 2;
    }
  }

  let ptr = 0;
  for (let ir = 0; ir < rings; ir++) {
    for (let ia = 0; ia < radial; ia++) {
      const a = ir * (radial + 1) + ia;
      const b = a + 1;
      const c = a + (radial + 1);
      const d = c + 1;
      indices[ptr++] = a;
      indices[ptr++] = b;
      indices[ptr++] = c;
      indices[ptr++] = b;
      indices[ptr++] = d;
      indices[ptr++] = c;
    }
  }

  const normals = computeVertexNormals(positions, indices);
  const sandRgb = hexToRgb(opts?.sandHex ?? "#DFC28C");
  const grassRgb = hexToRgb(opts?.grassHex ?? "#3E8446");
  const rockRgb = hexToRgb(opts?.rockHex ?? "#64748B");

  for (let i = 0; i < vertCount; i++) {
    const y = positions[i * 3 + 1]!;
    const ny = Math.max(0, Math.min(1, normals[i * 3 + 1]!));
    const hFrac = Math.max(0, Math.min(1, y / Math.max(0.2, peakHeight)));
    let col = lerpRgb(sandRgb, grassRgb, smoothstep(0.12, 0.34, hFrac));
    const rockMask = smoothstep(0.58, 0.88, hFrac) * 0.65 + (1 - smoothstep(0.45, 0.78, ny)) * 0.55;
    col = lerpRgb(col, rockRgb, Math.min(1, rockMask));
    colors[i * 3] = col[0];
    colors[i * 3 + 1] = col[1];
    colors[i * 3 + 2] = col[2];
  }

  return { positions, normals, colors, uvs, indices, triangleCount: indices.length / 3 };
}
