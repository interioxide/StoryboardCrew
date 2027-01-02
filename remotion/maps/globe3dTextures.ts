/**
 * Texture bakes for the globe3d renderer, computed once per render tab and cached.
 *
 * Everything here is plain typed-array work (scanline polygon fill, anti-aliased lines, a chamfer distance
 * transform, seeded noise), so it is deterministic, needs no canvas, and runs in Node tests. Textures are
 * equirectangular over a `GeoBounds` box with row 0 at the south edge (three DataTexture, flipY false).
 *
 * Surface texture (RGBA): R land coverage, G sea distance to the coast, B land distance to the coast
 * (both in units of `DIST_KM_PER_UNIT` km), A border ink.
 * Paper texture (RGBA): R paper grain (128 = flat), G side-lit relief shade (128 = flat), B relief height, A 255.
 *
 * Relief, depth bands and paper adapt techniques from doorlessai/explainer-video (MIT; see assets/LICENSES.csv).
 */
import { geoCircle } from "d3-geo";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { geoRegionAreaHint, resolveGeoRegionPolygons } from "../lib/geoRegions.ts";
import land50 from "world-atlas/land-50m.json" with { type: "json" };
import land10 from "world-atlas/land-10m.json" with { type: "json" };
import countries50 from "world-atlas/countries-50m.json" with { type: "json" };
import countries10 from "world-atlas/countries-10m.json" with { type: "json" };
import type { GeoMapSpec } from "../../src/script/scriptJson.js";
import { resolveCountryHighlight, type GeoMapThemePalette, type MapViewport } from "../lib/geoMap.ts";
import {
  baseTextureWidth,
  fbm2,
  hash2,
  needsRegionalPatch,
  regionalBounds,
  regionalPatchSize,
  type GeoBounds,
} from "../lib/globe3d.ts";

/** Kilometres per stored distance unit (0..255 covers 0..1020 km). */
export const DIST_KM_PER_UNIT = 4;
/** Extra margin around a regional patch, in degrees, so coast distances near its edge stay right. */
export const PATCH_MARGIN_DEG = 2;
/** At most this many overlay mask channels (4 packed RGBA textures). */
export const MAX_OVERLAY_LAYERS = 16;

const KM_PER_DEG = 111.2;
const DEG = Math.PI / 180;

export const WORLD_BOUNDS: GeoBounds = { west: -180, south: -90, east: 180, north: 90 };

type Ring = [number, number][];
type Polygon = Ring[];

export type GlobeSurfaceBake = {
  width: number;
  height: number;
  bounds: GeoBounds;
  /** True for the whole-world texture (x wraps). */
  wraps: boolean;
  surface: Uint8Array;
  paper: Uint8Array;
};

// ---------- geometry helpers ----------

type TopoJson = Topology<{ countries: GeometryCollection; land: GeometryCollection }>;

function geometryPolygons(g: GeoJSON.Geometry | null | undefined): Polygon[] {
  if (!g) return [];
  if (g.type === "Polygon") return [g.coordinates as Polygon];
  if (g.type === "MultiPolygon") return g.coordinates as Polygon[];
  if (g.type === "GeometryCollection") return g.geometries.flatMap(geometryPolygons);
  return [];
}

function landPolygons(source: "50m" | "10m"): Polygon[] {
  const topo = (source === "10m" ? land10 : land50) as unknown as TopoJson;
  const f = feature(topo, topo.objects.land) as unknown as GeoJSON.Feature | GeoJSON.FeatureCollection;
  return f.type === "FeatureCollection" ? f.features.flatMap(x => geometryPolygons(x.geometry)) : geometryPolygons(f.geometry);
}

type CountryFeature = GeoJSON.Feature<GeoJSON.Geometry, { name?: string }>;
const countryCache = new Map<string, CountryFeature[]>();
export function worldCountries(source: "50m" | "10m"): CountryFeature[] {
  const hit = countryCache.get(source);
  if (hit) return hit;
  const topo = (source === "10m" ? countries10 : countries50) as unknown as TopoJson;
  const fc = feature(topo, topo.objects.countries) as unknown as GeoJSON.FeatureCollection<GeoJSON.Geometry, { name?: string }>;
  countryCache.set(source, fc.features);
  return fc.features;
}

