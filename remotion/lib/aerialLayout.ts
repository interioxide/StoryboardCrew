/**
 * Pure deterministic layout for horizon-continuous roads and multi-ring aerial city/community fill.
 * React- and Three-free so unit tests verify road continuity, quadrant coverage, and stage clearance directly.
 */

/** Total length (world units) for outdoor ground roads, highways, and aerial avenues — exceeds fog far-clip so cut ends never appear. */
export const ROAD_HORIZON_SPAN = 200;

/** Main ground road center Z and half-width (4.0 road + 0.28 curbs + margin) when `ground.road` is enabled. */
export const GROUND_ROAD_Z = -1.9;
export const GROUND_ROAD_HALF_W = 2.4;

/** Central stage footprint kept clear of background aerial buildings so foreground characters and hero props never clip. */
export const AERIAL_STAGE_CLEARANCE = {
  minX: -5.6,
  maxX: 5.6,
  minZ: -5.2,
  maxZ: 4.8,
} as const;

export type AerialCommunityMode = "urban" | "provincial" | "colonial" | "village";

export type AerialRoad = {
  axis: "x" | "z";
  /** World Z (for axis === "x") or world X (for axis === "z"). */
  pos: number;
  width: number;
  span: number;
  dashed: boolean;
  /** Optional center offset along the road's span axis (used to terminate north-south roads at the shoreline when hasFrontWater is true). */
  centerOffset?: number;
};

export type AerialBuilding = {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
  wallColor: string;
  roofColor: string;
  awningColor: string;
  rooftop: "hvac" | "tank" | "penthouse" | "none";
  /** True for outer background rings where shadow casting is disabled for CPU speed. */
  isOuterRing: boolean;
};

export type AerialTree = {
  x: number;
  z: number;
  scale: number;
  lean: -1 | 1;
};

export type AerialParkedCar = {
  x: number;
  z: number;
  rotY: number;
  color: string;
};

export type AerialCommunityPlan = {
  mode: AerialCommunityMode;
  roads: AerialRoad[];
  buildings: AerialBuilding[];
  trees: AerialTree[];
  parkedCars: AerialParkedCar[];
};

