/** Finished ground: grass, a worn track, muddy banks and a stony bed, with layers of soil and rock where a slice cuts it. */
import React from "react";
import * as THREE from "three";
import { frontEdge, groundAt, rockTop, wildGround } from "../../../lib/world/terrain";
import type { Pit, RiverPlace as Place, WorldState, WorldStyle } from "../../../lib/world/types";
import { NOISE, SAFE, STEADY } from "../../realistic/glsl";
import { BACK, FRONT, SIDE, sheet, spread, useGeometry } from "../Ground";

/** Extra lines where there is a hole or a pile, so that small ones have a shape. */
function finer(lines: number[], spots: readonly { at: number; r: number }[]): number[] {
  const all = new Set(lines);
  for (const { at, r } of spots) for (let i = -9; i <= 9; i++) all.add(at + (r * i) / 9);
  const sorted = [...all].filter(v => v >= lines[0]! && v <= lines.at(-1)!).sort((a, b) => a - b);
  return sorted.filter((v, i) => i === 0 || v - sorted[i - 1]! > 0.02);
}
const spots = (pits: readonly Pit[], axis: "x" | "z") => pits.flatMap(p => [{ at: p[axis], r: p.radius * 1.05 }, ...(p.pile ? [{ at: p.pile[axis], r: p.radius }] : [])]);

const VERTEX = [
  ["#include <common>", "#include <common>\nattribute float aDug, aDown; varying vec3 vAt, vUp; varying float vDug, vDown;"],
  ["#include <begin_vertex>", "#include <begin_vertex>\nvAt = position; vUp = normal; vDug = aDug; vDown = aDown;"],
] as const;
const BUMP = `#include <normal_fragment_maps>
  { vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition); vec3 r1 = cross(b, normal), r2 = cross(normal, a); float det = dot(a, r1), px = length(fwidth(vAt));
    normal = steady(abs(det) * normal - sign(det) * smoothstep(0.14, 0.012, px) * (dFdx(gBump) * r1 + dFdy(gBump) * r2), normal); }`;

const TOP = /* glsl */ `
  vec2 g = vAt.xz; float far = length(vAt - cameraPosition), slope = 1.0 - normalize(vUp).y, broad = fbm(g * 0.13), mid = fbm(g * 0.9), fine = mix(0.5, fbm(g * 7.0), smoothstep(60.0, 12.0, far));
  float grit = mix(0.5, fbm(g * 38.0), smoothstep(16.0, 3.0, far)), off = abs(g.y + 1.0 * (fbm3(vec2(g.x * 0.12, 4.0)) - 0.5) - 0.2);
  // Lush on the flat, thinning to bare earth down the bank and along the track to the bridge.
  float blade = mix(0.5, max(vn(g * vec2(90.0, 24.0) + fine * 5.0), vn(g * vec2(26.0, 100.0) + 7.0)), smoothstep(20.0, 4.0, far));
  vec3 lawn = mix(uGrass, uDry, 0.55 * smoothstep(0.42, 0.75, broad) + 0.25 * (mid - 0.5)) * (0.50 + 0.5 * fine + 0.22 * blade) * (0.70 + 0.34 * broad);
  vec3 wood = uLeaf * (0.35 + 0.75 * fbm(g * 0.55)) * (0.7 + 0.6 * vn(g * 1.7)); lawn = mix(lawn, wood, smoothstep(55.0, 95.0, length(g)) * 0.9);
  vec3 earth = mix(uSoil, uClay, smoothstep(0.35, 0.7, mid)) * (0.62 + 0.42 * fine + 0.4 * grit);
  float grown = smoothstep(-0.75, -0.05, vAt.y + 0.7 * (mid - 0.5) + 0.25 * (fine - 0.5)), track = smoothstep(2.6, 1.7, off + 0.9 * (mid - 0.5)) * step(uHalf - 1.0, abs(g.x)) * smoothstep(60.0, 40.0, abs(g.x));
  float rut = smoothstep(0.42, 0.1, abs(abs(off) - 0.85)); grown *= 1.0 - track * mix(0.62, 0.96, rut);
  // Stones cost the most, so they are only worked out where they show.
  float stony = smoothstep(-0.5, -1.4, vAt.y) * smoothstep(40.0, 14.0, far); vec4 st = vec4(0.0), sm = vec4(0.0); if (stony > 0.0) { st = stones(g * 2.6, 0.55); sm = stones(g * 8.0, 0.4); }
  vec3 bed = mix(uBed, uSoil, 0.35 * mid) * (0.66 + 0.4 * fine + 0.25 * grit); bed = mix(bed, uRock * (0.55 + 0.7 * sm.w), sm.z * 0.8 * stony); bed = mix(bed, mix(uRock, uBed, 0.3 * st.w) * (0.5 + 0.75 * st.w), st.z * stony);
  vec3 col = mix(mix(earth, bed, smoothstep(-0.45, -1.2, vAt.y + 0.5 * (mid - 0.5))), lawn, grown);
  col = mix(col, uSoil * (0.5 + 0.5 * fine + 0.55 * grit), vDug);
  float damp = max(smoothstep(0.30, 0.0, vAt.y - uWater + 0.15 * (fine - 0.5)), uWet * 0.7); col *= 1.0 - 0.42 * damp * (1.0 - 0.5 * grown);
  gRough = mix(0.95, 0.5, damp * (1.0 - grown)); gBump = mix(0.05 * fine + 0.008 * grit, 0.05 * fine + 0.006 * blade, grown) + (0.05 * st.z + 0.016 * sm.z) * stony - 0.05 * track * rut + vDug * (0.05 * fine + 0.02 * grit);`;

