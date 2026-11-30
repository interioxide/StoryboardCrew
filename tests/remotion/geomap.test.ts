import { test, expect } from "vitest";
import {
  interpolateMapCamera,
  isCountryHighlighted,
  sampleGreatCircleRoute,
  showPlaceholderMap,
} from "../../remotion/lib/geoMap.js";
import { unknownHighlightCountries } from "../../src/script/geoCountries.js";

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
