import { geoArea, geoDistance, geoInterpolate } from "d3-geo";
import type { GeoMapRouteMarker, GeoMapSpec, GeoMapYearTickerSpec } from "../../src/script/scriptJson.js";
import { routeShipOverOcean } from "./geoMaritime.ts";
import { resolveGeoRegionPolygons } from "./geoRegions.ts";

/** Scene-local start frames resolved in `src/render/plan.ts` from optional `atWord` triggers (`null` = use default timeline). */
export type PlannedGeoMapTiming = {
  pins: (number | null)[];
  zones: (number | null)[];
  routes: (number | null)[];
  factions: (number | null)[];
  regions?: (number | null)[];
  territories: (number | null)[];
  labels?: (number | null)[];
  /** Tsunami arrival lines, worked out before rendering, spreading from `frame`. */
  arrivals?: { frame: number; source?: [number, number]; rings: { hours: number; lines: [number, number][][] }[] };
};

export type NormalizedGeoRoute = {
  waypoints: [number, number][];
  color?: string;
  label?: string;
  showDistance?: boolean;
  marker: GeoMapRouteMarker;
  line?: "dashed" | "solid";
  atWord?: number;
};

/** Merges legacy singular `spec.route` and `spec.routes` into a uniform multi-waypoint route list (routing `marker: "ship"` legs over open ocean). */
export function normalizeGeoRoutes(spec: GeoMapSpec): NormalizedGeoRoute[] {
  const out: NormalizedGeoRoute[] = [];
  if (spec.route) {
    const marker = spec.route.marker ?? "arrow";
    const rawPts: [number, number][] = [
      [spec.route.fromLon, spec.route.fromLat],
      [spec.route.toLon, spec.route.toLat],
    ];
    out.push({
      waypoints: marker === "ship" ? routeShipOverOcean(rawPts) : rawPts,
      ...(spec.route.color ? { color: spec.route.color } : {}),
      ...(spec.route.label ? { label: spec.route.label } : {}),
      ...(spec.route.showDistance ? { showDistance: true } : {}),
      marker,
      ...(spec.route.atWord !== undefined ? { atWord: spec.route.atWord } : {}),
    });
  }
  for (const r of spec.routes ?? []) {
    const marker = r.marker ?? "arrow";
    const rawPts: [number, number][] = r.waypoints.map(([lon, lat]) => [lon, lat] as [number, number]);
    out.push({
      waypoints: marker === "ship" ? routeShipOverOcean(rawPts) : rawPts,
      ...(r.color ? { color: r.color } : {}),
      ...(r.label ? { label: r.label } : {}),
      ...(r.showDistance ? { showDistance: true } : {}),
      marker,
      ...(r.line ? { line: r.line } : {}),
      ...(r.atWord !== undefined ? { atWord: r.atWord } : {}),
    });
  }
  return out;
}

/**
 * Normalizes a `[lon, lat][]` polygon ring for `d3-geo`: ensures closure and reverses winding
 * if spherical area exceeds a hemisphere (`> 2π`), preventing inverted world-filling polygons.
 */
export function normalizeGeoPolygonRing(points: readonly [number, number][]): [number, number][] {
  if (points.length < 3) return points.map(([lon, lat]) => [lon, lat]);
  const ring: [number, number][] = points.map(([lon, lat]) => [lon, lat]);
  const first = ring[0]!;
  const last = ring[ring.length - 1]!;
  if (Math.abs(first[0] - last[0]) > 1e-6 || Math.abs(first[1] - last[1]) > 1e-6) {
    ring.push([first[0], first[1]]);
  }
  const area = geoArea({ type: "Polygon", coordinates: [ring] });
  if (area > 2 * Math.PI) {
    ring.reverse();
  }
  return ring;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeInOutCubic = (t: number) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

export type GeoMapThemePalette = {
  oceanTop: string;
  oceanBottom: string;
  oceanSpotlight: string;
  graticule: string;
  land: string;
  landStroke: string;
  landShadow: string;
  coastGlow: string;
  highlight: string;
  highlightStroke: string;
  highlightGlow: string;
  route: string;
  pinDefault: string;
  zoneDefault: string;
  labelBg: string;
  labelText: string;
  countryLabel: string;
  countryLabelHalo: string;
  insetBg: string;
  insetBorder: string;
  /** Optional globe3d colours; `resolveGlobePalette` derives any that are missing from the fields above. */
  paperLand?: string;
  shelfShallow?: string;
  shelfDeep?: string;
  reliefLight?: string;
  reliefShadow?: string;
  rim?: string;
};

/** A theme with every globe3d colour filled in. */
export type GlobeThemePalette = GeoMapThemePalette & Required<Pick<GeoMapThemePalette, "paperLand" | "shelfShallow" | "shelfDeep" | "reliefLight" | "reliefShadow" | "rim">>;

export const GEO_MAP_THEMES: Record<NonNullable<GeoMapSpec["theme"]>, GeoMapThemePalette> = {
  "vice-twilight": {
    oceanTop: "#10182B",
    oceanBottom: "#1E2F50",
    oceanSpotlight: "rgba(96, 175, 255, 0.16)",
    graticule: "rgba(127, 209, 255, 0.13)",
    land: "#34476B",
    landStroke: "#161B26",
    landShadow: "rgba(6, 10, 20, 0.55)",
    coastGlow: "rgba(127, 209, 255, 0.18)",
    highlight: "#FF4F7B",
    highlightStroke: "#FFE14D",
    highlightGlow: "rgba(255, 79, 123, 0.38)",
    route: "#FFE14D",
    pinDefault: "#FF4F7B",
    zoneDefault: "#FF6B57",
    labelBg: "rgba(17, 22, 36, 0.94)",
    labelText: "#F7F4EC",
    countryLabel: "#FFFDF7",
    countryLabelHalo: "rgba(15, 20, 34, 0.88)",
    insetBg: "rgba(12, 18, 32, 0.88)",
    insetBorder: "rgba(127, 209, 255, 0.4)",
  },
  "editorial-parchment": {
    oceanTop: "#9CCCE3",
    oceanBottom: "#6FAAD0",
    oceanSpotlight: "rgba(255, 250, 232, 0.24)",
    graticule: "rgba(29, 29, 31, 0.11)",
    land: "#EFE5D1",
    landStroke: "#3B342C",
    landShadow: "rgba(28, 44, 58, 0.34)",
    coastGlow: "rgba(255, 252, 240, 0.45)",
    highlight: "#E4573D",
    highlightStroke: "#1D1D1F",
    highlightGlow: "rgba(228, 87, 61, 0.32)",
    route: "#F5B73B",
    pinDefault: "#E4573D",
    zoneDefault: "#D94A38",
    labelBg: "rgba(29, 29, 31, 0.92)",
    labelText: "#F7F4EC",
    countryLabel: "#1D1D1F",
    countryLabelHalo: "rgba(247, 244, 236, 0.92)",
    insetBg: "rgba(130, 184, 214, 0.94)",
    insetBorder: "rgba(46, 42, 38, 0.62)",
  },
  "satellite-dark": {
    oceanTop: "#08121E",
    oceanBottom: "#0F263B",
    oceanSpotlight: "rgba(42, 166, 160, 0.16)",
    graticule: "rgba(42, 166, 160, 0.16)",
    land: "#1E3C40",
    landStroke: "#0A151D",
    landShadow: "rgba(3, 8, 14, 0.6)",
    coastGlow: "rgba(64, 224, 208, 0.18)",
    highlight: "#2AB3AC",
    highlightStroke: "#FFE14D",
    highlightGlow: "rgba(42, 179, 172, 0.38)",
    route: "#FF4F7B",
    pinDefault: "#FFE14D",
    zoneDefault: "#FF5C77",
    labelBg: "rgba(9, 19, 31, 0.94)",
    labelText: "#F7F4EC",
    countryLabel: "#F7F4EC",
    countryLabelHalo: "rgba(8, 18, 30, 0.9)",
    insetBg: "rgba(8, 18, 30, 0.88)",
    insetBorder: "rgba(42, 179, 172, 0.45)",
  },
  /** Engraved atlas: ochre paper land on a slate sea, gold / cyan / vermilion accents, cream labels. */
  "paper-atlas": {
    oceanTop: "#1B2A33",
    oceanBottom: "#2B4150",
    oceanSpotlight: "rgba(233, 216, 172, 0.10)",
    graticule: "rgba(233, 222, 196, 0.16)",
    land: "#B49A6C",
    landStroke: "#4A3824",
    landShadow: "rgba(16, 22, 26, 0.55)",
    coastGlow: "rgba(240, 228, 196, 0.22)",
    highlight: "#F2BE2E",
    highlightStroke: "#FFF1C9",
    highlightGlow: "rgba(224, 178, 60, 0.34)",
    route: "#E2492F",
    pinDefault: "#E0B23C",
    zoneDefault: "#3FC1C9",
    labelBg: "rgba(24, 32, 38, 0.92)",
    labelText: "#F4EBD6",
    countryLabel: "#F4EBD6",
    countryLabelHalo: "rgba(20, 28, 34, 0.9)",
    insetBg: "rgba(22, 30, 36, 0.9)",
    insetBorder: "rgba(224, 178, 60, 0.5)",
    paperLand: "#BCA06E",
    shelfShallow: "#6F8E93",
    shelfDeep: "#1F313C",
    reliefLight: "#F2E2B8",
    reliefShadow: "#6B5233",
    rim: "rgba(236, 226, 200, 0.55)",
  },
};

const HEX6 = /^#([0-9a-f]{6})$/i;
const RGBA = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i;

/** Parses "#RRGGBB" or "rgb(a)(…)" into 0..255 RGB (alpha dropped); unknown strings fall back to grey. */
export function parseMapColor(c: string): [number, number, number] {
  const h = HEX6.exec(c.trim());
  if (h) { const n = parseInt(h[1]!, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  const m = RGBA.exec(c.trim());
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  return [128, 128, 128];
}

const toHex = ([r, g, b]: readonly number[]) =>
  "#" + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v!))).toString(16).padStart(2, "0")).join("").toUpperCase();