function borderLines(source: "50m" | "10m"): [number, number][][] {
  const topo = (source === "10m" ? countries10 : countries50) as unknown as TopoJson;
  const m = mesh(topo, topo.objects.countries, (a, b) => a !== b) as unknown as GeoJSON.MultiLineString;
  return m.coordinates as [number, number][][];
}

/**
 * Makes a ring's longitudes continuous. A ring that winds once around the globe (it holds a pole, like
 * Antarctica) is closed along that pole, so a flat even-odd fill covers the right side.
 */
export function unwrapRing(ring: Ring): Ring {
  if (ring.length === 0) return ring;
  const out: Ring = [[ring[0]![0], ring[0]![1]]];
  let off = 0;
  for (let i = 1; i < ring.length; i++) {
    const d = ring[i]![0] - ring[i - 1]![0];
    if (d > 180) off -= 360;
    else if (d < -180) off += 360;
    out.push([ring[i]![0] + off, ring[i]![1]]);
  }
  const span = out[out.length - 1]![0] - out[0]![0];
  if (Math.abs(span) > 300) {
    const meanLat = out.reduce((a, p) => a + p[1], 0) / out.length;
    const pole = meanLat < 0 ? -90 : 90;
    const last = out[out.length - 1]!;
    out.push([last[0], pole], [out[0]![0], pole]);
  }
  return out;
}

// ---------- rasterizers ----------

type Frame = { width: number; height: number; bounds: GeoBounds };
const toPx = (f: Frame, lon: number, lat: number): [number, number] => [
  ((lon - f.bounds.west) / (f.bounds.east - f.bounds.west)) * f.width,
  ((lat - f.bounds.south) / (f.bounds.north - f.bounds.south)) * f.height,
];

const SUB = 4;

/**
 * Fills polygons (even-odd within each polygon) into `dest` as anti-aliased 0..255 coverage, combining
 * polygons by max. Each polygon is drawn at longitude offsets -360/0/+360 so wrapped shapes land in frame.
 */
export function fillPolygons(dest: Uint8Array, frame: Frame, polygons: readonly Polygon[], channel = 0, stride = 1): void {
  const { width: W, height: H } = frame;
  const row = new Float32Array(W);
  for (const poly of polygons) {
    const rings = poly.map(unwrapRing);
    for (const offset of [-360, 0, 360]) {
      // edges in pixel space
      const edges: { y0: number; y1: number; x0: number; dxdy: number }[] = [];
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const ring of rings) {
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i]!, b = ring[(i + 1) % ring.length]!;
          const [ax, ay] = toPx(frame, a[0] + offset, a[1]);
          const [bx, by] = toPx(frame, b[0] + offset, b[1]);
          minX = Math.min(minX, ax); maxX = Math.max(maxX, ax);
          minY = Math.min(minY, ay); maxY = Math.max(maxY, ay);
          if (ay === by) continue;
          const [x0, y0, x1, y1] = ay < by ? [ax, ay, bx, by] : [bx, by, ax, ay];
          edges.push({ y0, y1, x0, dxdy: (x1 - x0) / (y1 - y0) });
        }
      }
      if (maxX < 0 || minX > W || maxY < 0 || minY > H || edges.length === 0) continue;
      edges.sort((p, q) => p.y0 - q.y0);
      const rowStart = Math.max(0, Math.floor(minY)), rowEnd = Math.min(H - 1, Math.ceil(maxY));
      const colStart = Math.max(0, Math.floor(minX)), colEnd = Math.min(W - 1, Math.ceil(maxX));
      let next = 0;
      let active: typeof edges = [];
      const xs: number[] = [];
      for (let y = rowStart; y <= rowEnd; y++) {
        let touched = false;
        for (let s = 0; s < SUB; s++) {
          const sy = y + (s + 0.5) / SUB;
          while (next < edges.length && edges[next]!.y0 <= sy) active.push(edges[next++]!);
          active = active.filter(e => e.y1 > sy);
          xs.length = 0;
          for (const e of active) if (e.y0 <= sy) xs.push(e.x0 + (sy - e.y0) * e.dxdy);
          if (xs.length < 2) continue;
          xs.sort((p, q) => p - q);
          for (let k = 0; k + 1 < xs.length; k += 2) {
            const xa = Math.max(0, xs[k]!), xb = Math.min(W, xs[k + 1]!);
            if (xb <= xa) continue;
            touched = true;
            const ia = Math.floor(xa), ib = Math.min(W - 1, Math.floor(xb));
            if (ia === ib) { row[ia]! += (xb - xa) / SUB; continue; }
            row[ia]! += (ia + 1 - xa) / SUB;
            for (let x = ia + 1; x < ib; x++) row[x]! += 1 / SUB;
            if (ib < W) row[ib]! += (xb - ib) / SUB;
          }
        }
        if (!touched) continue;
        const base = y * W;
        for (let x = colStart; x <= colEnd; x++) {
          const v = row[x]!;
          if (v > 0) {
            const idx = (base + x) * stride + channel;
            const c = Math.round(Math.min(1, v) * 255);
            if (c > dest[idx]!) dest[idx] = c;
            row[x] = 0;
          }
        }
      }
    }
  }
}

