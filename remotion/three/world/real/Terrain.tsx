/** Finished ground of a described place: every surface it can have, and its layers where a slice cuts it. */
import React from "react";
import * as THREE from "three";
import { layerEnds, LAYERS, surfaceAtSpot as surfaceShares, SURFACES, type LandPlace } from "../../../lib/world/land";
import { frontEdge, frontOf, groundAt, wildGround } from "../../../lib/world/terrain";
import type { Pit, WorldState, WorldStyle } from "../../../lib/world/types";
import { NOISE, SAFE, STEADY } from "../../realistic/glsl";
import { sheet, spread, useGeometry } from "../Ground";

const POWER = 1.5;
/** How far land and water run on beyond the described place: into the haze. */
const BEYOND = 700;
/** Lines across and along the place, close together near its middle and wherever `near` asks for them. */
export function gridOf(place: LandPlace, edge: number, near: { x?: readonly number[]; z?: readonly number[] } = {}, cols = 290, rows = 165): { xs: number[]; zs: number[] } {
  const side = place.size[0] / 2 + BEYOND, back = place.size[1] / 2 + BEYOND, root = (n: number) => n ** (1 / POWER);
  const tidy = (lines: readonly number[], extra: readonly number[] = []) => [...lines, ...extra].sort((a, b) => a - b).filter((v, i, all) => i === 0 || v - all[i - 1]! > 0.02);
  const zs = [...spread(rows, -root(back), 0, POWER), ...spread(120, 0, root(frontOf(place)), POWER).slice(1)];
  return { xs: tidy(spread(cols, -root(side), root(side), POWER), near.x), zs: [...tidy(zs, near.z).filter(z => z < edge - 0.03), edge] };
}
/** Extra lines where the ground was dug, raised or broken. */
export function linesAt(pits: readonly Pit[], axis: "x" | "z"): number[] {
  return pits.flatMap(p => {
    const r = p.radius * 1.05, n = p.rise ? 26 : 10, all = Array.from({ length: 2 * n + 1 }, (_, i) => p[axis] + (r * (i - n)) / n);
    // A break is a step a few hands wide, so it needs lines of its own.
    if (p.rise?.broken !== undefined) for (let i = -8; i <= 8; i++) all.push(p[axis] + i * 0.09);
    if (p.pile) for (let i = -10; i <= 10; i++) all.push(p.pile[axis] + (p.radius * i) / 10);
    return all;
  });
}

/** Extra lines over landforms with a steep edge, so that a cliff is not a row of teeth. */
export const steepAt = (place: LandPlace, axis: 0 | 1): number[] => place.forms.filter(f => f.kind === "cliff" || f.kind === "shelf" || f.kind === "channel" || f.kind === "basin").flatMap(f => {
  const a = ((f.turn ?? 0) * Math.PI) / 180, [l, w] = f.kind === "cliff" ? [f.size[0], place.size[1]! * 1.2] : f.size;
  const half = Math.min(80, (Math.abs(l * (axis ? Math.sin(a) : Math.cos(a))) + Math.abs(w * (axis ? Math.cos(a) : Math.sin(a)))) / 2), step = Math.max(0.7, half / 90), n = Math.ceil(half / step);
  return Array.from({ length: 2 * n + 1 }, (_, i) => f.at[axis] + (i - n) * step);
});

const VERTEX = [
  ["#include <common>", "#include <common>\nattribute float aDug, aWild, aLevel, aDown, aGreen; varying vec3 vAt, vUp; varying float vDug, vWild, vLevel, vDown, vGreen;"],
  ["#include <begin_vertex>", "#include <begin_vertex>\nvAt = position; vUp = normal; vDug = aDug; vWild = aWild; vLevel = aLevel; vDown = aDown; vGreen = aGreen;"],
] as const;
const BUMP = `#include <normal_fragment_maps>
  { vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition); vec3 r1 = cross(b, normal), r2 = cross(normal, a); float det = dot(a, r1), px = length(fwidth(vAt));
    normal = steady(abs(det) * normal - sign(det) * smoothstep(0.14, 0.012, px) * (dFdx(gBump) * r1 + dFdy(gBump) * r2), normal); }`;