/** Mixes two map colours in sRGB; t = 0 gives a, t = 1 gives b. */
export function mixMapColor(a: string, b: string, t: number): string {
  const x = parseMapColor(a), y = parseMapColor(b);
  return toHex(x.map((v, i) => v + (y[i]! - v) * t));
}

/** Fills the globe3d colours of a theme: older themes derive them from their land, ocean and glow colours. */
export function resolveGlobePalette(theme: GeoMapThemePalette): GlobeThemePalette {
  return {
    ...theme,
    // Lifted a little: on the lit globe, land must stand clear of the shelf colour next to it.
    paperLand: theme.paperLand ?? mixMapColor(theme.land, "#FFFFFF", 0.16),
    shelfShallow: theme.shelfShallow ?? mixMapColor(theme.oceanBottom, theme.land, 0.2),
    shelfDeep: theme.shelfDeep ?? theme.oceanTop,
    reliefLight: theme.reliefLight ?? mixMapColor(theme.land, "#FFFFFF", 0.35),
    reliefShadow: theme.reliefShadow ?? mixMapColor(theme.land, "#000000", 0.45),
    rim: theme.rim ?? theme.coastGlow,
  };
}

export type MapViewport = { width: number; height: number };

const MERCATOR_BASE_SCALE = 260;
const MIN_PIN_SEP_PX = 300;
const MAX_PIN_SPAN_PX = 640;
const MAX_AUTO_ZOOM = 360;
const MIN_AUTO_FIT_ZOOM = 0.75;

const clampLat = (lat: number) => Math.max(-82, Math.min(82, lat));
const mercatorY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (clampLat(lat) * Math.PI) / 360));
const invMercatorY = (y: number) => ((2 * Math.atan(Math.exp(y)) - Math.PI / 2) * 180) / Math.PI;
const shortestDeltaLon = (lon: number, refLon: number) => ((((lon - refLon + 540) % 360) + 360) % 360) - 180;
const wrapLon = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;

/** Base Mercator scale tuned for both 9:16 (1080x1920) and 16:9 (1920x1080) canvases. */
export function mercatorBaseScale(viewport?: MapViewport): number {
  if (!viewport) return MERCATOR_BASE_SCALE;
  const minDim = Math.min(viewport.width, viewport.height);
  return Math.max(180, (MERCATOR_BASE_SCALE * minDim) / 1080);
}

/** The spec the camera logic reads: a `renderer: "globe3d"` map is always a globe, whatever `projection` says. */
export function cameraGeoMapSpec(spec: GeoMapSpec): GeoMapSpec;
export function cameraGeoMapSpec(spec: GeoMapSpec | undefined): GeoMapSpec | undefined;
export function cameraGeoMapSpec(spec: GeoMapSpec | undefined): GeoMapSpec | undefined {
  if (!spec || spec.renderer !== "globe3d" || spec.projection === "globe") return spec;
  return { ...spec, projection: "globe" };
}

/**
 * Computes the effective destination camera for a geoMap.
 * - When 2+ pins are geographically close (would collide at the authored zoom),
 *   automatically zooms in tightly around the pins so every pin and label stays readable.
 * - When a route or 2+ pins would fall outside the destination viewport at the authored zoom,
 *   automatically zooms out and centers on their Mercator bounding box so every pin and
 *   route endpoint stays accurately on-screen instead of clamping labels onto the wrong region.
 */