/** Draws anti-aliased polylines (`widthPx` wide) into one channel, combining by max. Jumps over 180° of longitude are skipped. */
export function strokeLines(dest: Uint8Array, frame: Frame, lines: readonly [number, number][][], widthPx: number, channel = 0, stride = 1): void {
  const { width: W, height: H } = frame;
  const r = widthPx / 2;
  for (const line of lines) {
    for (let i = 0; i + 1 < line.length; i++) {
      const a = line[i]!, b = line[i + 1]!;
      if (Math.abs(b[0] - a[0]) > 180) continue;
      for (const offset of [-360, 0, 360]) {
        const [ax, ay] = toPx(frame, a[0] + offset, a[1]);
        const [bx, by] = toPx(frame, b[0] + offset, b[1]);
        const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - r - 1)), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx) + r + 1));
        const y0 = Math.max(0, Math.floor(Math.min(ay, by) - r - 1)), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by) + r + 1));
        if (x0 > x1 || y0 > y1) continue;
        const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy || 1e-9;
        for (let y = y0; y <= y1; y++) {
          for (let x = x0; x <= x1; x++) {
            const px = x + 0.5, py = y + 0.5;
            const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
            const d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
            const cov = Math.max(0, Math.min(1, r + 0.5 - d));
            if (cov <= 0) continue;
            const idx = (y * W + x) * stride + channel;
            const c = Math.round(cov * 255);
            if (c > dest[idx]!) dest[idx] = c;
          }
        }
      }
    }
  }
}

/**
 * Two-pass chamfer distance (km) from every pixel to the nearest `seed` pixel, with east-west steps shrunk by
 * cos(latitude). `wrap` joins the left and right edges (the whole-world texture).
 */
export function chamferDistanceKm(seed: Uint8Array, frame: Frame, wrap: boolean): Float32Array {
  const { width: W, height: H, bounds } = frame;
  const INF = 1e9;
  const d = new Float32Array(W * H);
  for (let i = 0; i < d.length; i++) d[i] = seed[i] ? 0 : INF;
  const kmY = ((bounds.north - bounds.south) / H) * KM_PER_DEG;
  const kmXRow = new Float32Array(H);
  for (let y = 0; y < H; y++) {
    const lat = bounds.south + ((y + 0.5) / H) * (bounds.north - bounds.south);
    kmXRow[y] = ((bounds.east - bounds.west) / W) * KM_PER_DEG * Math.max(0.01, Math.cos(lat * DEG));
  }
  const at = (x: number, y: number) => {
    if (y < 0 || y >= H) return INF;
    if (x < 0 || x >= W) { if (!wrap) return INF; x = (x + W) % W; }
    return d[y * W + x]!;
  };
  const passes = wrap ? 2 : 1;
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < H; y++) {
      const kx = kmXRow[y]!, kd = Math.hypot(kx, kmY);
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        let v = d[i]!;
        v = Math.min(v, at(x - 1, y) + kx, at(x, y - 1) + kmY, at(x - 1, y - 1) + kd, at(x + 1, y - 1) + kd);
        d[i] = v;
      }
    }
    for (let y = H - 1; y >= 0; y--) {
      const kx = kmXRow[y]!, kd = Math.hypot(kx, kmY);
      for (let x = W - 1; x >= 0; x--) {
        const i = y * W + x;
        let v = d[i]!;
        v = Math.min(v, at(x + 1, y) + kx, at(x, y + 1) + kmY, at(x + 1, y + 1) + kd, at(x - 1, y + 1) + kd);
        d[i] = v;
      }
    }
  }
  return d;
}

