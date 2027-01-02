/**
 * Pure math for the `geoMap.renderer: "globe3d"` WebGL globe: lon/lat to 3D points, the camera pose for a
 * map camera state, screen projection that matches three's PerspectiveCamera exactly, the zoom-adaptive
 * graticule step, seeded noise, and the regional detail patch bounds.
 *
 * The look (paper relief, depth-banded seas, fwidth graticule, log-distance dive) adapts techniques from
 * doorlessai/explainer-video `styles/geopolitics-chokepoint` (MIT; see assets/LICENSES.csv). No code or path
 * data is copied from it. No React, DOM or three imports here: this file is unit-tested in Node.
 */
import type { GeoMapSpec } from "../../src/script/scriptJson.js";
import type { MapCameraState, MapViewport } from "./geoMap.ts";

export type Vec3 = [number, number, number];

const DEG = Math.PI / 180;

/** Globe radius in world units (the sphere mesh is built at this size). */
export const GLOBE_RADIUS = 1;

/**
 * Unit-sphere point for lon/lat (degrees), lifted `h` radii above the surface. Matches three's
 * SphereGeometry layout for an equirectangular texture: lon 0 → +x, lon 90 → -z, north pole → +y.
 */
export function geoToVec3(lon: number, lat: number, h = 0): Vec3 {
  const r = GLOBE_RADIUS * (1 + h);
  const cl = Math.cos(lat * DEG);
  return [r * cl * Math.cos(lon * DEG), r * Math.sin(lat * DEG), -r * cl * Math.sin(lon * DEG)];
}

/** Inverse of `geoToVec3` for any non-zero point: `[lon, lat]` in degrees. */
export function vec3ToGeo(p: readonly number[]): [number, number] {
  const len = Math.hypot(p[0]!, p[1]!, p[2]!) || 1;
  return [Math.atan2(-p[2]!, p[0]!) / DEG, Math.asin(Math.max(-1, Math.min(1, p[1]! / len))) / DEG];
}

