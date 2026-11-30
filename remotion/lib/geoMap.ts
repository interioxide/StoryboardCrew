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

const MERCATOR_BASE_SCALE = 260;
const MIN_PIN_SEP_PX = 300;
const MAX_PIN_SPAN_PX = 640;
const MAX_AUTO_ZOOM = 360;

/**
 * Computes the effective destination camera for a geoMap.
 * When 2+ pins are geographically close (would collide at the authored zoom),
 * automatically zooms in tightly around the pins so every pin and label stays readable.
 */
export function resolveMapDestination(spec: GeoMapSpec): { lon: number; lat: number; zoom: number } {
  let lon = spec.to.lon;
  let lat = spec.to.lat;
  let zoom = spec.to.zoom ?? 4.5;

  const pins = spec.pins;
  if (pins && pins.length >= 2) {
    let minLon = Infinity;
    let maxLon = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;
    for (const p of pins) {
      if (p.lon < minLon) minLon = p.lon;
      if (p.lon > maxLon) maxLon = p.lon;
      if (p.lat < minLat) minLat = p.lat;
      if (p.lat > maxLat) maxLat = p.lat;
    }
    const midLat = (minLat + maxLat) / 2;
    const cosLat = Math.max(0.15, Math.cos((midLat * Math.PI) / 180));

    let minPairRad = Infinity;
    for (let i = 0; i < pins.length; i++) {
      for (let j = i + 1; j < pins.length; j++) {
        const dxRad = ((pins[i]!.lon - pins[j]!.lon) * Math.PI) / 180;
        const dyRad = (((pins[i]!.lat - pins[j]!.lat) / cosLat) * Math.PI) / 180;
        const d = Math.hypot(dxRad, dyRad);
        if (d > 1e-6 && d < minPairRad) minPairRad = d;
      }
    }

    if (Number.isFinite(minPairRad)) {
      const spanLonRad = ((maxLon - minLon) * Math.PI) / 180;
      const spanLatRad = (((maxLat - minLat) / cosLat) * Math.PI) / 180;
      const maxFitScale = Math.min(
        spanLonRad > 1e-6 ? MAX_PIN_SPAN_PX / spanLonRad : Infinity,
        spanLatRad > 1e-6 ? MAX_PIN_SPAN_PX / spanLatRad : Infinity,
      );
      const neededScale = MIN_PIN_SEP_PX / minPairRad;
      const autoZoom = Math.min(MAX_AUTO_ZOOM, Math.min(maxFitScale, neededScale) / MERCATOR_BASE_SCALE);
      if (autoZoom > zoom) {
        zoom = autoZoom;
        lon = (minLon + maxLon) / 2;
        lat = midLat;
      }
    }
  }

  return { lon, lat, zoom };
}

/** Smoothly interpolates geographic camera center (lon, lat) and zoom over normalized scene progress (0..1). */
export function interpolateMapCamera(
  spec: GeoMapSpec,
  progress: number,
  staticMode = false,
): { lon: number; lat: number; zoom: number } {
  const to = resolveMapDestination(spec);
  if (staticMode || !spec.from) return to;
  const from = { lon: spec.from.lon, lat: spec.from.lat, zoom: spec.from.zoom ?? 1.4 };
  // Land smoothly within the first 72% of the scene, then hold gently with tiny drift
  const t = easeInOutCubic(Math.min(1, progress / 0.72));
  const interp = geoInterpolate([from.lon, from.lat], [to.lon, to.lat]);
  const [lon, lat] = interp(t);
  const ratio = to.zoom / Math.max(0.1, from.zoom);
  const baseZoom =
    ratio > 2.5
      ? from.zoom * Math.pow(ratio, t)
      : from.zoom + (to.zoom - from.zoom) * t;
  const drift = ratio > 2.5 ? baseZoom * 0.04 * Math.max(0, progress - 0.72) : 0.12 * Math.max(0, progress - 0.72);
  return { lon, lat, zoom: baseZoom + drift };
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
