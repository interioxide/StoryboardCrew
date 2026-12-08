import { test, expect } from "vitest";
import {
  buildProjectedRoute,
  evaluateGeoMapTimeline,
  interpolateMapCamera,
  isCountryHighlighted,
  kmToGeoDegrees,
  layoutPinLabels,
  sampleGreatCircleRoute,
  showPlaceholderMap,
} from "../../remotion/lib/geoMap.js";
import { unknownHighlightCountries } from "../../src/script/geoCountries.js";
import { GeoMapSpecSchema } from "../../src/script/scriptJson.js";

test("interpolateMapCamera flies smoothly from start to destination and holds in staticMode", () => {
  const spec = {
    from: { lat: 20, lon: 0, zoom: 1.5 },
    to: { lat: 41.9, lon: 12.5, zoom: 6 },
  };
  const start = interpolateMapCamera(spec, 0, false);
  const mid = interpolateMapCamera(spec, 0.36, false);
  const end = interpolateMapCamera(spec, 1, false);
  const stat = interpolateMapCamera(spec, 0, true);

  expect(start.zoom).toBeCloseTo(1.5, 2);
  expect(mid.zoom).toBeGreaterThan(start.zoom);
  expect(mid.zoom).toBeLessThan(end.zoom);
  expect(end.lat).toBeCloseTo(41.9, 1);
  expect(end.lon).toBeCloseTo(12.5, 1);
  expect(stat).toEqual({ lat: 41.9, lon: 12.5, zoom: 6 });
});

test("isCountryHighlighted matches country names, numeric IDs, and common aliases", () => {
  expect(isCountryHighlighted("Italy", "380", ["Italy"])).toBe(true);
  expect(isCountryHighlighted("United States of America", "840", ["USA"])).toBe(true);
  expect(isCountryHighlighted("United Kingdom", "826", ["UK"])).toBe(true);
  expect(isCountryHighlighted("Japan", "392", ["392"])).toBe(true);
  expect(isCountryHighlighted("France", "250", ["Italy", "Japan"])).toBe(false);
});

test("sampleGreatCircleRoute returns curved points connecting origin to destination", () => {
  const pts = sampleGreatCircleRoute(-0.1278, 51.5074, 139.6503, 35.6762, 24);
  expect(pts).toHaveLength(25);
  expect(pts[0]![0]).toBeCloseTo(-0.1278, 2);
  expect(pts[0]![1]).toBeCloseTo(51.5074, 2);
  expect(pts.at(-1)![0]).toBeCloseTo(139.6503, 2);
  expect(pts.at(-1)![1]).toBeCloseTo(35.6762, 2);
});

test("unknownHighlightCountries finds Singapore (needs 50m borders) and reports only names that match no country", () => {
  expect(unknownHighlightCountries(["Singapore", "Philippines", "Atlantis"])).toEqual(["Atlantis"]);
  expect(unknownHighlightCountries(["USA", "UK", "392"])).toEqual([]);
});

test("host_plus_map hides its placeholder landmass when the scene has a real geoMap", () => {
  expect(showPlaceholderMap({ geoMap: { to: { lat: 1, lon: 1 } } })).toBe(false);
  expect(showPlaceholderMap({})).toBe(true);
});

test("interpolateMapCamera auto-zooms in when two pins are geographically nearby", () => {
  const nearby = {
    from: { lat: 41.775, lon: 12.265, zoom: 11 },
    to: { lat: 41.84, lon: 12.38, zoom: 16 },
    pins: [
      { label: "Porto", lat: 41.775, lon: 12.265 },
      { label: "Rome", lat: 41.902, lon: 12.496 },
    ],
  };
  const end = interpolateMapCamera(nearby, 1, true);
  expect(end.zoom).toBeGreaterThan(150);
  expect(end.lat).toBeCloseTo((41.775 + 41.902) / 2, 3);
  expect(end.lon).toBeCloseTo((12.265 + 12.496) / 2, 3);

  // Far-apart pins keep the authored zoom without over-zooming
  const far = {
    to: { lat: 48, lon: 10, zoom: 4 },
    pins: [
      { label: "London", lat: 51.5, lon: -0.12 },
      { label: "Rome", lat: 41.9, lon: 12.5 },
    ],
  };
  expect(interpolateMapCamera(far, 1, true).zoom).toBeCloseTo(4, 2);
});

test("buildProjectedRoute hides route before start, splits antimeridian jumps, and computes tangent + midpoint", () => {
  const pts: [number, number][] = [
    [100, 300],
    [300, 300],
    [500, 300],
  ];
  expect(buildProjectedRoute(pts, 0, 1080)).toEqual({
    pathD: "",
    head: null,
    headAngleDeg: 0,
    midpoint: null,
  });

  const half = buildProjectedRoute(pts, 0.5, 1080);
  expect(half.pathD).toContain("M100.0,300.0");
  expect(half.head?.[0]).toBeCloseTo(300, 1);
  expect(half.headAngleDeg).toBeCloseTo(0, 1);
  expect(half.midpoint).toEqual([300, 300]);

  // Antimeridian jump (> 50% viewport width) starts a fresh M subpath instead of drawing a line across the screen
  const wrapped: [number, number][] = [
    [980, 400],
    [1040, 400],
    [40, 400],
    [100, 400],
  ];
  const fullWrap = buildProjectedRoute(wrapped, 1, 1080);
  expect(fullWrap.pathD).toContain("M40.0,400.0");
  expect(fullWrap.pathD).not.toContain("L40.0,400.0");
});