const sub = (a: readonly number[], b: readonly number[]): Vec3 => [a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!];
const add = (a: readonly number[], b: readonly number[]): Vec3 => [a[0]! + b[0]!, a[1]! + b[1]!, a[2]! + b[2]!];
const mul = (a: readonly number[], k: number): Vec3 => [a[0]! * k, a[1]! * k, a[2]! * k];
const dot = (a: readonly number[], b: readonly number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
const cross = (a: readonly number[], b: readonly number[]): Vec3 => [
  a[1]! * b[2]! - a[2]! * b[1]!,
  a[2]! * b[0]! - a[0]! * b[2]!,
  a[0]! * b[1]! - a[1]! * b[0]!,
];
const norm = (a: readonly number[]): Vec3 => mul(a, 1 / (Math.hypot(a[0]!, a[1]!, a[2]!) || 1));

/** On-screen pixels per radian of arc at the target, matching the SVG globe's radius rule (uncapped, so dives keep zooming). */
export function globePixelsPerRadian(zoom: number, viewport: MapViewport): number {
  return Math.min(viewport.width, viewport.height) * 0.36 * Math.max(0.6, zoom * 0.78);
}

/** Where the map's focal point sits on screen (y px): a little above centre, so the captions below stay clear. Same rule as the SVG map. */
export function globeFocalY(viewport: MapViewport): number {
  return viewport.width > viewport.height ? viewport.height * 0.48 : viewport.height * 0.44;
}

export type GlobePose = {
  position: Vec3;
  target: Vec3;
  up: Vec3;
  /** Vertical field of view, degrees (three's `fov`). */
  fov: number;
  aspect: number;
  near: number;
  far: number;
  /** three `setViewOffset(fullWidth, fullHeight, 0, viewOffsetY, width, height)`: shifts the target to `globeFocalY`. */
  viewOffsetY: number;
  /** Camera distance to the surface target, in globe radii. */
  altitude: number;
  /** On-screen pixels per degree of arc at the target. */
  pxPerDeg: number;
};

/**
 * Camera pose for a map camera state. The camera sits `altitude` above (lon, lat), where altitude is chosen so
 * the arc at the target has the same on-screen scale as the SVG globe at that zoom. As zoom is eased on a log
 * scale by `interpolateMapCamera`, altitude falls exponentially and the dive speed reads as steady.
 * `pitch` tilts the camera back about the target (looking toward the top of the screen); `bearing` turns the
 * map clockwise on screen, like the SVG map's rotateZ. Portrait frames get a wider FOV and, since their
 * height is larger, more distance.
 */
export function globeCameraPose(state: MapCameraState, viewport: MapViewport): GlobePose {
  const { width, height } = viewport;
  const portrait = height > width;
  const fov = portrait ? 30 : 24;
  const s = globePixelsPerRadian(state.zoom, viewport);
  const altitude = Math.max(0.004, height / 2 / (Math.tan((fov * DEG) / 2) * s));
  const target = geoToVec3(state.lon, state.lat);
  const n = norm(target);
  // Local north / east at the target.
  const lonR = state.lon * DEG, latR = state.lat * DEG;
  const northT: Vec3 = [-Math.sin(latR) * Math.cos(lonR), Math.cos(latR), Math.sin(latR) * Math.sin(lonR)];
  const eastT: Vec3 = [-Math.sin(lonR), 0, -Math.cos(lonR)];
  const b = (state.bearing ?? 0) * DEG;
  const p = (state.pitch ?? 0) * DEG;
  const screenUp = add(mul(northT, Math.cos(b)), mul(eastT, -Math.sin(b)));
  const back = add(mul(n, Math.cos(p)), mul(screenUp, -Math.sin(p)));
  const position = add(target, mul(back, altitude));
  const up = norm(add(mul(n, Math.sin(p)), mul(screenUp, Math.cos(p))));
  const dist = Math.hypot(...position);
  return {
    position,
    target,
    up,
    fov,
    aspect: width / height,
    near: Math.max(0.0005, altitude * 0.25),
    far: dist + GLOBE_RADIUS * 2,
    viewOffsetY: height / 2 - globeFocalY(viewport),
    altitude,
    pxPerDeg: s * DEG,
  };
}

const VIEWPORT_EDGE_RAYS: readonly [number, number][] = [
  [-1, -1], [1, -1], [-1, 1], [1, 1],
  [0, 1], [0, -1], [-1, 0], [1, 0],
];

/**
 * True when every edge/corner of the viewport intersects the globe surface, so no empty space or full-globe
 * rim appears around the map.
 */
export function globeFillsViewport(pose: GlobePose, viewport: MapViewport): boolean {
  const z = norm(sub(pose.position, pose.target));
  const x = norm(cross(pose.up, z));
  const y = cross(z, x);
  const tanHalfFov = Math.tan((pose.fov * DEG) / 2);
  const topOffset = pose.viewOffsetY / Math.max(1, viewport.height);
  const c = dot(pose.position, pose.position) - GLOBE_RADIUS * GLOBE_RADIUS;
  for (const [u, v] of VIEWPORT_EDGE_RAYS) {
    const rx = u * pose.aspect * tanHalfFov;
    const ry = (v - 2 * topOffset) * tanHalfFov;
    const rd = norm([
      rx * x[0] + ry * y[0] - z[0],
      rx * x[1] + ry * y[1] - z[1],
      rx * x[2] + ry * y[2] - z[2],
    ]);
    const b = dot(pose.position, rd);
    if (b * b - c < 0) return false;
  }
  return true;
}

/**
 * Minimum `zoom` at a given `pitch` (degrees) for the globe surface to fill 100% of `viewport` with margin,
 * avoiding a whole-globe silhouette floating in black space.
 */
export function minGlobeSurfaceZoom(pitchDeg: number, viewport: MapViewport, margin = 1.04): number {
  const absPitch = Math.min(60, Math.abs(pitchDeg));
  let lo = 1;
  let hi = 36;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    const pose = globeCameraPose({ lon: 0, lat: 0, zoom: mid, pitch: absPitch, bearing: 0 }, viewport);
    if (globeFillsViewport(pose, viewport)) hi = mid;
    else lo = mid;
  }
  return Math.round(hi * margin * 100) / 100;
}

/**
 * Clamps a `GeoMapSpec`'s `from` and `to` zoom levels so `globe3d` scenes start and end close to the map
 * surface rather than showing the entire globe in empty space, while preserving push-in dives.
 */