export function resolveMapDestination(
  spec: GeoMapSpec,
  viewport?: MapViewport,
): { lon: number; lat: number; zoom: number } {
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
      const maxSpanX = viewport ? Math.min(MAX_PIN_SPAN_PX, viewport.width * 0.62) : MAX_PIN_SPAN_PX;
      const maxSpanY = viewport ? Math.min(MAX_PIN_SPAN_PX, viewport.height * 0.44) : MAX_PIN_SPAN_PX;
      const minSep = viewport ? Math.min(MIN_PIN_SEP_PX, Math.min(viewport.width, viewport.height) * 0.28) : MIN_PIN_SEP_PX;
      const baseScale = mercatorBaseScale(viewport);

      const maxFitScale = Math.min(
        spanLonRad > 1e-6 ? maxSpanX / spanLonRad : Infinity,
        spanLatRad > 1e-6 ? maxSpanY / spanLatRad : Infinity,
      );
      const neededScale = minSep / minPairRad;
      const autoZoom = Math.min(MAX_AUTO_ZOOM, Math.min(maxFitScale, neededScale) / baseScale);
      if (autoZoom > zoom) {
        zoom = autoZoom;
        lon = (minLon + maxLon) / 2;
        lat = midLat;
      }
    }
  }

  // Ensure multi-pin / route endpoints (and territory vertices when no pins/routes) fit inside the destination viewport
  const fitPoints: { lon: number; lat: number }[] = [];
  for (const p of spec.pins ?? []) fitPoints.push({ lon: p.lon, lat: p.lat });
  for (const rt of normalizeGeoRoutes(spec)) {
    for (let k = 0; k < rt.waypoints.length; k++) {
      const wp = rt.waypoints[k]!;
      fitPoints.push({ lon: wp[0], lat: wp[1] });
      if (k + 1 < rt.waypoints.length) {
        const next = rt.waypoints[k + 1]!;
        const [midLon, midLat] = geoInterpolate(wp, next)(0.5);
        fitPoints.push({ lon: midLon, lat: midLat });
      }
    }
  }
  if (fitPoints.length < 2 && spec.regions?.length) {
    for (const r of spec.regions) {
      const polys = resolveGeoRegionPolygons(r.country, r.name);
      if (polys) {
        for (const poly of polys) {
          for (const ring of poly) {
            for (const [rLon, rLat] of ring) fitPoints.push({ lon: rLon, lat: rLat });
          }
        }
      }
    }
  }
  if (fitPoints.length < 2 && spec.territories?.length) {
    for (const t of spec.territories) {
      for (const [tLon, tLat] of t.points) fitPoints.push({ lon: tLon, lat: tLat });
    }
  }

  if (fitPoints.length >= 2) {
    const vpW = viewport?.width ?? 1080;
    const vpH = viewport?.height ?? 1920;
    const isWide = vpW > vpH;
    const focalY = isWide ? vpH * 0.48 : vpH * 0.44;
    const baseScale = mercatorBaseScale(viewport);
    const currScale = baseScale * zoom;
    const currCenterY = mercatorY(lat);

    const padLeft = vpW * 0.1;
    const padRight = vpW * 0.9;
    const padTop = vpH * 0.12;
    const padBottom = isWide ? vpH * 0.78 : vpH * 0.72;

    const anyOutOfView = fitPoints.some(pt => {
      const px = vpW / 2 + (shortestDeltaLon(pt.lon, lon) * Math.PI) / 180 * currScale;
      const py = focalY - (mercatorY(pt.lat) - currCenterY) * currScale;
      return px < padLeft || px > padRight || py < padTop || py > padBottom;
    });

    if (anyOutOfView) {
      const refLon = fitPoints[0]!.lon;
      let minU = Infinity;
      let maxU = -Infinity;
      let minMy = Infinity;
      let maxMy = -Infinity;
      for (const pt of fitPoints) {
        const u = refLon + shortestDeltaLon(pt.lon, refLon);
        const my = mercatorY(pt.lat);
        if (u < minU) minU = u;
        if (u > maxU) maxU = u;
        if (my < minMy) minMy = my;
        if (my > maxMy) maxMy = my;
      }
      const spanLonRad = ((maxU - minU) * Math.PI) / 180;
      const spanMy = maxMy - minMy;
      const availW = vpW * 0.72;
      const availH = isWide ? vpH * 0.56 : vpH * 0.46;
      const fitScale = Math.min(
        spanLonRad > 1e-6 ? availW / spanLonRad : Infinity,
        spanMy > 1e-6 ? availH / spanMy : Infinity,
      );
      if (Number.isFinite(fitScale)) {
        const fitZoom = Math.max(MIN_AUTO_FIT_ZOOM, fitScale / baseScale);
        zoom = Math.min(zoom, fitZoom);
        lon = wrapLon((minU + maxU) / 2);
        lat = clampLat(invMercatorY((minMy + maxMy) / 2));
      }
    }
  }

  return { lon, lat, zoom };
}

export type MapCameraState = {
  lon: number;
  lat: number;
  zoom: number;
  pitch?: number;
  bearing?: number;
};