test("evaluateGeoMapTimeline syncs pins, zones, and route to camera arrival", () => {
  const start = evaluateGeoMapTimeline(0, 150, 10, true, false);
  expect(start.routeProgress).toBe(0);
  expect(start.routeLabelProgress).toBe(0);
  expect(start.zoneReveal).toBe(0);
  expect(start.pinStartFrame(0)).toBeGreaterThanOrEqual(50);

  const late = evaluateGeoMapTimeline(0.85, 150, 10, true, false);
  expect(late.highlightReveal).toBeCloseTo(1, 2);
  expect(late.routeProgress).toBeCloseTo(1, 2);
  expect(late.routeLabelProgress).toBeCloseTo(1, 2);
  expect(late.zoneReveal).toBeCloseTo(1, 2);

  const stat = evaluateGeoMapTimeline(0, 1, 0, true, true);
  expect(stat.routeProgress).toBe(1);
  expect(stat.routeLabelProgress).toBe(1);
  expect(stat.zoneReveal).toBe(1);
});

test("layoutPinLabels clamps labels inside viewport edges and resolves multi-pin collisions in 9:16 and 16:9", () => {
  const edge = layoutPinLabels([{ px: 20, py: 500, label: "San Francisco" }], 1080, 1920);
  const leftEdge = 20 + edge[0]!.labelOffsetX - edge[0]!.labelWidth / 2;
  expect(leftEdge).toBeGreaterThanOrEqual(24);

  // 3 clustered pins in 16:9 should not stack on identical Y
  const cluster = layoutPinLabels(
    [
      { px: 960, py: 420, label: "City A" },
      { px: 970, py: 430, label: "City B" },
      { px: 980, py: 440, label: "City C" },
    ],
    1920,
    1080,
  );
  const tops = cluster.map((c, i) => [420, 430, 440][i]! + c.labelRectY);
  expect(new Set(tops.map(Math.round)).size).toBe(3);
  for (const t of tops) {
    expect(t).toBeGreaterThanOrEqual(96);
    expect(t + 46).toBeLessThanOrEqual(1080 * 0.76 + 1);
  }
});

test("isCountryHighlighted supports expanded aliases and GeoMapSpecSchema accepts optional zones", () => {
  expect(isCountryHighlighted("United Arab Emirates", "784", ["UAE"])).toBe(true);
  expect(isCountryHighlighted("Russia", "643", ["Russian Federation"])).toBe(true);
  expect(isCountryHighlighted("Myanmar", "104", ["Burma"])).toBe(true);
  expect(kmToGeoDegrees(111.32)).toBeCloseTo(1, 2);

  const parsed = GeoMapSpecSchema.parse({
    to: { lat: 10.3, lon: 123.9, zoom: 7 },
    zones: [{ lat: 10.3, lon: 123.9, radiusKm: 150, label: "150 km quake zone" }],
    route: { fromLat: 14.6, fromLon: 121.0, toLat: 10.3, toLon: 123.9, label: "570 km" },
  });
  expect(parsed.zones).toHaveLength(1);
  expect(parsed.route?.label).toBe("570 km");
});

test("layoutPinLabels marks off-screen pins invisible instead of clamping labels onto unrelated countries", () => {
  const res = layoutPinLabels(
    [
      { px: 420, py: 520, label: "The Hague" },
      { px: 2150, py: 1180, label: "Maynila" },
    ],
    1080,
    1920,
  );
  expect(res[0]!.visible).toBe(true);
  expect(res[1]!.visible).toBe(false);
  // Off-screen pin must not be pulled inward by viewport clamping
  expect(res[1]!.labelOffsetX).toBe(0);
});

test("resolveMapDestination auto-fits long-haul intercontinental routes so both pins stay on-screen", () => {
  const spec = {
    from: { lat: 14.5995, lon: 120.9842, zoom: 1.6 },
    to: { lat: 52.0705, lon: 4.3007, zoom: 3.0 },
    pins: [
      { label: "Maynila", lat: 14.5995, lon: 120.9842 },
      { label: "The Hague · Nov 2026", lat: 52.0705, lon: 4.3007 },
    ],
    route: {
      fromLat: 14.5995,
      fromLon: 120.9842,
      toLat: 52.0705,
      toLon: 4.3007,
      label: "Maynila → The Hague · Nov 2026",
    },
  };
  const end = interpolateMapCamera(spec, 1, true, { width: 1080, height: 1920 });
  // Must zoom out from 3.0 and center between Manila (121°E) and The Hague (4.3°E)
  expect(end.zoom).toBeLessThan(2.0);
  expect(end.zoom).toBeGreaterThan(1.0);
  expect(end.lon).toBeGreaterThan(50);
  expect(end.lon).toBeLessThan(75);
});