export function clampGlobeMapSpec(spec: GeoMapSpec, viewport: MapViewport): GeoMapSpec;
export function clampGlobeMapSpec(spec: GeoMapSpec | undefined, viewport: MapViewport): GeoMapSpec | undefined;
export function clampGlobeMapSpec(spec: GeoMapSpec | undefined, viewport: MapViewport): GeoMapSpec | undefined {
  if (!spec) return spec;
  const minTo = minGlobeSurfaceZoom(spec.to.pitch ?? 0, viewport);
  if (spec.from) {
    const minFrom = minGlobeSurfaceZoom(spec.from.pitch ?? 0, viewport);
    const authoredFrom = spec.from.zoom ?? 1.4;
    const authoredTo = spec.to.zoom ?? 6;
    const fromZoom = Math.max(authoredFrom, minFrom);
    const toZoom = authoredTo > authoredFrom
      ? Math.max(authoredTo, minTo, Math.round(fromZoom * 1.35 * 100) / 100)
      : Math.max(authoredTo, minTo);
    return {
      ...spec,
      from: { ...spec.from, zoom: fromZoom },
      to: { ...spec.to, zoom: toZoom },
    };
  }
  return {
    ...spec,
    to: { ...spec.to, zoom: Math.max(spec.to.zoom ?? minTo, minTo) },
  };
}

/** Column-major 4×4 view matrix (three's `matrixWorldInverse` for a camera at pose.position looking at pose.target). */
export function globeViewMatrix(pose: GlobePose): number[] {
  const z = norm(sub(pose.position, pose.target));
  const x = norm(cross(pose.up, z));
  const y = cross(z, x);
  const e = pose.position;
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1];
}

/** Column-major projection matrix, built exactly as three's PerspectiveCamera.updateProjectionMatrix with the view offset. */
export function globeProjectionMatrix(pose: GlobePose, viewport: MapViewport): number[] {
  const { near, far } = pose;
  let top = near * Math.tan((pose.fov * DEG) / 2);
  let h = 2 * top;
  let w = pose.aspect * h;
  let left = -0.5 * w;
  // setViewOffset(fullW, fullH, 0, viewOffsetY, fullW, fullH)
  top -= (pose.viewOffsetY * h) / viewport.height;
  const right = left + w, bottom = top - h;
  const x = (2 * near) / (right - left);
  const y = (2 * near) / (top - bottom);
  const a = (right + left) / (right - left);
  const b = (top + bottom) / (top - bottom);
  const c = -(far + near) / (far - near);
  const d = (-2 * far * near) / (far - near);
  return [x, 0, 0, 0, 0, y, 0, 0, a, b, c, -1, 0, 0, d, 0];
}

const apply4 = (m: readonly number[], v: readonly number[]): [number, number, number, number] => [
  m[0]! * v[0]! + m[4]! * v[1]! + m[8]! * v[2]! + m[12]!,
  m[1]! * v[0]! + m[5]! * v[1]! + m[9]! * v[2]! + m[13]!,
  m[2]! * v[0]! + m[6]! * v[1]! + m[10]! * v[2]! + m[14]!,
  m[3]! * v[0]! + m[7]! * v[1]! + m[11]! * v[2]! + m[15]!,
];

export type ScreenPoint = {
  x: number;
  y: number;
  /** Facing the camera and inside the frame. */
  visible: boolean;
  /** On the camera's side of the globe (always true for points off the surface). */
  facing: boolean;
  /** In front of the camera (x/y are meaningful). */
  inFront: boolean;
  inFrame: boolean;
};

/** Projects a world point to pixels (y down). `facing` is false on the far side of the globe (for surface points). */
export function projectVec3ToScreen(p: readonly number[], pose: GlobePose, viewport: MapViewport, surfaceNormal?: readonly number[]): ScreenPoint {
  const view = apply4(globeViewMatrix(pose), p);
  const clip = apply4(globeProjectionMatrix(pose, viewport), view);
  const w = clip[3] || 1e-9;
  const nx = clip[0] / w, ny = clip[1] / w, nz = clip[2] / w;
  const x = ((nx + 1) / 2) * viewport.width;
  const y = ((1 - ny) / 2) * viewport.height;
  const facing = surfaceNormal ? dot(surfaceNormal, sub(pose.position, p)) > 0 : true;
  const inFront = view[2] < 0;
  const inFrame = inFront && Math.abs(nx) <= 1 && Math.abs(ny) <= 1 && nz >= -1 && nz <= 1;
  return { x, y, facing, inFront, inFrame, visible: facing && inFrame };
}

