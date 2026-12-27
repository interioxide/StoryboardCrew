/**
 * `geoMap.renderer: "globe3d"`: the world as a lit WebGL paper-relief globe with depth-banded seas, a
 * zoom-adaptive graticule and a globe-to-region camera dive, with the same overlays, timing and label
 * styling as the SVG `GeoMap`.
 *
 * Look adapted from doorlessai/explainer-video `styles/geopolitics-chokepoint` (MIT; see assets/LICENSES.csv).
 * No code or path data is copied from it. Offline and deterministic: every texture is baked from the bundled
 * Natural Earth data, and each frame depends only on the frame number and the spec.
 */
import React, { useEffect, useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { geoBounds, geoCentroid } from "d3-geo";
import {
  GEO_MAP_THEMES,
  boxesOverlap,
  cameraGeoMapSpec,
  buildProjectedRoute,
  collectPinObstacleBoxes,
  computeRouteDistanceKm,
  evaluateGeoMapTimeline,
  formatDistanceKm,
  interpolateMapCamera,
  layoutPinLabels,
  mixMapColor,
  normalizeGeoRoutes,
  parseMapColor,
  placeNonOverlappingLabel,
  resolveCountryHighlight,
  resolveGlobePalette,
  sampleMultiWaypointRoute,
  shouldFollowRoute,
  type GeoMapTimeline,
  type ScreenBox,
} from "../lib/geoMap";
import { WORLD_OCEANS, WORLD_RIVERS } from "../lib/geoPhysical";
import { clampGlobeMapSpec, globeCameraPose, graticuleStep, minGlobeSurfaceZoom, projectToScreen, type GlobePose } from "../lib/globe3d";
import { CAPTION_FONT } from "../theme";
import {
  DIST_KM_PER_UNIT,
  PATCH_MARGIN_DEG,
  getGlobeBaseBake,
  getGlobePatchBake,
  getOverlayMasks,
  worldCountries,
  zoneRing,
  type GlobeSurfaceBake,
  type OverlayLayer,
  type OverlayReveal,
} from "./globe3dTextures";
import { GeoMapHud, MapCountryName, MapPinMarker, MapRouteGlyph, MapZoneLabel, placeRouteLabel, type GeoMapProps } from "./GeoMap";

const SPHERE_SEGMENTS: [number, number] = [512, 256];
/** Relief displacement at full height, in globe radii (schematic, exaggerated). */
const RELIEF_SCALE = 0.004;

/** Fill strength of each overlay kind (matches the SVG map's opacities). */
const FILL_ALPHA: Record<OverlayReveal["kind"], number> = { highlight: 0.62, faction: 0.62, region: 0.68, territory: 0.34, zone: 0.18 };

const vec3 = (c: string) => {
  const [r, g, b] = parseMapColor(c);
  return new THREE.Vector3(r / 255, g / 255, b / 255);
};
const alphaOf = (c: string, fallback = 1) => {
  const m = /rgba\([^)]*,\s*([\d.]+)\s*\)$/i.exec(c.trim());
  return m ? Number(m[1]) : fallback;
};

const textureCache = new WeakMap<Uint8Array, THREE.DataTexture>();
function dataTexture(data: Uint8Array, width: number, height: number, wrapS: THREE.Wrapping, mipmaps = true): THREE.DataTexture {
  const hit = textureCache.get(data);
  if (hit) return hit;
  const t = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = wrapS;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.generateMipmaps = mipmaps;
  t.anisotropy = 4;
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  textureCache.set(data, t);
  return t;
}

let emptyTex: THREE.DataTexture | null = null;
const blankTexture = () => {
  if (!emptyTex) {
    emptyTex = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
    emptyTex.needsUpdate = true;
  }
  return emptyTex;
};

