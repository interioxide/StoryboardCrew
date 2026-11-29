import { geoInterpolate } from "d3-geo";
import type { GeoMapSpec } from "../../src/script/scriptJson.js";

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeInOutCubic = (t: number) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

export type GeoMapThemePalette = {
  oceanTop: string;
  oceanBottom: string;
  graticule: string;
  land: string;
  landStroke: string;
  highlight: string;
  highlightStroke: string;
  route: string;
  pinDefault: string;
  labelBg: string;
  labelText: string;
};

export const GEO_MAP_THEMES: Record<NonNullable<GeoMapSpec["theme"]>, GeoMapThemePalette> = {
  "vice-twilight": {
    oceanTop: "#131B2E",
    oceanBottom: "#1E2D4A",
    graticule: "rgba(127, 209, 255, 0.14)",
    land: "#324363",
    landStroke: "#1D1D1F",
    highlight: "#FF4F7B",
    highlightStroke: "#F5B73B",
    route: "#FFE14D",
    pinDefault: "#FF4F7B",
    labelBg: "rgba(20, 24, 38, 0.92)",
    labelText: "#F7F4EC",
  },
  "editorial-parchment": {
    oceanTop: "#A7D3E8",
    oceanBottom: "#7EB7D6",
    graticule: "rgba(29, 29, 31, 0.12)",
    land: "#E9DEC9",
    landStroke: "#2E2A26",
    highlight: "#E65A42",
    highlightStroke: "#1D1D1F",
    route: "#F5B73B",
    pinDefault: "#E65A42",
    labelBg: "rgba(29, 29, 31, 0.9)",
    labelText: "#F7F4EC",
  },
  "satellite-dark": {
    oceanTop: "#09131F",
    oceanBottom: "#0E2235",
    graticule: "rgba(42, 166, 160, 0.18)",
    land: "#1E3A3D",
    landStroke: "#0B161E",
    highlight: "#2AA6A0",
    highlightStroke: "#FFE14D",
    route: "#FF4F7B",
    pinDefault: "#FFE14D",
    labelBg: "rgba(9, 19, 31, 0.92)",
    labelText: "#F7F4EC",
  },
};

/** Smoothly interpolates geographic camera center (lon, lat) and zoom over normalized scene progress (0..1). */
export function interpolateMapCamera(
  spec: GeoMapSpec,
  progress: number,
  staticMode = false,
): { lon: number; lat: number; zoom: number } {
  const to = { lon: spec.to.lon, lat: spec.to.lat, zoom: spec.to.zoom ?? 4.5 };
  if (staticMode || !spec.from) return to;
  const from = { lon: spec.from.lon, lat: spec.from.lat, zoom: spec.from.zoom ?? 1.4 };
  // Land smoothly within the first 72% of the scene, then hold gently with tiny drift
  const t = easeInOutCubic(Math.min(1, progress / 0.72));
  const interp = geoInterpolate([from.lon, from.lat], [to.lon, to.lat]);
  const [lon, lat] = interp(t);
  const zoom = from.zoom + (to.zoom - from.zoom) * t + 0.12 * Math.max(0, progress - 0.72);
  return { lon, lat, zoom };
}

const normName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Matches a Natural Earth country feature by name or numeric ISO id (with common aliases like USA/UK). */
export function isCountryHighlighted(
  featureName: string | undefined,
  featureId: string | number | undefined,
  highlights: string[] | undefined,
): boolean {
  if (!highlights?.length) return false;
  const fName = normName(featureName ?? "");
  const fId = String(featureId ?? "").replace(/^0+/, "");
  for (const h of highlights) {
    const nh = normName(h);
    if (!nh) continue;
    if (nh === fName || (fId && nh.replace(/^0+/, "") === fId)) return true;
    if ((nh === "usa" || nh === "us" || nh === "unitedstates") && fName === "unitedstatesofamerica") return true;
    if ((nh === "uk" || nh === "britain" || nh === "greatbritain") && fName === "unitedkingdom") return true;
  }
  return false;
}

/** Samples `steps + 1` geographic `[lon, lat]` points along the great-circle path between two coordinates. */
export function sampleGreatCircleRoute(
  fromLon: number,
  fromLat: number,
  toLon: number,
  toLat: number,
  steps = 48,
): [number, number][] {
  const interp = geoInterpolate([fromLon, fromLat], [toLon, toLat]);
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    pts.push(interp(i / steps));
  }
  return pts;
}

/** The host_plus_map placeholder landmass only stands in when the scene has no real geoMap. */
export function showPlaceholderMap(scene: { geoMap?: unknown }): boolean {
  return !scene.geoMap;
}
