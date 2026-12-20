/**
 * Pure heraldic geometry, star grids, and cloth wave math shared across 3D flag
 * rendering (`remotion/three/Flag3D.tsx`) and deterministic unit tests.
 * Zero DOM, React, or Three.js imports so Node tests can import directly.
 */

export interface NormalizedStar {
  /** Normalized horizontal coordinate [0..1] inside the target box. */
  x: number;
  /** Normalized vertical coordinate [0..1] inside the target box. */
  y: number;
  /** Outer radius relative to box height. */
  radius: number;
  /** Rotation offset in radians (0 = top point straight up). */
  angle?: number;
}

export type Poly2D = [number, number][];

export interface PhilippinesRayTriplet {
  angle: number;
  /** Central long blade polygon in flag-height (`h`) units relative to sun center. */
  main: Poly2D;
  /** Shorter flanking blades on left & right of the main blade in `h` units. */
  flanks: [Poly2D, Poly2D];
}

export interface ChinaSmallStar {
  /** Full-flag normalized X [0..1]. */
  x: number;
  /** Full-flag normalized Y [0..1]. */
  y: number;
  /** Rotation in radians so one star vertex aims directly at the large star center. */
  angle: number;
}

export const BUILTIN_FLAG_CANVAS = {
  width: 1024,
  height: 640,
  noboriWidth: 512,
  noboriHeight: 1024,
} as const;

export const PHILIPPINES_TRIANGLE_TIP_H = Math.sqrt(3) / 2;

/**
 * Returns exact normalized `(x, y, radius)` coordinates inside the US blue canton
 * (`0..1` width, `0..1` height) for 45-star (1896–1908), 48-star (1912–1959), or
 * 50-star (1960–present) flags.
 */
export function getUsCantonStars(starCount: 45 | 48 | 50): NormalizedStar[] {
  const out: NormalizedStar[] = [];
  if (starCount === 50) {
    // 9 staggered rows: 6, 5, 6, 5, 6, 5, 6, 5, 6
    for (let r = 0; r < 9; r++) {
      const y = (r + 1) / 10;
      const isSix = r % 2 === 0;
      const count = isSix ? 6 : 5;
      for (let c = 0; c < count; c++) {
        const x = (2 * c + (isSix ? 1 : 2)) / 12;
        out.push({ x, y, radius: 0.046 });
      }
    }
    return out;
  }

  if (starCount === 45) {
    // 1896–1908 45-star union (6 staggered rows: 8, 7, 8, 7, 8, 7)
    for (let r = 0; r < 6; r++) {
      const y = (r + 1) / 7;
      const isEight = r % 2 === 0;
      const count = isEight ? 8 : 7;
      for (let c = 0; c < count; c++) {
        const x = (2 * c + (isEight ? 1 : 2)) / 16;
        out.push({ x, y, radius: 0.056 });
      }
    }
    return out;
  }

  // 1912–1959 48-star union (6 rows x 8 columns)
  for (let r = 0; r < 6; r++) {
    const y = (r + 1) / 7;
    for (let c = 0; c < 8; c++) {
      const x = (2 * c + 1) / 16;
      out.push({ x, y, radius: 0.056 });
    }
  }
  return out;
}

function rotatedTaperedRay(angle: number, rInner: number, rMid: number, rTip: number, halfWidth: number): Poly2D {
  const pts: [number, number][] = [
    [rInner, 0],
    [rMid, -halfWidth],
    [rTip, 0],
    [rMid, halfWidth],
  ];
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  return pts.map(([lx, ly]) => [lx * ca - ly * sa, lx * sa + ly * ca]);
}

/**
 * Returns the 8 golden sun ray triplets (central long tapered blade + 2 shorter
 * side blades) in flag-height (`h`) units relative to the Philippine sun center.
 */
export function getPhilippinesSunRays(): PhilippinesRayTriplet[] {
  const rays: PhilippinesRayTriplet[] = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const flankOffset = 0.095;
    rays.push({
      angle,
      main: rotatedTaperedRay(angle, 0.088, 0.148, 0.212, 0.015),
      flanks: [
        rotatedTaperedRay(angle - flankOffset, 0.092, 0.132, 0.175, 0.01),
        rotatedTaperedRay(angle + flankOffset, 0.092, 0.132, 0.175, 0.01),
      ],
    });
  }
  return rays;
}

/** Returns the Philippine sun center & 3 radially rotated corner stars in flag-height (`h`) units. */
export function getPhilippinesEmblemLayout(w: number, h: number): {
  tipX: number;
  sunX: number;
  sunY: number;
  sunRadius: number;
  cornerStars: Array<{ x: number; y: number; radius: number; angle: number }>;
} {
  const tipX = h * PHILIPPINES_TRIANGLE_TIP_H;
  const sunX = h * 0.29;
  const sunY = h * 0.5;
  const topCorner: [number, number] = [0, 0];
  const botCorner: [number, number] = [0, h];
  const rightCorner: [number, number] = [tipX, h * 0.5];
  const pts: Array<{ pos: [number, number]; target: [number, number] }> = [
    { pos: [h * 0.092, h * 0.165], target: topCorner },
    { pos: [h * 0.092, h * 0.835], target: botCorner },
    { pos: [Math.min(tipX - h * 0.14, w * 0.45), h * 0.5], target: rightCorner },
  ];
  return {
    tipX,
    sunX,
    sunY,
    sunRadius: h * 0.09,
    cornerStars: pts.map(({ pos: [sx, sy], target: [tx, ty] }) => ({
      x: sx,
      y: sy,
      radius: h * 0.048,
      // drawStar begins its vertex 0 at -PI/2; rotate so vertex 0 aims at triangle corner
      angle: Math.atan2(ty - sy, tx - sx) + Math.PI / 2,
    })),
  };
}

