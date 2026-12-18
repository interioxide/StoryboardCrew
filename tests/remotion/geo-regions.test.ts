import { geoContains } from "d3-geo";
import { describe, expect, it } from "vitest";
import { normalizeGeoPolygonRing } from "../../remotion/lib/geoMap.js";
import { hasGeoRegion, resolveGeoRegionPolygons } from "../../remotion/lib/geoRegions.js";

function pointInRegion(country: string, regionName: string, pt: [number, number]): boolean {
  const polys = resolveGeoRegionPolygons(country, regionName);
  if (!polys) return false;
  return polys.some((poly) => {
    const feature: GeoJSON.Feature<GeoJSON.Polygon> = {
      type: "Feature",
      properties: {},
      geometry: {
        type: "Polygon",
        coordinates: poly.map((ring) => normalizeGeoPolygonRing(ring)),
      },
    };
    return geoContains(feature, pt);
  });
}

describe("offline sub-national geoMap.regions resolver", () => {
  it("maps Philippine macro-regions accurately without slicing islands or bleeding into neighbors", () => {
    // Palawan (inland Puerto Princesa) & Mindoro belong to Balance Luzon / Luzon, never Visayas or Mindanao
    expect(pointInRegion("Philippines", "Balance Luzon", [118.55, 9.65])).toBe(true);
    expect(pointInRegion("Philippines", "Luzon", [118.55, 9.65])).toBe(true);
    expect(pointInRegion("Philippines", "Visayas", [118.55, 9.65])).toBe(false);
    expect(pointInRegion("Philippines", "Mindanao", [118.55, 9.65])).toBe(false);

    expect(pointInRegion("Philippines", "Balance Luzon", [121.15, 13.0])).toBe(true);
    expect(pointInRegion("Philippines", "Visayas", [121.15, 13.0])).toBe(false);

    // Metro Manila is in Metro Manila & Luzon, not Balance Luzon
    expect(pointInRegion("Philippines", "Metro Manila", [121.0, 14.6])).toBe(true);
    expect(pointInRegion("Philippines", "Luzon", [121.0, 14.6])).toBe(true);
    expect(pointInRegion("Philippines", "Balance Luzon", [121.0, 14.6])).toBe(false);

    // Cebu is in Visayas
    expect(pointInRegion("Philippines", "Visayas", [123.9, 10.3])).toBe(true);
    expect(pointInRegion("Philippines", "Mindanao", [123.9, 10.3])).toBe(false);

    // Davao is in Mindanao
    expect(pointInRegion("Philippines", "Mindanao", [125.6, 7.07])).toBe(true);
    expect(pointInRegion("Philippines", "Visayas", [125.6, 7.07])).toBe(false);

    // Sabah / Malaysia must NEVER be inside Mindanao or any Philippine region
    expect(pointInRegion("Philippines", "Mindanao", [117.5, 5.5])).toBe(false);
    expect(pointInRegion("Philippines", "Balance Luzon", [117.5, 5.5])).toBe(false);
  });

  it("resolves global Admin-1 states and provinces by name", () => {
    expect(hasGeoRegion("United States", "California")).toBe(true);
    expect(pointInRegion("USA", "California", [-119.4, 36.7])).toBe(true);
    expect(hasGeoRegion("Japan", "Hokkaido")).toBe(true);
  });

  it("returns null for unknown regions instead of guessing", () => {
    expect(resolveGeoRegionPolygons("Philippines", "Atlantis")).toBeNull();
    expect(hasGeoRegion("Narnia", "Cair Paravel")).toBe(false);
  });
});