/** Rock in beds with joints: how bright, and how deep its cracks are. */
const ROCK = /* glsl */ `
  vec3 rocky(vec2 p, vec3 tone, float fine, float grit, out float deep){
    vec2 q = p + 0.9 * (vec2(fbm3(p * 0.4), fbm3(p * 0.4 + 8.0)) - 0.5); float bed = (q.y + 0.09 * q.x) * 0.55 + 0.7 * vn(vec2(q.y * 0.5, 2.0)), layer = floor(bed);
    float line = smoothstep(0.04, 0.0, min(fract(bed), 1.0 - fract(bed)) + 0.05 * fbm3(p * 2.0)) * smoothstep(0.35, 0.55, fbm3(p * 0.6 + 5.0)), joint = smoothstep(0.02, 0.0, abs(fbm(vec2(q.x * 0.5, q.y * 0.24) + layer * 3.7) - 0.5)) * smoothstep(0.4, 0.6, fbm3(p * 0.35 + 20.0));
    deep = max(line, joint); return tone * (0.74 + 0.32 * h1(vec2(layer, 3.0)) + 0.42 * (fbm(vec2(q.x * 0.5, q.y * 3.0)) - 0.3) + 0.32 * (fine - 0.4) + 0.2 * (grit - 0.5)) * mix(vec3(1.05, 1.0, 0.94), vec3(0.93, 0.98, 1.05), h1(vec2(layer, 8.0))) * (1.0 - 0.55 * deep); }`;