const VERTEX = /* glsl */ `
uniform sampler2D uPaper;
uniform float uRelief;
varying vec3 vObj;
varying vec3 vWorldN;
varying vec3 vWorldPos;
void main() {
  vObj = position;
  float h = textureLod(uPaper, uv, 0.0).b;
  vec3 pos = position * (1.0 + h * uRelief);
  vec4 wp = modelMatrix * vec4(pos, 1.0);
  vWorldPos = wp.xyz;
  vWorldN = normalize(mat3(modelMatrix) * position);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D uSurf; uniform sampler2D uPaper;
uniform sampler2D uPSurf; uniform sampler2D uPPaper;
uniform sampler2D uMW0; uniform sampler2D uMW1; uniform sampler2D uMW2; uniform sampler2D uMW3;
uniform sampler2D uMP0; uniform sampler2D uMP1; uniform sampler2D uMP2; uniform sampler2D uMP3;
uniform vec4 uPatch; uniform vec4 uMaskPatch;
uniform float uHasPatch; uniform float uHasMaskPatch; uniform float uPatchMargin;
uniform float uDistKm;
uniform vec3 uPaperLand; uniform vec3 uReliefLight; uniform vec3 uReliefShadow;
uniform vec3 uShelfShallow; uniform vec3 uShelfDeep; uniform vec3 uCoast; uniform vec3 uInk;
uniform vec4 uRim; uniform vec3 uGrat; uniform float uGratAlpha;
uniform float uStep; uniform float uFiner; uniform float uFinerW;
uniform vec3 uLightDir;
uniform int uLayerCount;
uniform vec3 uLayerColor[16]; uniform vec3 uLayerStroke[16];
uniform float uLayerOpacity[16]; uniform float uLayerFill[16];
uniform float uLayerClipLand[16]; uniform float uLayerStrokeAlpha[16];
varying vec3 vObj; varying vec3 vWorldN; varying vec3 vWorldPos;
const float PI = 3.141592653589793;

float gridLine(float x, float fw, float s) {
  float d = abs(fract(x / s + 0.5) - 0.5) * s;
  return 1.0 - smoothstep(0.45 * fw, 1.25 * fw, d);
}
vec2 boxUv(vec4 b, float lon, float lat) {
  float l = lon < b.x ? lon + 360.0 : lon;
  return vec2((l - b.x) / (b.z - b.x), (lat - b.y) / (b.w - b.y));
}
float boxWeight(vec4 b, vec2 uv, float marginDeg) {
  float mx = marginDeg / (b.z - b.x), my = marginDeg / (b.w - b.y);
  return smoothstep(0.0, mx, uv.x) * smoothstep(0.0, mx, 1.0 - uv.x) * smoothstep(0.0, my, uv.y) * smoothstep(0.0, my, 1.0 - uv.y);
}

void main() {
  vec3 p = normalize(vObj);
  float lonR = atan(-p.z, p.x);
  float latR = asin(clamp(p.y, -1.0, 1.0));
  float lon = degrees(lonR), lat = degrees(latR);
  vec2 uvW = vec2(lonR / (2.0 * PI) + 0.5, latR / PI + 0.5);
  // Seam-safe derivatives: take the smaller of u and fract(u + 0.5).
  vec2 uvW2 = vec2(fract(uvW.x + 0.5), uvW.y);
  vec2 dx1 = dFdx(uvW), dy1 = dFdy(uvW), dx2 = dFdx(uvW2), dy2 = dFdy(uvW2);
  vec2 dxW = vec2(abs(dx1.x) < abs(dx2.x) ? dx1.x : dx2.x, dx1.y);
  vec2 dyW = vec2(abs(dy1.x) < abs(dy2.x) ? dy1.x : dy2.x, dy1.y);
  float fwLon = (abs(dxW.x) + abs(dyW.x)) * 360.0;
  float fwLat = (abs(dxW.y) + abs(dyW.y)) * 180.0;

  vec2 uvP = boxUv(uPatch, lon, lat);
  vec2 scP = vec2(360.0 / (uPatch.z - uPatch.x), 180.0 / (uPatch.w - uPatch.y));
  float wP = uHasPatch * boxWeight(uPatch, uvP, uPatchMargin);
  vec4 S = mix(textureGrad(uSurf, uvW, dxW, dyW), textureGrad(uPSurf, uvP, dxW * scP, dyW * scP), wP);
  vec4 P = mix(textureGrad(uPaper, uvW, dxW, dyW), textureGrad(uPPaper, uvP, dxW * scP, dyW * scP), wP);

  // Land / sea with a crisp anti-aliased coast at any zoom.
  float fwL = max(fwidth(S.r), 1e-4);
  float landA = smoothstep(0.5 - fwL * 0.75, 0.5 + fwL * 0.75, S.r);
  float grain = P.r - 0.5;
  float shade = P.g * 2.0 - 1.0;

  // Depth-banded sea: steps from the shelf colour at the coast into the deep colour offshore.
  float seaKm = S.g * 255.0 * uDistKm;
  float fwS = max(fwidth(seaKm), 0.5);
  float d = smoothstep(-fwS, fwS, seaKm - 14.0) + smoothstep(-fwS, fwS, seaKm - 50.0) + smoothstep(-fwS, fwS, seaKm - 120.0)
    + smoothstep(-fwS, fwS, seaKm - 260.0) + smoothstep(-fwS, fwS, seaKm - 520.0);
  vec3 sea = mix(uShelfShallow, uShelfDeep, pow(d / 5.0, 0.85));
  sea *= 1.0 + grain * 0.07;

  vec3 landC = uPaperLand * (1.0 + grain * 0.16);
  landC = mix(landC, uReliefLight, clamp(shade, 0.0, 1.0) * 0.6);
  landC = mix(landC, uReliefShadow, clamp(-shade, 0.0, 1.0) * 0.7);

  // Graticule: hairline, refining with zoom, faint over land, under the overlays.
  float lonFade = 1.0 - smoothstep(76.0, 88.0, abs(lat));
  float g1 = max(gridLine(lat, fwLat, uStep), gridLine(lon, fwLon, uStep) * lonFade);
  float g2 = max(gridLine(lat, fwLat, uFiner), gridLine(lon, fwLon, uFiner) * lonFade);
  float grid = max(g1, g2 * uFinerW) * uGratAlpha;
  sea = mix(sea, uGrat, grid);
  landC = mix(landC, uGrat, grid * 0.35);

  vec3 color = mix(sea, landC, landA);
  // Inked borders on land, pale coastline.
  color = mix(color, uInk, smoothstep(0.2, 0.75, S.a) * 0.8 * landA);
  float coast = 1.0 - smoothstep(0.6, 1.6, abs(S.r - 0.5) / fwL);
  color = mix(color, uCoast, coast * 0.8);

  // Overlay masks (highlights, factions, territories, zones), revealed per layer.
  vec2 uvM = boxUv(uMaskPatch, lon, lat);
  vec2 scM = vec2(360.0 / (uMaskPatch.z - uMaskPatch.x), 180.0 / (uMaskPatch.w - uMaskPatch.y));
  float wM = uHasMaskPatch * boxWeight(uMaskPatch, uvM, uPatchMargin);
  vec4 m0 = mix(textureGrad(uMW0, uvW, dxW, dyW), textureGrad(uMP0, uvM, dxW * scM, dyW * scM), wM);
  vec4 m1 = mix(textureGrad(uMW1, uvW, dxW, dyW), textureGrad(uMP1, uvM, dxW * scM, dyW * scM), wM);
  vec4 m2 = mix(textureGrad(uMW2, uvW, dxW, dyW), textureGrad(uMP2, uvM, dxW * scM, dyW * scM), wM);
  vec4 m3 = mix(textureGrad(uMW3, uvW, dxW, dyW), textureGrad(uMP3, uvM, dxW * scM, dyW * scM), wM);
  float mk[16];
  mk[0] = m0.r; mk[1] = m0.g; mk[2] = m0.b; mk[3] = m0.a;
  mk[4] = m1.r; mk[5] = m1.g; mk[6] = m1.b; mk[7] = m1.a;
  mk[8] = m2.r; mk[9] = m2.g; mk[10] = m2.b; mk[11] = m2.a;
  mk[12] = m3.r; mk[13] = m3.g; mk[14] = m3.b; mk[15] = m3.a;
  float reliefTerm = clamp(shade, -1.0, 1.0);
  for (int i = 0; i < 16; i++) {
    if (i >= uLayerCount) break;
    float v = mk[i];
    float fw = max(fwidth(v), 1e-4);
    float op = uLayerOpacity[i];
    float fill = smoothstep(0.5 - fw * 0.75, 0.5 + fw * 0.75, v);
    vec3 lc = uLayerColor[i] * (0.82 + 0.36 * reliefTerm * landA);
    float fillMask = fill * mix(1.0, landA, uLayerClipLand[i]);
    color = mix(color, lc, fillMask * uLayerFill[i] * op);
    float edge = 1.0 - smoothstep(0.7, 1.9, abs(v - 0.5) / fw);
    color = mix(color, uLayerStroke[i], edge * op * uLayerStrokeAlpha[i]);
  }

  // Soft key light from the upper left and a thin rim toward the limb.
  vec3 N = normalize(vWorldN);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float lit = mix(0.74, 1.06, smoothstep(-0.35, 1.0, dot(N, normalize(uLightDir))));
  color *= lit;
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  color = mix(color, uRim.rgb, rim * uRim.a);
  gl_FragColor = vec4(color, 1.0);
}
`;

