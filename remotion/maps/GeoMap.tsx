import React from "react";
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { geoArea, geoCircle, geoEquirectangular, geoGraticule10, geoMercator, geoOrthographic, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import { geoRegionAreaHint, resolveGeoRegionPolygons } from "../lib/geoRegions";
import countriesTopo50m from "world-atlas/countries-50m.json";
import countriesTopo10m from "world-atlas/countries-10m.json";
import type { GeoMapRouteMarker, GeoMapSpec } from "../../src/script/scriptJson.js";
import {
  GEO_MAP_THEMES,
  boxesOverlap,
  buildProjectedRoute,
  collectPinObstacleBoxes,
  computeRouteDistanceKm,
  computeScaleBar,
  evaluateGeoMapTimeline,
  evaluateYearTicker,
  formatDistanceKm,
  interpolateMapCamera,
  isGeoPointVisibleOnGlobe,
  kmToGeoDegrees,
  layoutPinLabels,
  mercatorBaseScale,
  normalizeGeoPolygonRing,
  normalizeGeoRoutes,
  placeNonOverlappingLabel,
  resolveCountryHighlight,
  sampleMultiWaypointRoute,
  shouldFollowRoute,
  type BuiltRoute,
  type GeoMapThemePalette,
  type PinLayoutResult,
  type PlannedGeoMapTiming,
  type ResolvedCountryHighlight,
  type ScreenBox,
} from "../lib/geoMap";
import { WORLD_OCEANS, WORLD_RIVERS } from "../lib/geoPhysical";
import { lakesInView } from "../lib/geoLakes";
import { CAPTION_FONT } from "../theme";

type CountryFeature = GeoJSON.Feature<GeoJSON.Geometry, { name?: string }>;

function decodeCountries(raw: unknown): CountryFeature[] {
  const topo = raw as Topology<{ countries: GeometryCollection<{ name?: string }> }>;
  const fc = feature(topo, topo.objects.countries) as unknown as GeoJSON.FeatureCollection<GeoJSON.Geometry, { name?: string }>;
  return fc.features;
}

const WORLD_COUNTRIES_50M: CountryFeature[] = decodeCountries(countriesTopo50m);
let cachedCountries10m: CountryFeature[] | null = null;
function getWorldCountries(detail: "standard" | "high" | undefined): CountryFeature[] {
  if (detail === "high") {
    if (!cachedCountries10m) {
      // Filter out any 10m features with inverted spherical winding (e.g. Maldives in world-atlas 10m)
      // or polar rings that wrap the full Mercator canvas.
      cachedCountries10m = decodeCountries(countriesTopo10m).filter(
        f => String(f.id ?? "") !== "010" && f.properties?.name !== "Antarctica" && geoArea(f) <= 2 * Math.PI,
      );
    }
    return cachedCountries10m;
  }
  return WORLD_COUNTRIES_50M;
}

const GRATICULE = geoGraticule10();

// Precomputed mini-world locator paths (zero per-frame projection cost)
const INSET_BASE_W = 240;
const INSET_BASE_H = 124;
const INSET_PROJECTION = geoEquirectangular()
  .scale(INSET_BASE_W / (2 * Math.PI))
  .translate([INSET_BASE_W / 2, INSET_BASE_H / 2 + 4]);
const INSET_PATH_GEN = geoPath(INSET_PROJECTION);
const WORLD_INSET_FEATURES = WORLD_COUNTRIES_50M.map((f, idx) => ({
  key: `${idx}-${String(f.id ?? "x")}`,
  id: f.id,
  name: f.properties?.name,
  d: INSET_PATH_GEN(f) ?? "",
})).filter(f => f.d.length > 0);

/** Compact inline SVG mini-flag badge for common ISO-2 country codes (fallback: crisp code pill). */
const FLAG_STRIPES: Record<string, { dir: "h" | "v"; colors: [string, string, string?] }> = {
  PH: { dir: "h", colors: ["#0038A8", "#CE1126"] },
  US: { dir: "h", colors: ["#B22234", "#FFFFFF", "#3C3B6E"] },
  GB: { dir: "h", colors: ["#012169", "#C8102E", "#FFFFFF"] },
  FR: { dir: "v", colors: ["#0055A4", "#FFFFFF", "#EF4135"] },
  IT: { dir: "v", colors: ["#009246", "#FFFFFF", "#CE2B37"] },
  DE: { dir: "h", colors: ["#000000", "#DD0000", "#FFCE00"] },
  ES: { dir: "h", colors: ["#AA151B", "#F1BF00", "#AA151B"] },
  NL: { dir: "h", colors: ["#AE1C28", "#FFFFFF", "#21468B"] },
  RU: { dir: "h", colors: ["#FFFFFF", "#0039A6", "#D52B1E"] },
  UA: { dir: "h", colors: ["#005BBB", "#FFD500"] },
  PL: { dir: "h", colors: ["#FFFFFF", "#DC143C"] },
  ID: { dir: "h", colors: ["#CE1126", "#FFFFFF"] },
  SG: { dir: "h", colors: ["#EF3340", "#FFFFFF"] },
  JP: { dir: "h", colors: ["#FFFFFF", "#BC002D", "#FFFFFF"] },
  CN: { dir: "h", colors: ["#DE2910", "#FFDE00"] },
  IN: { dir: "h", colors: ["#FF9933", "#FFFFFF", "#138808"] },
  EG: { dir: "h", colors: ["#CE1126", "#FFFFFF", "#000000"] },
  GR: { dir: "h", colors: ["#0D5EAF", "#FFFFFF", "#0D5EAF"] },
  TR: { dir: "h", colors: ["#E30A17", "#FFFFFF"] },
  BR: { dir: "h", colors: ["#009C3B", "#FFDF00", "#002776"] },
  MX: { dir: "v", colors: ["#006847", "#FFFFFF", "#CE1126"] },
  CA: { dir: "v", colors: ["#FF0000", "#FFFFFF", "#FF0000"] },
  KR: { dir: "h", colors: ["#FFFFFF", "#CD2E3A", "#0047A0"] },
  TH: { dir: "h", colors: ["#A51931", "#2D2A4A", "#A51931"] },
  VN: { dir: "h", colors: ["#DA251D", "#FFFF00"] },
  MY: { dir: "h", colors: ["#010066", "#CC0001", "#FFFFFF"] },
};

const MiniFlagBadge: React.FC<{ code: string; x: number; y: number }> = ({ code, x, y }) => {
  const cc = code.toUpperCase();
  const w = 26;
  const h = 18;
  const entry = FLAG_STRIPES[cc];
  if (cc === "JP") {
    return (
      <g transform={`translate(${x}, ${y})`}>
        <rect width={w} height={h} rx={3} fill="#FFFFFF" stroke="#1D1D1F" strokeWidth={1.6} />
        <circle cx={w / 2} cy={h / 2} r={5} fill="#BC002D" />
      </g>
    );
  }
  if (entry) {
    const cols = entry.colors.filter((c): c is string => Boolean(c));
    return (
      <g transform={`translate(${x}, ${y})`}>
        {cols.map((col, idx) =>
          entry.dir === "h" ? (
            <rect key={idx} x={0} y={(h / cols.length) * idx} width={w} height={h / cols.length} fill={col} />
          ) : (
            <rect key={idx} x={(w / cols.length) * idx} y={0} width={w / cols.length} height={h} fill={col} />
          ),
        )}
        {cc === "PH" && <polygon points={`0,0 11,${h / 2} 0,${h}`} fill="#FFFFFF" />}
        <rect width={w} height={h} rx={3} fill="none" stroke="#1D1D1F" strokeWidth={1.6} />
      </g>
    );
  }
  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect width={w} height={h} rx={3} fill="#2A354E" stroke="#F7F4EC" strokeWidth={1.4} />
      <text x={w / 2} y={13} textAnchor="middle" fill="#F7F4EC" fontFamily={CAPTION_FONT} fontWeight={900} fontSize={10}>
        {cc.slice(0, 2)}
      </text>
    </g>
  );
};