/** Projects lon/lat (lifted `h` radii) to pixels. Hidden when it faces away from the camera or falls outside the frame. */
export function projectToScreen(lon: number, lat: number, pose: GlobePose, viewport: MapViewport, h = 0): ScreenPoint {
  const p = geoToVec3(lon, lat, h);
  return projectVec3ToScreen(p, pose, viewport, norm(p));
}

/** Graticule steps in degrees, coarse to fine. */
export const GRATICULE_STEPS = [30, 10, 5, 1, 0.25] as const;
/** Lines closer together than this on screen are too dense; at twice this the next finer step is fully in. */
export const GRATICULE_MIN_SPACING_PX = 70;

export type GraticuleStep = { step: number; finer: number; finerWeight: number };

/**
 * The graticule for a zoom: the coarsest step whose lines are at least `GRATICULE_MIN_SPACING_PX` apart is drawn
 * fully, and the next finer step cross-fades in as its own spacing grows from the minimum to twice it.
 * The step only ever gets finer as pixels per degree grows.
 */
export function graticuleStep(pxPerDeg: number): GraticuleStep {
  const steps = GRATICULE_STEPS;
  // Finest step that is still at least MIN spacing apart; fall back to the coarsest.
  let i = 0;
  while (i + 1 < steps.length && steps[i + 1]! * pxPerDeg >= GRATICULE_MIN_SPACING_PX) i++;
  const step = steps[i]!;
  const finer = steps[Math.min(i + 1, steps.length - 1)]!;
  if (finer === step) return { step, finer, finerWeight: 0 };
  const spacing = finer * pxPerDeg;
  const t = Math.max(0, Math.min(1, (spacing - GRATICULE_MIN_SPACING_PX * 0.5) / (GRATICULE_MIN_SPACING_PX * 0.5)));
  return { step, finer, finerWeight: t * t * (3 - 2 * t) };
}