// ---------- surface + paper bake ----------

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** Bakes the surface and paper textures for a box from the given Natural Earth detail. Pure and deterministic. */
export function bakeGlobeSurface(opts: { width: number; height: number; bounds: GeoBounds; source: "50m" | "10m"; wraps: boolean }): GlobeSurfaceBake {
  const { width: W, height: H, bounds, source, wraps } = opts;
  const frame: Frame = { width: W, height: H, bounds };
  const N = W * H;
  const landCov = new Uint8Array(N);
  fillPolygons(landCov, frame, landPolygons(source));
  const borders = new Uint8Array(N);
  const texPerDeg = W / (bounds.east - bounds.west);
  strokeLines(borders, frame, borderLines(source), Math.max(1, Math.min(2.2, texPerDeg / 9)));

  const landSeed = new Uint8Array(N), seaSeed = new Uint8Array(N);
  for (let i = 0; i < N; i++) { landSeed[i] = landCov[i]! >= 128 ? 1 : 0; seaSeed[i] = landSeed[i] ? 0 : 1; }
  const seaKm = chamferDistanceKm(landSeed, frame, wraps);
  const landKm = chamferDistanceKm(seaSeed, frame, wraps);

  const surface = new Uint8Array(N * 4);
  for (let i = 0; i < N; i++) {
    surface[i * 4] = landCov[i]!;
    surface[i * 4 + 1] = Math.min(255, Math.round(seaKm[i]! / DIST_KM_PER_UNIT));
    surface[i * 4 + 2] = Math.min(255, Math.round(landKm[i]! / DIST_KM_PER_UNIT));
    surface[i * 4 + 3] = borders[i]!;
  }

  // Relief height in degree space (so the base and patch bakes agree), with more octaves where texels allow.
  const octaves = Math.max(3, Math.min(8, Math.round(Math.log2(Math.max(1, texPerDeg * 4)) + 1)));
  const height = new Float32Array(N);
  const lonPeriod = 360 / 4;
  for (let y = 0; y < H; y++) {
    const lat = bounds.south + ((y + 0.5) / H) * (bounds.north - bounds.south);
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const cov = landCov[i]! / 255;
      if (cov <= 0) continue;
      const lon = bounds.west + ((x + 0.5) / W) * (bounds.east - bounds.west);
      const n = fbm2((lon + 180) / 4, (lat + 90) / 4, octaves, 7, lonPeriod);
      const inland = 0.22 + 0.78 * smooth(0, 650, landKm[i]!);
      height[i] = cov * inland * (0.35 + 0.65 * n);
    }
  }

  const paper = new Uint8Array(N * 4);
  // Light from the west-north-west, low in the sky: side-lit relief.
  const az = 292 * DEG, alt = 38 * DEG;
  const lx = Math.sin(az) * Math.cos(alt), ly = Math.cos(az) * Math.cos(alt), lz = Math.sin(alt);
  const Z = 3.2; // relief exaggeration per degree
  const degX = (bounds.east - bounds.west) / W, degY = (bounds.north - bounds.south) / H;
  for (let y = 0; y < H; y++) {
    const lat = bounds.south + ((y + 0.5) / H) * (bounds.north - bounds.south);
    const cosLat = Math.max(0.05, Math.cos(lat * DEG));
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const xl = x > 0 ? i - 1 : wraps ? i + W - 1 : i, xr = x < W - 1 ? i + 1 : wraps ? i - W + 1 : i;
      const yd = y > 0 ? i - W : i, yu = y < H - 1 ? i + W : i;
      const dhdx = (height[xr]! - height[xl]!) / (2 * degX * cosLat);
      const dhdy = (height[yu]! - height[yd]!) / (2 * degY);
      const nx = -dhdx * Z, ny = -dhdy * Z, nz = 1;
      const len = Math.hypot(nx, ny, nz);
      const lambert = (nx * lx + ny * ly + nz * lz) / len;
      const flat = lz;
      const shade = 0.5 + (lambert - flat) * 0.9;
      // Paper grain: long horizontal fibres plus fine speckle, in texel space.
      const fibre = fbm2(x / 23, y / 3.1, 3, 11) - 0.5;
      const speck = hash2(x, y, 3) - 0.5;
      const grain = 0.5 + fibre * 0.55 + speck * 0.22;
      paper[i * 4] = Math.max(0, Math.min(255, Math.round(grain * 255)));
      paper[i * 4 + 1] = landCov[i]! > 0 ? Math.max(0, Math.min(255, Math.round(shade * 255))) : 128;
      paper[i * 4 + 2] = Math.round(Math.max(0, Math.min(1, height[i]!)) * 255);
      paper[i * 4 + 3] = 255;
    }
  }
  return { width: W, height: H, bounds, wraps, surface, paper };
}