const TOP = /* glsl */ `
  vec2 g = vAt.xz; float far = length(vAt - cameraPosition), steep = 1.0 - normalize(vUp).y, broad = fbm(g * 0.11), mid = fbm(g * 0.8), fine = mix(0.5, fbm(g * 7.0), smoothstep(70.0, 14.0, far)), grit = mix(0.5, fbm(g * 38.0), smoothstep(18.0, 3.0, far));
  float w[${SURFACES.length}]; for (int i = 0; i < ${SURFACES.length}; i++) w[i] = 0.0;
  for (int i = 0; i < 8; i++) { if (i >= uCount) break;
    vec4 p = uPatch[i], l = uLimit[i]; float k = 1.0; vec2 o = g - p.xy; o = vec2(o.x * l.x + o.y * l.y, o.y * l.x - o.x * l.y); bool made = uKind[i] > ${SURFACES.indexOf("asphalt")}.0 - 0.5;
    if (p.z > 0.0) { if (!made) o += (vec2(fbm3(g * 0.35 + float(i)), fbm3(g * 0.35 + 30.0 + float(i))) - 0.5) * min(5.0, min(p.z, p.w)); vec2 e = abs(o) - p.zw; float d = max(e.x, e.y), soft = made ? 0.12 : min(2.0, min(p.z, p.w) * 0.35); k = smoothstep(soft, -soft, d + (made ? 0.1 * (fine - 0.5) : 0.5 * soft * (fine - 0.5))); }
    float y = vWild + 0.9 * (mid - 0.5) + 0.35 * (fine - 0.5); if (l.z > -900.0) k *= smoothstep(l.z - 0.3, l.z + 0.3, y); if (l.w < 900.0) k *= smoothstep(l.w + 0.3, l.w - 0.3, y);
    if (i == 0) k = 1.0; for (int j = 0; j < ${SURFACES.length}; j++) w[j] = w[j] * (1.0 - k) + (abs(float(j) - uKind[i]) < 0.5 ? k : 0.0); }
  // Nothing soft holds on where it is too steep.
  float bare = smoothstep(0.26, 0.42, steep + 0.16 * (mid - 0.5)); for (int j = 0; j < 6; j++) { if (j == ${SURFACES.indexOf("rock")}) continue; float lost = w[j] * bare * (j == ${SURFACES.indexOf("snow")} ? 0.85 : 1.0); w[j] -= lost; w[${SURFACES.indexOf("rock")}] += lost; }
  float under = smoothstep(0.1, -0.5, vAt.y - vLevel), wetRim = smoothstep(0.55, 0.0, vAt.y - vLevel + 0.3 * (mid - 0.5)) * step(-900.0, vLevel), soaked = 0.0;
  for (int i = 0; i < 2; i++) { vec4 s = uSoak[i]; if (uSoakWay[i].w < 0.5) continue; float along = dot(g - s.xy, s.zw); soaked = max(soaked, smoothstep(1.5, -1.5, along - uSoakWay[i].x + 3.0 * (mid - 0.5)) * smoothstep(0.4, -0.4, vAt.y - uSoakWay[i].y)); }
  float damp = max(max(wetRim, soaked), uWet * 0.7), bump = 0.0, rough = 0.0; vec3 col = vec3(0.0); float k, blade = mix(0.5, max(vn(g * vec2(90.0, 24.0) + fine * 5.0), vn(g * vec2(26.0, 100.0) + 7.0)), smoothstep(20.0, 4.0, far));
  // Each surface is only worked out where it shows.
  k = w[0] + w[1]; if (k > 0.004) { float dry = w[1] / k; vec3 lawn = mix(mix(uGrass, uDry, 0.45 * smoothstep(0.42, 0.75, broad) + 0.25 * (mid - 0.5)), mix(uDry, uDry * vec3(1.18, 1.08, 0.86), broad), dry);
    lawn *= (0.50 + 0.5 * fine + 0.22 * blade) * (0.72 + 0.36 * broad); lawn = mix(lawn, uEarth * (0.6 + 0.5 * fine), smoothstep(0.60, 0.74, mid + 0.12 * dry) * (0.25 + 0.35 * dry)); lawn = mix(lawn, mix(uLeaf, uDry, dry) * (0.4 + 0.75 * fbm(g * 0.5)) * (0.75 + 0.5 * vn(g * 1.6)), smoothstep(70.0, 150.0, far) * 0.7);
    lawn = mix(lawn, uMud * (0.6 + 0.6 * fine), soaked * 0.35); col += k * lawn; bump += k * (0.05 * fine + 0.006 * blade); rough += k * 0.95; }
  k = w[2]; if (k > 0.004) { float rip = 0.5 + 0.5 * sin((g.x + fbm3(g * 0.5) * 2.4) * 22.0 + fbm3(g * 2.0) * 4.0); rip *= smoothstep(26.0, 7.0, far) * smoothstep(0.35, 0.65, broad); vec4 st = far < 26.0 ? stones(g * 7.0, 0.05) : vec4(0.0); float line = smoothstep(0.35, 0.0, abs(vAt.y - vLevel - 0.75 - 0.4 * (broad - 0.5))) * smoothstep(0.5, 0.62, fbm(g * 3.0)) * (1.0 - under);
    vec3 s = uSand * (0.78 + 0.16 * broad + 0.14 * mid + 0.10 * (grit - 0.5) + 0.05 * rip); s = mix(s, uEarth * 0.6, 0.35 * line); s = mix(s, uRock * (0.6 + 0.8 * st.w), st.z * 0.8); s = mix(s, s * vec3(0.72, 0.80, 0.74) * (0.82 + 0.3 * mid), under * 0.6); col += k * s; bump += k * (0.012 * rip + 0.02 * fine + 0.02 * st.z); rough += k * 0.94; }
  k = w[3]; if (k > 0.004) { float drift = fbm(g * vec2(0.22, 0.5)); vec3 s = uSnow * mix(vec3(0.80, 0.87, 0.97), vec3(1.0), smoothstep(0.3, 0.6, drift)) * (0.92 + 0.08 * fine); col += k * s; bump += k * (0.10 * drift + 0.012 * fine); rough += k * 0.72; }
  k = w[4]; if (k > 0.004) { float deep; vec3 s = rocky(vec2(g.x + g.y * 0.6, vAt.y * 1.1 + g.y * 0.35), uRock, fine, grit, deep); vec4 st = far < 60.0 ? stones(g * 1.1, 0.30) : vec4(0.0); s = mix(s, uRock * (0.55 + 0.6 * st.w) * (0.8 + 0.4 * fine), st.z * 0.7); s = mix(s, uGrass * 0.55, smoothstep(0.55, 0.7, mid) * 0.35 * (1.0 - under) * step(w[3], 0.05)); col += k * s; bump += k * (0.06 * mid + 0.03 * fine - 0.05 * deep + 0.08 * st.z); rough += k * 0.86; }
  k = w[5]; if (k > 0.004) { float pool = smoothstep(0.58, 0.68, broad + 0.2 * (mid - 0.5)); vec3 s = uMud * (0.62 + 0.45 * mid + 0.25 * grit) * (1.0 - 0.35 * pool); col += k * s; bump += k * (1.0 - pool) * (0.05 * mid + 0.03 * fine); rough += k * mix(0.8, 0.25, pool); }
  k = w[6]; if (k > 0.004) { float chip = mix(0.5, vn(g * 60.0) * 0.6 + vn(g * 150.0) * 0.4, smoothstep(14.0, 3.0, far)), crack = smoothstep(0.006, 0.0, abs(fbm(g * 0.7 + 4.0) - 0.5)) * smoothstep(20.0, 7.0, far) * smoothstep(0.48, 0.6, fbm3(g * 0.25 + 9.0)); vec3 s = uAsphalt * (0.80 + 0.22 * broad + 0.18 * mid + 0.25 * (chip - 0.5)) * (1.0 - 0.6 * crack);
    s = mix(s, vec3(0.80, 0.78, 0.70) * (0.75 + 0.3 * fine), uLine(g) * smoothstep(0.30, 0.42, fine + 0.25)); s = mix(s, uSand * 0.6, smoothstep(0.62, 0.85, mid) * 0.16); col += k * s; bump += k * (0.004 * chip - 0.01 * crack); rough += k * 0.88; }
  k = w[7]; if (k > 0.004) { vec2 q = g / 3.0; vec2 f = abs(fract(q) - 0.5); float joint = smoothstep(0.488, 0.497, max(f.x, f.y)) * smoothstep(50.0, 20.0, far); vec3 s = uConcrete * (0.80 + 0.2 * broad + 0.14 * mid + 0.12 * (grit - 0.5) + 0.06 * h1(floor(q))) * (1.0 - 0.5 * joint); col += k * s; bump += k * (0.004 * fine - 0.01 * joint); rough += k * 0.86; }
  col = mix(col, uEarth * (0.5 + 0.5 * fine + 0.55 * grit), vDug); bump = mix(bump, 0.05 * fine + 0.02 * grit, vDug); rough = mix(rough, 0.95, vDug);
  col *= 1.0 - 0.42 * damp * (1.0 - 0.6 * w[3]) * (1.0 - 0.45 * (w[0] + w[1])); gRough = mix(rough, 0.42, damp * (1.0 - 0.8 * (w[0] + w[1]))); gBump = bump * (1.0 - 0.4 * wetRim);`;

