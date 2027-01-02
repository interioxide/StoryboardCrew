import lakesData from "../../assets/maps/lakes-10m.json" with { type: "json" };

export type GeoLake = {
  /** Name in Natural Earth ("" when unnamed). */
  n: string;
  /** Bounds: west, south, east, north. */
  b: [number, number, number, number];
  /** Outer ring, then holes (islands). */
  p: [number, number][][];
};

const LAKES = (lakesData as unknown as { lakes: GeoLake[] }).lakes;

/** Lakes smaller than this on screen would only read as specks. */
const MIN_LAKE_PX = 6;

/** Lakes that fall on screen and are big enough to see, for a lon/lat → pixel projection (null = not visible). */
export function lakesInView(
  project: (lonLat: [number, number]) => [number, number] | null,
  width: number,
  height: number,
): GeoLake[] {
  return LAKES.filter(({ b: [w, s, e, n] }) => {
    const a = project([w, n]);
    const c = project([e, s]);
    if (!a || !c) return false;
    const [minX, maxX] = [Math.min(a[0], c[0]), Math.max(a[0], c[0])];
    const [minY, maxY] = [Math.min(a[1], c[1]), Math.max(a[1], c[1])];
    return maxX >= 0 && minX <= width && maxY >= 0 && minY <= height && Math.max(maxX - minX, maxY - minY) >= MIN_LAKE_PX;
  });
}