const surfaceCache = new Map<string, GlobeSurfaceBake>();
const boundsKey = (b: GeoBounds) => [b.west, b.south, b.east, b.north].map(v => v.toFixed(3)).join(",");

/** The whole-world bake for a detail level (cached per render tab). */
export function getGlobeBaseBake(detail: GeoMapSpec["detail"], widthOverride?: number): GlobeSurfaceBake {
  const width = widthOverride ?? baseTextureWidth(detail);
  const key = `base|${width}`;
  const hit = surfaceCache.get(key);
  if (hit) return hit;
  const bake = bakeGlobeSurface({ width, height: width / 2, bounds: WORLD_BOUNDS, source: "50m", wraps: true });
  surfaceCache.set(key, bake);
  return bake;
}

/** The regional patch frame for a spec: `regionalBounds` plus `PATCH_MARGIN_DEG`, sized for the peak zoom. */
export function regionalPatchFrame(spec: GeoMapSpec, viewport: MapViewport): { width: number; height: number; bounds: GeoBounds } | null {
  if (!needsRegionalPatch(spec, viewport)) return null;
  const inner = regionalBounds(spec, viewport);
  const bounds: GeoBounds = {
    west: inner.west - PATCH_MARGIN_DEG,
    east: inner.east + PATCH_MARGIN_DEG,
    south: Math.max(-89.5, inner.south - PATCH_MARGIN_DEG),
    north: Math.min(89.5, inner.north + PATCH_MARGIN_DEG),
  };
  const { width, height } = regionalPatchSize(bounds, spec, viewport);
  return { width, height, bounds };
}

/** The 10m regional detail bake for a close-up scene, or null when the base texture is sharp enough (cached). */
export function getGlobePatchBake(spec: GeoMapSpec, viewport: MapViewport): GlobeSurfaceBake | null {
  const frame = regionalPatchFrame(spec, viewport);
  if (!frame) return null;
  const key = `patch|${boundsKey(frame.bounds)}|${frame.width}x${frame.height}`;
  const hit = surfaceCache.get(key);
  if (hit) return hit;
  const bake = bakeGlobeSurface({ ...frame, source: "10m", wraps: false });
  surfaceCache.set(key, bake);
  return bake;
}

// ---------- overlay masks ----------

export type OverlayReveal =
  | { kind: "highlight" }
  | { kind: "faction"; faction: number; order: number; total: number; spread: "simultaneous" | "sequential" }
  | { kind: "region"; index: number }
  | { kind: "territory"; index: number }
  | { kind: "zone"; index: number };