export type GeoMapProps = {
  sceneId: string;
  spec: GeoMapSpec;
  timing?: PlannedGeoMapTiming;
  joinFrom?: GeoMapSpec;
  revealAt: number;
  durationFrames: number;
  staticMode?: boolean;
};

/** Inline bold-ink SVG travel marker drawn at the animated head of a map route. */
const RouteHeadMarker: React.FC<{
  marker: GeoMapRouteMarker;
  color: string;
  angleDeg: number;
}> = ({ marker, color, angleDeg }) => {
  const headingWest = Math.abs(angleDeg) > 90;
  // Upright markers flip horizontally when heading west instead of rendering upside-down
  if (marker === "dot") {
    return (
      <g>
        <circle r={17} fill={color} opacity={0.28} />
        <circle r={9.5} fill={color} stroke="#1D1D1F" strokeWidth={3.5} />
      </g>
    );
  }
  if (marker === "plane") {
    return (
      <g transform={`rotate(${angleDeg.toFixed(1)})`}>
        <circle r={20} fill={color} opacity={0.25} />
        <path
          d="M 16 0 L 4 -3 L -6 -15 L -10 -15 L -5 -3 L -14 -2 L -18 -7 L -21 -7 L -19 0 L -21 7 L -18 7 L -14 2 L -5 3 L -10 15 L -6 15 L 4 3 Z"
          fill={color}
          stroke="#1D1D1F"
          strokeWidth={3}
          strokeLinejoin="round"
        />
      </g>
    );
  }
  if (marker === "ship") {
    return (
      <g transform={headingWest ? "scale(-1, 1)" : undefined}>
        <circle r={21} fill={color} opacity={0.25} />
        {/* Hull + billowing sail */}
        <path
          d="M -16 4 L 16 4 L 11 12 L -12 12 Z"
          fill={color}
          stroke="#1D1D1F"
          strokeWidth={3}
          strokeLinejoin="round"
        />
        <path
          d="M -2 4 L -2 -14 L 11 -2 L -2 -1 Z"
          fill="#F7F4EC"
          stroke="#1D1D1F"
          strokeWidth={2.8}
          strokeLinejoin="round"
        />
      </g>
    );
  }
  if (marker === "army") {
    return (
      <g transform={headingWest ? "scale(-1, 1)" : undefined}>
        <circle r={20} fill={color} opacity={0.25} />
        {/* Heraldic shield + spear */}
        <path
          d="M -11 -11 L 11 -11 L 11 1 C 11 9 0 14 0 14 C 0 14 -11 9 -11 1 Z"
          fill={color}
          stroke="#1D1D1F"
          strokeWidth={3}
          strokeLinejoin="round"
        />
        <path d="M 0 -6 L 0 7 M -5 0 L 5 0" stroke="#F7F4EC" strokeWidth={2.6} strokeLinecap="round" />
      </g>
    );
  }
  if (marker === "train") {
    return (
      <g transform={headingWest ? "scale(-1, 1)" : undefined}>
        <circle r={20} fill={color} opacity={0.25} />
        <rect x={-14} y={-8} width={28} height={15} rx={4} fill={color} stroke="#1D1D1F" strokeWidth={3} />
        <rect x={-9} y={-4} width={7} height={6} rx={1.5} fill="#F7F4EC" />
        <rect x={2} y={-4} width={7} height={6} rx={1.5} fill="#F7F4EC" />
        <circle cx={-8} cy={10} r={3.5} fill="#1D1D1F" />
        <circle cx={8} cy={10} r={3.5} fill="#1D1D1F" />
      </g>
    );
  }
  // Default: directional chevron arrow
  return (
    <g transform={`rotate(${angleDeg.toFixed(1)})`}>
      <circle r={18} fill={color} opacity={0.28} />
      <path
        d="M 14 0 L -10 -11 L -4 0 L -10 11 Z"
        fill={color}
        stroke="#1D1D1F"
        strokeWidth={3.5}
        strokeLinejoin="round"
      />
    </g>
  );
};