const FACE = /* glsl */ `
  vec2 g = vec2(vAt.x, vAt.y); float d = vDown, wob = 0.5 * (fbm(vec2(g.x * 0.35, 3.0)) - 0.5), fine = fbm(g * 6.0), grit = fbm(g * 40.0), rock = smoothstep(0.05, -0.05, g.y - uRockTop - 0.35 * wob - 0.12 * (fbm(vec2(g.x * 2.5, 9.0)) - 0.5));
  // Dark topsoil, then paler earth in bands with stones in it, then solid jointed rock.
  vec3 earth = uSoil, stone = uRock; vec4 st = vec4(0.0), sm = vec4(0.0); float line = 0.0, joint = 0.0, rough = 0.0;
  if (rock < 1.0) {
  float top = smoothstep(0.55, 0.3, d + 0.35 * wob), band = fbm(vec2(g.x * 0.25, (g.y + wob) * 3.2)); earth = mix(uSoil, uClay, smoothstep(0.3, 0.62, band)) * (0.62 + 0.4 * fine + 0.35 * grit); earth = mix(earth, uSoil * 0.52 * (0.7 + 0.6 * grit), top);
  st = stones(g * 1.9, 0.34); sm = stones(g * 5.5 + 3.0, 0.3); earth = mix(earth, uRock * (0.6 + 0.6 * st.w), st.z * (1.0 - top) * 0.92); earth = mix(earth, uRock * (0.55 + 0.7 * sm.w), sm.z * (1.0 - top) * 0.75);
  }
  if (rock > 0.0) {
  // Beds of uneven thickness, dipping a little, with cracks that wander and stop.
  vec2 q = g + 0.9 * (vec2(fbm3(g * 0.4), fbm3(g * 0.4 + 8.0)) - 0.5); float bed = (q.y + 0.09 * q.x) * 0.8 + 0.7 * vn(vec2(q.y * 0.7, 2.0)), layer = floor(bed); line = smoothstep(0.045, 0.0, min(fract(bed), 1.0 - fract(bed)) + 0.05 * fbm3(g * 2.0)) * smoothstep(0.35, 0.55, fbm3(g * 0.6 + 5.0));
  joint = smoothstep(0.02, 0.0, abs(fbm(vec2(q.x * 0.55, q.y * 0.28) + layer * 3.7) - 0.5)) * smoothstep(0.4, 0.6, fbm3(g * 0.35 + 20.0));
  stone = uRock * (0.72 + 0.34 * h1(vec2(layer, 3.0)) + 0.42 * (fbm(vec2(q.x * 0.5, q.y * 3.0)) - 0.3) + 0.35 * (fine - 0.4) + 0.2 * (grit - 0.5)) * mix(vec3(1.05, 1.0, 0.94), vec3(0.93, 0.98, 1.05), h1(vec2(layer, 8.0))) * (1.0 - 0.55 * max(line, joint)); rough = fbm(g * 1.8);
  }
  vec3 col = mix(earth, stone, rock); col *= 1.0 - 0.5 * smoothstep(0.16, 0.0, abs(g.y - uRockTop - 0.35 * wob - 0.05)) * (1.0 - rock); col = mix(col, uGrass * (0.6 + 0.6 * fine), smoothstep(0.10, 0.04, d) * step(uWater, g.y));
  gRough = mix(0.96, 0.8, rock); gBump = mix(0.03 * fine + 0.008 * grit + 0.05 * st.z + 0.02 * sm.z, 0.05 * rough - 0.05 * max(line, joint) + 0.006 * grit, rock);`;

