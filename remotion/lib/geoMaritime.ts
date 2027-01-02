import { geoContains, geoDistance, geoInterpolate } from "d3-geo";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import landTopo110m from "world-atlas/land-110m.json" with { type: "json" };

type GeoPoint = [number, number]; // [lon, lat]

let cachedLand110m: GeoJSON.FeatureCollection | null = null;
function getLand110m(): GeoJSON.FeatureCollection {
  if (!cachedLand110m) {
    const topo = landTopo110m as unknown as Topology<{ land: GeometryCollection }>;
    cachedLand110m = feature(topo, topo.objects.land) as unknown as GeoJSON.FeatureCollection;
  }
  return cachedLand110m;
}

/** True when `[lon, lat]` falls inside a major continental landmass (110m Natural Earth land mask). */
export function isPointOnLand(lon: number, lat: number): boolean {
  return geoContains(getLand110m(), [lon, lat]);
}

/**
 * True when the interior of the great-circle segment `a -> b` crosses continental land.
 * Skips a small fixed angular margin (~0.014 rad ≈ 90 km, capped at 15% of leg length)
 * at each end so coastal port cities (e.g. Seville, Malacca, Manila) do not falsely
 * trigger land-crossing detection, while sampling densely enough (~0.025 rad ≈ 160 km)
 * that narrow islands and peninsulas (Sumatra, Malay Peninsula, Tierra del Fuego) are never skipped.
 */
export function segmentCrossesLand(a: GeoPoint, b: GeoPoint, minSamples = 14): boolean {
  const dist = geoDistance(a, b);
  if (dist < 0.03) return false;
  const endMargin = Math.min(0.15, 0.014 / dist);
  const span = 1 - 2 * endMargin;
  if (span <= 0) return false;
  const samples = Math.max(minSamples, Math.min(80, Math.ceil((dist * span) / 0.025)));
  const interp = geoInterpolate(a, b);
  for (let i = 1; i <= samples; i++) {
    const t = endMargin + (span * i) / (samples + 1);
    const [lon, lat] = interp(t);
    if (isPointOnLand(lon, lat)) return true;
  }
  return false;
}

/** Canonical global ocean waypoints for maritime sea-lane routing (all strictly over open water). */
export const MARITIME_NODES: Record<string, GeoPoint> = {
  // Southeast & East Asia
  aceh_w: [93.5, 5.8],
  malacca_n: [97.5, 6.2],
  malacca_mid: [101.5, 2.2],
  malacca_se: [103.0, 1.2],
  malacca_s: [104.5, 1.0],
  karimata: [107.5, -3.5],
  sunda: [106.3, -5.6],
  sunda_s: [104.0, -8.0],
  java_s: [113.5, -10.5],
  scs: [112.5, 12.0],
  luzon_strait: [121.0, 20.5],
  phil_sea: [130.5, 13.5],
  guam: [144.8, 13.4],
  east_china: [126.0, 28.0],
  japan_e: [146.0, 35.0],
  timor: [125.0, -10.5],
  australia_w: [110.0, -25.0],
  australia_sw: [112.0, -37.5],
  australia_s: [146.0, -45.5],
  coral_sea: [163.5, -18.0],
  tasman: [158.0, -35.0],

  // Indian Ocean
  bay_bengal: [88.0, 11.0],
  sri_lanka: [80.5, 4.5],
  arabian_sea: [63.0, 15.0],
  mid_indian: [72.0, -14.0],
  comoros: [46.5, -10.5],
  madagascar_e: [52.0, -25.0],
  mozambique: [40.5, -18.0],
  durban_off: [33.5, -32.0],
  cape_good_hope: [18.4, -35.4],

  // Atlantic & Europe
  s_atlantic_e: [4.0, -20.0],
  gulf_guinea: [-6.0, -2.0],
  cape_verde: [-25.0, 15.0],
  canary: [-17.5, 28.0],
  gibraltar_w: [-8.5, 36.0],
  gibraltar_strait: [-5.6, 35.95],
  gibraltar_e: [-3.5, 36.0],
  lisbon_off: [-11.5, 39.5],
  med_w: [3.0, 38.5],
  med_e: [24.0, 34.5],
  biscay: [-9.0, 46.5],
  english_ch: [-4.0, 49.5],
  north_atl: [-35.0, 42.0],
  caribbean: [-68.0, 16.0],
  brazil_ne: [-32.0, -7.5],
  brazil_se: [-43.0, -26.0],
  rio_plata: [-53.0, -37.0],
  magellan_e: [-63.5, -52.5],
  cape_horn: [-66.5, -57.8],
  magellan_w: [-77.5, -53.0],

  // Pacific
  chile_off: [-79.0, -33.0],
  peru_off: [-86.0, -12.0],
  galapagos: [-96.0, 0.0],
  mexico_off: [-112.0, 18.0],
  mid_pacific_s: [-128.0, -12.0],
  mid_pacific_n: [-158.0, 14.0],
  dateline_c: [176.0, 10.0],
};