/** Total cumulative spherical arc length (in radians) along a multi-waypoint route. */
export function geoRouteArcRad(waypoints: readonly [number, number][]): number {
  let total = 0;
  for (let i = 0; i + 1 < waypoints.length; i++) {
    total += geoDistance(waypoints[i]!, waypoints[i + 1]!);
  }
  return total;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

/**
 * Samples a corner-smoothed point `[lon, lat]` along a multi-waypoint great-circle route at normalized
 * arc-length `u ∈ [0, 1]`. Uses 3D unit-vector Gaussian smoothing on S² so Pacific antimeridian (±180°)
 * crossings and sharp waypoint bends glide smoothly while pinning `u=0` and `u=1` to exact endpoints.
 */
export function sampleSmoothedRouteGeo(
  waypoints: readonly [number, number][],
  u: number,
): [number, number] {
  const n = waypoints.length;
  if (n === 0) return [0, 0];
  if (n === 1) return [waypoints[0]![0], waypoints[0]![1]];
  const tClamped = clamp01(u);
  if (tClamped <= 0) return [waypoints[0]![0], waypoints[0]![1]];
  if (tClamped >= 1) return [waypoints[n - 1]![0], waypoints[n - 1]![1]];

  const cum: number[] = [0];
  for (let i = 0; i < n - 1; i++) {
    cum.push(cum[i]! + geoDistance(waypoints[i]!, waypoints[i + 1]!));
  }
  const total = cum[n - 1]!;
  if (total < 1e-6) return [waypoints[0]![0], waypoints[0]![1]];

  const rawAt = (s: number): [number, number] => {
    const target = clamp01(s) * total;
    for (let i = 0; i < n - 1; i++) {
      const a = cum[i]!;
      const b = cum[i + 1]!;
      if (target <= b || i === n - 2) {
        const seg = b - a;
        const localT = seg > 1e-9 ? clamp01((target - a) / seg) : 0;
        const [lon, lat] = geoInterpolate(waypoints[i]!, waypoints[i + 1]!)(localT);
        return [lon, lat];
      }
    }
    return [waypoints[n - 1]![0], waypoints[n - 1]![1]];
  };

  // Taper smoothing window smoothly to 0 at endpoints so u=0 and u=1 converge exactly
  const edgeTaper = Math.min(1, Math.min(tClamped, 1 - tClamped) * 8);
  const win = 0.06 * edgeTaper;
  if (win < 1e-4) return rawAt(tClamped);

  const offsets = [-2, -1, 0, 1, 2];
  const weights = [0.12, 0.22, 0.32, 0.22, 0.12];
  let vx = 0;
  let vy = 0;
  let vz = 0;
  for (let k = 0; k < offsets.length; k++) {
    const [lon, lat] = rawAt(tClamped + offsets[k]! * win);
    const phi = lat * DEG2RAD;
    const lam = lon * DEG2RAD;
    const w = weights[k]!;
    vx += w * Math.cos(phi) * Math.cos(lam);
    vy += w * Math.cos(phi) * Math.sin(lam);
    vz += w * Math.sin(phi);
  }
  const mag = Math.hypot(vx, vy, vz);
  if (mag < 1e-9) return rawAt(tClamped);
  const outLat = Math.asin(Math.max(-1, Math.min(1, vz / mag))) * RAD2DEG;
  const outLon = Math.atan2(vy, vx) * RAD2DEG;
  return [outLon, outLat];
}

/**
 * Determines whether the map camera should smoothly follow `routes[0]` along its tracking line.
 * Triggers automatically (`followRoute: "auto"` / omitted) when pins/waypoints are too far apart
 * to frame comfortably in one view (> 60° spherical arc, multi-hemisphere wrap, or Mercator squeeze).
 */
export function shouldFollowRoute(spec: GeoMapSpec, viewport?: MapViewport): boolean {
  const routes = normalizeGeoRoutes(spec);
  const primary = routes[0];
  if (!primary || primary.waypoints.length < 2) return false;
  if (spec.followRoute === false) return false;
  if (spec.followRoute === true) return true;

  const arc = geoRouteArcRad(primary.waypoints);
  if (arc > Math.PI / 3) return true; // > 60° (~6,670 km)

  if (spec.projection === "globe") {
    const startPt: [number, number] = spec.from ? [spec.from.lon, spec.from.lat] : primary.waypoints[0]!;
    const endPt: [number, number] = [spec.to.lon, spec.to.lat];
    const mid = geoInterpolate(startPt, endPt)(0.5);
    if (primary.waypoints.some(wp => geoDistance(wp, mid) > 0.96)) return true;
  } else {
    const requestedZoom = spec.to.zoom ?? 4.5;
    const fitted = resolveMapDestination(spec, viewport);
    if (fitted.zoom < requestedZoom * 0.65) return true;
  }
  return false;
}

/** Smoothly interpolates geographic camera center (lon, lat), zoom, and optional pitch/bearing over normalized scene progress (0..1). */
export function interpolateMapCamera(
  spec: GeoMapSpec,
  progress: number,
  staticMode = false,
  viewport?: MapViewport,
  joinFrom?: GeoMapSpec,
  routeProgress?: number,
): MapCameraState {
  const follow = !staticMode && shouldFollowRoute(spec, viewport);
  const toBase = follow
    ? {
        lon: spec.to.lon,
        lat: spec.to.lat,
        zoom: spec.to.zoom ?? (spec.projection === "globe" ? 1.5 : 4.5),
      }
    : resolveMapDestination(spec, viewport);
  const toPitch = spec.to.pitch ?? 0;
  const toBearing = spec.to.bearing ?? 0;
  const withTilt = (lon: number, lat: number, zoom: number, pitch: number, bearing: number): MapCameraState => ({
    lon,
    lat,
    zoom,
    ...(pitch !== 0 ? { pitch } : {}),
    ...(bearing !== 0 ? { bearing } : {}),
  });

  if (staticMode) return withTilt(toBase.lon, toBase.lat, toBase.zoom, toPitch, toBearing);

  const effectiveFrom: MapCameraState | null = joinFrom
    ? interpolateMapCamera(joinFrom, 1, false, viewport)
    : spec.from
      ? {
          lon: spec.from.lon,
          lat: spec.from.lat,
          zoom: spec.from.zoom ?? 1.4,
          pitch: spec.from.pitch ?? 0,
          bearing: spec.from.bearing ?? 0,
        }
      : null;

  if (follow) {
    const primary = normalizeGeoRoutes(spec)[0]!;
    const wps = primary.waypoints;
    const startLon = effectiveFrom?.lon ?? wps[0]![0];
    const startLat = effectiveFrom?.lat ?? wps[0]![1];
    const startZoom = effectiveFrom?.zoom ?? (spec.projection === "globe" ? 1.6 : Math.min(toBase.zoom, 3.2));
    const fromPitch = effectiveFrom?.pitch ?? 0;
    const fromBearing = effectiveFrom?.bearing ?? 0;

    // Synchronize with routeProgress when supplied by GeoMap timeline; otherwise use smooth scene curve
    const rp = routeProgress !== undefined
      ? clamp01(routeProgress)
      : easeInOutCubic(clamp01((progress - 0.1) / 0.72));

    let lon: number;
    let lat: number;
    if (rp <= 0) {
      const preT = easeInOutCubic(Math.min(1, progress * 3.0));
      [lon, lat] = geoInterpolate([startLon, startLat], wps[0]!)(preT);
    } else {
      // Gentle forward lead (+0.03 tapering to 0 at arrival) keeps upcoming coastline & pins nicely framed
      const leadU = Math.min(1, rp + 0.03 * (1 - rp));
      [lon, lat] = sampleSmoothedRouteGeo(wps, leadU);
    }

    const zoomBlend = startZoom + (toBase.zoom - startZoom) * rp;
    const midBreathe = Math.sin(Math.PI * rp) * zoomBlend * 0.05;
    const holdFrac = rp >= 0.999 ? Math.max(0, (progress - 0.86) / 0.14) : 0;
    const holdDrift = Math.max(0.08, zoomBlend * 0.05) * holdFrac;
    const zoom = Math.max(0.6, zoomBlend - midBreathe + holdDrift);
    const pitch = fromPitch + (toPitch - fromPitch) * rp;
    const bearing = fromBearing + (toBearing - fromBearing) * rp;
    return withTilt(lon, lat, zoom, pitch, bearing);
  }

  if (!effectiveFrom) return withTilt(toBase.lon, toBase.lat, toBase.zoom, toPitch, toBearing);

  // Fly smoothly across most of the scene and finish with a steady push-in hold so frames never go static
  const landAt = 0.72;
  const t = easeInOutCubic(Math.min(1, progress / landAt));
  const interp = geoInterpolate([effectiveFrom.lon, effectiveFrom.lat], [toBase.lon, toBase.lat]);
  const [lon, lat] = interp(t);
  const ratio = toBase.zoom / Math.max(0.1, effectiveFrom.zoom);
  const baseZoom =
    ratio > 2.5
      ? effectiveFrom.zoom * Math.pow(ratio, t)
      : effectiveFrom.zoom + (toBase.zoom - effectiveFrom.zoom) * t;
  const holdFrac = Math.max(0, (progress - landAt) / (1 - landAt));
  const drift = Math.max(0.28, baseZoom * 0.14) * holdFrac;
  const fromPitch = effectiveFrom.pitch ?? 0;
  const fromBearing = effectiveFrom.bearing ?? 0;
  const pitch = fromPitch + (toPitch - fromPitch) * t;
  const bearing = fromBearing + (toBearing - fromBearing) * t;
  return withTilt(lon, lat, baseZoom + drift, pitch, bearing);
}

/** True when `[lon, lat]` lies on the front-facing hemisphere of an orthographic globe centered at `[centerLon, centerLat]`. */
export function isGeoPointVisibleOnGlobe(
  lon: number,
  lat: number,
  centerLon: number,
  centerLat: number,
): boolean {
  return geoDistance([lon, lat], [centerLon, centerLat]) < Math.PI / 2 - 0.04;
}

const EARTH_RADIUS_KM = 6371;

/** Computes total great-circle distance in kilometers along a multi-waypoint route. */
export function computeRouteDistanceKm(waypoints: readonly [number, number][]): number {
  let rad = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    rad += geoDistance(waypoints[i]!, waypoints[i + 1]!);
  }
  return rad * EARTH_RADIUS_KM;
}