function useGround(body: string, name: string, finish: WorldStyle["finish"], place: Place): { material: THREE.MeshStandardMaterial; set: (water: number, wet: number) => void } {
  return React.useMemo(() => {
    const c = (hex: string) => ({ value: new THREE.Color(hex) });
    const own = {
      uGrass: c(finish.grass), uDry: c(finish.dry_grass), uSoil: c(finish.soil), uClay: c(finish.clay), uBed: c(finish.bed), uRock: c(finish.rock), uLeaf: c(finish.leaf),
      uWater: { value: 0 }, uWet: { value: 0 }, uHalf: { value: place.width / 2 }, uRockTop: { value: rockTop(place) },
    };
    const material = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide, envMapIntensity: 0.5 });
    material.onBeforeCompile = p => {
      Object.assign(p.uniforms, own);
      for (const [from, to] of VERTEX) p.vertexShader = p.vertexShader.replace(from, to);
      p.fragmentShader = p.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying vec3 vAt, vUp; varying float vDug, vDown; uniform vec3 uGrass, uDry, uSoil, uClay, uBed, uRock, uLeaf; uniform float uWater, uWet, uHalf, uRockTop; float gBump, gRough;\n${NOISE}${STEADY}`)
        .replace("#include <color_fragment>", `#include <color_fragment>\n{ ${body} diffuseColor.rgb = col; }`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = gRough;")
        .replace("#include <normal_fragment_maps>", BUMP)
        .replace("#include <opaque_fragment>", SAFE);
    };
    material.customProgramCacheKey = () => `world-${name}`;
    return { material, set: (water, wet) => { own.uWater.value = water; own.uWet.value = wet; } };
  }, [body, name, finish, place]);
}

const withNumbers = (g: THREE.BufferGeometry, name: string, at: (x: number, y: number, z: number, i: number) => number) => {
  const p = g.getAttribute("position");
  return g.setAttribute(name, new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => at(p.getX(i), p.getY(i), p.getZ(i), i)), 1));
};

export const RealLand: React.FC<{ place: Place; state: WorldState; finish: WorldStyle["finish"] }> = ({ place, state, finish }) => {
  const edge = frontEdge(state.slice);
  const { pits } = state;
  const where = JSON.stringify(pits.map(p => [p.x, p.z, p.radius, p.pile]));
  const xs = React.useMemo(() => finer(spread(190, -(SIDE ** (1 / 1.8)), SIDE ** (1 / 1.8), 1.8), spots(pits, "x")), [where]); // eslint-disable-line react-hooks/exhaustive-deps
  const zs = React.useMemo(() => [
    ...finer([...spread(150, -((-BACK) ** (1 / 1.8)), 0, 1.8), ...spread(110, 0, FRONT ** (1 / 1.8), 1.8).slice(1)], spots(pits, "z")).filter(z => z < edge - 0.03), edge,
  ], [edge, where]); // eslint-disable-line react-hooks/exhaustive-deps
  const key = JSON.stringify([place, pits, edge]);
  const top = useGeometry(() => {
    const g = sheet(xs.length - 1, zs.length - 1, (c, r) => [xs[c]!, groundAt(place, pits, xs[c]!, zs[r]!), zs[r]!]);
    withNumbers(g, "aDug", (x, y, z) => THREE.MathUtils.smoothstep(Math.abs(y - wildGround(place, x, z)), 0.015, 0.09));
    return withNumbers(g, "aDown", () => 0);
  }, key);
  const face = useGeometry(() => {
    const rows = 40;
    const g = sheet(xs.length - 1, rows, (c, r) => { const y = groundAt(place, pits, xs[c]!, edge); return [xs[c]!, y + (rockTop(place) - 40 - y) * (r / rows) ** 2, edge]; });
    const n = g.getAttribute("normal");
    for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0, 1);
    withNumbers(g, "aDug", () => 0);
    return withNumbers(g, "aDown", (x, y) => groundAt(place, pits, x, edge) - y);
  }, `f${key}`);
  const ground = useGround(TOP, "land", finish, place), cut = useGround(FACE, "cut", finish, place);
  ground.set(state.water.y, state.rain);
  cut.set(state.water.y, 0);
  return <>
    {/* After everything solid, so that ground hidden behind it is never worked out. */}
    <mesh geometry={top} material={ground.material} renderOrder={1} receiveShadow castShadow />
    <mesh geometry={face} material={cut.material} renderOrder={1} receiveShadow />
  </>;
};