const HALO_VERTEX = /* glsl */ `
varying vec3 vN; varying vec3 vP;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vP = wp.xyz; vN = normalize(mat3(modelMatrix) * position);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const HALO_FRAGMENT = /* glsl */ `
uniform vec4 uRim;
varying vec3 vN; varying vec3 vP;
void main() {
  vec3 V = normalize(cameraPosition - vP);
  float f = pow(clamp(1.0 + dot(normalize(vN), V), 0.0, 1.0), 4.0);
  gl_FragColor = vec4(uRim.rgb, f * uRim.a * 0.55);
}
`;

const GlobeCameraRig: React.FC<{ pose: GlobePose; width: number; height: number }> = ({ pose, width, height }) => {
  const { camera } = useThree();
  const apply = () => {
    const c = camera as THREE.PerspectiveCamera;
    c.fov = pose.fov;
    c.aspect = pose.aspect;
    c.near = pose.near;
    c.far = pose.far;
    c.setViewOffset(width, height, 0, pose.viewOffsetY, width, height);
    c.position.set(...pose.position);
    c.up.set(...pose.up);
    c.lookAt(...pose.target);
    c.updateProjectionMatrix();
    c.updateMatrixWorld(true);
  };
  apply();
  useEffect(apply);
  return null;
};

function revealOf(r: OverlayReveal, tl: GeoMapTimeline): number {
  switch (r.kind) {
    case "highlight": return tl.highlightReveal;
    case "faction": return tl.factionRevealAt(r.faction, r.order, r.total, r.spread);
    case "region": return tl.regionRevealAt(r.index);
    case "territory": return tl.territoryRevealAt(r.index);
    case "zone": return tl.zoneRevealAt(r.index);
  }
}

type HighlightLabel = { key: string; name: string; lon: number; lat: number; spanDeg: number; reveal: (tl: GeoMapTimeline) => number };

export const Globe3D: React.FC<GeoMapProps> = ({ sceneId, spec: rawSpec, timing, joinFrom: rawJoinFrom, revealAt, durationFrames, staticMode = false }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const progress = staticMode || durationFrames <= 1 ? 1 : frame / (durationFrames - 1);
  const viewport = useMemo(() => ({ width, height }), [width, height]);
  const spec = useMemo(() => clampGlobeMapSpec(cameraGeoMapSpec(rawSpec), viewport), [rawSpec, viewport]);
  const joinFrom = useMemo(() => clampGlobeMapSpec(cameraGeoMapSpec(rawJoinFrom), viewport), [rawJoinFrom, viewport]);
  const followRoute = !staticMode && shouldFollowRoute(spec, viewport);
  const timeline = evaluateGeoMapTimeline(progress, durationFrames, revealAt, Boolean(spec.from || joinFrom), staticMode, timing, followRoute);
  const rawCam = interpolateMapCamera(spec, progress, staticMode, viewport, joinFrom, timeline.routeProgressAt(0));
  const minFlightZoom = minGlobeSurfaceZoom(rawCam.pitch ?? 0, viewport);
  const cam = rawCam.zoom < minFlightZoom ? { ...rawCam, zoom: minFlightZoom } : rawCam;
  const pose = globeCameraPose(cam, viewport);
  const theme = GEO_MAP_THEMES[spec.theme ?? "vice-twilight"];
  const palette = resolveGlobePalette(theme);
  const safeId = sceneId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const isWide = width > height;

  // ---- baked textures (once per render tab) ----
  const base = useMemo(() => getGlobeBaseBake(spec.detail), [spec.detail]);
  const patch = useMemo(() => getGlobePatchBake(spec, viewport), [spec, viewport]);
  const masks = useMemo(() => getOverlayMasks(spec, theme, viewport), [spec, theme, viewport]);

  const material = useMemo(() => {
    const surfTex = (b: GlobeSurfaceBake) => dataTexture(b.surface, b.width, b.height, b.wraps ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping);
    const paperTex = (b: GlobeSurfaceBake) => dataTexture(b.paper, b.width, b.height, b.wraps ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping);
    const worldMask = (i: number) => (masks.world.textures[i] ? dataTexture(masks.world.textures[i]!, masks.world.width, masks.world.height, THREE.RepeatWrapping) : blankTexture());
    const patchMask = (i: number) =>
      masks.patch?.textures[i] ? dataTexture(masks.patch.textures[i]!, masks.patch.width, masks.patch.height, THREE.ClampToEdgeWrapping) : worldMask(i);
    const pb = patch?.bounds ?? { west: -180, south: -90, east: 180, north: 90 };
    const mb = masks.patch?.bounds ?? pb;
    const zeros = Array.from({ length: 16 }, () => 0);
    const vecs = () => Array.from({ length: 16 }, () => new THREE.Vector3());
    return new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        uSurf: { value: surfTex(base) },
        uPaper: { value: paperTex(base) },
        uPSurf: { value: patch ? surfTex(patch) : surfTex(base) },
        uPPaper: { value: patch ? paperTex(patch) : paperTex(base) },
        uMW0: { value: worldMask(0) }, uMW1: { value: worldMask(1) }, uMW2: { value: worldMask(2) }, uMW3: { value: worldMask(3) },
        uMP0: { value: patchMask(0) }, uMP1: { value: patchMask(1) }, uMP2: { value: patchMask(2) }, uMP3: { value: patchMask(3) },
        uPatch: { value: new THREE.Vector4(pb.west, pb.south, pb.east, pb.north) },
        uMaskPatch: { value: new THREE.Vector4(mb.west, mb.south, mb.east, mb.north) },
        uHasPatch: { value: patch ? 1 : 0 },
        uHasMaskPatch: { value: masks.patch ? 1 : 0 },
        uPatchMargin: { value: PATCH_MARGIN_DEG },
        uDistKm: { value: DIST_KM_PER_UNIT },
        uRelief: { value: RELIEF_SCALE },
        uPaperLand: { value: new THREE.Vector3() }, uReliefLight: { value: new THREE.Vector3() }, uReliefShadow: { value: new THREE.Vector3() },
        uShelfShallow: { value: new THREE.Vector3() }, uShelfDeep: { value: new THREE.Vector3() },
        uCoast: { value: new THREE.Vector3() }, uInk: { value: new THREE.Vector3() },
        uRim: { value: new THREE.Vector4() }, uGrat: { value: new THREE.Vector3() }, uGratAlpha: { value: 0 },
        uStep: { value: 30 }, uFiner: { value: 10 }, uFinerW: { value: 0 },
        uLightDir: { value: new THREE.Vector3(0, 0, 1) },
        uLayerCount: { value: 0 },
        uLayerColor: { value: vecs() }, uLayerStroke: { value: vecs() },
        uLayerOpacity: { value: [...zeros] }, uLayerFill: { value: [...zeros] },
        uLayerClipLand: { value: [...zeros] }, uLayerStrokeAlpha: { value: [...zeros] },
      },
    });
  }, [base, patch, masks]);

  const haloMaterial = useMemo(
    () => new THREE.ShaderMaterial({
      vertexShader: HALO_VERTEX,
      fragmentShader: HALO_FRAGMENT,
      uniforms: { uRim: { value: new THREE.Vector4() } },
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
    }),
    [],
  );

  // ---- per-frame uniforms ----
  const u = material.uniforms;
  u.uPaperLand!.value.copy(vec3(palette.paperLand));
  u.uReliefLight!.value.copy(vec3(palette.reliefLight));
  u.uReliefShadow!.value.copy(vec3(palette.reliefShadow));
  u.uShelfShallow!.value.copy(vec3(palette.shelfShallow));
  u.uShelfDeep!.value.copy(vec3(palette.shelfDeep));
  u.uCoast!.value.copy(vec3(mixMapColor(palette.reliefLight, "#FFFFFF", 0.35)));
  u.uInk!.value.copy(vec3(theme.landStroke));
  const rim = vec3(palette.rim);
  u.uRim!.value.set(rim.x, rim.y, rim.z, Math.min(0.6, alphaOf(palette.rim, 0.5)));
  haloMaterial.uniforms.uRim!.value.set(rim.x, rim.y, rim.z, Math.min(0.6, alphaOf(palette.rim, 0.5)));
  u.uGrat!.value.copy(vec3(theme.graticule));
  u.uGratAlpha!.value = Math.min(0.55, alphaOf(theme.graticule, 0.2) * 2.4);
  const grat = graticuleStep(pose.pxPerDeg);
  u.uStep!.value = grat.step;
  u.uFiner!.value = grat.finer;
  u.uFinerW!.value = grat.finerWeight;
  {
    // light from the camera's upper left, a little toward the viewer
    const back = new THREE.Vector3(...pose.position).sub(new THREE.Vector3(...pose.target)).normalize();
    const up = new THREE.Vector3(...pose.up);
    const right = new THREE.Vector3().crossVectors(up, back).normalize();
    u.uLightDir!.value.copy(right.multiplyScalar(-0.55).add(up.multiplyScalar(0.6)).add(back.multiplyScalar(0.55)).normalize());
  }
  const layers: OverlayLayer[] = masks.patch?.layers ?? masks.world.layers;
  u.uLayerCount!.value = layers.length;
  layers.forEach((l, i) => {
    (u.uLayerColor!.value as THREE.Vector3[])[i]!.copy(vec3(l.color));
    (u.uLayerStroke!.value as THREE.Vector3[])[i]!.copy(vec3(l.strokeColor));
    (u.uLayerOpacity!.value as number[])[i] = Math.max(0, Math.min(1, revealOf(l.reveal, timeline)));
    (u.uLayerFill!.value as number[])[i] = l.clipLand ? 0.68 : FILL_ALPHA[l.reveal.kind];
    (u.uLayerClipLand!.value as number[])[i] = l.clipLand ? 1 : 0;
    (u.uLayerStrokeAlpha!.value as number[])[i] = l.strokeAlpha ?? 0.95;
  });

  // ---- screen-space overlays (same glyphs and collision rules as the SVG map) ----
  const project = (lon: number, lat: number) => projectToScreen(lon, lat, pose, viewport);
  const projectedPins = (spec.pins ?? [])
    .map((pin, idx) => {
      const sp = project(pin.lon, pin.lat);
      if (!sp.facing || !sp.inFront) return null;
      return { pin, idx, px: sp.x, py: sp.y };
    })
    .filter((p): p is NonNullable<typeof p> => p !== null);
  const pinLayouts = layoutPinLabels(
    projectedPins.map(p => ({ px: p.px, py: p.py, label: p.pin.flag ? `   ${p.pin.label}` : p.pin.label })),
    width,
    height,
  );
  const pinObstacles = collectPinObstacleBoxes(projectedPins, pinLayouts);
  const occupied: ScreenBox[] = [...pinObstacles];

  const oceanLabels = spec.showOceans
    ? WORLD_OCEANS.map((o, idx) => {
        if (cam.zoom < o.minZoom) return null;
        const sp = project(o.lon, o.lat);
        if (!sp.visible) return null;
        if (sp.x < 90 || sp.x > width - 90 || sp.y < 120 || sp.y > height * 0.74) return null;
        const w = o.name.length * 14 + 24;
        const box: ScreenBox = { minX: sp.x - w / 2, minY: sp.y - 14, maxX: sp.x + w / 2, maxY: sp.y + 14 };
        if (pinObstacles.some(obs => boxesOverlap(box, obs, 14))) return null;
        return { key: `oc-${idx}`, name: o.name, x: sp.x, y: sp.y };
      }).filter((o): o is NonNullable<typeof o> => o !== null)
    : [];

  const projectLine = (pts: readonly [number, number][]) =>
    pts.map(([lon, lat]) => {
      const sp = project(lon, lat);
      return sp.facing && sp.inFront ? ([sp.x, sp.y] as [number, number]) : null;
    });

  const riverPaths = spec.showRivers
    ? WORLD_RIVERS.map((r, idx) => {
        const d = buildProjectedRoute(projectLine(r.points as [number, number][]), 1, width).pathD;
        return d ? { key: `riv-${idx}`, d } : null;
      }).filter((r): r is NonNullable<typeof r> => r !== null)
    : [];

  // zones: the fill and rim come from the mask; the pulse ring, centre dot and label are drawn here
  const zoneGlyphs = (spec.zones ?? []).map((zone, idx) => {
    const zReveal = timeline.zoneRevealAt(idx);
    if (zReveal <= 0.01) return null;
    const c = project(zone.lon, zone.lat);
    if (!c.facing || !c.inFront) return null;
    const zoneColor = zone.color ?? theme.zoneDefault;
    const pulse = staticMode ? 0.45 : ((frame + idx * 17) % 48) / 48;
    const pulseKm = zone.radiusKm * (0.35 + pulse * 0.72);
    const pulseD = buildProjectedRoute(projectLine(zoneRing(zone.lon, zone.lat, pulseKm)), 1, width).pathD;
    const labelW = zone.label ? Math.max(132, zone.label.length * 14 + 34) : 0;
    const placed =
      zone.label && zReveal > 0.5 && c.x >= -40 && c.x <= width + 40 && c.y >= -40 && c.y <= height + 40
        ? placeNonOverlappingLabel(c.x, c.y, labelW, 36, occupied, width, height, false)
        : null;
    if (placed) occupied.push(placed.box);
    return { idx, zone, zReveal, zoneColor, pulse, pulseD, c, placed, labelW };
  }).filter((z): z is NonNullable<typeof z> => z !== null);

  const highlightLabels = useMemo<HighlightLabel[]>(() => {
    const out: HighlightLabel[] = [];
    worldCountries("50m").forEach((f, idx) => {
      const hl = resolveCountryHighlight(f.properties?.name, f.id, spec, theme);
      if (!hl || !f.properties?.name) return;
      const [lon, lat] = geoCentroid(f);
      const [[w, s], [e, n]] = geoBounds(f);
      const lonSpan = (e >= w ? e - w : e + 360 - w) * Math.cos((lat * Math.PI) / 180);
      const spanDeg = Math.max(lonSpan, n - s);
      out.push({
        key: `${idx}-${String(f.id ?? "x")}`,
        name: f.properties.name,
        lon,
        lat,
        spanDeg,
        reveal: tl => (hl.factionIndex !== null ? tl.factionRevealAt(hl.factionIndex, hl.orderIndex, hl.orderTotal, hl.spread) : tl.highlightReveal),
      });
    });
    return out;
  }, [spec, theme]);

  const territoryLabels = (spec.territories ?? []).map((t, idx) => {
    if (!t.label) return null;
    const reveal = timeline.territoryRevealAt(idx);
    if (reveal <= 0.01) return null;
    const ring = t.points.map(p => [p[0], p[1]] as [number, number]);
    const lon = ring.reduce((a, p) => a + p[0], 0) / ring.length, lat = ring.reduce((a, p) => a + p[1], 0) / ring.length;
    const sp = project(lon, lat);
    if (!sp.visible) return null;
    const spanDeg = Math.max(...ring.map(p => Math.max(Math.abs(p[0] - lon) * Math.cos((lat * Math.PI) / 180), Math.abs(p[1] - lat)))) * 2;
    const spanPx = spanDeg * pose.pxPerDeg;
    if (spanPx < 48) return null;
    if (sp.x < 60 || sp.x > width - 60 || sp.y < 110 || sp.y > height * 0.74) return null;
    if (projectedPins.some(p => Math.hypot(p.px - sp.x, p.py - sp.y) < 92)) return null;
    return { idx, label: t.label, x: sp.x, y: sp.y, fontSize: Math.max(18, Math.min(28, Math.round(spanPx * 0.11))), reveal };
  }).filter((t): t is NonNullable<typeof t> => t !== null);

  const countryLabels = highlightLabels.map(c => {
    const reveal = c.reveal(timeline);
    if (reveal <= 0.15) return null;
    const sp = project(c.lon, c.lat);
    if (!sp.visible) return null;
    const spanPx = c.spanDeg * pose.pxPerDeg;
    if (spanPx < 48) return null;
    if (sp.x < 60 || sp.x > width - 60 || sp.y < 110 || sp.y > height * 0.74) return null;
    const fontSize = Math.max(18, Math.min(28, Math.round(spanPx * 0.11)));
    const labelW = c.name.length * (fontSize * 0.68 + 2.2) + 16;
    const box: ScreenBox = { minX: sp.x - labelW / 2, minY: sp.y - fontSize * 0.65, maxX: sp.x + labelW / 2, maxY: sp.y + fontSize * 0.65 };
    if (occupied.some(obs => boxesOverlap(box, obs, 10))) return null;
    return { key: c.key, name: c.name, x: sp.x, y: sp.y, fontSize, opacity: Math.min(1, (reveal - 0.15) / 0.55) };
  }).filter((c): c is NonNullable<typeof c> => c !== null);

  const normalizedRoutes = useMemo(() => normalizeGeoRoutes(spec), [spec]);
  const sampledRoutes = useMemo(
    () => normalizedRoutes.map(r => sampleMultiWaypointRoute(r.waypoints, r.waypoints.length > 2 ? 32 : 64)),
    [normalizedRoutes],
  );
  const dashOffset = staticMode ? 0 : -(frame * 1.4);
  const routes = normalizedRoutes.map((route, idx) => {
    const geom = buildProjectedRoute(projectLine(sampledRoutes[idx] ?? []), timeline.routeProgressAt(idx), width);
    if (!geom.pathD) return null;
    const text = route.label ?? (route.showDistance ? formatDistanceKm(computeRouteDistanceKm(route.waypoints)) : undefined);
    const labelProgress = timeline.routeLabelProgressAt(idx);
    const label = placeRouteLabel(text, geom.midpoint, labelProgress, occupied, width, height);
    return { idx, geom, marker: route.marker, line: route.line, color: route.color ?? theme.route, label, labelProgress };
  }).filter((r): r is NonNullable<typeof r> => r !== null);

  const space = mixMapColor(theme.oceanTop, "#000000", 0.55);
  const isParchment = spec.theme === "editorial-parchment";

  return (
    <AbsoluteFill style={{ overflow: "hidden", background: space }}>
      <ThreeCanvas width={width} height={height} camera={{ fov: pose.fov, near: pose.near, far: pose.far, position: pose.position }}>
        <GlobeCameraRig pose={pose} width={width} height={height} />
        <mesh material={material}>
          <sphereGeometry args={[1, SPHERE_SEGMENTS[0], SPHERE_SEGMENTS[1]]} />
        </mesh>
        <mesh material={haloMaterial} scale={1.045}>
          <sphereGeometry args={[1, 96, 48]} />
        </mesh>
      </ThreeCanvas>

      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <radialGradient id={`${safeId}-g3-vignette`} cx="50%" cy="46%" r="68%">
            <stop offset="56%" stopColor="rgba(0,0,0,0)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0.44)" />
          </radialGradient>
        </defs>

        {riverPaths.length > 0 && (
          <g opacity={0.78}>
            {riverPaths.map(r => (
              <path key={r.key} d={r.d} fill="none" stroke={isParchment ? "#4A90C2" : "#7FD1FF"} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
            ))}
          </g>
        )}

        {oceanLabels.length > 0 && (
          <g opacity={0.62}>
            {oceanLabels.map(o => (
              <text key={o.key} x={o.x} y={o.y} textAnchor="middle" fill={isParchment ? "#28587B" : "#9AC6E8"} fontFamily={CAPTION_FONT} fontStyle="italic" fontWeight={700} fontSize={17} letterSpacing={3}>
                {o.name}
              </text>
            ))}
          </g>
        )}

        {territoryLabels.map(t => (
          <g key={`terr-${t.idx}`} opacity={t.reveal}>
            <MapCountryName x={t.x} y={t.y} fontSize={t.fontSize} name={t.label} opacity={1} theme={theme} />
          </g>
        ))}

        {zoneGlyphs.map(z => (
          <g key={`zone-${z.idx}`}>
            {z.pulseD && <path d={z.pulseD} fill="none" stroke={z.zoneColor} strokeWidth={2.5} opacity={(1 - z.pulse) * 0.65 * z.zReveal} />}
            <circle cx={z.c.x} cy={z.c.y} r={6} fill={z.zoneColor} stroke="#1D1D1F" strokeWidth={2.5} opacity={z.zReveal} />
            {z.zone.label && z.placed && (
              <MapZoneLabel cx={z.placed.cx} cy={z.placed.cy} labelW={z.labelW} label={z.zone.label} color={z.zoneColor} opacity={Math.min(1, (z.zReveal - 0.5) * 2)} theme={theme} />
            )}
          </g>
        ))}

        {countryLabels.map(c => (
          <MapCountryName key={`clbl-${c.key}`} x={c.x} y={c.y} fontSize={c.fontSize} name={c.name} opacity={c.opacity} theme={theme} />
        ))}

        {routes.map(r => (
          <MapRouteGlyph key={`route-${r.idx}`} geom={r.geom} marker={r.marker} line={r.line} color={r.color} dashOffset={dashOffset} label={r.label} labelProgress={r.labelProgress} theme={theme} />
        ))}

        {projectedPins.map(({ pin, idx, px, py }, arrIdx) => {
          const layout = pinLayouts[arrIdx]!;
          if (!layout.visible) return null;
          return (
            <MapPinMarker key={`${pin.label}-${idx}`} pin={pin} idx={idx} px={px} py={py} layout={layout} pinStart={timeline.pinStartFrame(idx)} staticMode={staticMode} theme={theme} />
          );
        })}

        <rect x={0} y={0} width={width} height={height} fill={`url(#${safeId}-g3-vignette)`} />
      </svg>

      <GeoMapHud
        spec={spec}
        theme={theme}
        cam={cam}
        scalePxPerRad={(pose.pxPerDeg * 180) / Math.PI * Math.max(0.18, Math.cos((cam.lat * Math.PI) / 180))}
        progress={progress}
        staticMode={staticMode}
        safeId={`${safeId}-g3`}
        showInsetMap
      />
    </AbsoluteFill>
  );
};