/** Bidirectional ocean-only sea-lane edges connecting MARITIME_NODES. */
export const MARITIME_EDGES: readonly [string, string][] = [
  // Asia / Indian Ocean
  ["aceh_w", "malacca_n"],
  ["aceh_w", "bay_bengal"],
  ["aceh_w", "sri_lanka"],
  ["aceh_w", "mid_indian"],
  ["malacca_n", "malacca_mid"],
  ["malacca_mid", "malacca_se"],
  ["malacca_se", "malacca_s"],
  ["malacca_n", "bay_bengal"],
  ["malacca_s", "scs"],
  ["malacca_s", "karimata"],
  ["karimata", "sunda"],
  ["sunda", "sunda_s"],
  ["sunda_s", "mid_indian"],
  ["sunda_s", "java_s"],
  ["java_s", "timor"],
  ["java_s", "australia_w"],
  ["scs", "luzon_strait"],
  ["luzon_strait", "phil_sea"],
  ["luzon_strait", "east_china"],
  ["east_china", "phil_sea"],
  ["east_china", "japan_e"],
  ["phil_sea", "guam"],
  ["guam", "japan_e"],
  ["guam", "dateline_c"],
  ["coral_sea", "tasman"],
  ["coral_sea", "dateline_c"],
  ["australia_w", "australia_sw"],
  ["australia_sw", "australia_s"],
  ["australia_w", "mid_indian"],
  ["australia_s", "tasman"],
  ["japan_e", "mid_pacific_n"],

  // Indian Ocean -> Cape of Good Hope
  ["bay_bengal", "sri_lanka"],
  ["sri_lanka", "arabian_sea"],
  ["sri_lanka", "mid_indian"],
  ["arabian_sea", "comoros"],
  ["arabian_sea", "mid_indian"],
  ["comoros", "mozambique"],
  ["comoros", "mid_indian"],
  ["mid_indian", "madagascar_e"],
  ["mozambique", "durban_off"],
  ["durban_off", "cape_good_hope"],
  ["madagascar_e", "cape_good_hope"],

  // Atlantic & Europe
  ["cape_good_hope", "s_atlantic_e"],
  ["cape_good_hope", "rio_plata"],
  ["s_atlantic_e", "gulf_guinea"],
  ["s_atlantic_e", "brazil_ne"],
  ["s_atlantic_e", "brazil_se"],
  ["gulf_guinea", "cape_verde"],
  ["gulf_guinea", "brazil_ne"],
  ["cape_verde", "canary"],
  ["cape_verde", "brazil_ne"],
  ["cape_verde", "caribbean"],
  ["canary", "gibraltar_w"],
  ["canary", "north_atl"],
  ["gibraltar_w", "gibraltar_strait"],
  ["gibraltar_strait", "gibraltar_e"],
  ["gibraltar_e", "med_w"],
  ["gibraltar_w", "lisbon_off"],
  ["lisbon_off", "biscay"],
  ["lisbon_off", "north_atl"],
  ["med_w", "med_e"],
  ["biscay", "english_ch"],
  ["biscay", "north_atl"],
  ["north_atl", "caribbean"],
  ["caribbean", "brazil_ne"],
  ["brazil_ne", "brazil_se"],
  ["brazil_se", "rio_plata"],
  ["rio_plata", "magellan_e"],
  ["magellan_e", "cape_horn"],
  ["cape_horn", "magellan_w"],

  // Pacific
  ["magellan_w", "chile_off"],
  ["chile_off", "peru_off"],
  ["chile_off", "mid_pacific_s"],
  ["peru_off", "galapagos"],
  ["peru_off", "mid_pacific_s"],
  ["galapagos", "mexico_off"],
  ["galapagos", "mid_pacific_s"],
  ["mexico_off", "mid_pacific_n"],
  ["mid_pacific_s", "dateline_c"],
  ["mid_pacific_s", "mid_pacific_n"],
  ["mid_pacific_n", "dateline_c"],
  ["mid_pacific_n", "guam"],
];

let cachedAdj: Map<string, { to: string; cost: number }[]> | null = null;
function getSeaGraph(): Map<string, { to: string; cost: number }[]> {
  if (cachedAdj) return cachedAdj;
  const adj = new Map<string, { to: string; cost: number }[]>();
  for (const id of Object.keys(MARITIME_NODES)) adj.set(id, []);
  for (const [u, v] of MARITIME_EDGES) {
    const pu = MARITIME_NODES[u];
    const pv = MARITIME_NODES[v];
    if (!pu || !pv) continue;
    const cost = geoDistance(pu, pv);
    adj.get(u)!.push({ to: v, cost });
    adj.get(v)!.push({ to: u, cost });
  }
  cachedAdj = adj;
  return adj;
}