/** Formats a kilometer distance for map route pills (e.g. "570 km", "1,420 km"). */
export function formatDistanceKm(km: number): string {
  const rounded = km >= 100 ? Math.round(km / 10) * 10 : Math.max(1, Math.round(km));
  return `${rounded.toLocaleString("en-US")} km`;
}

const SCALE_STEPS_KM = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000];

/** Computes a cartographic scale bar snapped to clean km steps at the given latitude and projection scale (px per radian). */
export function computeScaleBar(
  lat: number,
  scalePxPerRad: number,
  targetPx = 150,
): { km: number; widthPx: number; label: string } {
  const cosLat = Math.max(0.18, Math.cos((clampLat(lat) * Math.PI) / 180));
  const kmPerPx = (EARTH_RADIUS_KM * cosLat) / Math.max(1, scalePxPerRad);
  const rawKm = kmPerPx * targetPx;
  let best = SCALE_STEPS_KM[0]!;
  for (const step of SCALE_STEPS_KM) {
    if (Math.abs(step - rawKm) < Math.abs(best - rawKm)) best = step;
  }
  const widthPx = Math.max(48, Math.min(260, best / kmPerPx));
  return { km: best, widthPx, label: `${best.toLocaleString("en-US")} km` };
}

/** Evaluates a year ticker string at normalized scene progress (0..1). */
export function evaluateYearTicker(
  ticker: GeoMapYearTickerSpec,
  progress: number,
  staticMode = false,
): string {
  const to = ticker.to ?? ticker.from;
  const t = staticMode ? 1 : easeInOutCubic(clamp01(progress));
  const year = Math.round(ticker.from + (to - ticker.from) * t);
  if (ticker.era) return `${Math.abs(year)} ${ticker.era}`;
  return year < 0 ? `${Math.abs(year)} BCE` : String(year);
}

export type GeoMapTimeline = {
  /** 0..1 reveal intensity for legacy highlighted country glow & labels */
  highlightReveal: number;
  /** 0..1 draw-on progress for route 0 (strictly 0 before start) */
  routeProgress: number;
  /** 0..1 reveal for route 0 midpoint label pill */
  routeLabelProgress: number;
  /** 0..1 expansion for zone 0 */
  zoneReveal: number;
  /** Frame index when pin `idx` starts popping in */
  pinStartFrame: (idx: number) => number;
  /** 0..1 draw-on progress for route `idx` */
  routeProgressAt: (idx: number) => number;
  /** 0..1 reveal for route `idx` midpoint label pill */
  routeLabelProgressAt: (idx: number) => number;
  /** 0..1 expansion for zone `idx` */
  zoneRevealAt: (idx: number) => number;
  /** 0..1 reveal for faction `factionIdx` (supports sequential country spread) */
  factionRevealAt: (
    factionIdx: number,
    orderIndex?: number,
    orderTotal?: number,
    spread?: "simultaneous" | "sequential",
  ) => number;
  /** 0..1 reveal for verified sub-national region `idx` */
  regionRevealAt: (idx: number) => number;
  /** 0..1 reveal for custom territory polygon `idx` */
  territoryRevealAt: (idx: number) => number;
  /** 0..1 reveal for plain text label `idx` */
  labelRevealAt: (idx: number) => number;
};