const FACE = /* glsl */ `
  vec2 g = vec2(vAt.x, vAt.y); float wob = 0.6 * (fbm(vec2(g.x * 0.3, 3.0)) - 0.5) + 0.25 * (fbm(vec2(g.x * 1.7, 9.0)) - 0.5), fine = fbm(g * 6.0), grit = fbm(g * 40.0), d = vDown, dw = vDown + wob * smoothstep(0.0, 1.0, vDown);
  int at = 0; float from = 0.0; for (int i = 0; i < 4; i++) { if (i + 1 < uLayers && dw > uEnds[i]) { at = i + 1; from = uEnds[i]; } } float kind = uLayer[at], rim = at > 0 ? smoothstep(0.22, 0.0, dw - from) : 0.0;
  vec3 col; float bump, rough = 0.95, deep = 0.0;
  if (kind < 0.5) { vec4 sm = stones(g * 5.5 + 3.0, 0.16); col = uSoil * 0.72 * (0.6 + 0.45 * fine + 0.4 * grit); col = mix(col, uRock * (0.5 + 0.6 * sm.w), sm.z * 0.6); bump = 0.03 * fine + 0.02 * sm.z; }
  else if (kind < 1.5) { float band = fbm(vec2(g.x * 0.18, (g.y + wob) * 3.6)); col = uSand * (0.62 + 0.42 * band + 0.16 * (fine - 0.5) + 0.22 * (grit - 0.5)); bump = 0.02 * band + 0.008 * grit; }
  else if (kind < 2.5) { float band = fbm(vec2(g.x * 0.22, (g.y + wob) * 2.4)); vec4 sm = stones(g * 3.6 + 3.0, 0.10); col = mix(uClay, uClay * vec3(0.78, 0.72, 0.68), smoothstep(0.35, 0.6, band)) * (0.66 + 0.4 * fine + 0.22 * grit); col = mix(col, uRock * (0.6 + 0.6 * sm.w), sm.z * 0.8); bump = 0.03 * fine + 0.02 * sm.z; }
  else if (kind < 3.5) { vec4 st = stones(g * 1.9, 0.62), sm = stones(g * 5.0 + 3.0, 0.7); col = uGravel * (0.45 + 0.4 * fine); col = mix(col, uGravel * (0.65 + 0.6 * sm.w), sm.z); col = mix(col, mix(uGravel, uRock, st.w) * (0.6 + 0.6 * st.w), st.z); bump = 0.04 * st.z + 0.02 * sm.z; }
  else { bool dark = kind > 4.5; vec2 p = dark ? vec2(g.y * 0.8, g.x) : g; col = rocky(p * (dark ? 1.3 : 0.8), dark ? uBasalt : uRock, fine, grit, deep); bump = 0.05 * fbm(g * 1.8) - 0.05 * deep; rough = 0.82; }
  // Where two layers meet, a dark damp line; deep down it gets dimmer.
  col *= (1.0 - 0.35 * rim) * mix(1.0, 0.62, smoothstep(8.0, 60.0, d)); col = mix(col, uSoil * 0.45 * (0.7 + 0.6 * grit), smoothstep(0.32, 0.12, d + 0.3 * wob) * vGreen); col = mix(col, uGrass * (0.6 + 0.6 * fine), smoothstep(0.12, 0.05, d) * vGreen);
  // A fault: broken rock along the line where one side has moved.
  for (int i = 0; i < 2; i++) if (uFault[i].y > 0.0) { float off = abs(g.x - uFault[i].x + 0.10 * d + 0.7 * (fbm(vec2(g.y * 0.5, 4.0)) - 0.5)), wide = 0.28 + 0.03 * d; col *= 1.0 - 0.72 * uFault[i].y * smoothstep(wide, wide * 0.25, off) * (0.55 + 0.45 * fine) * smoothstep(34.0, 10.0, d); }
  gRough = rough; gBump = bump;`;

