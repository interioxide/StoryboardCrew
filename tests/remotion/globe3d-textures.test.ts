import { describe, expect, test } from "vitest";
import {
  bakeGlobeSurface,
  bakeOverlayMasks,
  chamferDistanceKm,
  DIST_KM_PER_UNIT,
  fillPolygons,
  hashBytes,
  MAX_OVERLAY_LAYERS,
  planOverlayLayers,
  regionalPatchFrame,
  unwrapRing,
  WORLD_BOUNDS,
} from "../../remotion/maps/globe3dTextures.js";
import { GEO_MAP_THEMES } from "../../remotion/lib/geoMap.js";
import { regionalBounds } from "../../remotion/lib/globe3d.js";
import type { GeoMapSpec } from "../../src/script/scriptJson.js";

const PORTRAIT = { width: 1080, height: 1920 };
const theme = GEO_MAP_THEMES["paper-atlas"];

/** Pixel of a frame for lon/lat (row 0 = south). */
const px = (f: { width: number; height: number; bounds: { west: number; south: number; east: number; north: number } }, lon: number, lat: number) => {
  const x = Math.floor(((lon - f.bounds.west) / (f.bounds.east - f.bounds.west)) * f.width);
  const y = Math.floor(((lat - f.bounds.south) / (f.bounds.north - f.bounds.south)) * f.height);
  return y * f.width + x;
};

describe("rasterizers", () => {
  test("a polar ring (Antarctica-style) is closed along its pole", () => {
    const ring: [number, number][] = [];
    for (let lon = -180; lon <= 180; lon += 10) ring.push([lon, -70]);
    const out = unwrapRing(ring);
    expect(out.at(-1)![1]).toBe(-90);
    const frame = { width: 72, height: 36, bounds: WORLD_BOUNDS };
    const buf = new Uint8Array(72 * 36);
    fillPolygons(buf, frame, [[ring]]);
    expect(buf[px(frame, 0, -80)]).toBe(255);
    expect(buf[px(frame, 120, -85)]).toBe(255);
    expect(buf[px(frame, 0, -60)]).toBe(0);
  });

  test("a shape across the antimeridian fills on both edges", () => {
    const frame = { width: 360, height: 180, bounds: WORLD_BOUNDS };
    const buf = new Uint8Array(360 * 180);
    fillPolygons(buf, frame, [[[[175, -10], [-175, -10], [-175, 10], [175, 10]]]]);
    expect(buf[px(frame, 178, 0)]).toBe(255);
    expect(buf[px(frame, -178, 0)]).toBe(255);
    expect(buf[px(frame, 0, 0)]).toBe(0);
  });

  test("chamfer distance grows with distance from the seed, in km", () => {
    const frame = { width: 360, height: 180, bounds: WORLD_BOUNDS };
    const seed = new Uint8Array(360 * 180);
    seed[px(frame, 0.5, 0.5)] = 1;
    const d = chamferDistanceKm(seed, frame, true);
    // 10° east along the equator ≈ 1112 km; chamfer overestimates diagonals a little only
    expect(d[px(frame, 10.5, 0.5)]).toBeCloseTo(1112, -1);
    expect(d[px(frame, 0.5, 10.5)]).toBeCloseTo(1112, -1);
    // wraps across the antimeridian
    const far = d[px(frame, -179.5, 0.5)]!;
    expect(Math.abs(far - 180 * 111.2) / (180 * 111.2)).toBeLessThan(0.01);
  });
});

describe("surface bake", () => {
  test("a small world bake is identical twice, with land, sea depth and borders in the right places", () => {
    const opts = { width: 512, height: 256, bounds: WORLD_BOUNDS, source: "50m" as const, wraps: true };
    const a = bakeGlobeSurface(opts), b = bakeGlobeSurface(opts);
    expect(hashBytes(a.surface)).toBe(hashBytes(b.surface));
    expect(hashBytes(a.paper)).toBe(hashBytes(b.paper));
    const at = (lon: number, lat: number) => px(a, lon, lat) * 4;
    // land: central Africa, Siberia; sea: mid-Pacific, mid-Atlantic
    expect(a.surface[at(22, 2)]).toBe(255);
    expect(a.surface[at(100, 62)]).toBe(255);
    expect(a.surface[at(-140, 0)]).toBe(0);
    expect(a.surface[at(-35, 20)]).toBe(0);
    // sea distance: open Pacific is far from land, the Persian Gulf is close
    expect(a.surface[at(-140, -30) + 1]! * DIST_KM_PER_UNIT).toBeGreaterThan(800);
    expect(a.surface[at(51.5, 27) + 1]! * DIST_KM_PER_UNIT).toBeLessThan(200);
    // land relief rises inland, flat at sea
    expect(a.paper[at(22, 2) + 2]).toBeGreaterThan(0);
    expect(a.paper[at(-140, 0) + 2]).toBe(0);
    // some border ink exists
    let ink = 0;
    for (let i = 3; i < a.surface.length; i += 4) if (a.surface[i]! > 0) ink++;
    expect(ink).toBeGreaterThan(500);
  });
});