/** Synchronizes country glow, factions, territories, pin pops, zone rings, and routes with camera landing or resolved `atWord` frames. */
export function evaluateGeoMapTimeline(
  progress: number,
  durationFrames: number,
  revealAt: number,
  hasFrom: boolean,
  staticMode: boolean,
  timing?: PlannedGeoMapTiming,
  followRoute = false,
): GeoMapTimeline {
  if (staticMode || durationFrames <= 1) {
    return {
      highlightReveal: 1,
      routeProgress: 1,
      routeLabelProgress: 1,
      zoneReveal: 1,
      pinStartFrame: () => 0,
      routeProgressAt: () => 1,
      routeLabelProgressAt: () => 1,
      zoneRevealAt: () => 1,
      factionRevealAt: () => 1,
      regionRevealAt: () => 1,
      territoryRevealAt: () => 1,
      labelRevealAt: () => 1,
    };
  }
  const p = clamp01(progress);
  const currentFrame = p * (durationFrames - 1);
  const defaultHighlightReveal = hasFrom
    ? easeOutCubic((p - 0.22) / 0.24)
    : easeOutCubic(p / 0.18);

  const routeStartPct = followRoute ? 0.06 : hasFrom ? 0.44 : 0.16;
  const routeSpanPct = followRoute ? 0.80 : hasFrom ? 0.34 : 0.46;
  const routeSpanFrames = Math.max(12, Math.round(durationFrames * routeSpanPct));
  const routeProgressAt = (idx: number): number => {
    const startFrame = timing?.routes[idx];
    if (startFrame !== undefined && startFrame !== null) {
      if (currentFrame <= startFrame) return 0;
      const endMargin = followRoute ? Math.round(durationFrames * 0.08) : 0;
      const avail = Math.max(12, durationFrames - 1 - endMargin - startFrame);
      const span = followRoute ? avail : Math.max(12, Math.min(routeSpanFrames, avail));
      return easeInOutCubic((currentFrame - startFrame) / span);
    }
    const staggeredStart = Math.min(0.75, routeStartPct + idx * 0.08);
    return p <= staggeredStart ? 0 : easeInOutCubic((p - staggeredStart) / routeSpanPct);
  };
  const routeLabelProgressAt = (idx: number): number => {
    const rp = routeProgressAt(idx);
    return rp < 0.42 ? 0 : easeOutCubic((rp - 0.42) / 0.25);
  };

  const zoneStartPct = hasFrom ? 0.36 : 0.14;
  const zoneSpanFrames = Math.max(10, Math.round(durationFrames * 0.22));
  const zoneRevealAt = (idx: number): number => {
    const startFrame = timing?.zones[idx];
    if (startFrame !== undefined && startFrame !== null) {
      if (currentFrame <= startFrame) return 0;
      return easeOutCubic((currentFrame - startFrame) / zoneSpanFrames);
    }
    return p <= zoneStartPct ? 0 : easeOutCubic((p - zoneStartPct) / 0.22);
  };

  const factionSpanFrames = Math.max(10, Math.round(durationFrames * 0.22));
  const factionRevealAt = (
    factionIdx: number,
    orderIndex = 0,
    orderTotal = 1,
    spread: "simultaneous" | "sequential" = "simultaneous",
  ): number => {
    const planned = timing?.factions[factionIdx];
    const baseStartFrame =
      planned !== undefined && planned !== null
        ? planned
        : Math.round((hasFrom ? 0.22 : 0) * (durationFrames - 1));
    if (spread === "sequential" && orderTotal > 1) {
      const avail = Math.max(12, Math.round((durationFrames - 1 - baseStartFrame) * 0.72));
      const step = Math.max(4, Math.min(12, Math.floor(avail / orderTotal)));
      const itemStart = baseStartFrame + orderIndex * step;
      if (currentFrame <= itemStart) return 0;
      return easeOutCubic((currentFrame - itemStart) / Math.max(8, Math.round(step * 1.4)));
    }
    if (planned !== undefined && planned !== null) {
      if (currentFrame <= planned) return 0;
      return easeOutCubic((currentFrame - planned) / factionSpanFrames);
    }
    return defaultHighlightReveal;
  };

  const regionRevealAt = (idx: number): number => {
    const planned = timing?.regions?.[idx];
    if (planned !== undefined && planned !== null) {
      if (currentFrame <= planned) return 0;
      return easeOutCubic((currentFrame - planned) / factionSpanFrames);
    }
    return defaultHighlightReveal;
  };

  const territoryRevealAt = (idx: number): number => {
    const planned = timing?.territories[idx];
    if (planned !== undefined && planned !== null) {
      if (currentFrame <= planned) return 0;
      return easeOutCubic((currentFrame - planned) / factionSpanFrames);
    }
    return defaultHighlightReveal;
  };

  // Labels name a place as it is spoken, so they fade in fast.
  const labelRevealAt = (idx: number): number => {
    const planned = timing?.labels?.[idx];
    if (planned !== undefined && planned !== null) {
      return currentFrame <= planned ? 0 : easeOutCubic((currentFrame - planned) / 6);
    }
    return defaultHighlightReveal;
  };

  const pinBase = hasFrom
    ? Math.max(revealAt + 4, Math.round(durationFrames * 0.38))
    : revealAt + 6;
  const maxPinStart = Math.max(pinBase, Math.round(durationFrames * 0.68));
  const pinStartFrame = (idx: number): number => {
    const planned = timing?.pins[idx];
    if (planned !== undefined && planned !== null) return planned;
    return Math.min(maxPinStart, pinBase + idx * 7);
  };

  return {
    highlightReveal: defaultHighlightReveal,
    routeProgress: routeProgressAt(0),
    routeLabelProgress: routeLabelProgressAt(0),
    zoneReveal: zoneRevealAt(0),
    pinStartFrame,
    routeProgressAt,
    routeLabelProgressAt,
    zoneRevealAt,
    factionRevealAt,
    regionRevealAt,
    territoryRevealAt,
    labelRevealAt,
  };
}

export type BuiltRoute = {
  /** Antimeridian-safe SVG path string (empty when route hasn't started drawing) */
  pathD: string;
  /** Current animated head coordinate `[x, y]` */
  head: [number, number] | null;
  /** Tangent angle in degrees for orienting the directional arrowhead */
  headAngleDeg: number;
  /** Midpoint coordinate `[x, y]` along the full route for placing `route.label` */
  midpoint: [number, number] | null;
};

/**
 * Builds an antimeridian- and globe-horizon-safe SVG path, smoothly interpolated head coordinate +
 * tangent angle, and midpoint from projected `([x, y] | null)[]` route points (`null` marks points
 * clipped behind a 3D globe so the SVG lifts the pen with `M` instead of drawing a chord).
 */
export function buildProjectedRoute(
  projectedPoints: ([number, number] | null)[],
  drawProgress: number,
  viewportWidth: number,
): BuiltRoute {
  if (projectedPoints.length < 2 || drawProgress <= 0) {
    return { pathD: "", head: null, headAngleDeg: 0, midpoint: null };
  }
  const t = clamp01(drawProgress);
  const maxIdx = projectedPoints.length - 1;
  const exactPos = t * maxIdx;
  const wholeIdx = Math.min(maxIdx - 1, Math.floor(exactPos));
  const frac = exactPos - wholeIdx;

  const visible: ([number, number] | null)[] = projectedPoints.slice(0, wholeIdx + 1);
  const a = projectedPoints[wholeIdx] ?? null;
  const b = projectedPoints[wholeIdx + 1] ?? null;
  const wrapThreshold = viewportWidth * 0.45;
  let head: [number, number] | null = null;
  if (a && b) {
    head =
      Math.abs(b[0] - a[0]) > wrapThreshold
        ? a
        : [a[0] + (b[0] - a[0]) * frac, a[1] + (b[1] - a[1]) * frac];
  } else if (a && frac < 0.5) {
    head = a;
  } else if (b && frac >= 0.5) {
    head = b;
  }
  if (frac > 1e-4 && head) visible.push(head);

  let pathD = "";
  let prevVis: [number, number] | null = null;
  let drawnSegments = 0;
  for (let i = 0; i < visible.length; i++) {
    const curr = visible[i] ?? null;
    if (!curr) {
      prevVis = null;
      continue;
    }
    if (!prevVis || Math.abs(curr[0] - prevVis[0]) > wrapThreshold || Math.abs(curr[1] - prevVis[1]) > wrapThreshold) {
      pathD += `${pathD ? " " : ""}M${curr[0].toFixed(1)},${curr[1].toFixed(1)}`;
    } else {
      pathD += ` L${curr[0].toFixed(1)},${curr[1].toFixed(1)}`;
      drawnSegments++;
    }
    prevVis = curr;
  }
  if (drawnSegments === 0 && !head) {
    return { pathD: "", head: null, headAngleDeg: 0, midpoint: null };
  }

  // Tangent angle at the head for rotating the directional chevron
  let dx = 0;
  let dy = 0;
  if (head && a && Math.hypot(head[0] - a[0], head[1] - a[1]) >= 0.5) {
    dx = head[0] - a[0];
    dy = head[1] - a[1];
  } else if (head) {
    for (let k = wholeIdx; k >= 0; k--) {
      const p = projectedPoints[k];
      if (p && Math.hypot(head[0] - p[0], head[1] - p[1]) >= 0.5) {
        dx = head[0] - p[0];
        dy = head[1] - p[1];
        break;
      }
    }
  }
  const headAngleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const midIdx = Math.floor(projectedPoints.length / 2);
  let midpoint: [number, number] | null = projectedPoints[midIdx] ?? null;
  if (!midpoint) {
    for (let d = 1; d < projectedPoints.length; d++) {
      const p1 = projectedPoints[midIdx + d];
      const p2 = projectedPoints[midIdx - d];
      if (p1) { midpoint = p1; break; }
      if (p2) { midpoint = p2; break; }
    }
  }

  return { pathD: drawnSegments > 0 ? pathD : "", head, headAngleDeg, midpoint };
}