export type OverlayLayer = {
  /** Mask channel 0..15: texture `channel >> 2`, component `channel & 3`. */
  channel: number;
  color: string;
  /** Border ink colour drawn along the mask edge. */
  strokeColor: string;
  reveal: OverlayReveal;
  /** When true, clips the overlay fill strictly to real land coastlines (zero ocean bleed). */
  clipLand?: boolean;
  /** Alpha multiplier for the border stroke (0 = borderless). */
  strokeAlpha?: number;
};

type LayerDraft = { color: string; strokeColor: string; reveal: OverlayReveal; polygons: Polygon[]; clipLand?: boolean; strokeAlpha?: number };

/** A geodesic circle of `radiusKm` around (lon, lat), as a ring. */
export function zoneRing(lon: number, lat: number, radiusKm: number): Ring {
  const g = geoCircle().center([lon, lat]).radius(radiusKm / KM_PER_DEG).precision(2)();
  return g.coordinates[0] as Ring;
}

/**
 * Lists the overlay layers for a spec, in draw order. Sequential factions get one layer per country so each
 * can reveal on its own beat; if that would pass `MAX_OVERLAY_LAYERS`, they collapse to one layer per faction,
 * then layers with the same colour are merged (taking the first one's timing).
 */
export function planOverlayLayers(spec: GeoMapSpec, theme: GeoMapThemePalette, source: "50m" | "10m"): LayerDraft[] {
  const countries = worldCountries(source);
  const build = (sequentialSplit: boolean): LayerDraft[] => {
    const layers: LayerDraft[] = [];
    const highlight: LayerDraft = { color: theme.highlight, strokeColor: theme.highlightStroke, reveal: { kind: "highlight" }, polygons: [] };
    const factionLayers = new Map<string, LayerDraft>();
    for (const f of countries) {
      const hl = resolveCountryHighlight(f.properties?.name, f.id, spec, theme);
      if (!hl) continue;
      const polys = geometryPolygons(f.geometry);
      if (hl.factionIndex === null) { highlight.polygons.push(...polys); continue; }
      const split = sequentialSplit && hl.spread === "sequential";
      const key = split ? `${hl.factionIndex}:${hl.orderIndex}` : `${hl.factionIndex}`;
      let layer = factionLayers.get(key);
      if (!layer) {
        layer = {
          color: hl.color,
          strokeColor: hl.strokeColor,
          reveal: { kind: "faction", faction: hl.factionIndex, order: split ? hl.orderIndex : 0, total: split ? hl.orderTotal : 1, spread: split ? "sequential" : "simultaneous" },
          polygons: [],
        };
        factionLayers.set(key, layer);
      }
      layer.polygons.push(...polys);
    }
    if (highlight.polygons.length) layers.push(highlight);
    const ordered = [...factionLayers.values()].sort((a, b) => {
      const ra = a.reveal as Extract<OverlayReveal, { kind: "faction" }>, rb = b.reveal as Extract<OverlayReveal, { kind: "faction" }>;
      return ra.faction - rb.faction || ra.order - rb.order;
    });
    layers.push(...ordered);
    const regionDrafts = (spec.regions ?? [])
      .map((r, index) => {
        const polygons = resolveGeoRegionPolygons(r.country, r.name);
        if (!polygons || polygons.length === 0) return null;
        const borderless = !r.borderColor;
        return {
          area: geoRegionAreaHint(polygons),
          draft: {
            color: r.color,
            strokeColor: r.borderColor ?? r.color,
            reveal: { kind: "region", index } as OverlayReveal,
            polygons,
            clipLand: false,
            strokeAlpha: borderless ? 0 : 0.95,
          },
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.area - a.area);
    for (const rd of regionDrafts) layers.push(rd.draft);
    (spec.territories ?? []).forEach((t, index) => {
      const borderless = !t.borderColor;
      layers.push({
        color: t.color,
        strokeColor: t.borderColor ?? t.color,
        reveal: { kind: "territory", index },
        polygons: [[t.points.map(p => [p[0], p[1]] as [number, number])]],
        clipLand: borderless,
        strokeAlpha: borderless ? 0 : 0.95,
      });
    });
    (spec.zones ?? []).forEach((z, index) => {
      const color = z.color ?? theme.zoneDefault;
      layers.push({ color, strokeColor: color, reveal: { kind: "zone", index }, polygons: [[zoneRing(z.lon, z.lat, z.radiusKm)]] });
    });
    return layers;
  };
  let layers = build(true);
  if (layers.length > MAX_OVERLAY_LAYERS) layers = build(false);
  if (layers.length > MAX_OVERLAY_LAYERS) {
    const merged: LayerDraft[] = [];
    for (const l of layers) {
      const same = merged.find(m => m.color.toLowerCase() === l.color.toLowerCase());
      if (same) same.polygons.push(...l.polygons);
      else merged.push({ ...l, polygons: [...l.polygons] });
    }
    layers = merged;
  }
  if (layers.length > MAX_OVERLAY_LAYERS) {
    const keep = layers.slice(0, MAX_OVERLAY_LAYERS - 1);
    const rest = layers.slice(MAX_OVERLAY_LAYERS - 1);
    keep.push({ ...rest[0]!, polygons: rest.flatMap(l => l.polygons) });
    layers = keep;
  }
  return layers;
}

export type OverlayMaskBake = { width: number; height: number; bounds: GeoBounds; layers: OverlayLayer[]; textures: Uint8Array[] };

/** Bakes the overlay layers into packed RGBA mask textures (4 layers per texture) over a frame. */
export function bakeOverlayMasks(spec: GeoMapSpec, theme: GeoMapThemePalette, frame: { width: number; height: number; bounds: GeoBounds }, source: "50m" | "10m"): OverlayMaskBake {
  const drafts = planOverlayLayers(spec, theme, source);
  const textures: Uint8Array[] = [];
  const layers: OverlayLayer[] = [];
  drafts.forEach((d, channel) => {
    const t = channel >> 2;
    if (!textures[t]) textures[t] = new Uint8Array(frame.width * frame.height * 4);
    fillPolygons(textures[t]!, frame, d.polygons, channel & 3, 4);
    layers.push({
      channel,
      color: d.color,
      strokeColor: d.strokeColor,
      reveal: d.reveal,
      ...(d.clipLand ? { clipLand: true } : {}),
      ...(d.strokeAlpha !== undefined ? { strokeAlpha: d.strokeAlpha } : {}),
    });
  });
  return { ...frame, layers, textures };
}

const maskCache = new Map<string, OverlayMaskBake>();

/** Cached overlay masks for the whole world (2048 wide) and, when the scene has a regional patch, over the patch too. */
export function getOverlayMasks(spec: GeoMapSpec, theme: GeoMapThemePalette, viewport: MapViewport): { world: OverlayMaskBake; patch: OverlayMaskBake | null } {
  const sig = JSON.stringify([spec.highlightCountries, spec.factions, spec.regions, spec.territories, spec.zones, theme.highlight, theme.highlightStroke, theme.zoneDefault]);
  const worldKey = `world|${sig}`;
  let world = maskCache.get(worldKey);
  if (!world) {
    world = bakeOverlayMasks(spec, theme, { width: 2048, height: 1024, bounds: WORLD_BOUNDS }, "50m");
    maskCache.set(worldKey, world);
  }
  const pf = regionalPatchFrame(spec, viewport);
  if (!pf) return { world, patch: null };
  const patchKey = `patch|${sig}|${boundsKey(pf.bounds)}|${pf.width}x${pf.height}`;
  let patch = maskCache.get(patchKey);
  if (!patch) {
    patch = bakeOverlayMasks(spec, theme, pf, "10m");
    maskCache.set(patchKey, patch);
  }
  return { world, patch };
}

/** FNV-1a hash of a byte array (for determinism tests). */
export function hashBytes(data: Uint8Array): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < data.length; i++) { h ^= data[i]!; h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, "0");
}
