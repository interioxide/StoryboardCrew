/**
 * Draws the houses of `lib/realisticHouse.ts`. Every surface is worked out for each pixel in metres, so close-ups stay
 * sharp, and it uses the scene's own light, shadow and fog. Windows light up with `lit`.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { buildHouse, type House, type HouseOptions, type HousePattern } from "../../lib/realisticHouse";
import { NOISE, NOISE_3D, SAFE, STEADY, WOOD } from "./glsl";

/** Given `s` metres along and up the face, `P` metres on the house, `near(x)` 1 while a detail x metres wide shows. */
const PATTERN: Record<HousePattern, string> = {
  sawali: `vec2 q = s / 0.028, c = floor(q), f = fract(q); float over = step(mod(c.x + c.y * 2.0, 4.0), 1.5), id = over > 0.5 ? h1(vec2(floor(c.y), floor((c.x + 1.0) / 4.0))) : h1(vec2(floor(c.x), floor(c.y / 4.0) + 50.0)); float across = over > 0.5 ? f.y : f.x, edge = smoothstep(0.0, 0.2, min(across, 1.0 - across)), fine = vn(over > 0.5 ? s * vec2(40.0, 900.0) : s * vec2(900.0, 40.0));
    float n = near(0.028), age = fbm(s * 1.4 + 3.0); tint = vec3(mix(0.84, (0.52 + 0.48 * edge) * (0.74 + 0.42 * id) * (0.88 + 0.2 * fine), n) * (0.7 + 0.55 * age)); tint = mix(tint, tint * vec3(0.8, 0.84, 0.88), smoothstep(0.45, 0.7, age)); bump = 0.004 * edge * n * (over > 0.5 ? 1.0 : 0.75); rough = 0.72;`,
  bamboo: `float seg = s.x / 0.31, node = min(fract(seg), 1.0 - fract(seg)) * 0.31, line = smoothstep(0.009, 0.002, node), fine = vn(s * vec2(16.0, 700.0)); tint = vec3((0.78 + 0.3 * vn(s * vec2(3.0, 30.0))) * (0.9 + 0.18 * fine * near(0.004)) * (1.0 - 0.5 * line * near(0.012)) * (0.88 + 0.2 * h1(vec2(floor(seg), 3.0)))); bump = 0.003 * smoothstep(0.02, 0.0, node) * near(0.02); rough = 0.48;`,
  thatch: `float a = vn(vec2(s.x * 95.0, s.y * 3.4)), b = vn(vec2(s.x * 260.0 + s.y * 9.0, s.y * 7.0)), c = vn(vec2(s.x * 28.0, s.y * 1.7)); float n = near(0.01), hair = mix(0.5, 0.6 * a + 0.4 * b, n), old = fbm(s * vec2(1.1, 0.8) + uSeed * 9.0), rot = smoothstep(0.55, 0.75, fbm(s * vec2(2.6, 0.9) + 20.0));
    tint = vec3((0.42 + 0.85 * hair) * (0.72 + 0.45 * c) * (0.72 + 0.5 * old)); tint = mix(tint, vec3(dot(tint, vec3(0.33))) * vec3(1.02, 1.0, 0.95), 0.45 * old); tint *= 1.0 - 0.35 * rot; bump = 0.02 * c * near(0.05) + 0.009 * hair * n; rough = 0.97;`,
  tiles: `float row = floor(s.y / 0.3), col = floor(s.x / 0.19), id = h1(vec2(row, col) + uSeed * 9.0), burn = fbm(s * 7.0), moss = smoothstep(0.52, 0.72, fbm(s * vec2(1.3, 1.0) + 31.0)) * smoothstep(0.35, 0.6, vn(s * 34.0)); tint = vec3(0.62 + 0.55 * id) * (0.72 + 0.5 * burn); tint *= mix(vec3(1.0), vec3(1.08, 0.98, 0.86), h1(vec2(col, row + 7.0))); diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.33, 0.35, 0.24)), 0.5 * moss); bump = 0.002 * burn * near(0.06) + 0.004 * moss * near(0.02); rough = 0.84;`,
  shingles: `float row = floor(s.y / 0.16), fy = fract(s.y / 0.16), off = h1(vec2(row, 1.0)) * 0.3, x = (s.x + off) / 0.15, col = floor(x), fx = fract(x), id = h1(vec2(col, row)); float n = near(0.05), gap = smoothstep(0.05, 0.0, min(fx, 1.0 - fx)), foot = smoothstep(0.16, 0.0, fy), grain = vn(vec2(s.x * 330.0, s.y * 14.0)), old = fbm(s * 1.1 + 5.0);
    tint = vec3((0.68 + 0.6 * mix(0.5, id, n)) * (0.8 + 0.36 * grain * near(0.006)) * (0.74 + 0.5 * old) * (1.0 - 0.6 * gap * n) * (1.0 - 0.45 * foot * n)); tint *= mix(vec3(0.95, 1.0, 1.06), vec3(1.1, 0.98, 0.84), id * n + 0.5 * (1.0 - n)); bump = (0.014 * (1.0 - fy) + 0.004 * id - 0.008 * gap) * n + 0.001 * grain * near(0.006); rough = 0.93;`,
  sheet: `float lap = fract(s.x / 0.78), sheet = h1(vec2(floor(s.x / 0.78), 2.0)), joint = smoothstep(0.02, 0.0, lap), run = vn(vec2(s.x * 14.0, s.y * 0.7)), eat = fbm(s * vec2(2.2, 1.1) + uSeed * 20.0), rust = smoothstep(0.42, 0.72, 0.5 * eat + 0.3 * run + 0.25 * sheet), nail = smoothstep(0.014, 0.008, length(vec2(fract(s.x / 0.255 + 0.5) - 0.5, fract(s.y / 0.62 + 0.5) - 0.5) * vec2(0.255, 0.62))) * near(0.02);
    tint = vec3((0.86 + 0.22 * sheet) * (0.84 + 0.26 * vn(s * vec2(5.0, 1.4))) * (1.0 - 0.4 * joint)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(srgb(vec3(0.36, 0.2, 0.12)), srgb(vec3(0.56, 0.33, 0.19)), vn(s * 26.0)), 0.8 * rust); tint *= 1.0 - 0.5 * nail; bump = 0.0012 * rust * vn(s * 90.0) * near(0.02) + 0.003 * nail; rough = mix(0.5, 0.92, rust);`,
  boards: `float row = floor(s.y / 0.135), fy = fract(s.y / 0.135), piece = floor(s.x / 2.7 + h1(vec2(row, 8.0))); Wood w = woodAt(vec2(s.x, (fy - 0.5) * 0.13), h1(vec2(row, piece))); float n = near(0.03), lap = smoothstep(0.14, 0.0, fy), end = smoothstep(0.004, 0.0, abs(fract(s.x / 2.7 + h1(vec2(row, 8.0))) - 0.5) * 2.7 - 0.0) * n, peel = smoothstep(0.62, 0.72, fbm(s * vec2(2.4, 9.0) + uSeed * 30.0) + 0.12 * smoothstep(0.7, 0.0, P.y) + 0.06 * w.grain);
    tint = vec3((0.9 + 0.16 * h1(vec2(row, piece + 3.0))) * mix(1.0, 0.9 + 0.14 * w.grain, near(0.006)) * (0.82 + 0.3 * fbm(s * 0.9)) * (1.0 - 0.62 * lap * n) * (1.0 - 0.5 * end)); diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.47, 0.43, 0.38)) * (0.65 + 0.6 * w.grain) * w.dark, 0.85 * peel * n); bump = (0.014 * (1.0 - fy) - 0.0008 * peel) * n + 0.0005 * w.grain * near(0.006); rough = mix(0.62, 0.9, peel);`,
  stucco: `float big = fbm(s * 0.8 + uSeed * 9.0), mid = fbm(s * 5.0), small = vn(s * 130.0), crack = smoothstep(0.006, 0.0, abs(fbm(s * 1.1 + 40.0) - 0.5)) * smoothstep(0.5, 0.62, big) * near(0.012), run = smoothstep(0.5, 0.85, vn(vec2(s.x * 9.0, s.y * 0.6))) * vn(vec2(s.x * 30.0, s.y * 1.3));
    tint = vec3((0.8 + 0.3 * big) * (0.9 + 0.18 * mid) * mix(1.0, 0.92 + 0.16 * small, near(0.008)) * (1.0 - 0.28 * run) * (1.0 - 0.5 * crack)); bump = 0.0035 * mid * near(0.12) + 0.0009 * small * near(0.008) - 0.002 * crack; rough = 0.9;`,
  masonry: `float row = floor(s.y / 0.2 + 0.25 * (vn(vec2(s.x * 0.8, 4.0)) - 0.5)); vec2 q = vec2(s.x / (0.3 + 0.14 * h1(vec2(row, 5.0))) + h1(vec2(row, 2.0)), s.y / 0.2 + 0.25 * (vn(vec2(s.x * 0.8, 4.0)) - 0.5)); q += 0.12 * (vec2(vn(s * 9.0), vn(s * 9.0 + 7.0)) - 0.5); vec2 id = floor(q), f = min(fract(q), 1.0 - fract(q)) * vec2(0.36, 0.2); float n = near(0.05), joint = smoothstep(0.02, 0.006, min(f.x, f.y)), one = h1(id), mid = fbm(s * 8.0), small = vn(s * 75.0);
    tint = vec3(mix(0.95, 0.62 + 0.6 * one, n) * (0.7 + 0.5 * mid) * mix(1.0, 0.8 + 0.36 * small, near(0.014))); tint *= mix(vec3(1.08, 1.0, 0.88), vec3(0.93, 0.98, 1.05), h1(id + 9.0)); tint = mix(tint, vec3(0.72 + 0.3 * mid) * vec3(1.05, 1.0, 0.92), joint * n); bump = (0.016 * (1.0 - joint) + 0.008 * mid) * n + 0.002 * small * near(0.014); rough = 0.93;`,
  adobe: `float big = fbm(s * 0.9 + 3.0), mid = fbm(s * 4.0 + uSeed * 9.0), small = vn(s * 90.0), straw = smoothstep(0.86, 0.95, vn(mat2(0.8, 0.6, -0.6, 0.8) * s * vec2(30.0, 330.0))) * near(0.005), crack = smoothstep(0.007, 0.0, abs(fbm(s * 1.5 + 11.0) - 0.5)) * near(0.014), lost = smoothstep(0.6, 0.66, fbm(s * 0.75 + 60.0)); vec2 q = vec2(s.x / 0.38 + 0.5 * mod(floor(s.y / 0.13), 2.0), s.y / 0.13); vec2 g = min(fract(q), 1.0 - fract(q)) * vec2(0.38, 0.13); float joint = smoothstep(0.014, 0.004, min(g.x, g.y)) * lost;
    tint = vec3((0.76 + 0.36 * big) * (0.84 + 0.28 * mid) * mix(1.0, 0.9 + 0.2 * small, near(0.012)) * (1.0 + 0.3 * straw) * (1.0 - 0.4 * crack) * (1.0 - 0.16 * lost) * (1.0 - 0.35 * joint)); bump = 0.014 * mid * near(0.2) + 0.0014 * small * near(0.012) - 0.003 * crack - 0.01 * lost - 0.006 * joint; rough = 0.96;`,
  timber: `Wood w = woodAt(s, vTone + uSeed); float n = near(0.006), old = f3(P * 1.7); tint = vec3(mix(1.0, mix(0.74, 1.2, w.grain) * mix(0.86, 1.08, w.fine) * w.dark, n) * (0.76 + 0.44 * old)); bump = (0.0009 * w.grain + 0.0004 * w.fine) * n; rough = 0.72 - 0.08 * w.grain;`,
  iron: `float spot = f3(P * 15.0), rust = smoothstep(0.56, 0.74, spot); tint = vec3(0.8 + 0.35 * f3(P * 6.0)); diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.38, 0.23, 0.15)), 0.6 * rust); rough = mix(0.5, 0.9, rust);`,
  capiz: `vec2 c = floor(s / 0.13); float id = h1(c + 3.0), swirl = fbm(s * 22.0 + id * 30.0); tint = vec3((0.72 + 0.34 * id) * (0.82 + 0.3 * swirl)); tint *= mix(vec3(1.0, 0.98, 0.93), vec3(0.93, 0.99, 1.03), swirl); glow = vec3(1.0, 0.74, 0.42) * (0.42 + 0.26 * id) * (0.75 + 0.5 * swirl); rough = 0.34;`,
  // A lamplit or dark room: curtains at the sides, a brighter wall behind, a shelf or two.
  room: `float side = abs(s.x - 0.5) * 2.0, fold = 0.5 + 0.5 * sin(s.x * 74.0 + 3.0 * vn(vec2(s.x * 8.0, s.y * 2.0))), curtain = smoothstep(0.5 + 0.1 * s.y, 0.56 + 0.1 * s.y, side), lamp = exp(-3.2 * length((s - vec2(0.36 + 0.3 * vTone, 0.74)) * vec2(1.0, 1.1))), low = smoothstep(0.34, 0.3, s.y) * step(0.3, fract(s.x * 2.0 + vTone));
    vec3 wall = mix(vec3(0.46, 0.25, 0.11), vec3(1.0, 0.68, 0.34), lamp) * (1.0 - 0.6 * low); diffuseColor.rgb = mix(vec3(0.012, 0.014, 0.018) * (1.0 + 0.8 * s.y), vec3(0.16, 0.15, 0.135) * (0.45 + 0.6 * fold), curtain); glow = mix(wall * 0.8, vec3(0.86, 0.55, 0.28) * (0.42 + 0.4 * fold) * (0.6 + 0.5 * lamp), curtain); rough = 0.95;`,
  glass: `tint = vec3(1.0); rough = 0.06 + 0.1 * fbm(s * 5.0); bump = 0.0012 * fbm(s * 2.6);`,
};
const METAL: Partial<Record<HousePattern, number>> = { sheet: 0.25, iron: 0.55 };
const WALLS: readonly HousePattern[] = ["sawali", "boards", "stucco", "masonry", "adobe"];