function hashInt(a: number, b: number): number {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

export function isInsideStageClearance(x: number, z: number, halfW = 0, halfD = 0): boolean {
  return (
    x + halfW > AERIAL_STAGE_CLEARANCE.minX &&
    x - halfW < AERIAL_STAGE_CLEARANCE.maxX &&
    z + halfD > AERIAL_STAGE_CLEARANCE.minZ &&
    z - halfD < AERIAL_STAGE_CLEARANCE.maxZ
  );
}

/** True when point `(x, z)` with radial/box margin falls on any aerial road or the main `ground.road` corridor. */
export function isInsideRoadCorridor(
  x: number,
  z: number,
  marginX: number,
  marginZ: number,
  roads: readonly AerialRoad[],
  hasGroundRoad: boolean,
): boolean {
  if (hasGroundRoad && Math.abs(z - GROUND_ROAD_Z) < GROUND_ROAD_HALF_W + marginZ) {
    return true;
  }
  return roads.some(rd =>
    rd.axis === "x"
      ? Math.abs(z - rd.pos) < rd.width / 2 + 0.45 + marginZ
      : Math.abs(x - rd.pos) < rd.width / 2 + 0.45 + marginX,
  );
}

const URBAN_WALLS = ["#C4CDD6", "#B0BCC8", "#D4C6B2", "#BCC6D0", "#CBD4DD", "#A8B5C2", "#D6C8B4"];
const URBAN_AWNINGS = ["#2A9D8F", "#C84337", "#D97706", "#2563EB", "#475569"];
const URBAN_ROOFTOPS: Array<AerialBuilding["rooftop"]> = ["hvac", "tank", "penthouse", "hvac"];

const PROVINCIAL_WALLS = ["#DFD3BF", "#CBD5DC", "#E3CEB0", "#D6DFD4", "#E0D4BE", "#D9C7AE"];
const PROVINCIAL_ROOFS = ["#8D5643", "#3F6882", "#9E5A40", "#4D7C5B", "#7E4C3B", "#3B6580"];

const COLONIAL_WALLS = ["#E7D8BE", "#DEC8A4", "#D8C09E", "#E3D2B4"];
const COLONIAL_ROOFS = ["#9C4A33", "#8A3F2B", "#A6543A"];

const CAR_COLORS = ["#DC2626", "#2563EB", "#F8FAFC", "#475569", "#D97706", "#16A34A"];

/**
 * Generate a dense, era-appropriate multi-ring community layout covering all four quadrants
 * around the focal stage out to the fog horizon, with horizon-continuous intersecting roads.
 */
export function aerialCommunityLayout(opts: {
  mode: AerialCommunityMode;
  hasFrontWater?: boolean;
  hasBackWater?: boolean;
  hasGroundRoad?: boolean;
}): AerialCommunityPlan {
  const { mode, hasFrontWater = false, hasBackWater = false, hasGroundRoad = false } = opts;
  const buildings: AerialBuilding[] = [];
  const trees: AerialTree[] = [];
  const parkedCars: AerialParkedCar[] = [];

  if (mode === "urban") {
    const roadZs = [-28, -10.4, 11.2].filter(z => !(hasFrontWater && z > 4.2) && !(hasBackWater && z < -7.5));
    const roadXs = [-24, -7.2, 7.2, 24];
    const zMin = hasBackWater ? -7.5 : -ROAD_HORIZON_SPAN / 2;
    const zMax = hasFrontWater ? 4.2 : ROAD_HORIZON_SPAN / 2;
    const zSpan = zMax - zMin;
    const zCenterOffset = (zMin + zMax) / 2;
    const roads: AerialRoad[] = [
      ...roadZs.map(z => ({ axis: "x" as const, pos: z, width: 3.4, span: ROAD_HORIZON_SPAN, dashed: true })),
      ...roadXs.map(x => ({
        axis: "z" as const,
        pos: x,
        width: 3.0,
        span: zSpan,
        dashed: false,
        ...(hasFrontWater || hasBackWater ? { centerOffset: zCenterOffset } : {}),
      })),
    ];

    // Multi-ring city block grid covering [-44..44] X and [-44..22] Z
    const xCols = [-40, -33, -17.5, -12.2, -2.5, 2.5, 12.2, 17.5, 33, 40];
    const zRows = [-42, -35, -21.5, -16.2, -5.2, 0.8, 6.2, 16.8, 22.5];

    for (let zi = 0; zi < zRows.length; zi++) {
      const z = zRows[zi]!;
      if (hasFrontWater && z > 4.2) continue;
      if (hasBackWater && z < -7.5) continue;
      for (let xi = 0; xi < xCols.length; xi++) {
        const x = xCols[xi]!;
        const r = hashInt(xi + 11, zi + 29);
        const w = 3.2 + (r * 1.4);
        const d = 2.8 + (hashInt(xi + 3, zi + 7) * 1.1);
        if (isInsideStageClearance(x, z, w / 2 + 0.6, d / 2 + 0.6)) continue;
        if (isInsideRoadCorridor(x, z, w / 2 + 0.25, d / 2 + 0.25, roads, hasGroundRoad)) continue;
        const dist = Math.hypot(x, z);
        const isRearSkyline = z < -20;
        const h = isRearSkyline
          ? 7.5 + hashInt(xi + 19, zi + 5) * 6.5
          : 3.6 + hashInt(xi + 19, zi + 5) * 4.4;
        const idx = Math.abs(xi * 7 + zi * 13);
        buildings.push({
          x,
          z,
          w,
          h,
          d,
          rotY: 0,
          wallColor: URBAN_WALLS[idx % URBAN_WALLS.length]!,
          roofColor: "#475569",
          awningColor: URBAN_AWNINGS[idx % URBAN_AWNINGS.length]!,
          rooftop: URBAN_ROOFTOPS[idx % URBAN_ROOFTOPS.length]!,
          isOuterRing: dist > 16,
        });
      }
    }

    // Street trees along sidewalks & plazas — strictly filtered against every road corridor, stage, and building
    const overlapsBuilding = (tx: number, tz: number) =>
      buildings.some(b => Math.abs(tx - b.x) < b.w / 2 + 0.75 && Math.abs(tz - b.z) < b.d / 2 + 0.75);

    for (const tx of [-21.2, -9.4, -5.2, 5.2, 9.4, 21.2]) {
      for (const tz of [-24.6, -14.2, -6.6, 2.6, 7.6, 14.4]) {
        if (hasFrontWater && tz > 4) continue;
        if (hasBackWater && tz < -7.5) continue;
        if (isInsideStageClearance(tx, tz, 0.7, 0.7)) continue;
        if (isInsideRoadCorridor(tx, tz, 0.55, 0.55, roads, hasGroundRoad)) continue;
        if (overlapsBuilding(tx, tz)) continue;
        trees.push({ x: tx, z: tz, scale: 0.88 + (Math.abs(Math.round(tx + tz)) % 3) * 0.08, lean: tx < 0 ? 1 : -1 });
      }
    }

    // Roadside parked cars along the inner avenues (kept clear of cross-intersections & ground road)
    for (const [cx, cz, rotY, ci] of [
      [-6.3, -5.6, Math.PI / 2, 0],
      [-6.3, 2.8, Math.PI / 2, 1],
      [6.3, -5.4, -Math.PI / 2, 2],
      [6.3, 3.6, -Math.PI / 2, 3],
      [-14.0, -9.4, 0, 4],
      [14.0, -11.4, Math.PI, 5],
    ] as const) {
      if (hasFrontWater && cz > 4) continue;
      if (hasBackWater && cz < -7.5) continue;
      if (hasGroundRoad && Math.abs(cz - GROUND_ROAD_Z) < GROUND_ROAD_HALF_W + 0.4) continue;
      parkedCars.push({ x: cx, z: cz, rotY, color: CAR_COLORS[ci % CAR_COLORS.length]! });
    }

    return { mode, roads, buildings, trees, parkedCars };
  }

  // Provincial, colonial, or village community: clustered residential lots along continuous roads/lanes
  const roadZs = [-9.6, 12.4].filter(z => !(hasFrontWater && z > 4.2) && !(hasBackWater && z < -7.5));
  const roadXs = [-20, 20];
  const zMin = hasBackWater ? -7.5 : -ROAD_HORIZON_SPAN / 2;
  const zMax = hasFrontWater ? 4.2 : ROAD_HORIZON_SPAN / 2;
  const zSpan = zMax - zMin;
  const zCenterOffset = (zMin + zMax) / 2;
  const roads: AerialRoad[] = [
    ...roadZs.map(z => ({
      axis: "x" as const,
      pos: z,
      width: mode === "village" ? 2.4 : 3.2,
      span: ROAD_HORIZON_SPAN,
      dashed: mode === "provincial",
    })),
    ...roadXs.map(x => ({
      axis: "z" as const,
      pos: x,
      width: mode === "village" ? 2.2 : 2.8,
      span: zSpan,
      dashed: false,
      ...(hasFrontWater || hasBackWater ? { centerOffset: zCenterOffset } : {}),
    })),
  ];

  const xCols = [-36, -28, -14.5, -9.2, -3.8, 3.8, 9.2, 14.5, 28, 36];
  const zRows = [-34, -24, -15.5, -4.4, 1.8, 7.4, 18.0];
  const walls = mode === "colonial" ? COLONIAL_WALLS : PROVINCIAL_WALLS;
  const roofs = mode === "colonial" ? COLONIAL_ROOFS : PROVINCIAL_ROOFS;

  for (let zi = 0; zi < zRows.length; zi++) {
    const zBase = zRows[zi]!;
    if (hasFrontWater && zBase > 4.2) continue;
    if (hasBackWater && zBase < -7.5) continue;
    for (let xi = 0; xi < xCols.length; xi++) {
      const xBase = xCols[xi]!;
      const jx = (hashInt(xi + 5, zi + 17) - 0.5) * 1.4;
      const jz = (hashInt(xi + 23, zi + 3) - 0.5) * 1.2;
      const x = xBase + jx;
      const z = zBase + jz;
      const w = mode === "colonial" ? 3.2 : 2.6 + hashInt(xi, zi) * 0.7;
      const d = mode === "colonial" ? 2.6 : 2.1 + hashInt(xi + 1, zi) * 0.5;
      if (isInsideStageClearance(x, z, w / 2 + 0.8, d / 2 + 0.8)) continue;
      if (isInsideRoadCorridor(x, z, w / 2 + 0.3, d / 2 + 0.3, roads, hasGroundRoad)) continue;
      const idx = Math.abs(xi * 5 + zi * 11);
      const dist = Math.hypot(x, z);
      buildings.push({
        x,
        z,
        w,
        h: mode === "colonial" ? 3.2 + (idx % 2) * 0.6 : 2.0 + (idx % 2) * 0.65,
        d,
        rotY: (hashInt(xi + 31, zi + 7) - 0.5) * 0.28,
        wallColor: walls[idx % walls.length]!,
        roofColor: roofs[idx % roofs.length]!,
        awningColor: URBAN_AWNINGS[idx % URBAN_AWNINGS.length]!,
        rooftop: "none",
        isOuterRing: dist > 16,
      });
    }
  }

  // Community trees distributed across yards & roadsides (strictly filtered against all roads)
  for (const [tx, tz, si] of [
    [-6.6, -6.0, 0], [6.6, -5.8, 1], [-16.8, -6.4, 2], [16.8, -6.2, 3],
    [-11.8, 4.6, 4], [11.8, 4.8, 5], [-24.5, -14.0, 6], [24.5, -14.0, 7],
    [-6.2, -13.2, 8], [6.2, -13.2, 9],
  ] as const) {
    if (hasFrontWater && tz > 4) continue;
    if (hasBackWater && tz < -7.5) continue;
    if (isInsideRoadCorridor(tx, tz, 0.55, 0.55, roads, hasGroundRoad)) continue;
    trees.push({ x: tx, z: tz, scale: 0.92 + (si % 3) * 0.1, lean: tx < 0 ? 1 : -1 });
  }

  if (mode === "provincial") {
    for (const [cx, cz, rotY, ci] of [
      [-12.5, -8.6, Math.PI / 2, 0],
      [11.0, -10.6, -Math.PI / 2, 2],
    ] as const) {
      parkedCars.push({ x: cx, z: cz, rotY, color: CAR_COLORS[ci]! });
    }
  }

  return { mode, roads, buildings, trees, parkedCars };
}