/** Offline, real-world geographic map (Natural Earth 50m borders + d3-geo camera fly-in, multi-color factions, custom territories, country labels, radius zones, pins, multi-waypoint routes with markers, and world-locator inset). */
export const GeoMap: React.FC<GeoMapProps> = ({
  sceneId,
  spec,
  timing,
  joinFrom,
  revealAt,
  durationFrames,
  staticMode = false,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const progress = staticMode || durationFrames <= 1 ? 1 : frame / (durationFrames - 1);
  const viewport = { width, height };
  const followRoute = !staticMode && shouldFollowRoute(spec, viewport);
  const timeline = evaluateGeoMapTimeline(
    progress,
    durationFrames,
    revealAt,
    Boolean(spec.from || joinFrom),
    staticMode,
    timing,
    followRoute,
  );
  const cam = interpolateMapCamera(spec, progress, staticMode, viewport, joinFrom, timeline.routeProgressAt(0));
  const theme = GEO_MAP_THEMES[spec.theme ?? "vice-twilight"];
  const safeId = sceneId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const isWide = width > height;
  const isGlobe = spec.projection === "globe";

  // Keep map focal point slightly above vertical center on 9:16 so lower captions stay crisp
  const focalY = isWide ? height * 0.48 : height * 0.44;
  const minGlobeRadius = Math.hypot(width / 2, Math.max(focalY, height - focalY)) * 1.03;
  const globeRadius = Math.max(minGlobeRadius, Math.min(width, height) * 0.36 * Math.max(0.6, cam.zoom * 0.78));
  const scale = isGlobe ? globeRadius : mercatorBaseScale(viewport) * cam.zoom;
  const projection = isGlobe
    ? geoOrthographic()
        .rotate([-cam.lon, -cam.lat])
        .clipAngle(90)
        .scale(globeRadius)
        .translate([width / 2, focalY])
    : geoMercator()
        .rotate([-cam.lon, 0])
        .center([0, cam.lat])
        .scale(scale)
        .translate([width / 2, focalY]);

  const pathGen = geoPath(projection);
  const graticuleD = pathGen(GRATICULE) ?? "";
  const countries = getWorldCountries(spec.detail);

  // Project all country paths once per frame and partition into base vs highlighted (factions or highlightCountries)
  const basePaths: { key: string; d: string }[] = [];
  const highlightedCountries: {
    key: string;
    name: string;
    d: string;
    centroid: [number, number];
    spanPx: number;
    hl: ResolvedCountryHighlight;
    reveal: number;
  }[] = [];

  for (let idx = 0; idx < countries.length; idx++) {
    const f = countries[idx]!;
    const d = pathGen(f);
    if (!d) continue;
    const key = `${idx}-${String(f.id ?? "x")}`;
    const hl = resolveCountryHighlight(f.properties?.name, f.id, spec, theme);
    if (hl) {
      const centroid = pathGen.centroid(f);
      const bounds = pathGen.bounds(f);
      const spanPx =
        Number.isFinite(bounds[0][0]) && Number.isFinite(bounds[1][0])
          ? Math.max(Math.abs(bounds[1][0] - bounds[0][0]), Math.abs(bounds[1][1] - bounds[0][1]))
          : 0;
      const reveal =
        hl.factionIndex !== null
          ? timeline.factionRevealAt(hl.factionIndex, hl.orderIndex, hl.orderTotal, hl.spread)
          : timeline.highlightReveal;
      highlightedCountries.push({
        key,
        name: f.properties?.name ?? "",
        d,
        centroid: [centroid[0], centroid[1]],
        spanPx,
        hl,
        reveal,
      });
    } else {
      basePaths.push({ key, d });
    }
  }

  // Optional physical layers: major world rivers & ocean/sea labels
  const riverPaths = spec.showRivers
    ? WORLD_RIVERS.map((r, idx) => {
        const line: GeoJSON.Feature<GeoJSON.LineString> = {
          type: "Feature",
          properties: {},
          geometry: { type: "LineString", coordinates: r.points.map(([lon, lat]) => [lon, lat]) },
        };
        const d = pathGen(line);
        return d ? { key: `riv-${idx}`, d } : null;
      }).filter((r): r is NonNullable<typeof r> => r !== null)
    : [];

  const lakePaths = spec.showLakes
    ? lakesInView(([lon, lat]) => (isGlobe && !isGeoPointVisibleOnGlobe(lon, lat, cam.lon, cam.lat) ? null : projection([lon, lat])), width, height)
        .map(lake => {
          const d = pathGen({ type: "Polygon", coordinates: lake.p.map(ring => normalizeGeoPolygonRing(ring)) });
          return d ? { key: `lake-${lake.n}-${lake.b[0]}-${lake.b[1]}`, d } : null;
        })
        .filter((l): l is NonNullable<typeof l> => l !== null)
    : [];

  // Project verified sub-national regions (sorted largest-first so smaller regions render on top)
  const projectedRegions = (spec.regions ?? [])
    .map((reg, idx) => {
      const reveal = timeline.regionRevealAt(idx);
      if (reveal <= 0.01) return null;
      const polys = resolveGeoRegionPolygons(reg.country, reg.name);
      if (!polys || polys.length === 0) return null;
      const multiFeature: GeoJSON.Feature<GeoJSON.MultiPolygon> = {
        type: "Feature",
        properties: {},
        geometry: {
          type: "MultiPolygon",
          coordinates: polys.map(poly => poly.map(ring => normalizeGeoPolygonRing(ring))),
        },
      };
      const d = pathGen(multiFeature);
      if (!d) return null;
      return { idx, reg, d, reveal, area: geoRegionAreaHint(polys) };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null)
    .sort((a, b) => b.area - a.area);

  // Project custom historical/regional territory polygons
  const projectedTerritories = (spec.territories ?? [])
    .map((terr, idx) => {
      const reveal = timeline.territoryRevealAt(idx);
      if (reveal <= 0.01) return null;
      const ring = normalizeGeoPolygonRing(terr.points);
      const polyFeature: GeoJSON.Feature<GeoJSON.Polygon> = {
        type: "Feature",
        properties: {},
        geometry: { type: "Polygon", coordinates: [ring] },
      };
      const d = pathGen(polyFeature);
      if (!d) return null;
      const centroid = pathGen.centroid(polyFeature);
      const bounds = pathGen.bounds(polyFeature);
      const spanPx =
        Number.isFinite(bounds[0][0]) && Number.isFinite(bounds[1][0])
          ? Math.max(Math.abs(bounds[1][0] - bounds[0][0]), Math.abs(bounds[1][1] - bounds[0][1]))
          : 0;
      return {
        idx,
        terr,
        d,
        centroid: [centroid[0], centroid[1]] as [number, number],
        spanPx,
        reveal,
      };
    })
    .filter((t): t is NonNullable<typeof t> => t !== null);

  // Project pins & compute viewport-safe, collision-free label placements (clips back-hemisphere pins on globe)
  const projectedPins = (spec.pins ?? [])
    .map((pin, idx) => {
      if (isGlobe && !isGeoPointVisibleOnGlobe(pin.lon, pin.lat, cam.lon, cam.lat)) return null;
      const xy = projection([pin.lon, pin.lat]);
      if (!xy || !Number.isFinite(xy[0]) || !Number.isFinite(xy[1])) return null;
      return { pin, idx, px: xy[0], py: xy[1] };
    })
    .filter((p): p is NonNullable<typeof p> => p !== null);

  const pinLayouts = layoutPinLabels(
    projectedPins.map(p => ({ px: p.px, py: p.py, label: p.pin.flag ? `   ${p.pin.label}` : p.pin.label })),
    width,
    height,
  );
  const pinObstacles = collectPinObstacleBoxes(projectedPins, pinLayouts);
  const occupiedLabelBoxes: ScreenBox[] = [...pinObstacles];

  // Ocean & sea labels (filtered by zoom, hemisphere, safe margins, and pin/label clearance)
  const oceanLabels = spec.showOceans
    ? WORLD_OCEANS.map((o, idx) => {
        if (cam.zoom < o.minZoom) return null;
        if (isGlobe && !isGeoPointVisibleOnGlobe(o.lon, o.lat, cam.lon, cam.lat)) return null;
        const xy = projection([o.lon, o.lat]);
        if (!xy || !Number.isFinite(xy[0]) || !Number.isFinite(xy[1])) return null;
        if (xy[0] < 90 || xy[0] > width - 90 || xy[1] < 120 || xy[1] > height * 0.74) return null;
        const oceanW = o.name.length * 14 + 24;
        const oceanBox: ScreenBox = { minX: xy[0] - oceanW / 2, minY: xy[1] - 14, maxX: xy[0] + oceanW / 2, maxY: xy[1] + 14 };
        if (pinObstacles.some(obs => boxesOverlap(oceanBox, obs, 14))) return null;
        return { key: `oc-${idx}`, name: o.name, x: xy[0], y: xy[1] };
      }).filter((o): o is NonNullable<typeof o> => o !== null)
    : [];

  // Multi-waypoint great-circle routes (merges legacy singular `spec.route` + `spec.routes`)
  const normalizedRoutes = React.useMemo(() => normalizeGeoRoutes(spec), [spec]);
  const sampledRoutes = React.useMemo(
    () => normalizedRoutes.map(r => sampleMultiWaypointRoute(r.waypoints, r.waypoints.length > 2 ? 32 : 64)),
    [normalizedRoutes],
  );
  const builtRoutes = normalizedRoutes.map((route, idx) => {
    // Preserve full-route index alignment by mapping back-hemisphere globe points to null (lifting pen with M)
    const projected: ([number, number] | null)[] = (sampledRoutes[idx] ?? []).map(pt => {
      if (isGlobe && !isGeoPointVisibleOnGlobe(pt[0], pt[1], cam.lon, cam.lat)) return null;
      const xy = projection(pt);
      return xy && Number.isFinite(xy[0]) && Number.isFinite(xy[1]) ? xy : null;
    });
    const geom = buildProjectedRoute(projected, timeline.routeProgressAt(idx), width);
    const effectiveLabel =
      route.label ?? (route.showDistance ? formatDistanceKm(computeRouteDistanceKm(route.waypoints)) : undefined);
    return {
      idx,
      route: { ...route, label: effectiveLabel },
      geom,
      color: route.color ?? theme.route,
      labelProgress: timeline.routeLabelProgressAt(idx),
    };
  });
  const dashOffset = staticMode ? 0 : -(frame * 1.4);

  // 2.5D tilted perspective transform for Mercator flyovers (widgets stay un-tilted in screen-space overlay)
  const pitchDeg = isGlobe ? 0 : (cam.pitch ?? 0);
  const bearingDeg = isGlobe ? 0 : (cam.bearing ?? 0);
  const hasTilt = Math.abs(pitchDeg) > 0.05 || Math.abs(bearingDeg) > 0.05;
  const tiltOverscan = hasTilt ? 1 + (Math.abs(pitchDeg) / 45) * 0.72 + (Math.abs(bearingDeg) / 45) * 0.42 : 1;
  const mapTransformStyle: React.CSSProperties | undefined = hasTilt
    ? {
        width: "100%",
        height: "100%",
        transform: `scale(${tiltOverscan.toFixed(3)}) perspective(1400px) rotateX(${pitchDeg.toFixed(2)}deg) rotateZ(${bearingDeg.toFixed(2)}deg)`,
        transformOrigin: `50% ${Math.round((focalY / height) * 100)}%`,
      }
    : undefined;

  const isParchment = spec.theme === "editorial-parchment";

  // Highlight glow pulse once landed
  const highlightPulse = staticMode ? 0.5 : 0.5 + 0.5 * Math.sin(frame * 0.14);

  return (
    <AbsoluteFill style={{ overflow: "hidden", background: theme.oceanTop }}>
      <div style={mapTransformStyle}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <defs>
          <linearGradient id={`${safeId}-ocean`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={theme.oceanTop} />
            <stop offset="100%" stopColor={theme.oceanBottom} />
          </linearGradient>
          <radialGradient
            id={`${safeId}-spotlight`}
            cx={`${(50 + (staticMode ? 0 : Math.sin(frame * 0.06) * 8)).toFixed(1)}%`}
            cy={`${(Math.round((focalY / height) * 100) + (staticMode ? 0 : Math.cos(frame * 0.045) * 5)).toFixed(1)}%`}
            r="52%"
          >
            <stop offset="0%" stopColor={theme.oceanSpotlight} />
            <stop offset="100%" stopColor="rgba(0,0,0,0)" />
          </radialGradient>
          <radialGradient id={`${safeId}-vignette`} cx="50%" cy="46%" r="68%">
            <stop offset="56%" stopColor="rgba(0,0,0,0)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0.44)" />
          </radialGradient>
          {isGlobe && (
            <>
              <radialGradient id={`${safeId}-globe-shade`} cx="36%" cy="32%" r="68%">
                <stop offset="0%" stopColor="rgba(255,255,255,0.16)" />
                <stop offset="58%" stopColor="rgba(0,0,0,0)" />
                <stop offset="100%" stopColor="rgba(0,0,0,0.48)" />
              </radialGradient>
              <clipPath id={`${safeId}-globe-clip`}>
                <circle cx={width / 2} cy={focalY} r={globeRadius} />
              </clipPath>
            </>
          )}
          {!isGlobe && cam.zoom > 25 && (
            <pattern id={`${safeId}-finegrid`} width={64} height={64} patternUnits="userSpaceOnUse">
              <path
                d="M 64 0 L 0 0 0 64"
                fill="none"
                stroke={theme.graticule}
                strokeWidth={1}
                opacity={0.45}
              />
            </pattern>
          )}
        </defs>

        {/* Ocean gradient, focal spotlight & lat/lon graticule (or deep space + shaded 3D globe sphere) */}
        {isGlobe ? (
          <>
            <rect x={0} y={0} width={width} height={height} fill="#070B16" />
            <circle cx={width / 2} cy={focalY} r={globeRadius + 16} fill="none" stroke={theme.coastGlow} strokeWidth={18} opacity={0.55} />
            <circle cx={width / 2} cy={focalY} r={globeRadius} fill={`url(#${safeId}-ocean)`} stroke={theme.insetBorder} strokeWidth={3} />
          </>
        ) : (
          <>
            <rect x={0} y={0} width={width} height={height} fill={`url(#${safeId}-ocean)`} />
            <rect x={0} y={0} width={width} height={height} fill={`url(#${safeId}-spotlight)`} />
          </>
        )}
        <g clipPath={isGlobe ? `url(#${safeId}-globe-clip)` : undefined}>
        <path d={graticuleD} fill="none" stroke={theme.graticule} strokeWidth={1.5} />
        {!isGlobe && cam.zoom > 25 && (
          <rect x={0} y={0} width={width} height={height} fill={`url(#${safeId}-finegrid)`} />
        )}

        {/* Tactile landmass drop shadow + coastal outer glow (compound single-path SVG passes — zero per-country DOM churn) */}
        <g transform="translate(5, 7)" opacity={0.9}>
          {basePaths.length > 0 && (
            <path d={basePaths.map(p => p.d).join(" ")} fill={theme.landShadow} />
          )}
          {highlightedCountries.map(p => (
            <path key={`sh-hl-${p.key}`} d={p.d} fill={theme.landShadow} />
          ))}
        </g>

        {/* Base world landmasses with subtle coastline halo */}
        <g>
          {basePaths.length > 0 && (
            <path
              d={basePaths.map(p => p.d).join(" ")}
              fill="none"
              stroke={theme.coastGlow}
              strokeWidth={6}
              strokeLinejoin="round"
            />
          )}
          {basePaths.map(p => (
            <path
              key={p.key}
              d={p.d}
              fill={theme.land}
              stroke={theme.landStroke}
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
          ))}
        </g>

        {/* Highlighted countries & multi-color factions with animated glow reveal */}
        {highlightedCountries.length > 0 && (
          <g>
            {highlightedCountries.map(c => (
              <g key={`hl-${c.key}`}>
                {/* Base land fill underneath so transition from land -> highlight is seamless */}
                <path
                  d={c.d}
                  fill={theme.land}
                  stroke={theme.landStroke}
                  strokeWidth={1.6}
                  strokeLinejoin="round"
                />
                {c.reveal > 0.01 && (
                  <>
                    {/* Outer luminous aura */}
                    <path
                      d={c.d}
                      fill="none"
                      stroke={c.hl.glowColor}
                      strokeWidth={10 + highlightPulse * 5}
                      strokeLinejoin="round"
                      opacity={c.reveal * (c.hl.factionIndex !== null ? 0.32 : 0.65 + highlightPulse * 0.25)}
                    />
                    {/* Focal highlight fill + crisp border */}
                    <path
                      d={c.d}
                      fill={c.hl.color}
                      stroke={c.hl.strokeColor}
                      strokeWidth={3.6}
                      strokeLinejoin="round"
                      opacity={c.hl.factionIndex !== null ? c.reveal * 0.92 : 0.18 + c.reveal * 0.82}
                    />
                  </>
                )}
              </g>
            ))}
          </g>
        )}

        {/* Lakes (optional physical layer) */}
        {lakePaths.map(l => (
          <path key={l.key} d={l.d} fill={theme.oceanTop} stroke={theme.landStroke} strokeWidth={1.6} strokeLinejoin="round" />
        ))}

        {/* Curated major world rivers (optional physical layer) */}
        {riverPaths.length > 0 && (
          <g opacity={0.78}>
            {riverPaths.map(r => (
              <path
                key={r.key}
                d={r.d}
                fill="none"
                stroke={isParchment ? "#4A90C2" : "#7FD1FF"}
                strokeWidth={2.4}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          </g>
        )}

        {/* Curated ocean & sea labels (optional physical layer) */}
        {oceanLabels.length > 0 && (
          <g opacity={0.62}>
            {oceanLabels.map(o => (
              <text
                key={o.key}
                x={o.x}
                y={o.y}
                textAnchor="middle"
                fill={isParchment ? "#28587B" : "#9AC6E8"}
                fontFamily={CAPTION_FONT}
                fontStyle="italic"
                fontWeight={700}
                fontSize={17}
                letterSpacing={3}
              >
                {o.name}
              </text>
            ))}
          </g>
        )}

        {/* Verified sub-national regions */}
        {projectedRegions.length > 0 && (
          <g>
            {projectedRegions.map(r => (
              <path
                key={`reg-${r.idx}`}
                d={r.d}
                opacity={r.reveal}
                fill={r.reg.color}
                fillOpacity={0.62}
                stroke={r.reg.borderColor ?? "none"}
                strokeWidth={r.reg.borderColor ? 2.5 : 0}
                strokeLinejoin="round"
              />
            ))}
          </g>
        )}

        {/* Custom historical / regional territory polygons */}
        {projectedTerritories.length > 0 && (
          <g>
            {projectedTerritories.map(t => (
              <g key={`terr-${t.idx}`} opacity={t.reveal}>
                <path
                  d={t.d}
                  fill={t.terr.color}
                  fillOpacity={0.34}
                  stroke={t.terr.borderColor ?? t.terr.color}
                  strokeWidth={4}
                  strokeLinejoin="round"
                  strokeDasharray="12 6"
                />
                {t.terr.label && t.spanPx >= 48 && Number.isFinite(t.centroid[0]) && Number.isFinite(t.centroid[1]) && (() => {
                  const [cx, cy] = t.centroid;
                  if (cx < 60 || cx > width - 60 || cy < 110 || cy > height * 0.74) return null;
                  const collidesPin = projectedPins.some(p => Math.hypot(p.px - cx, p.py - cy) < 92);
                  if (collidesPin) return null;
                  const fontSize = Math.max(18, Math.min(28, Math.round(t.spanPx * 0.11)));
                  return (
                    <text
                      x={cx}
                      y={cy + fontSize * 0.35}
                      textAnchor="middle"
                      fill={theme.countryLabel}
                      stroke={theme.countryLabelHalo}
                      strokeWidth={6}
                      paintOrder="stroke"
                      strokeLinejoin="round"
                      fontFamily={CAPTION_FONT}
                      fontWeight={900}
                      fontSize={fontSize}
                      letterSpacing={2}
                    >
                      {t.terr.label.toUpperCase()}
                    </text>
                  );
                })()}
              </g>
            ))}
          </g>
        )}

        {/* Animated geographic radius zones (earthquakes, storms, blast/trade/influence rings) */}
        {(spec.zones ?? []).length > 0 && (
          <g>
            {(spec.zones ?? []).map((zone, idx) => {
              const zReveal = timeline.zoneRevealAt(idx);
              if (zReveal <= 0.01) return null;
              const zoneColor = zone.color ?? theme.zoneDefault;
              const deg = kmToGeoDegrees(zone.radiusKm) * zReveal;
              const circleFeature = geoCircle().center([zone.lon, zone.lat]).radius(deg)();
              const zoneD = pathGen(circleFeature);
              const centerXY = projection([zone.lon, zone.lat]);
              if (!zoneD || !centerXY || !Number.isFinite(centerXY[0]) || !Number.isFinite(centerXY[1])) {
                return null;
              }
              const pulse = staticMode ? 0.45 : ((frame + idx * 17) % 48) / 48;
              const pulseCircle = geoCircle()
                .center([zone.lon, zone.lat])
                .radius(kmToGeoDegrees(zone.radiusKm) * (0.35 + pulse * 0.72))();
              const pulseD = pathGen(pulseCircle);
              const labelW = zone.label ? Math.max(132, zone.label.length * 14 + 34) : 0;
              const zonePlaced =
                zone.label &&
                zReveal > 0.5 &&
                centerXY[0] >= -40 &&
                centerXY[0] <= width + 40 &&
                centerXY[1] >= -40 &&
                centerXY[1] <= height + 40
                  ? placeNonOverlappingLabel(centerXY[0], centerXY[1], labelW, 36, occupiedLabelBoxes, width, height, false)
                  : null;
              if (zonePlaced) occupiedLabelBoxes.push(zonePlaced.box);

              return (
                <g key={`zone-${idx}`}>
                  <path
                    d={zoneD}
                    fill={zoneColor}
                    fillOpacity={0.18 * zReveal}
                    stroke={zoneColor}
                    strokeWidth={3.5}
                    strokeDasharray="10 7"
                    opacity={0.92 * zReveal}
                  />
                  {pulseD && (
                    <path
                      d={pulseD}
                      fill="none"
                      stroke={zoneColor}
                      strokeWidth={2.5}
                      opacity={(1 - pulse) * 0.65 * zReveal}
                    />
                  )}
                  <circle cx={centerXY[0]} cy={centerXY[1]} r={6} fill={zoneColor} stroke="#1D1D1F" strokeWidth={2.5} />
                  {zone.label && zonePlaced && (
                    <MapZoneLabel
                      cx={zonePlaced.cx}
                      cy={zonePlaced.cy}
                      labelW={labelW}
                      label={zone.label}
                      color={zoneColor}
                      opacity={Math.min(1, (zReveal - 0.5) * 2)}
                      theme={theme}
                    />
                  )}
                </g>
              );
            })}
          </g>
        )}

        {/* Cartographic uppercase labels on highlighted countries (auto-skipped if tiny or colliding with a pin) */}
        {highlightedCountries.length > 0 && (
          <g>
            {highlightedCountries.map(c => {
              if (c.reveal <= 0.15 || !c.name || c.spanPx < 48) return null;
              const [cx, cy] = c.centroid;
              if (!Number.isFinite(cx) || !Number.isFinite(cy)) return null;
              if (cx < 60 || cx > width - 60 || cy < 110 || cy > height * 0.74) return null;
              const fontSize = Math.max(18, Math.min(28, Math.round(c.spanPx * 0.11)));
              const labelW = c.name.length * (fontSize * 0.68 + 2.2) + 16;
              const countryBox: ScreenBox = {
                minX: cx - labelW / 2,
                minY: cy - fontSize * 0.65,
                maxX: cx + labelW / 2,
                maxY: cy + fontSize * 0.65,
              };
              // Skip if any pin body, pin label pill, or zone label overlaps this country label
              if (occupiedLabelBoxes.some(obs => boxesOverlap(countryBox, obs, 10))) return null;
              return (
                <MapCountryName
                  key={`clbl-${c.key}`}
                  x={cx}
                  y={cy}
                  fontSize={fontSize}
                  name={c.name}
                  opacity={Math.min(1, (c.reveal - 0.15) / 0.55)}
                  theme={theme}
                />
              );
            })}
          </g>
        )}

        {/* Where a tsunami has got to, hour by hour: each line appears in turn */}
        {timing?.arrivals && (() => {
          const { frame: from, rings } = timing.arrivals;
          const done = staticMode ? 1 : Math.max(0, (frame - from) / Math.max(1, durationFrames * 0.85 - from));
          // Ripples keep leaving the source.
          const source = timing.arrivals.source && projection(timing.arrivals.source);
          const ripples = source && frame >= from ? [0, 1, 2].map(i => {
            const u = ((frame - from) / 36 + i / 3) % 1;
            return <circle key={`ripple-${i}`} cx={source[0]} cy={source[1]} r={20 + u * 190} fill="none" stroke={theme.route} strokeWidth={14 * (1 - u)} opacity={1 - u} />;
          }) : null;
          const lines = rings.map((ring, k) => {
            if (frame < from || done < k / rings.length) return null;
            const d = pathGen({ type: "MultiLineString", coordinates: ring.lines });
            // The hour is written on the line where it passes nearest a spot of its own, clear of the captions.
            const spot = [width * 0.5, height * (0.2 + (0.4 * k) / rings.length)];
            const far = (p: [number, number]) => Math.hypot(p[0] - spot[0]!, p[1] - spot[1]!);
            const at = ring.lines.flat().map(p => projection(p))
              .filter((p): p is [number, number] => !!p && p[0] > 60 && p[0] < width - 160 && p[1] > height * 0.12 && p[1] < height * 0.64)
              .sort((a, b) => far(a) - far(b))[0];
            return (
              <g key={`arrival-${ring.hours}`}>
                {/* Dashes that run along the line keep the wavefront from standing still. */}
                {d && <path d={d} fill="none" stroke={theme.route} strokeWidth={8} strokeLinejoin="round" strokeDasharray="34 12" strokeDashoffset={-frame * 3} />}
                {at && (
                  <text x={at[0]} y={at[1]} fontSize={38} fontWeight={800} fill={theme.route} stroke={theme.oceanBottom} strokeWidth={8} paintOrder="stroke">
                    {ring.hours} h
                  </text>
                )}
              </g>
            );
          });
          return <>{ripples}{lines}</>;
        })()}

        {/* Animated great-circle routes (multi-waypoint, per-route colors, travel markers, midpoint labels) */}
        {builtRoutes.map(({ idx, route, geom, color, labelProgress }) => {
          if (!geom.pathD) return null;
          const label = placeRouteLabel(route.label, geom.midpoint, labelProgress, occupiedLabelBoxes, width, height);
          return (
            <MapRouteGlyph
              key={`route-${idx}`}
              geom={geom}
              marker={route.marker}
              line={route.line}
              color={color}
              dashOffset={dashOffset}
              label={label}
              labelProgress={labelProgress}
              theme={theme}
            />
          );
        })}

        {/* Plain place-name labels, above the lines and below the pins */}
        {(spec.labels ?? []).map((label, idx) => {
          const reveal = timeline.labelRevealAt(idx);
          if (reveal <= 0.01) return null;
          if (isGlobe && !isGeoPointVisibleOnGlobe(label.lon, label.lat, cam.lon, cam.lat)) return null;
          const xy = projection([label.lon, label.lat]);
          if (!xy || !Number.isFinite(xy[0]) || !Number.isFinite(xy[1])) return null;
          const fontSize = label.size === "lg" ? 52 : 40;
          return (
            <text
              key={`label-${idx}`}
              x={xy[0]}
              y={xy[1] + fontSize * 0.35}
              opacity={reveal}
              textAnchor={label.anchor ?? "middle"}
              fill={label.color ?? theme.countryLabel}
              stroke={theme.countryLabelHalo}
              strokeWidth={10}
              paintOrder="stroke"
              strokeLinejoin="round"
              fontFamily={CAPTION_FONT}
              fontWeight={900}
              fontSize={fontSize}
            >
              {label.text}
            </text>
          );
        })}

        {/* Spring-bouncing location pins + pulse rings (synced to camera landing + viewport-safe labels) */}
        {projectedPins.map(({ pin, idx, px, py }, arrIdx) => {
          const layout = pinLayouts[arrIdx]!;
          if (!layout.visible) return null;
          return (
            <MapPinMarker
              key={`${pin.label}-${idx}`}
              pin={pin}
              idx={idx}
              px={px}
              py={py}
              layout={layout}
              pinStart={timeline.pinStartFrame(idx)}
              staticMode={staticMode}
              theme={theme}
            />
          );
        })}

        {isGlobe && (
          <circle cx={width / 2} cy={focalY} r={globeRadius} fill={`url(#${safeId}-globe-shade)`} pointerEvents="none" />
        )}
        </g>

        {/* Subtle editorial vignette */}
        <rect x={0} y={0} width={width} height={height} fill={`url(#${safeId}-vignette)`} />
      </svg>
      </div>

      <GeoMapHud
        spec={spec}
        theme={theme}
        cam={cam}
        scalePxPerRad={scale}
        progress={progress}
        staticMode={staticMode}
        safeId={safeId}
        showInsetMap={!isGlobe}
      />
    </AbsoluteFill>
  );
};

/** A location pin with its pulse ring, drop-in spring and pill label, drawn at screen point (px, py). Shared by GeoMap and Globe3D. */
export const MapPinMarker: React.FC<{
  pin: NonNullable<GeoMapSpec["pins"]>[number];
  idx: number;
  px: number;
  py: number;
  layout: PinLayoutResult;
  pinStart: number;
  staticMode: boolean;
  theme: GeoMapThemePalette;
}> = ({ pin, idx, px, py, layout, pinStart, staticMode, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = staticMode
    ? 1
    : frame < pinStart
      ? 0
      : spring({ frame: frame - pinStart, fps, config: { damping: 12, stiffness: 280, mass: 0.7 } });
  const pulsePhase = staticMode ? 0.35 : ((frame + idx * 14) % 42) / 42;
  const pinColor = pin.color ?? theme.pinDefault;
  const dropY = (1 - pop) * -80;

  return (
    <g
      transform={`translate(${px.toFixed(1)}, ${py.toFixed(1)})`}
      opacity={pop > 0.02 ? 1 : 0}
    >
      {/* Expanding radar pulse ring */}
      <circle
        cx={0}
        cy={0}
        r={14 + pulsePhase * 42}
        fill="none"
        stroke={pinColor}
        strokeWidth={4}
        opacity={(1 - pulsePhase) * 0.75}
      />
      {/* Ground shadow */}
      <ellipse cx={0} cy={4} rx={16 * pop} ry={6 * pop} fill="rgba(0,0,0,0.42)" />
      {/* Pin body */}
      <g transform={`translate(0, ${dropY.toFixed(1)}) scale(${pop.toFixed(3)})`}>
        <path
          d="M0 0 C-18 -24 -28 -36 -28 -52 A28 28 0 1 1 28 -52 C28 -36 18 -24 0 0 Z"
          fill={pinColor}
          stroke="#1D1D1F"
          strokeWidth={5}
          strokeLinejoin="round"
        />
        <circle cx={0} cy={-52} r={10} fill="#F7F4EC" stroke="#1D1D1F" strokeWidth={3.5} />
        {/* Crisp viewport-clamped pill label (with optional mini flag badge) */}
        <g transform={`translate(${layout.labelOffsetX.toFixed(1)}, 0)`}>
          <rect
            x={-layout.labelWidth / 2}
            y={layout.labelRectY}
            width={layout.labelWidth}
            height={46}
            rx={12}
            fill={theme.labelBg}
            stroke={pinColor}
            strokeWidth={3.5}
          />
          {pin.flag && (
            <MiniFlagBadge
              code={pin.flag}
              x={-layout.labelWidth / 2 + 12}
              y={layout.labelRectY + 14}
            />
          )}
          <text
            x={pin.flag ? 16 : 0}
            y={layout.labelTextY}
            textAnchor="middle"
            fill={theme.labelText}
            fontFamily={CAPTION_FONT}
            fontWeight={900}
            fontSize={26}
          >
            {pin.label}
          </text>
        </g>
      </g>
    </g>
  );
};

export type PlacedRouteLabel = { text: string; cx: number; cy: number; pillW: number };

/** Places a route's label pill near its on-screen midpoint, clear of `occupied` boxes (and reserves its box). */
export function placeRouteLabel(
  text: string | undefined,
  midpoint: [number, number] | null | undefined,
  labelProgress: number,
  occupied: ScreenBox[],
  width: number,
  height: number,
): PlacedRouteLabel | null {
  if (!text || !midpoint || labelProgress <= 0.02) return null;
  const [rawMx, rawMy] = midpoint;
  if (rawMx < -60 || rawMx > width + 60 || rawMy < -60 || rawMy > height + 60) return null;
  const pillW = Math.max(140, text.length * 15 + 38);
  const placed = placeNonOverlappingLabel(rawMx, rawMy, pillW, 42, occupied, width, height, true);
  if (!placed) return null;
  occupied.push(placed.box);
  return { text, cx: placed.cx, cy: placed.cy, pillW };
}

/** A projected route: shadow, ink backing, flowing dashed ribbon, head marker and label pill. Shared by GeoMap and Globe3D. */
export const MapRouteGlyph: React.FC<{
  geom: BuiltRoute;
  marker: GeoMapRouteMarker;
  line?: "dashed" | "solid";
  color: string;
  dashOffset: number;
  label: PlacedRouteLabel | null;
  labelProgress: number;
  theme: GeoMapThemePalette;
}> = ({ geom, marker, line = "dashed", color, dashOffset, label, labelProgress, theme }) => (
    <g>
              {/* Lifted offset shadow */}
              <path
                d={geom.pathD}
                transform="translate(0, 6)"
                fill="none"
                stroke="rgba(0,0,0,0.42)"
                strokeWidth={12}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Bold ink backing */}
              <path
                d={geom.pathD}
                fill="none"
                stroke="#1D1D1F"
                strokeWidth={11}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.85}
              />
              {/* Flowing colored dashed ribbon */}
              <path
                d={geom.pathD}
                fill="none"
                stroke={color}
                strokeWidth={line === "solid" ? 7 : 5.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                {...(line === "solid" ? {} : { strokeDasharray: "15 10", strokeDashoffset: dashOffset })}
              />
              {/* Travel marker at animated route head */}
              {geom.head && marker !== "none" && (
                <g transform={`translate(${geom.head[0].toFixed(1)}, ${geom.head[1].toFixed(1)})`}>
                  <RouteHeadMarker marker={marker} color={color} angleDeg={geom.headAngleDeg} />
                </g>
              )}
              {label && (
                  <g
                    transform={`translate(${label.cx.toFixed(1)}, ${label.cy.toFixed(1)}) scale(${(0.8 + 0.2 * labelProgress).toFixed(3)})`}
                    opacity={labelProgress}
                  >
                    <rect
                      x={-label.pillW / 2}
                      y={-21}
                      width={label.pillW}
                      height={42}
                      rx={12}
                      fill={theme.labelBg}
                      stroke={color}
                      strokeWidth={3}
                    />
                    <text
                      x={0}
                      y={8}
                      textAnchor="middle"
                      fill={theme.labelText}
                      fontFamily={CAPTION_FONT}
                      fontWeight={900}
                      fontSize={22}
                    >
                      {label.text}
                    </text>
                  </g>
              )}
    </g>
);

/** The un-tilted screen-space HUD over a map: year ticker, legend, scale bar and world-locator inset. Shared by GeoMap and Globe3D. */
export const GeoMapHud: React.FC<{
  spec: GeoMapSpec;
  theme: GeoMapThemePalette;
  cam: { lon: number; lat: number; zoom: number };
  /** Pixels per radian along the map's x axis at the equator (computeScaleBar's input). */
  scalePxPerRad: number;
  progress: number;
  staticMode: boolean;
  safeId: string;
  showInsetMap: boolean;
}> = ({ spec, theme, cam, scalePxPerRad, progress, staticMode, safeId, showInsetMap }) => {
  const { width, height } = useVideoConfig();
  const isWide = width > height;
  const scale = scalePxPerRad;
  // Editorial widget data (legend, scale bar, year ticker)
  const legendItems = spec.widgets?.legend
    ? [
        ...(spec.factions ?? []).filter(f => Boolean(f.label)).map(f => ({ label: f.label!, color: f.color })),
        ...(spec.territories ?? []).filter(t => Boolean(t.label)).map(t => ({ label: t.label!, color: t.color })),
      ]
    : [];
  const scaleBar = spec.widgets?.scaleBar ? computeScaleBar(cam.lat, scale, isWide ? 160 : 130) : null;
  const yearLabel = spec.widgets?.yearTicker ? evaluateYearTicker(spec.widgets.yearTicker, progress, staticMode) : null;
  const hostCorner = spec.hostOverlay?.corner;
  const hudBottomY = isWide ? height - 150 : height * 0.72;

  // World-locator inset geometry (shown when zoomed in enough that viewers benefit from global context)
  const showInset = cam.zoom >= 3.2;
  const insetScale = isWide ? 1.08 : 0.92;
  const insetW = INSET_BASE_W * insetScale;
  const insetH = INSET_BASE_H * insetScale;
  const insetX = width - insetW - (isWide ? 42 : 28);
  const insetY = isWide ? 36 : 176;
  const insetCenter = INSET_PROJECTION([cam.lon, cam.lat]);
  const insetBoxW = Math.max(12, Math.min(INSET_BASE_W * 0.72, (INSET_BASE_W / cam.zoom) * (isWide ? 1.15 : 0.72)));
  const insetBoxH = Math.max(10, Math.min(INSET_BASE_H * 0.72, (INSET_BASE_H / cam.zoom) * (isWide ? 0.72 : 1.05)));

  return (
    <>
      {/* Un-tilted screen-space HUD overlay: world-locator inset, year ticker, legend & scale bar */}
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        {/* Year ticker (top-left) */}
        {yearLabel && (() => {
          const tx = isWide ? 42 : 28;
          const ty = isWide ? 36 : 124;
          const tw = Math.max(132, yearLabel.length * 20 + 40);
          return (
            <g transform={`translate(${tx}, ${ty})`}>
              <rect width={tw} height={52} rx={14} fill={theme.labelBg} stroke={theme.insetBorder} strokeWidth={2.8} />
              <text
                x={tw / 2}
                y={35}
                textAnchor="middle"
                fill={theme.labelText}
                fontFamily={CAPTION_FONT}
                fontWeight={900}
                fontSize={30}
                letterSpacing={1.5}
              >
                {yearLabel}
              </text>
            </g>
          );
        })()}

        {/* Legend card (bottom-left above captions, shifted right if host PiP occupies bottom-left) */}
        {legendItems.length > 0 && (() => {
          const maxLen = Math.max(...legendItems.map(i => i.label.length));
          const cardW = Math.max(180, Math.min(340, maxLen * 14 + 62));
          const rowH = 34;
          const cardH = 20 + legendItems.length * rowH;
          const lx = hostCorner === "bottom-left" ? (isWide ? 376 : 316) : (isWide ? 42 : 28);
          const ly = Math.max(120, hudBottomY - cardH);
          return (
            <g transform={`translate(${lx}, ${ly})`}>
              <rect width={cardW} height={cardH} rx={12} fill={theme.insetBg} stroke={theme.insetBorder} strokeWidth={2.4} />
              {legendItems.map((item, idx) => (
                <g key={`leg-${idx}`} transform={`translate(14, ${14 + idx * rowH})`}>
                  <rect width={20} height={20} rx={5} fill={item.color} stroke="#1D1D1F" strokeWidth={2} />
                  <text
                    x={30}
                    y={16}
                    fill={theme.countryLabel}
                    fontFamily={CAPTION_FONT}
                    fontWeight={800}
                    fontSize={20}
                  >
                    {item.label}
                  </text>
                </g>
              ))}
            </g>
          );
        })()}

        {/* Dynamic kilometer scale bar (bottom-right above captions, or bottom-left if host PiP is bottom-right) */}
        {scaleBar && (() => {
          const boxW = scaleBar.widthPx + 28;
          const boxH = 44;
          const sx =
            hostCorner === "bottom-right"
              ? (isWide ? 42 : 28)
              : width - boxW - (isWide ? 42 : 28);
          const sy = Math.max(120, hudBottomY - boxH);
          return (
            <g transform={`translate(${sx.toFixed(1)}, ${sy.toFixed(1)})`}>
              <rect width={boxW} height={boxH} rx={10} fill={theme.insetBg} stroke={theme.insetBorder} strokeWidth={2} />
              <path
                d={`M 14 26 L 14 33 L ${(14 + scaleBar.widthPx).toFixed(1)} 33 L ${(14 + scaleBar.widthPx).toFixed(1)} 26`}
                fill="none"
                stroke={theme.countryLabel}
                strokeWidth={3}
                strokeLinecap="square"
              />
              <text
                x={boxW / 2}
                y={21}
                textAnchor="middle"
                fill={theme.countryLabel}
                fontFamily={CAPTION_FONT}
                fontWeight={800}
                fontSize={16}
              >
                {scaleBar.label}
              </text>
            </g>
          );
        })()}

        {/* Mini world-locator inset (top-right when zoomed in on Mercator) */}
        {showInsetMap && showInset && (
          <g transform={`translate(${insetX.toFixed(1)}, ${insetY.toFixed(1)}) scale(${insetScale.toFixed(3)})`}>
            <rect
              x={0}
              y={0}
              width={INSET_BASE_W}
              height={INSET_BASE_H}
              rx={12}
              fill={theme.insetBg}
              stroke={theme.insetBorder}
              strokeWidth={2.5}
            />
            <clipPath id={`${safeId}-inset-clip`}>
              <rect x={2} y={2} width={INSET_BASE_W - 4} height={INSET_BASE_H - 4} rx={10} />
            </clipPath>
            <g clipPath={`url(#${safeId}-inset-clip)`}>
              {WORLD_INSET_FEATURES.map(f => {
                const hl = resolveCountryHighlight(f.name, f.id, spec, theme);
                return (
                  <path
                    key={`in-${f.key}`}
                    d={f.d}
                    fill={hl ? hl.color : theme.land}
                    stroke={theme.landStroke}
                    strokeWidth={hl ? 0.7 : 0.35}
                    strokeOpacity={hl ? 0.9 : 0.45}
                    opacity={hl ? 1 : 0.94}
                  />
                );
              })}
              {insetCenter && Number.isFinite(insetCenter[0]) && Number.isFinite(insetCenter[1]) && (
                <g>
                  <rect
                    x={insetCenter[0] - insetBoxW / 2}
                    y={insetCenter[1] - insetBoxH / 2}
                    width={insetBoxW}
                    height={insetBoxH}
                    rx={3}
                    fill={theme.route}
                    fillOpacity={0.18}
                    stroke={theme.route}
                    strokeWidth={2.4}
                  />
                  <circle cx={insetCenter[0]} cy={insetCenter[1]} r={3} fill={theme.route} />
                </g>
              )}
            </g>
          </g>
        )}
      </svg>
    </>
  );
};

/** An uppercase cartographic country name centred on (x, y). Shared by GeoMap and Globe3D. */
export const MapCountryName: React.FC<{ x: number; y: number; fontSize: number; name: string; opacity: number; theme: GeoMapThemePalette }> = ({ x, y, fontSize, name, opacity, theme }) => (
  <text
    x={x}
    y={y + fontSize * 0.35}
    textAnchor="middle"
    fill={theme.countryLabel}
    stroke={theme.countryLabelHalo}
    strokeWidth={6}
    paintOrder="stroke"
    strokeLinejoin="round"
    fontFamily={CAPTION_FONT}
    fontWeight={900}
    fontSize={fontSize}
    letterSpacing={2.2}
    opacity={opacity}
  >
    {name.toUpperCase()}
  </text>
);

/** A zone's label pill centred on (cx, cy). Shared by GeoMap and Globe3D. */
export const MapZoneLabel: React.FC<{ cx: number; cy: number; labelW: number; label: string; color: string; opacity: number; theme: GeoMapThemePalette }> = ({ cx, cy, labelW, label, color, opacity, theme }) => (
  <g opacity={opacity}>
    <rect
      x={cx - labelW / 2}
      y={cy - 18}
      width={labelW}
      height={36}
      rx={10}
      fill={theme.labelBg}
      stroke={color}
      strokeWidth={2.5}
    />
    <text
      x={cx}
      y={cy + 7}
      textAnchor="middle"
      fill={theme.labelText}
      fontFamily={CAPTION_FONT}
      fontWeight={800}
      fontSize={20}
    >
      {label}
    </text>
  </g>
);