/** mulberry32: small seeded PRNG returning [0, 1). Never use Math.random in render code. */
export function seededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic hash of an integer lattice point to [0, 1). */
export function hash2(ix: number, iy: number, seed = 0): number {
  let h = Math.imul(ix | 0, 0x27d4eb2d) ^ Math.imul(iy | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b9);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise in [0, 1) on a lattice of unit cells. `period` wraps x (for seamless longitude). */
export function valueNoise2(x: number, y: number, seed = 0, period = 0): number {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const wrap = (i: number) => (period > 0 ? ((i % period) + period) % period : i);
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash2(wrap(x0), y0, seed), b = hash2(wrap(x0 + 1), y0, seed);
  const c = hash2(wrap(x0), y0 + 1, seed), d = hash2(wrap(x0 + 1), y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** Fractal (fBm) value noise in [0, 1). `period` is the lattice period at the base octave (doubles per octave). */
export function fbm2(x: number, y: number, octaves: number, seed = 0, period = 0): number {
  let sum = 0, amp = 0.5, total = 0, f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += valueNoise2(x * f, y * f, seed + o * 101, period > 0 ? period * f : 0) * amp;
    total += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / total;
}

/** Width in texels of the base (whole-world) equirectangular texture at each detail. */
export function baseTextureWidth(detail: GeoMapSpec["detail"]): number {
  return detail === "standard" ? 2048 : 4096;
}

/** A patch is needed when the screen shows more than this many pixels per base texel. */
export const REGIONAL_PATCH_TRIGGER = 1.25;

/** Highest on-screen pixels per degree the scene reaches (its `to` zoom, plus the end-of-shot push-in). */
export function peakPxPerDeg(spec: GeoMapSpec, viewport: MapViewport): number {
  const zoom = (spec.to.zoom ?? 1.5) * 1.14;
  return globePixelsPerRadian(zoom, viewport) * DEG;
}

/** True when the `to` view is close enough that the whole-world texture would look soft, so a 10m regional patch is baked. */
export function needsRegionalPatch(spec: GeoMapSpec, viewport: MapViewport): boolean {
  const texPerDeg = baseTextureWidth(spec.detail) / 360;
  return peakPxPerDeg(spec, viewport) > texPerDeg * REGIONAL_PATCH_TRIGGER;
}

/** Geographic box; `east` may exceed 180 when it crosses the antimeridian (east - west ≤ 360). */
export type GeoBounds = { west: number; south: number; east: number; north: number };

/** Largest patch, in degrees, so 10m detail is never baked for a huge area. */
export const MAX_PATCH_SPAN_DEG = 70;

const shortestLon = (lon: number, ref: number) => ref + ((((lon - ref + 540) % 360) + 360) % 360) - 180;

/**
 * The regional patch box: the area the `to` view shows, plus every pin, route waypoint, territory point and
 * zone circle, padded by 15%. Longitudes are unwrapped around the `to` longitude, so the box can cross 180°.
 */
export function regionalBounds(spec: GeoMapSpec, viewport: MapViewport): GeoBounds {
  const c = spec.to;
  const pxPerDeg = Math.max(1e-6, globePixelsPerRadian(c.zoom ?? 1.5, viewport) * DEG);
  const halfLat = viewport.height / 2 / pxPerDeg;
  const halfLon = viewport.width / 2 / pxPerDeg / Math.max(0.2, Math.cos(c.lat * DEG));
  let west = c.lon - halfLon, east = c.lon + halfLon, south = c.lat - halfLat, north = c.lat + halfLat;
  const addPoint = (lon: number, lat: number, rLat = 0, rLon = 0) => {
    const L = shortestLon(lon, c.lon);
    west = Math.min(west, L - rLon);
    east = Math.max(east, L + rLon);
    south = Math.min(south, lat - rLat);
    north = Math.max(north, lat + rLat);
  };
  for (const p of spec.pins ?? []) addPoint(p.lon, p.lat);
  for (const r of spec.routes ?? []) for (const [lon, lat] of r.waypoints) addPoint(lon, lat);
  if (spec.route) { addPoint(spec.route.fromLon, spec.route.fromLat); addPoint(spec.route.toLon, spec.route.toLat); }
  for (const t of spec.territories ?? []) for (const [lon, lat] of t.points) addPoint(lon, lat);
  for (const z of spec.zones ?? []) {
    const rLat = z.radiusKm / 111.2;
    addPoint(z.lon, z.lat, rLat, rLat / Math.max(0.2, Math.cos(z.lat * DEG)));
  }
  const padLon = (east - west) * 0.15, padLat = (north - south) * 0.15;
  west -= padLon; east += padLon; south -= padLat; north += padLat;
  // Cap the span around the target so the bake stays bounded.
  const capLon = MAX_PATCH_SPAN_DEG / Math.max(0.35, Math.cos(c.lat * DEG));
  if (east - west > capLon) { const k = capLon / (east - west); west = c.lon + (west - c.lon) * k; east = c.lon + (east - c.lon) * k; }
  if (north - south > MAX_PATCH_SPAN_DEG) { const k = MAX_PATCH_SPAN_DEG / (north - south); south = c.lat + (south - c.lat) * k; north = c.lat + (north - c.lat) * k; }
  south = Math.max(-89, south);
  north = Math.min(89, north);
  if (east - west > 360) { west = c.lon - 180; east = c.lon + 180; }
  return { west, south, east, north };
}

/** Patch texture size: enough texels per degree for the peak zoom, at most 2048 on a side. */
export function regionalPatchSize(bounds: GeoBounds, spec: GeoMapSpec, viewport: MapViewport): { width: number; height: number; texPerDeg: number } {
  const lonSpan = bounds.east - bounds.west, latSpan = bounds.north - bounds.south;
  let texPerDeg = peakPxPerDeg(spec, viewport) * 1.1;
  texPerDeg = Math.min(texPerDeg, 2048 / lonSpan, 2048 / latSpan);
  return { width: Math.max(16, Math.round(lonSpan * texPerDeg)), height: Math.max(16, Math.round(latSpan * texPerDeg)), texPerDeg };
}
