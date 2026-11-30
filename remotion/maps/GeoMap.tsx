import React from "react";
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { geoGraticule10, geoMercator, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import countriesTopo from "world-atlas/countries-50m.json";
import type { GeoMapSpec } from "../../src/script/scriptJson.js";
import {
  GEO_MAP_THEMES,
  interpolateMapCamera,
  isCountryHighlighted,
  sampleGreatCircleRoute,
} from "../lib/geoMap";
import { CAPTION_FONT } from "../theme";

type CountryFeature = GeoJSON.Feature<GeoJSON.Geometry, { name?: string }>;

const WORLD_COUNTRIES: CountryFeature[] = (() => {
  const topo = countriesTopo as unknown as Topology<{ countries: GeometryCollection<{ name?: string }> }>;
  const fc = feature(topo, topo.objects.countries) as unknown as GeoJSON.FeatureCollection<GeoJSON.Geometry, { name?: string }>;
  return fc.features;
})();

const GRATICULE = geoGraticule10();

export type GeoMapProps = {
  sceneId: string;
  spec: GeoMapSpec;
  revealAt: number;
  durationFrames: number;
  staticMode?: boolean;
};

/** Offline, real-world geographic map (Natural Earth 50m borders + d3-geo camera fly-in, pins, and great-circle routes). */
export const GeoMap: React.FC<GeoMapProps> = ({
  sceneId,
  spec,
  revealAt,
  durationFrames,
  staticMode = false,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const progress = staticMode || durationFrames <= 1 ? 1 : frame / (durationFrames - 1);
  const cam = interpolateMapCamera(spec, progress, staticMode);
  const theme = GEO_MAP_THEMES[spec.theme ?? "vice-twilight"];
  const safeId = sceneId.replace(/[^a-zA-Z0-9_-]/g, "_");

  // Keep map focal point slightly above vertical center (y = 46%) so lower captions stay crisp
  const projection = geoMercator()
    .center([cam.lon, cam.lat])
    .scale(260 * cam.zoom)
    .translate([width / 2, height * 0.46]);

  const pathGen = geoPath(projection);
  const graticuleD = pathGen(GRATICULE) ?? "";

  // Great-circle route draw-on
  const routePoints = React.useMemo(
    () =>
      spec.route
        ? sampleGreatCircleRoute(spec.route.fromLon, spec.route.fromLat, spec.route.toLon, spec.route.toLat, 56)
        : [],
    [spec.route],
  );
  const routeDrawProgress = staticMode ? 1 : Math.min(1, Math.max(0, (progress - 0.18) / 0.52));
  const projectedRoute = routePoints
    .map(pt => projection(pt))
    .filter((xy): xy is [number, number] => Boolean(xy && Number.isFinite(xy[0]) && Number.isFinite(xy[1])));
  const visibleCount = Math.max(2, Math.round(projectedRoute.length * routeDrawProgress));
  const routePathD =
    projectedRoute.length >= 2
      ? "M" +
        projectedRoute
          .slice(0, visibleCount)
          .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
          .join(" L")
      : "";
  const routeHead = projectedRoute[Math.min(visibleCount - 1, projectedRoute.length - 1)];

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <defs>
          <linearGradient id={`${safeId}-ocean`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={theme.oceanTop} />
            <stop offset="100%" stopColor={theme.oceanBottom} />
          </linearGradient>
          <radialGradient id={`${safeId}-vignette`} cx="50%" cy="46%" r="65%">
            <stop offset="55%" stopColor="rgba(0,0,0,0)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0.42)" />
          </radialGradient>
        </defs>

        {/* Ocean & lat/lon grid */}
        <rect x={0} y={0} width={width} height={height} fill={`url(#${safeId}-ocean)`} />
        <path d={graticuleD} fill="none" stroke={theme.graticule} strokeWidth={1.6} />

        {/* Real world country borders */}
        <g>
          {WORLD_COUNTRIES.map((f, idx) => {
            const d = pathGen(f);
            if (!d) return null;
            const hl = isCountryHighlighted(f.properties?.name, f.id, spec.highlightCountries);
            return (
              <path
                key={f.id ?? idx}
                d={d}
                fill={hl ? theme.highlight : theme.land}
                stroke={hl ? theme.highlightStroke : theme.landStroke}
                strokeWidth={hl ? 3.8 : 1.6}
                strokeLinejoin="round"
              />
            );
          })}
        </g>

        {/* Animated great-circle route arc */}
        {routePathD && (
          <g>
            <path
              d={routePathD}
              fill="none"
              stroke="#1D1D1F"
              strokeWidth={11}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.75}
            />
            <path
              d={routePathD}
              fill="none"
              stroke={theme.route}
              strokeWidth={5.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="14 10"
            />
            {routeHead && (
              <g transform={`translate(${routeHead[0].toFixed(1)}, ${routeHead[1].toFixed(1)})`}>
                <circle r={16} fill={theme.route} opacity={0.32} />
                <circle r={9} fill={theme.route} stroke="#1D1D1F" strokeWidth={3.5} />
              </g>
            )}
          </g>
        )}

        {/* Spring-bouncing location pins + pulse rings (with automatic label stagger if nearby) */}
        {(() => {
          const projectedPins = (spec.pins ?? [])
            .map((pin, idx) => {
              const xy = projection([pin.lon, pin.lat]);
              if (!xy || !Number.isFinite(xy[0]) || !Number.isFinite(xy[1])) return null;
              return {
                pin,
                idx,
                px: xy[0],
                py: xy[1],
                labelWidth: Math.max(120, pin.label.length * 19 + 40),
                labelBelow: false,
              };
            })
            .filter((p): p is NonNullable<typeof p> => p !== null);

          // If two pin pills would collide above their pins, flip the lower pin's label cleanly underneath
          for (let i = 0; i < projectedPins.length; i++) {
            for (let j = i + 1; j < projectedPins.length; j++) {
              const a = projectedPins[i]!;
              const b = projectedPins[j]!;
              const horizOverlap = Math.abs(a.px - b.px) < (a.labelWidth + b.labelWidth) / 2 + 12;
              const vertOverlap = Math.abs(a.py - b.py) < 64;
              if (horizOverlap && vertOverlap) {
                if (a.py >= b.py) a.labelBelow = true;
                else b.labelBelow = true;
              }
            }
          }

          return projectedPins.map(({ pin, idx, px, py, labelWidth, labelBelow }) => {
            const pinStart = revealAt + 6 + idx * 8;
            const pop = staticMode
              ? 1
              : frame < pinStart
                ? 0
                : spring({ frame: frame - pinStart, fps, config: { damping: 12, stiffness: 280, mass: 0.7 } });
            const pulsePhase = staticMode ? 0.35 : ((frame + idx * 14) % 42) / 42;
            const pinColor = pin.color ?? theme.pinDefault;
            const dropY = (1 - pop) * -80;
            const labelRectY = labelBelow ? 18 : -122;
            const labelTextY = labelBelow ? 49 : -91;

            return (
              <g
                key={`${pin.label}-${idx}`}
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
                  {/* Crisp pill label above (or below when staggered) */}
                  <rect
                    x={-labelWidth / 2}
                    y={labelRectY}
                    width={labelWidth}
                    height={46}
                    rx={12}
                    fill={theme.labelBg}
                    stroke={pinColor}
                    strokeWidth={3.5}
                  />
                  <text
                    x={0}
                    y={labelTextY}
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
            );
          });
        })()}

        {/* Subtle editorial vignette */}
        <rect x={0} y={0} width={width} height={height} fill={`url(#${safeId}-vignette)`} />
      </svg>
    </AbsoluteFill>
  );
};
