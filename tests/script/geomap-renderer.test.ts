import { test, expect } from "vitest";
import { GeoMapSpecSchema } from "../../src/script/scriptJson.js";

const base = { to: { lat: 26.6, lon: 56.4, zoom: 6 } };

test("geoMap.renderer accepts svg and globe3d, defaults to absent, and rejects anything else", () => {
  expect(GeoMapSpecSchema.safeParse(base).success).toBe(true);
  expect(GeoMapSpecSchema.parse(base).renderer).toBeUndefined();
  expect(GeoMapSpecSchema.safeParse({ ...base, renderer: "svg" }).success).toBe(true);
  expect(GeoMapSpecSchema.safeParse({ ...base, renderer: "globe3d" }).success).toBe(true);
  expect(GeoMapSpecSchema.safeParse({ ...base, renderer: "mapbox" }).success).toBe(false);
});

test("geoMap.theme accepts paper-atlas", () => {
  expect(GeoMapSpecSchema.safeParse({ ...base, theme: "paper-atlas" }).success).toBe(true);
});