/** Finds the shortest ocean-only path between two arbitrary coastal/sea coordinates using Dijkstra over MARITIME_NODES. */
function shortestOceanPath(a: GeoPoint, b: GeoPoint): GeoPoint[] {
  const adj = getSeaGraph();
  const nodeIds = Object.keys(MARITIME_NODES);

  // Connect A and B to their nearest ocean nodes (strongly preferring legs that do not cross land).
  // Pre-sort by great-circle distance and only test the closest 10 candidates for land crossings.
  const pickAnchors = (pt: GeoPoint): { id: string; cost: number }[] => {
    const nearest = nodeIds
      .map(id => ({ id, np: MARITIME_NODES[id]!, dist: geoDistance(pt, MARITIME_NODES[id]!) }))
      .sort((x, y) => x.dist - y.dist)
      .slice(0, 10);
    const scored = nearest.map(({ id, np, dist }) => {
      const crosses = segmentCrossesLand(pt, np, 10);
      return { id, dist, crosses, cost: dist + (crosses ? 2.5 : 0) };
    });
    scored.sort((x, y) => x.cost - y.cost);
    const clear = scored.filter(s => !s.crosses).slice(0, 4);
    return (clear.length > 0 ? clear : scored.slice(0, 3)).map(s => ({ id: s.id, cost: s.cost }));
  };

  const startAnchors = pickAnchors(a);
  const endAnchors = new Map(pickAnchors(b).map(x => [x.id, x.cost]));

  const dist = new Map<string, number>();
  const prev = new Map<string, string | null>();
  const visited = new Set<string>();
  const START = "__START__";
  const END = "__END__";
  dist.set(START, 0);
  prev.set(START, null);

  const allKeys = [START, END, ...nodeIds];
  while (visited.size < allKeys.length) {
    let best: string | null = null;
    let bestD = Infinity;
    for (const k of allKeys) {
      if (visited.has(k)) continue;
      const d = dist.get(k) ?? Infinity;
      if (d < bestD) {
        bestD = d;
        best = k;
      }
    }
    if (!best || !Number.isFinite(bestD)) break;
    if (best === END) break;
    visited.add(best);

    const neighbors: { to: string; cost: number }[] =
      best === START
        ? startAnchors.map(s => ({ to: s.id, cost: s.cost }))
        : [
            ...(adj.get(best) ?? []),
            ...(endAnchors.has(best) ? [{ to: END, cost: endAnchors.get(best)! }] : []),
          ];

    for (const nb of neighbors) {
      if (visited.has(nb.to)) continue;
      const nd = bestD + nb.cost;
      if (nd < (dist.get(nb.to) ?? Infinity)) {
        dist.set(nb.to, nd);
        prev.set(nb.to, best);
      }
    }
  }

  if (!prev.has(END)) return [a, b];
  const chain: GeoPoint[] = [];
  let cur: string | null | undefined = prev.get(END);
  while (cur && cur !== START) {
    const pt = MARITIME_NODES[cur];
    if (pt) chain.push(pt);
    cur = prev.get(cur);
  }
  chain.reverse();
  return [a, ...chain, b];
}

const routeCache = new Map<string, GeoPoint[]>();

/**
 * Ensures a maritime (`marker: "ship"`) route stays in open ocean by automatically detouring
 * any leg that cuts across continental land through the global sea-lane graph.
 * Short water-only legs and already-detailed ocean waypoints pass through untouched.
 */
export function routeShipOverOcean(waypoints: readonly GeoPoint[]): GeoPoint[] {
  if (waypoints.length < 2) return waypoints.map(([lon, lat]) => [lon, lat]);
  const key = waypoints.map(([lon, lat]) => `${lon.toFixed(3)},${lat.toFixed(3)}`).join(";");
  const cached = routeCache.get(key);
  if (cached) return cached;

  const out: GeoPoint[] = [[waypoints[0]![0], waypoints[0]![1]]];
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i]!;
    const b = waypoints[i + 1]!;
    const leg = segmentCrossesLand(a, b) ? shortestOceanPath(a, b) : [a, b];
    for (let k = 1; k < leg.length; k++) {
      const pt = leg[k]!;
      const last = out[out.length - 1]!;
      if (geoDistance(last, pt) > 0.015 || k === leg.length - 1) {
        out.push([pt[0], pt[1]]);
      }
    }
  }
  routeCache.set(key, out);
  return out;
}
