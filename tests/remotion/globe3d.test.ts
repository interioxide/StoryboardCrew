import { describe, expect, test } from "vitest";
import * as THREE from "three";
import {
  clampGlobeMapSpec,
  fbm2,
  geoToVec3,
  globeCameraPose,
  globeFillsViewport,
  globeFocalY,
  graticuleStep,
  GRATICULE_STEPS,
  minGlobeSurfaceZoom,
  needsRegionalPatch,
  projectToScreen,
  regionalBounds,
  regionalPatchSize,
  seededRng,
  valueNoise2,
  vec3ToGeo,
} from "../../remotion/lib/globe3d.js";
import { interpolateMapCamera } from "../../remotion/lib/geoMap.js";
import type { GeoMapSpec } from "../../src/script/scriptJson.js";

const PORTRAIT = { width: 1080, height: 1920 };
const WIDE = { width: 1920, height: 1080 };

function threeCamera(pose: ReturnType<typeof globeCameraPose>, vp: { width: number; height: number }) {
  const cam = new THREE.PerspectiveCamera(pose.fov, pose.aspect, pose.near, pose.far);
  cam.setViewOffset(vp.width, vp.height, 0, pose.viewOffsetY, vp.width, vp.height);
  cam.position.set(...pose.position);
  cam.up.set(...pose.up);
  cam.lookAt(...pose.target);
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();
  return cam;
}

describe("geoToVec3", () => {
  test("lays lon/lat out like three's equirectangular sphere and round-trips", () => {
    expect(geoToVec3(0, 0)).toEqual([1, 0, -0]);
    const e = geoToVec3(90, 0);
    expect(e[0]).toBeCloseTo(0, 12);
    expect(e[2]).toBeCloseTo(-1, 12);
    expect(geoToVec3(0, 90)[1]).toBeCloseTo(1, 12);
    expect(Math.hypot(...geoToVec3(56.4, 26.6, 0.01))).toBeCloseTo(1.01, 12);
    for (const [lon, lat] of [[56.4, 26.6], [-120, -45], [179.5, 10], [-179.5, -70]] as const) {
      const [l2, t2] = vec3ToGeo(geoToVec3(lon, lat));
      expect(l2).toBeCloseTo(lon, 9);
      expect(t2).toBeCloseTo(lat, 9);
    }
  });

  test("matches three's SphereGeometry vertex for the same uv", () => {
    const g = new THREE.SphereGeometry(1, 8, 4);
    const pos = g.getAttribute("position"), uv = g.getAttribute("uv");
    for (let i = 0; i < pos.count; i++) {
      const u = uv.getX(i), v = uv.getY(i);
      if (v <= 0.001 || v >= 0.999) continue;
      const p = geoToVec3(-180 + 360 * u, -90 + 180 * v);
      expect(p[0]).toBeCloseTo(pos.getX(i), 6);
      expect(p[1]).toBeCloseTo(pos.getY(i), 6);
      expect(p[2]).toBeCloseTo(pos.getZ(i), 6);
    }
  });
});