export type PinLayoutInput = {
  px: number;
  py: number;
  label: string;
};

export type PinLayoutResult = {
  /** Horizontal offset relative to `px` so the label pill stays clamped inside the viewport */
  labelOffsetX: number;
  /** Vertical top-Y of the label pill relative to `py` */
  labelRectY: number;
  /** Vertical text baseline-Y relative to `py` */
  labelTextY: number;
  labelWidth: number;
  /** False when the pin's geographic coordinate is off-screen (never detach a label onto another country) */
  visible: boolean;
};

/**
 * Places pin label pills above or below each on-screen pin while clamping them inside horizontal margins,
 * keeping them clear of bottom captions, and resolving multi-pin (3+) overlaps cleanly.
 * Off-screen pins are marked `visible: false` so their labels never teleport onto unrelated countries.
 */
export function layoutPinLabels(
  pins: PinLayoutInput[],
  width: number,
  height: number,
): PinLayoutResult[] {
  const marginX = 24;
  const topSafe = 96;
  const bottomSafe = height > width ? height * 0.72 : height * 0.76;
  const pillH = 46;
  const gap = 10;
  const offscreenPadX = 32;
  const offscreenPadTop = 40;
  const offscreenPadBottom = 64;

  const placed: {
    cx: number;
    top: number;
    w: number;
    px: number;
    py: number;
    visible: boolean;
  }[] = pins.map(p => {
    const w = Math.max(120, p.label.length * 19 + 40);
    const visible =
      p.px >= -offscreenPadX &&
      p.px <= width + offscreenPadX &&
      p.py >= -offscreenPadTop &&
      p.py <= height + offscreenPadBottom;
    if (!visible) {
      return { cx: p.px, top: p.py - 122, w, px: p.px, py: p.py, visible: false };
    }
    const minCx = marginX + w / 2;
    const maxCx = Math.max(minCx, width - marginX - w / 2);
    const cx = Math.max(minCx, Math.min(maxCx, p.px));
    // Default above pin; if too close to top safe area, place below pin
    let top = p.py - 122;
    if (top < topSafe) top = p.py + 18;
    if (top + pillH > bottomSafe) top = Math.max(topSafe, bottomSafe - pillH);
    return { cx, top, w, px: p.px, py: p.py, visible: true };
  });

  // Resolve overlaps iteratively across visible pin pairs only (handles 3+ clustered pins)
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < placed.length; i++) {
      if (!placed[i]!.visible) continue;
      for (let j = i + 1; j < placed.length; j++) {
        if (!placed[j]!.visible) continue;
        const a = placed[i]!;
        const b = placed[j]!;
        const horizOverlap = Math.abs(a.cx - b.cx) < (a.w + b.w) / 2 + 12;
        const vertOverlap = Math.abs(a.top - b.top) < pillH + gap;
        if (horizOverlap && vertOverlap) {
          const lower = a.py >= b.py ? a : b;
          const upper = lower === a ? b : a;
          const belowCandidate = lower.py + 18;
          if (belowCandidate + pillH <= bottomSafe && Math.abs(belowCandidate - upper.top) >= pillH + gap) {
            lower.top = belowCandidate;
          } else {
            const shiftedDown = upper.top + pillH + gap;
            if (shiftedDown + pillH <= bottomSafe) {
              lower.top = shiftedDown;
            } else {
              upper.top = Math.max(topSafe, lower.top - pillH - gap);
            }
          }
        }
      }
    }
  }

  return placed.map(p => ({
    labelOffsetX: p.cx - p.px,
    labelRectY: p.top - p.py,
    labelTextY: p.top - p.py + 31,
    labelWidth: p.w,
    visible: p.visible,
  }));
}

export type ScreenBox = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

/** Returns true when two screen-space axis-aligned boxes overlap (expanded by `pad` px). */
export function boxesOverlap(a: ScreenBox, b: ScreenBox, pad = 0): boolean {
  return (
    a.minX < b.maxX + pad &&
    a.maxX + pad > b.minX &&
    a.minY < b.maxY + pad &&
    a.maxY + pad > b.minY
  );
}

/**
 * Returns screen-space obstacle boxes for every visible pin's teardrop body AND its label pill
 * so zone labels, route labels, country labels, and ocean labels never collide with pins.
 */
export function collectPinObstacleBoxes(
  pins: ReadonlyArray<{ px: number; py: number }>,
  layouts: ReadonlyArray<PinLayoutResult>,
): ScreenBox[] {
  const boxes: ScreenBox[] = [];
  for (let i = 0; i < pins.length; i++) {
    const p = pins[i];
    const l = layouts[i];
    if (!p || !l || !l.visible) continue;
    // Pin teardrop body (from tip at y=py up to crown at y=py-80, plus ground shadow)
    boxes.push({
      minX: p.px - 32,
      minY: p.py - 84,
      maxX: p.px + 32,
      maxY: p.py + 10,
    });
    // Pin label pill
    const pillCx = p.px + l.labelOffsetX;
    const pillTop = p.py + l.labelRectY;
    boxes.push({
      minX: pillCx - l.labelWidth / 2,
      minY: pillTop,
      maxX: pillCx + l.labelWidth / 2,
      maxY: pillTop + 46,
    });
  }
  return boxes;
}

/**
 * Places a centered label box (`boxW × boxH`) near `(anchorX, anchorY)` while staying inside the
 * viewport safe area and avoiding every box in `obstacles`. Returns `null` if no clean slot exists.
 */