type Now = { soaked: WorldState["soaked"]; wet: number; faults: readonly Pit[] };
function useGround(body: string, name: string, finish: WorldStyle["finish"], place: LandPlace): { material: THREE.MeshStandardMaterial; set: (s: Now) => void } {
  return React.useMemo(() => {
    const c = (hex: string) => ({ value: new THREE.Color(hex) });
    const v4 = (n: number) => ({ value: Array.from({ length: n }, () => new THREE.Vector4()) });
    const own = {
      uGrass: c(finish.grass), uDry: c(finish.dry_grass), uSoil: c(finish.soil), uEarth: c(finish.soil), uClay: c(finish.clay), uRock: c(finish.rock), uLeaf: c(finish.leaf), uSand: c(finish.sand), uSnow: c(finish.snow), uMud: c(finish.mud),
      uAsphalt: c(finish.asphalt), uConcrete: c(finish.concrete), uGravel: c(finish.gravel), uBasalt: c(finish.basalt),
      uWet: { value: 0 }, uCount: { value: place.surfaces.length }, uPatch: v4(8), uLimit: v4(8), uKind: { value: Array.from({ length: 8 }, (_, i) => (place.surfaces[i] ? SURFACES.indexOf(place.surfaces[i].material) : 0)) },
      uSoak: v4(2), uSoakWay: v4(2), uLayers: { value: place.layers.length }, uEnds: { value: Array.from({ length: 5 }, (_, i) => Math.min(1e4, layerEnds(place)[i]?.to ?? 1e4)) }, uLayer: { value: Array.from({ length: 5 }, (_, i) => (place.layers[i] ? LAYERS.indexOf(place.layers[i].material) : 0)) },
      uFault: { value: [new THREE.Vector2(), new THREE.Vector2()] },
    };
    place.surfaces.forEach((s, i) => {
      const a = ((s.turn ?? 0) * Math.PI) / 180;
      own.uPatch.value[i]!.set(s.at?.[0] ?? 0, s.at?.[1] ?? 0, s.size ? s.size[0] / 2 : 0, s.size ? s.size[1] / 2 : 0);
      own.uLimit.value[i]!.set(Math.cos(a), Math.sin(a), s.above ?? -1000, s.below ?? 1000);
    });
    // A line down the middle of each road, broken every few metres.
    const roads = place.surfaces.filter(s => s.material === "asphalt" && s.at && s.size && Math.min(...s.size) > 3 && Math.max(...s.size) > 3 * Math.min(...s.size)).map(s => {
      const a = ((s.turn ?? 0) * Math.PI) / 180, [x, z] = s.at!, f = (n: number) => n.toFixed(4), o = `vec2 o = g - vec2(${f(x)}, ${f(z)}); o = vec2(o.x * ${f(Math.cos(a))} + o.y * ${f(Math.sin(a))}, o.y * ${f(Math.cos(a))} - o.x * ${f(Math.sin(a))});`;
      const [across, along] = s.size![0] < s.size![1] ? ["o.x", "o.y"] : ["o.y", "o.x"];
      return `{ ${o} m = max(m, smoothstep(0.075, 0.045, abs(${across})) * step(fract(${along} / 5.0), 0.5)); }`;
    });
    const material = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide, envMapIntensity: 0.5 });
    material.onBeforeCompile = p => {
      Object.assign(p.uniforms, own);
      for (const [from, to] of VERTEX) p.vertexShader = p.vertexShader.replace(from, to);
      p.fragmentShader = p.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying vec3 vAt, vUp; varying float vDug, vWild, vLevel, vDown, vGreen; uniform vec3 uGrass, uDry, uSoil, uEarth, uClay, uRock, uLeaf, uSand, uSnow, uMud, uAsphalt, uConcrete, uGravel, uBasalt; uniform float uWet, uKind[8], uEnds[5], uLayer[5]; uniform int uCount, uLayers; uniform vec4 uPatch[8], uLimit[8], uSoak[2], uSoakWay[2]; uniform vec2 uFault[2]; float gBump, gRough;\n${NOISE}${STEADY}${ROCK}\nfloat uLine(vec2 g){ float m = 0.0; ${roads.join(" ")} return m; }`)
        .replace("#include <color_fragment>", `#include <color_fragment>\n{ ${body} diffuseColor.rgb = col; }`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = gRough;")
        .replace("#include <normal_fragment_maps>", BUMP)
        .replace("#include <opaque_fragment>", SAFE);
      // A cut is there to be read, so haze takes less of it.
      if (name === "cut") p.fragmentShader = p.fragmentShader.replace("#include <fog_fragment>", "gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 0.55 * smoothstep(fogNear, fogFar * 1.5, vFogDepth));");
    };
    material.customProgramCacheKey = () => `terrain-${name}-${roads.join("")}`;
    return {
      material, set: s => {
        own.uWet.value = s.wet;
        own.uSoak.value.forEach((v, i) => { const k = s.soaked.at(-1 - i); if (k) { v.set(...k.from, ...k.way); own.uSoakWay.value[i]!.set(k.to, k.high, 0, 1); } else own.uSoakWay.value[i]!.set(0, 0, 0, 0); });
        own.uFault.value.forEach((v, i) => { const f = s.faults[i]; if (f) v.set(f.x, f.amount); else v.set(0, 0); });
      },
    };
  }, [body, name, finish, place]);
}

