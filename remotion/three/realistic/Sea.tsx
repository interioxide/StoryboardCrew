/** Open water, a shore or a river for the realistic look: waves worked out for each pixel, foam where it meets the land. */
import React, { useMemo } from "react";
import * as THREE from "three";
import { NOISE } from "./glsl";
import { calm } from "../../lib/mirror";
import { useRenderStyle } from "../RenderStyleContext";
import { MIRROR_GLSL, mirrorUniforms } from "../finish/mirror";

export type SeaProps = { baseY: number; shallow: string; deep: string; t: number; amp: number; river: boolean; foamZ?: number | undefined };
export const RealisticSea: React.FC<SeaProps> = ({ baseY, shallow, deep, t, amp, river, foamZ }) => {
  const mirrored = Boolean(useRenderStyle().finish);
  const [material, own] = useMemo(() => {
    const u = { uT: { value: 0 }, uAmp: { value: amp }, uDeep: { value: new THREE.Color(deep) }, uShallow: { value: new THREE.Color(shallow) } };
    const m = new THREE.MeshStandardMaterial({ color: "#FFFFFF", roughness: 0.08, metalness: 0, envMapIntensity: 0.9 });
    if (mirrored) m.userData.mirror = mirrorUniforms();
    m.onBeforeCompile = p => {
      Object.assign(p.uniforms, u, mirrored ? m.userData.mirror : {});
      p.vertexShader = p.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSea; varying vec2 vOwn;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSea = (modelMatrix * vec4(position, 1.0)).xyz; vOwn = vec2(position.x, -position.y);");
      p.fragmentShader = p.fragmentShader.replace("#include <common>", /* glsl */ `#include <common>
          varying vec3 vSea; varying vec2 vOwn; uniform float uT, uAmp; uniform vec3 uDeep, uShallow; float sFoam;${mirrored ? `${MIRROR_GLSL} vec3 sFlat;` : ""}
          ${NOISE}
          /** Slope of the water at p, from long swells down to ripples; each size drops out once too small to see. */
          vec2 slope(vec2 p, float px){
            vec2 s = vec2(0.0); float a = 1.0; vec2 q = p + (vec2(fbm3(p * 0.11), fbm3(p * 0.11 + 7.0)) - 0.5) * 5.0;
            for (int i = 0; i < 9; i++) {
              float n = float(i), k = 0.55 * pow(1.62, n), g = ${river ? "0.25 * sin(n * 2.4)" : "0.7 + 1.25 * sin(n * 2.4)"}; vec2 d = vec2(cos(g), sin(g)); float seen = smoothstep(2.6, 0.7, px * k);
              float w = dot(q, d) * k - uT * sqrt(9.8 * k) * ${river ? "0.55 + n * 1.7 - uT * k * 0.55" : "0.62 + n * 1.7"}; float c = cos(w + 0.7 * sin(w * 0.5 + n)); s += d * c * a * seen; a *= 0.86; q += d.yx * c * 0.06;
            }
            vec2 e = vec2(0.05, 0.0), m = p * 5.0 + vec2(uT * ${river ? "1.8" : "0.5"}, uT * 0.35); float r = fbm3(m); s += vec2(r - fbm3(m + e.xy * 5.0), r - fbm3(m + e.yx * 5.0)) * 9.0 * smoothstep(0.12, 0.02, px); return s;
          }`)
        .replace("#include <color_fragment>", /* glsl */ `#include <color_fragment>
          float sPx = length(fwidth(vSea.xz)); float off = ${foamZ === undefined ? "30.0" : `abs(vOwn.y - (${foamZ.toFixed(2)}))`}, deepen = 1.0 - exp(-off * 0.16);
          diffuseColor.rgb = mix(uShallow * 0.62, uDeep * 0.42, deepen) * (0.88 + 0.24 * fbm3(vSea.xz * 0.07));
          float edge = 0.5 + 0.32 * sin(uT * 0.9 + 3.0 * fbm3(vec2(vSea.x * 0.3, 1.0))) + 1.1 * (fbm(vec2(vSea.x * 0.9, uT * 0.12)) - 0.5), lace = fbm(vSea.xz * 6.0 + vec2(uT * 0.12, 0.0)), web = smoothstep(0.10, 0.0, abs(lace - 0.5));
          sFoam = ${foamZ === undefined ? "0.0" : "clamp(smoothstep(0.35, 0.0, abs(off - max(edge, 0.05))) * (0.35 + 0.9 * lace) + smoothstep(2.6, 0.2, off) * web * 0.55, 0.0, 1.0)"}; ${river ? "" : "sFoam = max(sFoam, smoothstep(0.70, 0.82, fbm(vSea.xz * vec2(0.35, 0.9) + vec2(uT * 0.25, 0.0))) * web * 0.7 * smoothstep(0.03, 0.12, uAmp));"}
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.84, 0.86), sFoam);`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(0.07 + 0.22 * smoothstep(0.03, 0.8, sPx), 0.85, sFoam);")
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
          { vec2 s = slope(vSea.xz, sPx) * (0.012 + uAmp * 0.42) * mix(1.0, 0.35, smoothstep(0.05, 1.2, sPx)); vec3 n = normalize(vec3(-s.x, 1.0, -s.y))${mirrored ? "; sFlat = n; vec3 v" : ", v"} = normalize(cameraPosition - vSea), r = reflect(-v, n); r.y = max(abs(r.y), 0.06); // A wave mirrors the sky, never the land under it.
            normal = normalize((viewMatrix * vec4(normalize(v + normalize(r)), 0.0)).xyz); }`);
      // The scene itself takes the place of the plain sky in the water, where there is something to mirror.
      if (mirrored) p.fragmentShader = p.fragmentShader.replace("#include <lights_fragment_end>", /* glsl */ `#include <lights_fragment_end>
          { vec3 v = normalize(cameraPosition - vSea); vec4 seen = mirrorAt((viewMatrix * vec4(sFlat - vec3(0.0, 1.0, 0.0), 0.0)).xy * 0.42, 0.10 + 0.5 * smoothstep(0.05, 0.8, sPx));
            float k = uMirror * (1.0 - sFoam), f = 0.03 + 0.97 * pow(1.0 - max(dot(sFlat, v), 0.0), 5.0); reflectedLight.indirectSpecular = reflectedLight.indirectSpecular * (1.0 - seen.a * k) + seen.rgb * f * k; }`);
    };
    m.customProgramCacheKey = () => `realistic-sea-${river}-${foamZ ?? "open"}${mirrored ? "-mirror" : ""}`;
    return [m, u] as const;
  }, [amp, deep, shallow, river, foamZ, mirrored]);
  own.uT.value = t;
  // The land side stays where the illustrated water ends; the far side runs out into the haze.
  const [near, far] = foamZ === undefined ? [-230, 230] : foamZ < 0 ? [-48, 200] : [-200, 48];
  return <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, baseY, 0]} receiveShadow material={material} {...(mirrored ? { userData: { mirror: [{ strength: calm(amp) }] } } : {})}><planeGeometry args={[460, far - near]} onUpdate={g => { if (!g.userData.moved) { g.translate(0, -(near + far) / 2, 0); g.userData.moved = true; } }} /></mesh>;
};