describe("globeCameraPose + projectToScreen", () => {
  const hormuz: GeoMapSpec = {
    renderer: "globe3d",
    projection: "globe",
    from: { lat: 20, lon: 40, zoom: 1 },
    to: { lat: 26.6, lon: 56.4, zoom: 8, pitch: 35, bearing: -10 },
  } as GeoMapSpec;

  test("the dive lands on the target at the focal point, tilted and banked", () => {
    for (const vp of [PORTRAIT, WIDE]) {
      const state = interpolateMapCamera(hormuz, 0.72, false, vp);
      expect(state.lon).toBeCloseTo(56.4, 6);
      expect(state.lat).toBeCloseTo(26.6, 6);
      expect(state.pitch).toBeCloseTo(35, 6);
      expect(state.bearing).toBeCloseTo(-10, 6);
      const pose = globeCameraPose(state, vp);
      const sp = projectToScreen(56.4, 26.6, pose, vp);
      expect(sp.visible).toBe(true);
      expect(sp.x).toBeCloseTo(vp.width / 2, 6);
      expect(sp.y).toBeCloseTo(globeFocalY(vp), 6);
      // Pitch: the camera looks 35° off the surface normal.
      const n = geoToVec3(56.4, 26.6);
      const toCam = pose.position.map((v, i) => v - pose.target[i]!);
      const cos = (toCam[0]! * n[0] + toCam[1]! * n[1] + toCam[2]! * n[2]) / Math.hypot(...toCam);
      expect(Math.acos(cos) * 180 / Math.PI).toBeCloseTo(35, 6);
    }
  });

  test("bearing turns the map clockwise on screen (north tips right for a positive bearing)", () => {
    const vp = PORTRAIT;
    const at = (bearing: number) => {
      const pose = globeCameraPose({ lon: 10, lat: 45, zoom: 4, bearing }, vp);
      const c = projectToScreen(10, 45, pose, vp), n = projectToScreen(10, 46, pose, vp);
      return Math.atan2(n.x - c.x, c.y - n.y) * 180 / Math.PI;
    };
    expect(at(0)).toBeCloseTo(0, 3);
    expect(at(20)).toBeCloseTo(20, 1);
    expect(at(-15)).toBeCloseTo(-15, 1);
  });

  test("altitude falls as zoom rises, and the screen scale matches the SVG globe rule", () => {
    let prev = Infinity;
    for (const zoom of [0.8, 1, 2, 4, 8, 16]) {
      const pose = globeCameraPose({ lon: 0, lat: 0, zoom }, PORTRAIT);
      expect(pose.altitude).toBeLessThan(prev);
      prev = pose.altitude;
      const a = projectToScreen(0, 0, pose, PORTRAIT), b = projectToScreen(0.01, 0, pose, PORTRAIT);
      expect((b.x - a.x) / 0.01).toBeCloseTo(pose.pxPerDeg, 0);
    }
  });

  test("a log-scale dive keeps the apparent scale change per frame steady", () => {
    const vp = PORTRAIT;
    const frames = 120;
    const scales: number[] = [];
    for (let f = 0; f < frames; f++) scales.push(globeCameraPose(interpolateMapCamera(hormuz, f / (frames - 1), false, vp), vp).pxPerDeg);
    const ratios = scales.slice(1).map((s, i) => s / scales[i]!);
    // never a sudden jump: no frame changes scale by more than 8%
    expect(Math.max(...ratios)).toBeLessThan(1.08);
    expect(Math.min(...ratios)).toBeGreaterThan(0.97);
  });

  test("projectToScreen matches THREE.Vector3.project within 0.5 px", () => {
    const states = [
      { lon: 56.4, lat: 26.6, zoom: 8, pitch: 35, bearing: -10 },
      { lon: 10, lat: 50, zoom: 1.4 },
      { lon: 179, lat: -10, zoom: 3, pitch: 20, bearing: 30 },
      { lon: -40, lat: 78, zoom: 2.5, pitch: 10 },
    ];
    const points = [[56, 26], [60, 24], [12, 48], [-3, 40], [178, -12], [-178, -9], [-40, 75], [20, 70]] as const;
    for (const vp of [PORTRAIT, WIDE]) {
      for (const st of states) {
        const pose = globeCameraPose(st, vp);
        const cam = threeCamera(pose, vp);
        for (const [lon, lat] of points) {
          const mine = projectToScreen(lon, lat, pose, vp);
          const v = new THREE.Vector3(...geoToVec3(lon, lat)).project(cam);
          const x = ((v.x + 1) / 2) * vp.width, y = ((1 - v.y) / 2) * vp.height;
          if (!Number.isFinite(x)) continue;
          expect(Math.abs(mine.x - x)).toBeLessThan(0.5);
          expect(Math.abs(mine.y - y)).toBeLessThan(0.5);
        }
      }
    }
  });

  test("a point on the far side of the globe is hidden", () => {
    const pose = globeCameraPose({ lon: 10, lat: 50, zoom: 1.4 }, PORTRAIT);
    expect(projectToScreen(10, 50, pose, PORTRAIT).visible).toBe(true);
    const sydney = projectToScreen(151.2, -33.9, pose, PORTRAIT);
    expect(sydney.facing).toBe(false);
    expect(sydney.visible).toBe(false);
  });

  test("a point off the edge of the frame is hidden", () => {
    const pose = globeCameraPose({ lon: 56.4, lat: 26.6, zoom: 10 }, PORTRAIT);
    const cairo = projectToScreen(31.2, 30.0, pose, PORTRAIT);
    expect(cairo.facing).toBe(true);
    expect(cairo.inFrame).toBe(false);
    expect(cairo.visible).toBe(false);
  });

  test("globeFillsViewport and minGlobeSurfaceZoom keep the globe surface filling 100% of the viewport", () => {
    for (const vp of [PORTRAIT, WIDE]) {
      expect(globeFillsViewport(globeCameraPose({ lon: 118.8, lat: 32.06, zoom: 1.6, pitch: 15 }, vp), vp)).toBe(false);
      for (const pitch of [0, 15, 25]) {
        const minZ = minGlobeSurfaceZoom(pitch, vp);
        expect(globeFillsViewport(globeCameraPose({ lon: 118.8, lat: 32.06, zoom: minZ, pitch }, vp), vp)).toBe(true);
      }
    }
  });

  test("clampGlobeMapSpec lifts low whole-globe zooms so start and end fill the frame while keeping push-in", () => {
    const wholeGlobe: GeoMapSpec = {
      renderer: "globe3d",
      projection: "globe",
      from: { lat: 32, lon: 115, zoom: 1.6, pitch: 15 },
      to: { lat: 32.06, lon: 118.8, zoom: 6.2, pitch: 28, bearing: -10 },
    } as GeoMapSpec;
    for (const vp of [PORTRAIT, WIDE]) {
      const clamped = clampGlobeMapSpec(wholeGlobe, vp);
      expect(globeFillsViewport(globeCameraPose(clamped.from!, vp), vp)).toBe(true);
      expect(globeFillsViewport(globeCameraPose(clamped.to, vp), vp)).toBe(true);
      expect(clamped.to.zoom!).toBeGreaterThan(clamped.from!.zoom!);
    }
  });
});

