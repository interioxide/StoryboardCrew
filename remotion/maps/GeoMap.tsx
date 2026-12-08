import React from "react";
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { geoCircle, geoEquirectangular, geoGraticule10, geoMercator, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import countriesTopo from "world-atlas/countries-50m.json";
import type { GeoMapSpec } from "../../src/script/scriptJson.js";
import {
  GEO_MAP_THEMES,
  buildProjectedRoute,
  evaluateGeoMapTimeline,
  interpolateMapCamera,
  isCountryHighlighted,
  kmToGeoDegrees,
  layoutPinLabels,
  mercatorBaseScale,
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

// Precomputed mini-world locator paths (zero per-frame projection cost)
const INSET_BASE_W = 240;
const INSET_BASE_H = 124;
const INSET_PROJECTION = geoEquirectangular()
  .scale(INSET_BASE_W / (2 * Math.PI))
  .translate([INSET_BASE_W / 2, INSET_BASE_H / 2 + 4]);
const INSET_PATH_GEN = geoPath(INSET_PROJECTION);
const WORLD_INSET_FEATURES = WORLD_COUNTRIES.map((f, idx) => ({
  key: String(f.id ?? idx),
  id: f.id,
  name: f.properties?.name,
  d: INSET_PATH_GEN(f) ?? "",
})).filter(f => f.d.length > 0);

export type GeoMapProps = {
  sceneId: string;
  spec: GeoMapSpec;
  revealAt: number;
  durationFrames: number;
  staticMode?: boolean;
};

/** Offline, real-world geographic map (Natural Earth 50m borders + d3-geo camera fly-in, country labels, radius zones, pins, directional routes, and world-locator inset). */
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
  const viewport = { width, height };
  const cam = interpolateMapCamera(spec, progress, staticMode, viewport);
  const timeline = evaluateGeoMapTimeline(progress, durationFrames, revealAt, Boolean(spec.from), staticMode);
  const theme = GEO_MAP_THEMES[spec.theme ?? "vice-twilight"];
  const safeId = sceneId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const isWide = width > height;

  // Keep map focal point slightly above vertical center on 9:16 so lower captions stay crisp
  const focalY = isWide ? height * 0.48 : height * 0.44;
  const scale = mercatorBaseScale(viewport) * cam.zoom;
  const projection = geoMercator()
    .rotate([-cam.lon, 0])
    .center([0, cam.lat])
    .scale(scale)
    .translate([width / 2, focalY]);

  const pathGen = geoPath(projection);
  const graticuleD = pathGen(GRATICULE) ?? "";

  // Project all country paths once per frame and partition into base vs highlighted
  const basePaths: { key: string; d: string }[] = [];
  const highlightedCountries: {
    key: string;
    name: string;
    d: string;
    centroid: [number, number];
    spanPx: number;
  }[] = [];

  for (let idx = 0; idx < WORLD_COUNTRIES.length; idx++) {
    const f = WORLD_COUNTRIES[idx]!;
    const d = pathGen(f);
    if (!d) continue;
    const key = String(f.id ?? idx);
    const hl = isCountryHighlighted(f.properties?.name, f.id, spec.highlightCountries);
    if (hl) {
      const centroid = pathGen.centroid(f);
      const bounds = pathGen.bounds(f);
      const spanPx =
        Number.isFinite(bounds[0][0]) && Number.isFinite(bounds[1][0])
          ? Math.max(Math.abs(bounds[1][0] - bounds[0][0]), Math.abs(bounds[1][1] - bounds[0][1]))
          : 0;
      highlightedCountries.push({
        key,
        name: f.properties?.name ?? "",
        d,
        centroid: [centroid[0], centroid[1]],
        spanPx,
      });
    } else {
      basePaths.push({ key, d });
    }
  }

  // Project pins & compute viewport-safe, collision-free label placements
  const projectedPins = (spec.pins ?? [])
    .map((pin, idx) => {
      const xy = projection([pin.lon, pin.lat]);
      if (!xy || !Number.isFinite(xy[0]) || !Number.isFinite(xy[1])) return null;
      return { pin, idx, px: xy[0], py: xy[1] };
    })
    .filter((p): p is NonNullable<typeof p> => p !== null);

  const pinLayouts = layoutPinLabels(
    projectedPins.map(p => ({ px: p.px, py: p.py, label: p.pin.label })),
    width,
    height,
  );

  // Great-circle route draw-on (antimeridian-safe, hidden before start, with directional head + midpoint label)
  const routePoints = React.useMemo(
    () =>
      spec.route
        ? sampleGreatCircleRoute(spec.route.fromLon, spec.route.fromLat, spec.route.toLon, spec.route.toLat, 64)
        : [],
    [spec.route],
  );
  const projectedRoute = routePoints
    .map(pt => projection(pt))
    .filter((xy): xy is [number, number] => Boolean(xy && Number.isFinite(xy[0]) && Number.isFinite(xy[1])));
  const routeGeom = buildProjectedRoute(projectedRoute, timeline.routeProgress, width);
  const dashOffset = staticMode ? 0 : -(frame * 1.4);

  // Highlight glow pulse once landed
  const highlightPulse = staticMode ? 0.5 : 0.5 + 0.5 * Math.sin(frame * 0.14);

  // World-locator inset geometry (shown when zoomed in enough that viewers benefit from global context)
  const showInset = cam.zoom >= 3.2;
  const insetScale = isWide ? 1.08 : 0.92;
  const insetW = INSET_BASE_W * insetScale;
  const insetH = INSET_BASE_H * insetScale;
  const insetX = width - insetW - (isWide ? 42 : 28);
  const insetY = isWide ? 36 : 124;
  const insetCenter = INSET_PROJECTION([cam.lon, cam.lat]);
  const insetBoxW = Math.max(12, Math.min(INSET_BASE_W * 0.72, (INSET_BASE_W / cam.zoom) * (isWide ? 1.15 : 0.72)));
  const insetBoxH = Math.max(10, Math.min(INSET_BASE_H * 0.72, (INSET_BASE_H / cam.zoom) * (isWide ? 0.72 : 1.05)));

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <defs>
          <linearGradient id={`${safeId}-ocean`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={theme.oceanTop} />
            <stop offset="100%" stopColor={theme.oceanBottom} />
          </linearGradient>
          <radialGradient
            id={`${safeId}-spotlight`}
            cx="50%"
            cy={`${Math.round((focalY / height) * 100)}%`}
            r="52%"
          >
            <stop offset="0%" stopColor={theme.oceanSpotlight} />
            <stop offset="100%" stopColor="rgba(0,0,0,0)" />
          </radialGradient>
          <radialGradient id={`${safeId}-vignette`} cx="50%" cy="46%" r="68%">
            <stop offset="56%" stopColor="rgba(0,0,0,0)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0.44)" />
          </radialGradient>
          {cam.zoom > 25 && (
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

        {/* Ocean gradient, focal spotlight & lat/lon graticule */}
        <rect x={0} y={0} width={width} height={height} fill={`url(#${safeId}-ocean)`} />
        <rect x={0} y={0} width={width} height={height} fill={`url(#${safeId}-spotlight)`} />
        <path d={graticuleD} fill="none" stroke={theme.graticule} strokeWidth={1.5} />
        {cam.zoom > 25 && (
          <rect x={0} y={0} width={width} height={height} fill={`url(#${safeId}-finegrid)`} />
        )}

        {/* Tactile landmass drop shadow + coastal outer glow (fast 2-pass SVG) */}
        <g transform="translate(5, 7)" opacity={0.9}>
          {basePaths.map(p => (
            <path key={`sh-${p.key}`} d={p.d} fill={theme.landShadow} />
          ))}
          {highlightedCountries.map(p => (
            <path key={`sh-hl-${p.key}`} d={p.d} fill={theme.landShadow} />
          ))}
        </g>

        {/* Base world landmasses with subtle coastline halo */}
        <g>
          {basePaths.map(p => (
            <path
              key={`cg-${p.key}`}
              d={p.d}
              fill="none"
              stroke={theme.coastGlow}
              strokeWidth={6}
              strokeLinejoin="round"
            />
          ))}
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

        {/* Highlighted countries with animated glow reveal */}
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
                {/* Outer luminous aura */}
                <path
                  d={c.d}
                  fill="none"
                  stroke={theme.highlightGlow}
                  strokeWidth={10 + highlightPulse * 5}
                  strokeLinejoin="round"
                  opacity={timeline.highlightReveal * (0.65 + highlightPulse * 0.25)}
                />
                {/* Focal highlight fill + crisp border */}
                <path
                  d={c.d}
                  fill={theme.highlight}
                  stroke={theme.highlightStroke}
                  strokeWidth={3.6}
                  strokeLinejoin="round"
                  opacity={0.18 + timeline.highlightReveal * 0.82}
                />
              </g>
            ))}
          </g>
        )}

        {/* Animated geographic radius zones (earthquakes, storms, blast/trade/influence rings) */}
        {(spec.zones ?? []).length > 0 && timeline.zoneReveal > 0.01 && (
          <g>
            {(spec.zones ?? []).map((zone, idx) => {
              const zoneColor = zone.color ?? theme.zoneDefault;
              const deg = kmToGeoDegrees(zone.radiusKm) * timeline.zoneReveal;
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
              const labelX = Math.max(24 + labelW / 2, Math.min(width - 24 - labelW / 2, centerXY[0]));
              const labelY = Math.max(110, Math.min(height * 0.72, centerXY[1] + 28));

              return (
                <g key={`zone-${idx}`}>
                  <path
                    d={zoneD}
                    fill={zoneColor}
                    fillOpacity={0.18 * timeline.zoneReveal}
                    stroke={zoneColor}
                    strokeWidth={3.5}
                    strokeDasharray="10 7"
                    opacity={0.92 * timeline.zoneReveal}
                  />
                  {pulseD && (
                    <path
                      d={pulseD}
                      fill="none"
                      stroke={zoneColor}
                      strokeWidth={2.5}
                      opacity={(1 - pulse) * 0.65 * timeline.zoneReveal}
                    />
                  )}
                  <circle cx={centerXY[0]} cy={centerXY[1]} r={6} fill={zoneColor} stroke="#1D1D1F" strokeWidth={2.5} />
                  {zone.label &&
                    timeline.zoneReveal > 0.5 &&
                    centerXY[0] >= -40 &&
                    centerXY[0] <= width + 40 &&
                    centerXY[1] >= -40 &&
                    centerXY[1] <= height + 40 && (
                    <g opacity={Math.min(1, (timeline.zoneReveal - 0.5) * 2)}>
                      <rect
                        x={labelX - labelW / 2}
                        y={labelY - 18}
                        width={labelW}
                        height={36}
                        rx={10}
                        fill={theme.labelBg}
                        stroke={zoneColor}
                        strokeWidth={2.5}
                      />
                      <text
                        x={labelX}
                        y={labelY + 7}
                        textAnchor="middle"
                        fill={theme.labelText}
                        fontFamily={CAPTION_FONT}
                        fontWeight={800}
                        fontSize={20}
                      >
                        {zone.label}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        )}

        {/* Cartographic uppercase labels on highlighted countries (auto-skipped if tiny or colliding with a pin) */}
        {highlightedCountries.length > 0 && timeline.highlightReveal > 0.15 && (
          <g opacity={Math.min(1, (timeline.highlightReveal - 0.15) / 0.55)}>
            {highlightedCountries.map(c => {
              if (!c.name || c.spanPx < 48) return null;
              const [cx, cy] = c.centroid;
              if (!Number.isFinite(cx) || !Number.isFinite(cy)) return null;
              if (cx < 60 || cx > width - 60 || cy < 110 || cy > height * 0.74) return null;
              // Skip if a pin sits right on top of this centroid
              const collidesPin = projectedPins.some(p => Math.hypot(p.px - cx, p.py - cy) < 92);
              if (collidesPin) return null;
              const fontSize = Math.max(18, Math.min(28, Math.round(c.spanPx * 0.11)));
              return (
                <text
                  key={`clbl-${c.key}`}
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
                  letterSpacing={2.2}
                >
                  {c.name.toUpperCase()}
                </text>
              );
            })}
          </g>
        )}

        {/* Animated great-circle route arc (shadow + flowing dashes + directional arrowhead + route.label) */}
        {routeGeom.pathD && (
          <g>
            {/* Lifted offset shadow */}
            <path
              d={routeGeom.pathD}
              transform="translate(0, 6)"
              fill="none"
              stroke="rgba(0,0,0,0.42)"
              strokeWidth={12}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Bold ink backing */}
            <path
              d={routeGeom.pathD}
              fill="none"
              stroke="#1D1D1F"
              strokeWidth={11}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.85}
            />
            {/* Flowing colored dashed ribbon */}
            <path
              d={routeGeom.pathD}
              fill="none"
              stroke={theme.route}
              strokeWidth={5.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="15 10"
              strokeDashoffset={dashOffset}
            />
            {/* Directional arrowhead / chevron oriented along route tangent */}
            {routeGeom.head && (
              <g
                transform={`translate(${routeGeom.head[0].toFixed(1)}, ${routeGeom.head[1].toFixed(1)}) rotate(${routeGeom.headAngleDeg.toFixed(1)})`}
              >
                <circle r={18} fill={theme.route} opacity={0.28} />
                <path
                  d="M 14 0 L -10 -11 L -4 0 L -10 11 Z"
                  fill={theme.route}
                  stroke="#1D1D1F"
                  strokeWidth={3.5}
                  strokeLinejoin="round"
                />
              </g>
            )}
            {/* Route label pill anchored to on-screen midpoint (never detached off-screen) */}
            {spec.route?.label && routeGeom.midpoint && timeline.routeLabelProgress > 0.02 && (() => {
              const [rawMx, rawMy] = routeGeom.midpoint;
              if (rawMx < -60 || rawMx > width + 60 || rawMy < -60 || rawMy > height + 60) {
                return null;
              }
              const lbl = spec.route.label;
              const pillW = Math.max(140, lbl.length * 15 + 38);
              const mx = Math.max(24 + pillW / 2, Math.min(width - 24 - pillW / 2, rawMx));
              const my = Math.max(115, Math.min(height * 0.72, rawMy - 32));
              const s = 0.8 + 0.2 * timeline.routeLabelProgress;
              return (
                <g
                  transform={`translate(${mx.toFixed(1)}, ${my.toFixed(1)}) scale(${s.toFixed(3)})`}
                  opacity={timeline.routeLabelProgress}
                >
                  <rect
                    x={-pillW / 2}
                    y={-21}
                    width={pillW}
                    height={42}
                    rx={12}
                    fill={theme.labelBg}
                    stroke={theme.route}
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
                    {lbl}
                  </text>
                </g>
              );
            })()}
          </g>
        )}

        {/* Spring-bouncing location pins + pulse rings (synced to camera landing + viewport-safe labels) */}
        {projectedPins.map(({ pin, idx, px, py }, arrIdx) => {
          const layout = pinLayouts[arrIdx]!;
          if (!layout.visible) return null;
          const pinStart = timeline.pinStartFrame(idx);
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
                {/* Crisp viewport-clamped pill label */}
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
                  <text
                    x={0}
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
        })}

        {/* Subtle editorial vignette */}
        <rect x={0} y={0} width={width} height={height} fill={`url(#${safeId}-vignette)`} />

        {/* Mini world-locator inset (top-right when zoomed in so viewers always know where on Earth they are) */}
        {showInset && (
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
                const hl = isCountryHighlighted(f.name, f.id, spec.highlightCountries);
                return (
                  <path
                    key={`in-${f.key}`}
                    d={f.d}
                    fill={hl ? theme.highlight : theme.land}
                    stroke="none"
                    opacity={hl ? 1 : 0.72}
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
    </AbsoluteFill>
  );
};