describe("regional patch", () => {
  const hormuz = { projection: "globe", renderer: "globe3d", to: { lat: 26.6, lon: 56.4, zoom: 8 } } as unknown as GeoMapSpec;

  test("the patch frame covers the regional bounds plus margin and stays under the size cap", () => {
    const f = regionalPatchFrame(hormuz, PORTRAIT)!;
    const inner = regionalBounds(hormuz, PORTRAIT);
    expect(f.bounds.west).toBeCloseTo(inner.west - 2, 9);
    expect(f.bounds.east).toBeCloseTo(inner.east + 2, 9);
    expect(f.bounds.south).toBeCloseTo(inner.south - 2, 9);
    expect(f.bounds.north).toBeCloseTo(inner.north + 2, 9);
    expect(f.width).toBeLessThanOrEqual(2048);
    expect(f.height).toBeLessThanOrEqual(2048);
    // texel aspect follows the degree spans
    expect(f.width / f.height).toBeCloseTo((f.bounds.east - f.bounds.west) / (f.bounds.north - f.bounds.south), 1);
  });

  test("a small 10m patch bake marks the Musandam peninsula as land and the strait as sea", () => {
    const bounds = { west: 55.5, south: 25.5, east: 57.5, north: 27.0 };
    const bake = bakeGlobeSurface({ width: 256, height: 192, bounds, source: "10m", wraps: false });
    expect(bake.surface[px(bake, 56.25, 26.2) * 4]).toBeGreaterThan(200); // Musandam
    expect(bake.surface[px(bake, 56.9, 26.3) * 4]).toBe(0); // Gulf of Oman side of the strait
    expect(regionalPatchFrame({ ...hormuz, to: { lat: 50, lon: 10, zoom: 1.5 } } as GeoMapSpec, PORTRAIT)).toBeNull();
  });
});

describe("overlay masks", () => {
  test("each overlay maps to its own channel; zone circles are drawn at the right radius", () => {
    const spec = {
      projection: "globe",
      to: { lat: 26.6, lon: 56.4, zoom: 4 },
      highlightCountries: ["Iran"],
      factions: [{ countries: ["Saudi Arabia", "Oman"], color: "#3FC1C9", spread: "sequential" }],
      territories: [{ points: [[50, 20], [55, 20], [55, 24], [50, 24]], color: "#E2492F" }],
      zones: [{ lat: 10, lon: 60, radiusKm: 500 }],
    } as unknown as GeoMapSpec;
    const frame = { width: 1440, height: 720, bounds: WORLD_BOUNDS };
    const bake = bakeOverlayMasks(spec, theme, frame, "50m");
    expect(bake.layers.map(l => l.reveal)).toEqual([
      { kind: "highlight" },
      { kind: "faction", faction: 0, order: 0, total: 2, spread: "sequential" },
      { kind: "faction", faction: 0, order: 1, total: 2, spread: "sequential" },
      { kind: "territory", index: 0 },
      { kind: "zone", index: 0 },
    ]);
    expect(bake.layers.map(l => l.channel)).toEqual([0, 1, 2, 3, 4]);
    expect(bake.textures.length).toBe(2);
    const val = (ch: number, lon: number, lat: number) => bake.textures[ch >> 2]![px(frame, lon, lat) * 4 + (ch & 3)]!;
    expect(val(0, 53, 32)).toBe(255); // Iran
    expect(val(0, 45, 24)).toBe(0);
    expect(val(1, 45, 24)).toBe(255); // Saudi Arabia (order 0)
    expect(val(2, 57, 21)).toBe(255); // Oman (order 1)
    expect(val(3, 52.5, 22)).toBe(255); // territory
    // zone: 500 km ≈ 4.5° of latitude
    expect(val(4, 60, 10 + 4.0)).toBe(255);
    expect(val(4, 60, 10 + 5.0)).toBe(0);
    expect(val(4, 60, 10 - 4.0)).toBe(255);
    expect(val(4, 60, 10 - 5.0)).toBe(0);
  });

  test("too many layers collapse sequential factions, then merge same-colour layers, never passing 16", () => {
    const names = ["France", "Germany", "Italy", "Spain", "Poland", "Austria", "Hungary", "Romania"];
    const spec = {
      to: { lat: 48, lon: 10, zoom: 2 },
      highlightCountries: ["Norway"],
      factions: Array.from({ length: 6 }, (_, i) => ({ countries: names.slice(0, 4), color: i < 3 ? "#111111" : `#22222${i}`, spread: "sequential" })),
      territories: Array.from({ length: 6 }, (_, i) => ({ points: [[i, 0], [i + 1, 0], [i + 1, 1]], color: "#111111" })),
      zones: Array.from({ length: 4 }, (_, i) => ({ lat: 0, lon: i * 10, radiusKm: 100 })),
    } as unknown as GeoMapSpec;
    const layers = planOverlayLayers(spec, theme, "50m");
    expect(layers.length).toBeLessThanOrEqual(MAX_OVERLAY_LAYERS);
  });
});