describe("graticuleStep", () => {
  test("only ever gets finer as the camera gets closer", () => {
    let prevStep = Infinity, prevKey = -Infinity;
    for (let zoom = 0.6; zoom <= 18; zoom *= 1.05) {
      const pose = globeCameraPose({ lon: 0, lat: 0, zoom }, PORTRAIT);
      const g = graticuleStep(pose.pxPerDeg);
      expect(GRATICULE_STEPS).toContain(g.step as never);
      expect(g.step).toBeLessThanOrEqual(prevStep);
      // the combined fade (index + weight) never goes back toward coarse
      const key = GRATICULE_STEPS.indexOf(g.step as never) + g.finerWeight;
      expect(key).toBeGreaterThanOrEqual(prevKey - 1e-9);
      prevKey = key;
      prevStep = g.step;
      expect(g.finerWeight).toBeGreaterThanOrEqual(0);
      expect(g.finerWeight).toBeLessThanOrEqual(1);
    }
    expect(graticuleStep(0.5).step).toBe(30);
    expect(graticuleStep(1000).step).toBe(0.25);
  });
});

describe("seeded noise", () => {
  test("the same seed gives identical noise, a different seed does not", () => {
    const a = seededRng(42), b = seededRng(42), c = seededRng(43);
    const sa = Array.from({ length: 8 }, a), sb = Array.from({ length: 8 }, b), sc = Array.from({ length: 8 }, c);
    expect(sa).toEqual(sb);
    expect(sa).not.toEqual(sc);
    for (const v of sa) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
    expect(valueNoise2(3.3, 7.7, 5)).toBe(valueNoise2(3.3, 7.7, 5));
    expect(fbm2(1.25, 2.5, 4, 9)).toBe(fbm2(1.25, 2.5, 4, 9));
    expect(fbm2(1.25, 2.5, 4, 9)).not.toBe(fbm2(1.25, 2.5, 4, 10));
  });

  test("noise with a period wraps seamlessly in x", () => {
    for (const y of [0.3, 4.6]) expect(valueNoise2(0.2, y, 3, 16)).toBeCloseTo(valueNoise2(16.2, y, 3, 16), 12);
  });
});

describe("regional patch", () => {
  const hormuz = { projection: "globe", renderer: "globe3d", to: { lat: 26.6, lon: 56.4, zoom: 8 }, pins: [{ lat: 25.3, lon: 55.3, label: "Dubai" }] } as unknown as GeoMapSpec;
  const europe = { projection: "globe", renderer: "globe3d", to: { lat: 50, lon: 10, zoom: 1.5 } } as unknown as GeoMapSpec;

  test("a high-zoom Hormuz view triggers a patch and a globe-zoom view of Europe does not", () => {
    expect(needsRegionalPatch(hormuz, PORTRAIT)).toBe(true);
    expect(needsRegionalPatch(europe, PORTRAIT)).toBe(false);
    expect(needsRegionalPatch(europe, WIDE)).toBe(false);
  });

  test("the bounds hold the view, pins, routes and zones, and the bake stays capped", () => {
    const spec = {
      ...hormuz,
      routes: [{ waypoints: [[51.5, 27.0], [58.6, 23.6]] }],
      zones: [{ lat: 26.6, lon: 56.4, radiusKm: 300 }],
    } as unknown as GeoMapSpec;
    const b = regionalBounds(spec, PORTRAIT);
    expect(b.west).toBeLessThan(51.5);
    expect(b.east).toBeGreaterThan(58.6);
    expect(b.south).toBeLessThan(23.6);
    expect(b.north).toBeGreaterThan(27.0);
    const size = regionalPatchSize(b, spec, PORTRAIT);
    expect(size.width).toBeLessThanOrEqual(2048);
    expect(size.height).toBeLessThanOrEqual(2048);
  });

  test("a patch across the antimeridian unwraps east past 180", () => {
    const fiji = { projection: "globe", renderer: "globe3d", to: { lat: -17.7, lon: 178.5, zoom: 7 }, pins: [{ lat: -16.5, lon: -179.9, label: "Taveuni" }] } as unknown as GeoMapSpec;
    const b = regionalBounds(fiji, PORTRAIT);
    expect(b.east).toBeGreaterThan(180);
    expect(b.east - b.west).toBeLessThan(360);
  });
});

test("cameraGeoMapSpec treats a globe3d map as a globe and leaves SVG maps alone", async () => {
  const { cameraGeoMapSpec } = await import("../../remotion/lib/geoMap.js");
  const g = { renderer: "globe3d", to: { lat: 1, lon: 2, zoom: 3 } } as GeoMapSpec;
  expect(cameraGeoMapSpec(g).projection).toBe("globe");
  const svg = { to: { lat: 1, lon: 2, zoom: 3 } } as GeoMapSpec;
  expect(cameraGeoMapSpec(svg)).toBe(svg);
  expect(cameraGeoMapSpec(undefined)).toBeUndefined();
});
