import admin1Data from "../../assets/maps/admin1-10m.json" with { type: "json" };
import macroRegionsRaw from "../../config/map-regions.json" with { type: "json" };

export type GeoRegionRing = [number, number][];
export type GeoRegionPolygon = GeoRegionRing[];

interface Admin1Feature {
  c: string;
  n: string;
  code: string;
  r: string;
  p: GeoRegionPolygon[];
}

interface MacroRegionEntry {
  regions?: string[];
  names?: string[];
}

const ADMIN1_FEATURES = (admin1Data as unknown as { features: Admin1Feature[] }).features;
const MACRO_REGIONS = macroRegionsRaw as Record<string, Record<string, MacroRegionEntry>>;

const COUNTRY_ALIASES: Record<string, string> = {
  usa: "united states of america",
  "united states": "united states of america",
  us: "united states of america",
  uk: "united kingdom",
  britain: "united kingdom",
  "great britain": "united kingdom",
  russia: "russia",
  "south korea": "south korea",
  "north korea": "north korea",
  taiwan: "taiwan",
  vietnam: "vietnam",
};

function norm(s: string): string {
  return s.trim().toLowerCase();
}

function canonicalCountry(country: string): string {
  const k = norm(country);
  return COUNTRY_ALIASES[k] ?? k;
}

const FEATURES_BY_COUNTRY = (() => {
  const map = new Map<string, Admin1Feature[]>();
  for (const f of ADMIN1_FEATURES) {
    const k = norm(f.c);
    let list = map.get(k);
    if (!list) {
      list = [];
      map.set(k, list);
    }
    list.push(f);
  }
  return map;
})();

const RESOLUTION_CACHE = new Map<string, GeoRegionPolygon[] | null>();

/**
 * Resolves a real-world sub-national region (macro-region alias from `config/map-regions.json`,
 * Natural Earth `region` name, Admin-1 `name`, or `iso_3166_2` code) into verified coastline
 * polygons (`[lon, lat][][][]`). Returns `null` if not found — never guesses coordinates.
 */
export function resolveGeoRegionPolygons(country: string, name: string): GeoRegionPolygon[] | null {
  const cacheKey = `${norm(country)}|${norm(name)}`;
  if (RESOLUTION_CACHE.has(cacheKey)) return RESOLUTION_CACHE.get(cacheKey)!;

  const cKey = canonicalCountry(country);
  const features = FEATURES_BY_COUNTRY.get(cKey);
  if (!features || features.length === 0) {
    RESOLUTION_CACHE.set(cacheKey, null);
    return null;
  }

  const target = norm(name);
  const out: GeoRegionPolygon[] = [];

  // 1. Macro-region alias registry (e.g. Philippines -> Mindanao, Visayas, Metro Manila, Balance Luzon, Luzon)
  const countryMacros = Object.entries(MACRO_REGIONS).find(([k]) => canonicalCountry(k) === cKey)?.[1];
  if (countryMacros) {
    const macro = Object.entries(countryMacros).find(([k]) => norm(k) === target)?.[1];
    if (macro) {
      const wantRegions = new Set((macro.regions ?? []).map(norm));
      const wantNames = new Set((macro.names ?? []).map(norm));
      for (const f of features) {
        if ((f.r && wantRegions.has(norm(f.r))) || wantNames.has(norm(f.n))) {
          out.push(...f.p);
        }
      }
      const res = out.length > 0 ? out : null;
      RESOLUTION_CACHE.set(cacheKey, res);
      return res;
    }
  }

  // 2. Exact Admin-1 province/state name or ISO 3166-2 code
  for (const f of features) {
    if (norm(f.n) === target || (f.code && norm(f.code) === target)) {
      out.push(...f.p);
    }
  }
  if (out.length > 0) {
    RESOLUTION_CACHE.set(cacheKey, out);
    return out;
  }

  // 3. Exact Natural Earth region group name
  for (const f of features) {
    if (f.r && norm(f.r) === target) {
      out.push(...f.p);
    }
  }
  const res = out.length > 0 ? out : null;
  RESOLUTION_CACHE.set(cacheKey, res);
  return res;
}

/** True when `(country, name)` resolves to verified offline Admin-1 boundaries. */
export function hasGeoRegion(country: string, name: string): boolean {
  const polys = resolveGeoRegionPolygons(country, name);
  return polys !== null && polys.length > 0;
}

/** Approximate bounding-box area (deg²) for ordering smaller regions on top of larger ones. */
export function geoRegionAreaHint(polygons: readonly GeoRegionPolygon[]): number {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const poly of polygons) {
    for (const ring of poly) {
      for (const [lon, lat] of ring) {
        if (lon < minLon) minLon = lon;
        if (lon > maxLon) maxLon = lon;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
      }
    }
  }
  if (!Number.isFinite(minLon)) return 0;
  return Math.max(0, (maxLon - minLon) * (maxLat - minLat));
}
