/**
 * The realistic outdoors behind and under an ordinary scene: sky, far land or city, ground, grass and trees. One unit is a
 * metre. Everything follows from the time and the scene's settings alone, so any frame can be drawn first.
 */
import React, { useLayoutEffect, useMemo, useRef } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useRenderStyle } from "../RenderStyleContext";
import { MIRROR_GLSL, mirrorUniforms, UNMIRRORED, type MirrorUniforms } from "../finish/mirror";
import type { RealisticSky } from "../../lib/realisticLight";
import { hash2i } from "../../lib/noise";
import type { Tree } from "../../lib/realisticTrees";
import { plantTexture, type TreeArt } from "../engineering/cutawayMaterials";
import { NOISE, NOISE_3D, WOOD, SAFE, STEADY } from "./glsl";

export type GroundCover = "grass" | "dirt" | "sand" | "asphalt" | "cobble" | "tile" | "wood";
export type FarLand = "plain" | "mountains" | "city";
/** Where things fade into the haze; the ground plane and the sky dome lie beyond it. */
export const HAZE: [near: number, far: number] = [30, 330];

const FINISH = "#include <tonemapping_fragment>\n#include <colorspace_fragment>";
const colour = (hex: string) => ({ value: new THREE.Color(hex) });

type SkyProps = { sky: RealisticSky; sun: readonly [number, number, number]; eye: readonly [number, number, number]; t: number; far: FarLand | null; land: string; /** 1 clear air to 0 thick mist. */ clear: number };
/** Sky all round the eye, and the hills or the city that stand against it. */
export const RealisticSkyDome: React.FC<SkyProps> = ({ sky, sun, eye, t, far, land, clear }) => {
  const material = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uT: { value: 0 }, uSun: { value: new THREE.Vector3() }, uEyeY: { value: 1.6 }, uCover: { value: sky.cover }, uDark: { value: sky.dark }, uGlow: { value: sky.sun },
      uZenith: colour(sky.zenith), uHorizon: colour(sky.horizon), uHaze: colour(sky.haze), uLit: colour(sky.cloudLit), uDim: colour(sky.cloudDim), uLand: colour(sky.ground), uBase: colour(land), uClear: { value: 1 },
    },
    vertexShader: "varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `${NOISE}
      varying vec3 vD; uniform float uT, uCover, uDark, uGlow, uClear; uniform vec3 uSun, uZenith, uHorizon, uHaze, uLit, uDim, uLand, uBase;
      float cover(vec2 c){ return fbm(c + fbm3(c * 0.6) * 0.7); }
      /** Buildings along the horizon: x metres along it, y metres up. */
      vec4 city(vec2 p, float layer){
        float top = 0.0, id = 0.0, left = 0.0, seed = layer * 37.0;
        for (int k = 0; k < 2; k++) {
          float w = k == 0 ? 34.0 : 22.0, x = p.x / w + float(k) * 0.37 + seed, c = floor(x), r = h1(vec2(c, 3.0 + float(k))), inset = 0.05 + 0.18 * h1(vec2(c, 11.0)), f = fract(x);
          if (f < inset || f > 1.0 - inset * 0.5) continue;
          float core = 0.35 + 0.65 * vn(vec2(p.x / 260.0 + seed, 2.0)); float h = 12.0 + 22.0 * r + 105.0 * core * pow(r, 2.6) * (k == 0 ? 1.0 : 0.55);
          if (h > top) { top = h; id = c + float(k) * 71.0; left = (f - inset) * w; }
        }
        float px = fwidth(p.y) * 0.8, tree = 7.0 + 6.0 * fbm3(vec2(p.x * 0.05 + seed, 1.0)) + 2.5 * vn(vec2(p.x * 0.4, seed));
        float a = max(smoothstep(top + px, top - px, p.y), smoothstep(tree + px, tree - px, p.y)); if (a < 0.01) return vec4(0.0);
        vec3 wall = mix(srgb(vec3(0.42, 0.43, 0.45)), srgb(vec3(0.66, 0.62, 0.57)), h1(vec2(id, 4.0))) * uLand; vec3 col = wall * mix(0.55, 0.16, uDark);
        if (p.y > tree) {
          vec2 cell = vec2(left / (2.2 + 2.4 * h1(vec2(id, 5.0))), p.y / (3.0 + 1.0 * h1(vec2(id, 6.0)))), g = floor(cell), f = fract(cell);
          float soft = clamp(fwidth(cell.x) * 1.1, 0.0, 1.0), pane = smoothstep(0.14, 0.24, f.x) * smoothstep(0.88, 0.78, f.x) * smoothstep(0.2, 0.3, f.y) * smoothstep(0.86, 0.76, f.y); pane = mix(pane, 0.34, soft);
          float on = mix(step(0.74 - 0.24 * h1(vec2(id, 2.0)), h1(g + id * 13.0)), 0.3, smoothstep(0.7, 1.0, soft));
          col = mix(col, uHorizon * 0.5, pane * 0.45 * (1.0 - uDark));
          col += mix(vec3(1.0, 0.62, 0.30), vec3(0.74, 0.86, 1.0), step(0.78, h1(g * 1.7 + id))) * on * pane * uDark * (0.12 + 0.6 * h1(g + 3.3 + id));
        } else col = srgb(vec3(0.16, 0.21, 0.12)) * uLand * 0.9;
        return vec4(mix(col, uHaze, 0.22 + 0.3 * layer), a);
      }
      /** Ridges one behind another, wooded low down and paler with distance. */
      vec4 ridge(float x, float up, float layer, float tall){
        float line = tall * (0.35 + 0.65 * fbm(vec2(x * (1.5 - 0.25 * layer) + layer * 19.0, layer * 3.0 + 1.0))) + 0.004 * vn(vec2(x * 90.0, layer)) * (3.0 - layer), px = fwidth(up);
        float a = smoothstep(line + px, line - px, up); if (a < 0.01) return vec4(0.0);
        float fold = fbm(vec2(x * 9.0 + up * 14.0, up * 22.0 + layer * 7.0)), side = fbm(vec2(x * 9.0 + up * 14.0 + 0.10 * sign(uSun.x), up * 22.0 + layer * 7.0));
        vec3 wood = mix(srgb(vec3(0.17, 0.24, 0.13)), srgb(vec3(0.36, 0.39, 0.25)), fold); wood = mix(wood, srgb(vec3(0.46, 0.44, 0.40)), smoothstep(0.55, 0.95, up / max(line, 1e-3)) * smoothstep(0.12, 0.3, tall));
        wood *= uLand * (0.62 + 2.4 * (fold - side)) * mix(1.0, 0.45, uDark); return vec4(mix(wood, uHaze, 0.25 + 0.2 * layer + 0.3 * smoothstep(0.05, 0.0, up)), a);
      }
      void main(){
        vec3 r = normalize(vD); float up = max(r.y, 0.0), s = max(dot(r, uSun), 0.0);
        vec3 col = mix(uHaze, uHorizon, smoothstep(0.0, 0.07, up)); col = mix(col, uZenith, 1.0 - exp(-up * 3.2));
        col += vec3(1.0, 0.76, 0.46) * uGlow * (pow(s, 9.0) * 0.12 + pow(s, 90.0) * 0.35) + vec3(1.0, 0.93, 0.8) * uGlow * smoothstep(0.99955, 0.9998, s) * 3.0;
        col += vec3(0.085, 0.045, 0.02) * uDark * exp(-up * 11.0) * ${far === "city" ? "1.0" : "0.15"};
        vec2 st = vec2(atan(r.x, -r.z) * 110.0, r.y * 120.0), g = floor(st), o = fract(st) - 0.2 - 0.6 * h2(g);
        col += vec3(0.78, 0.86, 1.0) * uDark * step(0.93, h1(g + 5.0)) * smoothstep(0.10, 0.02, length(o)) * (0.2 + 0.7 * h1(g + 9.0)) * smoothstep(0.05, 0.3, r.y);
        vec2 c = r.xz / (up + 0.13) * 0.75 + vec2(uT * 0.008, uT * 0.003) + 23.0; float a = cover(c), toward = cover(c + normalize(uSun.xz + 1e-3) * 0.12);
        float body = smoothstep(0.72 - 0.44 * uCover, 0.92 - 0.42 * uCover, a), light = clamp(0.58 + (a - toward) * 3.0 - (a - 0.55) * 0.8, 0.0, 1.0);
        col = mix(col, mix(uDim, uLit, light) + vec3(1.0, 0.7, 0.4) * uGlow * pow(s, 6.0) * light * 0.25, body * smoothstep(0.02, 0.17, r.y) * 0.93);
        float x = atan(r.x, -r.z);
        ${far === "city" ? "for (int i = 1; i >= 0; i--) { vec4 b = city(vec2(x * 620.0, r.y * 620.0 * (1.0 + 0.5 * float(i))), float(i)); col = mix(col, b.rgb, b.a); }"
          : far ? `for (int i = 2; i >= 0; i--) { vec4 b = ridge(x, r.y, float(i), ${far === "mountains" ? "0.10 + 0.13 * float(i)" : "0.022 + 0.018 * float(i)"}); col = mix(col, b.rgb, b.a); }` : ""}
        if (r.y < 0.0) col = mix(uBase * uLand * mix(0.5, 0.12, uDark), uHaze, 0.72);
        col = mix(col, uHaze, (1.0 - uClear) * smoothstep(0.55, 0.0, abs(r.y)));
        gl_FragColor = vec4(col, 1.0);
        ${FINISH}
      }`,
  }), [far]); // eslint-disable-line react-hooks/exhaustive-deps
  // Set each time, so a sky can change through a scene.
  const u = material.uniforms;
  u.uCover!.value = sky.cover; u.uDark!.value = sky.dark; u.uGlow!.value = sky.sun;
  for (const [name, hex] of [["uZenith", sky.zenith], ["uHorizon", sky.horizon], ["uHaze", sky.haze], ["uLit", sky.cloudLit], ["uDim", sky.cloudDim], ["uLand", sky.ground], ["uBase", land]] as const) (u[name]!.value as THREE.Color).set(hex);
  material.uniforms.uT!.value = t;
  material.uniforms.uClear!.value = clear;
  (material.uniforms.uSun!.value as THREE.Vector3).set(...sun).normalize();
  return <mesh position={[eye[0], Math.max(0, eye[1] * 0.98), eye[2]]} material={material} renderOrder={-10} frustumCulled={false}><sphereGeometry args={[118, 48, 32]} /></mesh>;
};

/** `g` is metres across the ground, `far` metres from the eye. Each sets col, bump (metres) and rough. */
const COVER: Record<GroundCover, string> = {
  grass: `float bare = smoothstep(0.52, 0.72, fbm(g * 0.42 + 3.0)), tuft = fbm(g * 6.0), blade = mix(0.5, max(vn(turn(fbm3(g * 1.7) * 5.0) * g * vec2(150.0, 34.0)), vn(turn(fbm3(g * 1.7) * 5.0 + 1.1) * g * vec2(38.0, 170.0) + 7.0)), smoothstep(22.0, 4.0, far)), grit = mix(0.5, fbm(g * 60.0), smoothstep(14.0, 3.0, far));
    vec3 lawn = base * mix(vec3(0.62, 0.72, 0.5), vec3(1.25, 1.12, 0.8), tuft) * (0.5 + 0.85 * blade) * (0.8 + 0.4 * fbm3(g * 0.09)); vec3 earth = srgb(vec3(0.44, 0.35, 0.25)) * (0.55 + 0.5 * fbm(g * 9.0) + 0.35 * grit);
    col = mix(lawn, earth, bare * 0.75); bump = mix(0.03 * tuft + 0.004 * blade, 0.015 * tuft + 0.006 * grit, bare);`,
  dirt: `float big = fbm(g * 0.35), mid = fbm(g * 3.1), grit = mix(0.5, fbm(g * 46.0), smoothstep(16.0, 3.0, far)); vec4 st = stones(g * 5.0, 0.16); st.z *= smoothstep(18.0, 6.0, far);
    col = base * (0.55 + 0.42 * big + 0.3 * mid + 0.3 * (grit - 0.5)); col = mix(col, srgb(vec3(0.50, 0.46, 0.41)) * (0.7 + 0.6 * st.w), st.z * 0.8); bump = 0.03 * mid + 0.005 * grit + 0.012 * st.z;`,
  sand: `float dune = fbm(g * 0.3), mid = fbm(g * 2.0), rip = 0.5 + 0.5 * sin((g.y + fbm3(g * 0.5) * 2.4) * 34.0 + fbm3(g * 2.0) * 4.0), grain = mix(0.5, vn(g * 300.0), smoothstep(7.0, 2.0, far)); rip *= smoothstep(24.0, 7.0, far) * smoothstep(0.35, 0.65, dune);
    col = base * (0.76 + 0.24 * dune + 0.16 * mid + 0.07 * rip + 0.16 * (grain - 0.5)); bump = 0.03 * mid + 0.007 * rip + 0.0008 * grain;`,
  asphalt: `float big = fbm(g * 0.22), mid = fbm(g * 2.6), near = smoothstep(11.0, 2.0, far), chip = mix(0.5, vn(g * 85.0) * 0.6 + vn(g * 190.0) * 0.4, near), crack = smoothstep(0.0045, 0.0, abs(fbm(g * 0.9 + 4.0) - 0.5)) * smoothstep(14.0, 5.0, far) * smoothstep(0.5, 0.62, fbm3(g * 0.25 + 9.0)), wet = smoothstep(0.56, 0.68, fbm(g * 0.33 + 20.0)) * uWet;
    col = base * (0.62 + 0.46 * big + 0.2 * mid) * (0.62 + 0.76 * chip) * (1.0 - 0.5 * crack); col *= mix(1.0, 0.45, wet); rough = mix(0.92 - 0.12 * mid, 0.09, wet); bump = (0.004 * mid + 0.0022 * chip - 0.005 * crack) * (1.0 - wet);`,
  cobble: `vec2 q = g * 4.4; q.x += 0.5 * mod(floor(q.y), 2.0) + 0.16 * (vn(q * 1.3) - 0.5); q.y += 0.16 * (vn(q * 1.3 + 9.0) - 0.5); vec2 id = floor(q), f = fract(q) - 0.5; float l = pow(pow(abs(f.x), 4.0) + pow(abs(f.y), 4.0), 0.25), seen = smoothstep(46.0, 16.0, far), face = mix(0.86, smoothstep(0.49, 0.38, l), seen), id1 = h1(id), wear = fbm(g * 16.0);
    col = mix(srgb(vec3(0.20, 0.18, 0.15)), base * mix(0.68, 1.22, mix(0.5, id1, seen)) * (0.7 + 0.5 * wear), face) * (0.78 + 0.4 * fbm(g * 0.4)); bump = 0.02 * face + 0.003 * wear; rough = mix(0.95, 0.68, face);`,
  tile: `vec2 q = g / 0.62; vec2 id = floor(q), f = abs(fract(q) - 0.5); float seen = smoothstep(40.0, 14.0, far), joint = smoothstep(0.482, 0.494, max(f.x, f.y)) * seen, wear = fbm(g * 7.0), fine = mix(0.5, fbm(g * 60.0), smoothstep(8.0, 2.0, far));
    col = base * mix(0.86, 1.12, mix(0.5, h1(id), seen)) * (0.74 + 0.36 * wear + 0.16 * (fine - 0.5)) * (0.84 + 0.3 * fbm(g * 0.4)); col *= 1.0 - 0.55 * joint; bump = -0.005 * joint + 0.0012 * wear + 0.0005 * fine; rough = 0.62 + 0.25 * wear;`,
  wood: `float row = floor(g.y / 0.17), f = fract(g.y / 0.17), seed = h1(vec2(row, 4.0)), run = g.x + seed * 9.0, piece = floor(run / 2.6), end = min(fract(run / 2.6), 1.0 - fract(run / 2.6)) * 2.6; Wood w = woodAt(vec2(run, (f - 0.5) * 0.17 + 0.01 * seed), h1(vec2(row, piece))); float seen = smoothstep(20.0, 5.0, far), gap = max(smoothstep(0.035, 0.0, min(f, 1.0 - f)), smoothstep(0.005, 0.0, end)) * smoothstep(30.0, 12.0, far);
    col = base * mix(0.74, 1.2, h1(vec2(row, piece + 7.0))) * mix(1.0, mix(0.78, 1.18, w.grain) * mix(0.88, 1.08, w.fine) * w.dark, seen) * (0.86 + 0.24 * fbm(g * 0.8)); col *= 1.0 - 0.75 * gap; bump = (0.0008 * w.grain + 0.0003 * w.fine) * seen - 0.004 * gap; rough = 0.6 + 0.18 * w.grain;`,
};

/**
 * How much each ground mirrors, for the cinematic finish: `shine` 0 to 1 and `soft` 0 to 1. Hard ground holds a film of rain
 * with puddles in it, earth only the puddles; grass and sand soak the rain up. Indoors, tiles and boards are polished.
 */
const SHINE: Partial<Record<GroundCover, string>> = {
  asphalt: `float pool = smoothstep(0.44, 0.58, fbm(g * 0.33 + 20.0)); shine = uWet * mix(0.62, 1.0, pool); soft = mix(0.42, 0.10, pool); col *= mix(1.0, 0.72, uWet * (1.0 - pool)); rough = mix(rough, mix(0.38, 0.09, pool), uWet); bump *= 1.0 - 0.7 * uWet;`,
  cobble: `float pool = smoothstep(0.50, 0.62, fbm(g * 0.4 + 20.0)); shine = uWet * mix(0.5, 1.0, pool); soft = mix(0.5, 0.14, pool); col *= mix(1.0, 0.6, uWet); rough = mix(rough, 0.3, uWet); bump *= 1.0 - 0.8 * uWet * pool;`,
  dirt: `float pool = smoothstep(0.56, 0.64, fbm(g * 0.4 + 20.0)) * uWet; shine = pool; soft = 0.12; col *= mix(1.0, 0.6, max(uWet * 0.6, pool)); rough = mix(rough, 0.12, pool); bump *= 1.0 - 0.95 * pool;`,
  tile: `shine = max(uWet, uPolish * (1.0 - 0.8 * joint)); soft = mix(0.30 + 0.3 * wear, 0.15, uWet); rough = mix(rough, 0.3, shine * 0.6); col *= mix(1.0, 0.7, uWet);`,
  wood: `shine = max(uWet, uPolish * 0.7) * (1.0 - gap); soft = 0.5; rough = mix(rough, 0.4, shine * 0.5); col *= mix(1.0, 0.7, uWet);`,
};

/** `polish`: 0 a bare floor to 1 a waxed one. It shows with the cinematic finish only, as does a mirror in wet ground. */
export const RealisticGround: React.FC<{ cover: GroundCover; color: string; wet: number; snow: boolean; position: [number, number, number]; size: [number, number]; polish?: number }> = ({ cover, color, wet, snow, position, size, polish = 0 }) => {
  const mirrored = Boolean(useRenderStyle().finish), shiny = mirrored && !snow && (wet > 0 || polish > 0) ? SHINE[cover] : undefined;
  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.94, metalness: 0, envMapIntensity: 0.6 });
    if (shiny) m.userData.mirror = mirrorUniforms();
    const own = { uWet: { value: wet }, ...(shiny ? { uPolish: { value: polish }, ...m.userData.mirror as MirrorUniforms } : {}) };
    m.onBeforeCompile = p => {
      Object.assign(p.uniforms, own);
      p.vertexShader = p.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vGround;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvGround = (modelMatrix * vec4(position, 1.0)).xyz;");
      p.fragmentShader = p.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying vec3 vGround; uniform float uWet; float gBump, gRough;${shiny ? ` uniform float uPolish; float gShine, gSoft; ${MIRROR_GLSL}` : ""} mat2 turn(float a){ return mat2(cos(a), sin(a), -sin(a), cos(a)); }\n${NOISE}${NOISE_3D}${WOOD}${STEADY}`)
        .replace("#include <color_fragment>", `#include <color_fragment>
          { vec2 g = vGround.xz; float far = length(vGround - cameraPosition), bump = 0.0, rough = 0.94; vec3 base = diffuseColor.rgb, col = base; ${COVER[cover]} ${shiny ? `float shine = 0.0, soft = 0.0; ${shiny} gShine = shine; gSoft = soft;` : ""} ${snow ? "float drift = smoothstep(0.30, 0.58, 0.6 * fbm(g * 0.7) + 0.4 * fbm(g * 5.0) + bump * 6.0); col = mix(col, vec3(0.74, 0.79, 0.86) * (0.9 + 0.16 * fbm(g * 3.0)), drift * 0.94); rough = mix(rough, 0.8, drift); bump = mix(bump, 0.02 * fbm(g * 2.0) + 0.02, drift);" : ""} diffuseColor.rgb = col; gBump = bump; gRough = rough; }`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = gRough;")
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
          { vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition); vec3 r1 = cross(b, normal), r2 = cross(normal, a); float det = dot(a, r1), px = length(fwidth(vGround.xz));
            normal = steady(abs(det) * normal - sign(det) * smoothstep(0.12, 0.01, px) * (dFdx(gBump) * r1 + dFdy(gBump) * r2), normal); }`)
        .replace("#include <opaque_fragment>", SAFE);
      if (shiny) p.fragmentShader = p.fragmentShader.replace("#include <lights_fragment_end>", /* glsl */ `#include <lights_fragment_end>
          { vec3 v = normalize(vViewPosition), flat3 = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); vec4 seen = mirrorAt((normal - flat3).xy * 0.16, gSoft);
            float k = uMirror * gShine, f = 0.04 + 0.96 * pow(1.0 - max(dot(flat3, v), 0.0), 5.0); reflectedLight.indirectSpecular = reflectedLight.indirectSpecular * (1.0 - seen.a * k) + seen.rgb * f * k; }`);
    };
    m.customProgramCacheKey = () => `realistic-ground-${cover}-${snow}${shiny ? "-mirror" : ""}`;
    return m;
  }, [cover, color, wet, snow, shiny, polish]);
  return <mesh rotation={[-Math.PI / 2, 0, 0]} position={position} receiveShadow material={material} {...(mirrored ? { userData: { mirror: [{ strength: shiny ? 1 : 0 }] } } : {})}><planeGeometry args={size} /></mesh>;
};

const at = (n: number, seed: number) => hash2i(n, seed, 977);
const BLADES = 60000;
/** Blades of grass round the middle of the scene, thinner and fewer farther out. `clear` keeps a road or a shore bare. */
export const RealisticGrass: React.FC<{ color: string; t: number; middle: readonly [number, number]; clear: (x: number, z: number) => boolean }> = ({ color, t, middle, clear }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const time = useRef({ value: 0 });
  time.current.value = t;
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.32, 0.5, 0.06, 0.32, 0.5, 0.06, 0, 1, 0.26], 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(Array.from({ length: 5 }, () => [0, 0.92, 0.39]).flat(), 3));
    g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
    return g;
  }, []);
  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide, envMapIntensity: 0.4 });
    m.onBeforeCompile = p => {
      p.uniforms.uT = time.current;
      p.vertexShader = p.vertexShader.replace("#include <common>", "#include <common>\nuniform float uT; varying float vUp;")
        .replace("#include <beginnormal_vertex>", "vec3 objectNormal = vec3(0.0, 1.0, 0.0);")
        .replace("#include <begin_vertex>", "vec3 transformed = position; vUp = position.y; transformed.z += position.y * position.y * 0.35 * sin(uT * 1.6 + instanceMatrix[3].x * 0.9 + instanceMatrix[3].z * 0.6);");
      p.fragmentShader = p.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vUp;").replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= mix(0.62, 1.35, vUp);")
        .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;");
    };
    m.customProgramCacheKey = () => "realistic-grass";
    return m;
  }, []);
  useLayoutEffect(() => {
    const mesh = ref.current!;
    const [m, q, up, tone, base] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0), new THREE.Color(), new THREE.Color(color)];
    let n = 0;
    for (let i = 0; i < BLADES; i++) {
      const [a, r] = [at(i, 1) * Math.PI * 2, 15 * at(i, 2) ** 0.8];
      // Tufts, not an even lawn.
      const [cx, cz] = [Math.cos(a) * r + middle[0], Math.sin(a) * r + middle[1]];
      if (clear(cx, cz) || hash2i(Math.floor(cx * 2.2), Math.floor(cz * 2.2), 31) < 0.12) continue;
      const tall = (0.045 + 0.075 * at(i, 5)) * (1 + 0.6 * hash2i(Math.floor(cx * 0.9), Math.floor(cz * 0.9), 7));
      m.compose(new THREE.Vector3(cx, 0, cz), q.setFromAxisAngle(up, at(i, 6) * Math.PI * 2), new THREE.Vector3(0.011 + 0.006 * r / 6, tall, tall));
      mesh.setMatrixAt(n, m);
      mesh.setColorAt(n++, tone.copy(base).multiplyScalar(0.7 + 0.7 * at(i, 7)).lerp(new THREE.Color("#A79A5E"), 0.35 * at(i, 8) ** 3));
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [color, middle[0], middle[1], clear]); // eslint-disable-line react-hooks/exhaustive-deps
  return <instancedMesh ref={ref} args={[geometry, material, BLADES]} frustumCulled={false} receiveShadow userData={UNMIRRORED} />;
};

export const RealisticTrees: React.FC<{ trees: readonly Tree[]; light: string; eye: readonly [number, number, number]; t: number }> = ({ trees, light, eye, t }) => (
  <>{(["broad", "round", "coconut"] as const).map(kind => {
    const own = trees.filter(p => p.kind === kind);
    return own.length ? <Stand key={kind} kind={kind} trees={own} light={light} eye={eye} t={t} /> : null;
  })}</>
);
const Stand: React.FC<{ kind: TreeArt; trees: readonly Tree[]; light: string; eye: readonly [number, number, number]; t: number }> = ({ kind, trees, light, eye, t }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ map: plantTexture(kind), alphaTest: 0.4, side: THREE.DoubleSide, color: light }), [kind, light]);
  useLayoutEffect(() => {
    const mesh = ref.current!;
    const [m, q, up] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0)];
    trees.forEach((p, i) => {
      q.setFromAxisAngle(up, Math.atan2(eye[0] - p.x, eye[2] - p.z) + 0.012 * Math.sin(t * 1.3 + i));
      m.compose(new THREE.Vector3(p.x, p.tall / 2 - 0.05, p.z), q, new THREE.Vector3(p.tall * (i % 2 ? 1 : -1), p.tall, 1));
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[undefined, material, trees.length]} frustumCulled={false}><planeGeometry args={[1, 1]} /></instancedMesh>;
};

const treeArt = new Map<TreeArt, THREE.MeshBasicMaterial>();
const treeMaterial = (kind: TreeArt): THREE.MeshBasicMaterial => {
  let m = treeArt.get(kind);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ map: plantTexture(kind), alphaTest: 0.4, side: THREE.DoubleSide });
    // Painted in plain daylight, so it takes the colour of the scene's own lights.
    const own = m;
    own.onBeforeRender = (_r, scene) => {
      const c = own.color.setRGB(0, 0, 0);
      let key = 0;
      const k = new THREE.Color();
      const sum = new THREE.Color(0, 0, 0);
      scene.traverseVisible(o => {
        if (o instanceof THREE.DirectionalLight && o.intensity > key) { key = o.intensity; k.copy(o.color).multiplyScalar(0.27 * key); }
        else if (o instanceof THREE.HemisphereLight || o instanceof THREE.AmbientLight) sum.add(c.copy(o.color).multiplyScalar(o.intensity * 0.3));
      });
      own.color.copy(sum).add(k);
      own.color.setRGB(Math.min(1.2, own.color.r ** 2), Math.min(1.2, own.color.g ** 2), Math.min(1.2, own.color.b ** 2));
    };
    treeArt.set(kind, m);
  }
  return m;
};
/** One tree wherever a scene places one: it turns to face the eye and casts a shadow. `tall` in the parent's units. */
export const TreeCard: React.FC<{ kind: TreeArt; tall: number; flip?: boolean }> = ({ kind, tall, flip = false }) => {
  const ref = useRef<THREE.Mesh>(null);
  const camera = useThree(s => s.camera);
  useLayoutEffect(() => {
    const mesh = ref.current!;
    const p = mesh.getWorldPosition(new THREE.Vector3());
    mesh.lookAt(camera.position.x, p.y, camera.position.z);
  });
  return <mesh ref={ref} position={[0, tall / 2 - tall * 0.008, 0]} scale={[flip ? -tall : tall, tall, 1]} material={treeMaterial(kind)} castShadow><planeGeometry args={[1, 1]} /></mesh>;
};