function material(pattern: HousePattern, color: string, eave: number): THREE.MeshStandardMaterial {
  const glass = pattern === "glass";
  const m = new THREE.MeshStandardMaterial({
    color, metalness: METAL[pattern] ?? 0, envMapIntensity: glass ? 1.5 : 0.6,
    ...(glass ? { transparent: true, opacity: 0.3, depthWrite: false } : {}),
  });
  const own = { uLit: { value: 0 }, uEave: { value: eave }, uSeed: { value: 0 } };
  m.userData = own;
  m.onBeforeCompile = p => {
    Object.assign(p.uniforms, own);
    p.vertexShader = p.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 aLaid; attribute float aTone; varying vec2 vLaid; varying float vTone; varying vec3 vHouse;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLaid = aLaid; vTone = aTone; vHouse = position;");
    p.fragmentShader = p.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec2 vLaid; varying float vTone; varying vec3 vHouse; uniform float uLit, uEave, uSeed; float sBump, sRough; vec3 sGlow;
        ${NOISE}${NOISE_3D}${WOOD}${STEADY}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        { vec2 s = vLaid; vec3 P = vHouse, tint = vec3(1.0), glow = vec3(0.0); float bump = 0.0, rough = 0.9, px = length(fwidth(s)) * 0.7;
          #define near(x) smoothstep((x), (x) * 0.3, px)
          ${PATTERN[pattern]}
          ${pattern === "room" || glass ? "" : "tint *= vTone;"}
          ${WALLS.includes(pattern) ? `float splash = smoothstep(0.55, 0.0, P.y - 0.3 * vn(vec2(P.x + P.z, 1.0) * 5.0)); tint *= mix(vec3(1.0), vec3(0.62, 0.55, 0.46), 0.6 * splash); tint *= 1.0 - 0.42 * smoothstep(0.55, 0.0, abs(uEave - P.y));` : ""}
          diffuseColor.rgb *= tint; sBump = bump; sRough = rough; sGlow = glow; }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(sRough, 0.05, 1.0);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition); vec3 r1 = cross(b, normal), r2 = cross(normal, a); float det = dot(a, r1);
          normal = steady(abs(det) * normal - sign(det) * (dFdx(sBump) * r1 + dFdy(sBump) * r2), normal); }`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += sGlow * uLit;")
      .replace("#include <opaque_fragment>", SAFE);
  };
  m.customProgramCacheKey = () => `realistic-house-${pattern}`;
  return m;
}

const cache = new Map<string, House>();
const built = (o: HouseOptions): House => {
  const key = JSON.stringify([o.style, o.size, o.color, o.roofColor, o.seed, o.far]);
  let h = cache.get(key);
  if (!h) cache.set(key, (h = buildHouse(o)));
  return h;
};

/** `lit`: how brightly the rooms are lit, 0 to 1. */
export const RealisticHouse: React.FC<HouseOptions & { lit?: number; cast?: boolean }> = ({ lit = 0, cast = true, ...o }) => {
  const house = built(o);
  const materials = useMemo(() => house.parts.map(p => material(p.pattern, p.color, house.eave)), [house]);
  for (const m of materials) { m.userData.uLit.value = lit; m.userData.uSeed.value = ((o.seed ?? 0) * 0.37) % 1; }
  return (
    <group userData={{ ink: false }}>
      {house.parts.map((p, i) => (
        <mesh key={i} geometry={p.geo} material={materials[i]!} castShadow={cast && p.pattern !== "glass" && p.pattern !== "room"} receiveShadow userData={{ ink: false }} renderOrder={p.pattern === "glass" ? 1 : 0} />
      ))}
    </group>
  );
};