const withNumbers = (g: THREE.BufferGeometry, name: string, at: (x: number, y: number, z: number) => number) => {
  const p = g.getAttribute("position");
  return g.setAttribute(name, new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => at(p.getX(i), p.getY(i), p.getZ(i))), 1));
};
const DEEPEST = 420;

export const RealTerrain: React.FC<{ place: LandPlace; state: WorldState; finish: WorldStyle["finish"] }> = ({ place, state, finish }) => {
  const edge = frontEdge(state.slice, frontOf(place)), { pits } = state;
  const where = JSON.stringify(pits.map(p => [p.x, p.z, p.radius, p.pile]));
  const { xs, zs } = React.useMemo(() => gridOf(place, edge, { x: [...linesAt(pits, "x"), ...steepAt(place, 0)], z: [...linesAt(pits, "z"), ...steepAt(place, 1)] }), [place, edge, where]); // eslint-disable-line react-hooks/exhaustive-deps
  const levels = state.waters.map(w => Math.round(w.y * 50) / 50);
  const key = JSON.stringify([place, pits, edge, levels]);
  const rises = pits.filter(p => p.rise);
  const levelAt = (x: number, z: number) => place.water.reduce((y, b, i) => (!b.area || (Math.abs(x - b.area.at[0]) < b.area.size[0] / 2 && Math.abs(z - b.area.at[1]) < b.area.size[1] / 2) ? Math.max(y, levels[i]!) : y), -1000);
  const top = useGeometry(() => {
    const g = sheet(xs.length - 1, zs.length - 1, (c, r) => [xs[c]!, groundAt(place, pits, xs[c]!, zs[r]!), zs[r]!]);
    withNumbers(g, "aDug", (x, y, z) => (rises.length === pits.length ? 0 : THREE.MathUtils.smoothstep(Math.abs(y - groundAt(place, rises, x, z)), 0.015, 0.09)));
    withNumbers(g, "aWild", (x, _y, z) => wildGround(place, x, z));
    withNumbers(g, "aLevel", (x, _y, z) => levelAt(x, z));
    withNumbers(g, "aGreen", () => 0);
    return withNumbers(g, "aDown", () => 0);
  }, key);
  const green = place.surfaces.some(s => s.material === "grass" || s.material === "dry-grass");
  const face = useGeometry(() => {
    const rows = 60;
    const g = sheet(xs.length - 1, rows, (c, r) => { const y = groundAt(place, pits, xs[c]!, edge); return [xs[c]!, y - DEEPEST * (r / rows) ** 2, edge]; });
    const n = g.getAttribute("normal");
    for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0, 1);
    for (const name of ["aDug", "aWild", "aLevel"]) withNumbers(g, name, () => 0);
    withNumbers(g, "aGreen", x => { if (!green) return 0; const y = wildGround(place, x, edge); return grassy(place, x, y, edge) * (y > levelAt(x, edge) + 0.3 ? 1 : 0); });
    // Layers keep to the ground as it was, so a hole cuts into them; raised ground takes them along.
    return withNumbers(g, "aDown", (x, y) => groundAt(place, rises, x, edge) - y);
  }, `f${key}`);
  const ground = useGround(TOP, "land", finish, place), cut = useGround(FACE, "cut", finish, place);
  const now: Now = { soaked: state.soaked, wet: state.rain, faults: rises.filter(p => p.rise!.broken !== undefined) };
  ground.set(now);
  cut.set({ ...now, wet: 0 });
  return <>
    {/* After everything solid, so that ground hidden behind it is never worked out. */}
    <mesh geometry={top} material={ground.material} renderOrder={1} receiveShadow castShadow />
    {state.slice > 0 && <mesh geometry={face} material={cut.material} renderOrder={1} receiveShadow />}
  </>;
};

const grassy = (p: LandPlace, x: number, y: number, z: number): number => { const s = surfaceShares(p, x, y, z); return Math.min(1, s.grass + s["dry-grass"]); };