export function placeNonOverlappingLabel(
  anchorX: number,
  anchorY: number,
  boxW: number,
  boxH: number,
  obstacles: ReadonlyArray<ScreenBox>,
  width: number,
  height: number,
  preferAbove = false,
): { cx: number; cy: number; box: ScreenBox } | null {
  const marginX = 24;
  const topSafe = 96;
  const bottomSafe = height > width ? height * 0.72 : height * 0.76;
  const minCx = marginX + boxW / 2;
  const maxCx = Math.max(minCx, width - marginX - boxW / 2);
  const minCy = topSafe + boxH / 2;
  const maxCy = Math.max(minCy, bottomSafe - boxH / 2);
  const clampX = (x: number) => Math.max(minCx, Math.min(maxCx, x));
  const clampY = (y: number) => Math.max(minCy, Math.min(maxCy, y));
  const pad = 8;

  const baseCx = clampX(anchorX);
  const candidates: Array<[number, number]> = preferAbove
    ? [
        [baseCx, clampY(anchorY - 32)],
        [baseCx, clampY(anchorY + 34)],
        [baseCx, clampY(anchorY + 64)],
        [baseCx, clampY(anchorY - 96)],
        [baseCx, clampY(anchorY - 148)],
      ]
    : [
        [baseCx, clampY(anchorY + 28)],
        [baseCx, clampY(anchorY + 56)],
        [baseCx, clampY(anchorY + 86)],
        [baseCx, clampY(anchorY - 40)],
        [baseCx, clampY(anchorY - 104)],
        [baseCx, clampY(anchorY - 154)],
      ];

  // Add obstacle-edge nudges for any obstacle currently near the anchor
  for (const obs of obstacles) {
    if (Math.abs((obs.minX + obs.maxX) / 2 - baseCx) < (obs.maxX - obs.minX) / 2 + boxW / 2 + 24) {
      candidates.push([baseCx, clampY(obs.maxY + pad + boxH / 2 + 2)]);
      candidates.push([baseCx, clampY(obs.minY - pad - boxH / 2 - 2)]);
    }
  }
  // Horizontal left/right fallbacks
  candidates.push([clampX(anchorX - boxW / 2 - 48), clampY(anchorY)]);
  candidates.push([clampX(anchorX + boxW / 2 + 48), clampY(anchorY)]);

  for (const [cx, cy] of candidates) {
    const box: ScreenBox = {
      minX: cx - boxW / 2,
      minY: cy - boxH / 2,
      maxX: cx + boxW / 2,
      maxY: cy + boxH / 2,
    };
    if (!obstacles.some(obs => boxesOverlap(box, obs, pad))) {
      return { cx, cy, box };
    }
  }
  return null;
}

/** Converts a radius in kilometers to angular degrees on Earth's surface (for `d3.geoCircle`). */
export function kmToGeoDegrees(radiusKm: number): number {
  return Math.max(0.05, Math.min(89, radiusKm / 111.32));
}

const normName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

const COUNTRY_ALIASES: Record<string, string[]> = {
  unitedstatesofamerica: ["usa", "us", "unitedstates", "america"],
  unitedkingdom: ["uk", "britain", "greatbritain", "england"],
  russia: ["russianfederation", "ussr", "sovietunion"],
  southkorea: ["republicofkorea", "rok", "koreasouth"],
  northkorea: ["dprk", "koreanorth"],
  czechia: ["czechrepublic"],
  unitedarabemirates: ["uae"],
  myanmar: ["burma"],
  demrepcongo: ["drc", "democraticrepublicofthecongo", "congodrc"],
  netherlands: ["holland", "thenetherlands"],
  ctedivoire: ["ivorycoast", "cotedivoire"],
  bosniaandherz: ["bosnia", "bosniaandherzegovina"],
  dominicanrep: ["dominicanrepublic"],
  centralafricanrep: ["car", "centralafricanrepublic"],
  eqguinea: ["equatorialguinea"],
  solomonis: ["solomonislands"],
};

/** Matches a Natural Earth country feature by name or numeric ISO id (with common aliases like USA/UK/UAE/Russia). */
export function isCountryHighlighted(
  featureName: string | undefined,
  featureId: string | number | undefined,
  highlights: string[] | undefined,
): boolean {
  if (!highlights?.length) return false;
  return matchCountryIndex(featureName, featureId, highlights) >= 0;
}

function matchCountryIndex(
  featureName: string | undefined,
  featureId: string | number | undefined,
  names: string[],
): number {
  const fName = normName(featureName ?? "");
  const fId = String(featureId ?? "").replace(/^0+/, "");
  const aliases = COUNTRY_ALIASES[fName];
  for (let i = 0; i < names.length; i++) {
    const nh = normName(names[i]!);
    if (!nh) continue;
    if (nh === fName || (fId && nh.replace(/^0+/, "") === fId)) return i;
    if (aliases?.includes(nh)) return i;
  }
  return -1;
}

export type ResolvedCountryHighlight = {
  color: string;
  strokeColor: string;
  glowColor: string;
  factionIndex: number | null;
  orderIndex: number;
  orderTotal: number;
  spread: "simultaneous" | "sequential";
};

/** Resolves a country's highlight styling from `spec.factions` (first match wins) or legacy `spec.highlightCountries`. */
export function resolveCountryHighlight(
  featureName: string | undefined,
  featureId: string | number | undefined,
  spec: Pick<GeoMapSpec, "factions" | "highlightCountries">,
  theme: Pick<GeoMapThemePalette, "highlight" | "highlightStroke" | "highlightGlow">,
): ResolvedCountryHighlight | null {
  if (spec.factions?.length) {
    for (let fi = 0; fi < spec.factions.length; fi++) {
      const f = spec.factions[fi]!;
      const idx = matchCountryIndex(featureName, featureId, f.countries);
      if (idx >= 0) {
        return {
          color: f.color,
          strokeColor: theme.highlightStroke,
          glowColor: f.color,
          factionIndex: fi,
          orderIndex: idx,
          orderTotal: f.countries.length,
          spread: f.spread ?? "simultaneous",
        };
      }
    }
  }
  if (isCountryHighlighted(featureName, featureId, spec.highlightCountries)) {
    return {
      color: theme.highlight,
      strokeColor: theme.highlightStroke,
      glowColor: theme.highlightGlow,
      factionIndex: null,
      orderIndex: 0,
      orderTotal: 1,
      spread: "simultaneous",
    };
  }
  return null;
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

/** Samples great-circle arcs across 2 or more `[lon, lat]` waypoints, deduplicating shared vertices. */
export function sampleMultiWaypointRoute(
  waypoints: readonly [number, number][],
  stepsPerSegment = 40,
): [number, number][] {
  if (waypoints.length < 2) return [];
  const pts: [number, number][] = [];
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i]!;
    const b = waypoints[i + 1]!;
    const seg = sampleGreatCircleRoute(a[0], a[1], b[0], b[1], stepsPerSegment);
    if (i === 0) pts.push(...seg);
    else pts.push(...seg.slice(1));
  }
  return pts;
}

/** The host_plus_map placeholder landmass only stands in when the scene has no real geoMap. */
export function showPlaceholderMap(scene: { geoMap?: unknown }): boolean {
  return !scene.geoMap;
}