/**
 * Returns the 4 small stars on the PRC flag in full `(w, h)` normalized units,
 * each rotated so one tip points directly at the large star `(5/30, 5/20)` in standard 3:2 grid,
 * adapted cleanly to the flag canvas aspect.
 */
export function getChinaSmallStarOffsets(aspect = 1.6): {
  largeStar: { x: number; y: number; radius: number };
  smallStars: ChinaSmallStar[];
} {
  const lx = 5 / 30;
  const ly = 0.25;
  const coords: Array<[number, number]> = [
    [10 / 30, 0.1],
    [12 / 30, 0.2],
    [12 / 30, 0.35],
    [10 / 30, 0.45],
  ];
  const smallStars: ChinaSmallStar[] = coords.map(([x, y]) => {
    const dx = (lx - x) * aspect;
    const dy = ly - y;
    const angle = Math.atan2(dy, dx) + Math.PI / 2;
    return { x, y, angle };
  });
  return {
    largeStar: { x: lx, y: ly, radius: 0.145 },
    smallStars,
  };
}

/**
 * Generates angled wooden branch-stub polygons (`raguly`) along both diagonal arms
 * of the 1506–1785 Spanish Cross of Burgundy (*Cruz de Borgoña*).
 */
export function getBurgundyBranchKnots(w: number, h: number): Poly2D[] {
  const padX = w * 0.05;
  const padY = h * 0.065;
  const arms: Array<{ x0: number; y0: number; x1: number; y1: number }> = [
    { x0: padX, y0: padY, x1: w - padX, y1: h - padY },
    { x0: w - padX, y0: padY, x1: padX, y1: h - padY },
  ];
  const knotLen = Math.min(w, h) * 0.115;
  const knotBase = Math.min(w, h) * 0.058;
  const knotTip = Math.min(w, h) * 0.024;
  const armOffset = Math.min(w, h) * 0.036;
  const ts = [0.16, 0.29, 0.42, 0.58, 0.71, 0.84];
  const polys: Poly2D[] = [];

  for (const { x0, y0, x1, y1 } of arms) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    // Unit normal perpendicular to the arm
    const nx = -uy;
    const ny = ux;

    ts.forEach((t, idx) => {
      const side = idx % 2 === 0 ? 1 : -1;
      const cx = x0 + dx * t + nx * armOffset * side;
      const cy = y0 + dy * t + ny * armOffset * side;
      // Branch points outward & forward toward its half-arm tip
      const dirSign = t < 0.5 ? -1 : 1;
      const bx = nx * side * 0.78 + ux * dirSign * 0.62;
      const by = ny * side * 0.78 + uy * dirSign * 0.62;
      const bLen = Math.hypot(bx, by) || 1;
      const bux = bx / bLen;
      const buy = by / bLen;
      const pnx = -buy;
      const pny = bux;

      const tipX = cx + bux * knotLen;
      const tipY = cy + buy * knotLen;
      polys.push([
        [cx - pnx * (knotBase * 0.5), cy - pny * (knotBase * 0.5)],
        [tipX - pnx * (knotTip * 0.5), tipY - pny * (knotTip * 0.5)],
        [tipX + pnx * (knotTip * 0.5), tipY + pny * (knotTip * 0.5)],
        [cx + pnx * (knotBase * 0.5), cy + pny * (knotBase * 0.5)],
      ]);
    });
  }
  return polys;
}

/**
 * Computes realistic 3D vertex displacement (`dx`, `dy`, `dz`) for a flag cloth grid
 * (`PlaneGeometry(w, h, 28, 14)`). Pole flags stay firmly anchored at the hoist (`u = 0`)
 * with traveling multi-harmonic waves and gentle gravity sag; wall tapestries get
 * subtle vertical linen pleats.
 */
export function flagClothVertex(
  u: number,
  v: number,
  w: number,
  h: number,
  tSec: number,
  isNobori: boolean,
  isWall: boolean,
): { dx: number; dy: number; dz: number } {
  if (isWall) {
    // Gentle hanging tapestry fold (anchor near top rod `v -> 1`, soft pleats downward)
    const hangT = 1 - Math.max(0, Math.min(1, v));
    const dz = Math.sin(u * Math.PI * 5 + 0.35) * 0.018 * (0.35 + 0.65 * hangT);
    return { dx: 0, dy: 0, dz };
  }

  const clampedU = Math.max(0, Math.min(1, u));
  if (clampedU === 0) return { dx: 0, dy: 0, dz: 0 };
  const ampScale = Math.pow(clampedU, 1.25);
  const baseAmp = isNobori ? 0.065 : 0.125;
  const primary = Math.sin(clampedU * 6.4 - tSec * 4.5 + v * 1.45) * baseAmp;
  const secondary = Math.sin(clampedU * 11.2 - tSec * 7.1 - v * 2.2) * (baseAmp * 0.24);
  const dz = (primary + secondary) * ampScale;

  // Natural gravity drape + subtle horizontal foreshortening under billow
  const droopY = isNobori ? 0 : -0.055 * clampedU * clampedU * Math.min(1, h + 0.2);
  const dx = isNobori ? 0 : -0.018 * clampedU * clampedU * w;
  return { dx, dy: droopY, dz };
}
