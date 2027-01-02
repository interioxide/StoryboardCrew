/** Cloth, leather and woven cane, drawn on a garment at rest so that the pattern moves with it. */
import * as THREE from "three";
import { NOISE, NOISE_3D, SAFE, STEADY } from "../realistic/glsl.ts";
import type { Fabric } from "../../lib/people/wardrobe/pieces.ts";
import { BUMP } from "./skin.ts";

export type { Fabric };
const KIND = { cotton: [0.92, 0, 0], pina: [0.62, 0, 1], silk: [0.66, 0, 2], leather: [0.48, 0, 3], cane: [0.6, 0, 4], metal: [0.24, 1, 5], horn: [0.26, 0, 6], wool: [0.95, 0, 7], denim: [0.88, 0, 8], felt: [0.97, 0, 9], fur: [1, 0, 10], straw: [0.72, 0, 11], plastic: [0.34, 0, 12], wood: [0.58, 0, 13], plant: [0.6, 0, 14] } as const;

/** Reads `calm`: metres round, up and out for hanging cloth, or the place at rest. `hem` counts metres up from the lower edge. */
export function clothMaterial(f: Fabric): THREE.MeshStandardMaterial {
  const [roughness, metalness, kind] = KIND[f.kind];
  const m = new THREE.MeshStandardMaterial({ color: f.colour, roughness, metalness, side: THREE.DoubleSide, ...(f.glow ? { emissive: f.colour, emissiveIntensity: f.glow } : {}) });
  m.userData.fabric = f;
  const uniforms = { uPlates: { value: f.plates ?? 0 }, uBands: { value: new THREE.Vector2(...(f.bands ?? [0, 0])) }, uChecks: { value: f.checks ?? 0 }, uKind: { value: kind }, uSecond: { value: new THREE.Color(f.second ?? f.colour) }, uStripe: { value: f.stripe ?? 0 }, uBorder: { value: f.border ?? 0 }, uLace: { value: f.lace ? 1 : 0 }, uSprigs: { value: f.sprigs ?? 0 } };
  m.customProgramCacheKey = () => "person-cloth";
  m.onBeforeCompile = p => {
    Object.assign(p.uniforms, uniforms);
    p.vertexShader = p.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 calm; attribute float hem; varying vec3 vRest; varying float vHem;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = calm; vHem = hem;");
    p.fragmentShader = p.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vRest; varying float vHem; uniform float uLace, uKind, uStripe, uBorder, uSprigs, uPlates, uChecks; uniform vec2 uBands; uniform vec3 uSecond; float sBump, sRough;\n${NOISE}${NOISE_3D}${STEADY}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        { vec3 P = vRest; float px = length(fwidth(P)) * 0.7; vec3 c = diffuseColor.rgb; sBump = 0.0; sRough = 0.0;
          float seen = smoothstep(0.0006, 0.0002, px), big = f3(P * 7.0), mid = f3(P * 38.0);
          vec2 w = vec2(P.z + P.x, P.y) * 5200.0; float warp = sin(w.x) * 0.5 + 0.5, weft = sin(w.y) * 0.5 + 0.5, weave = mix(warp, weft, step(0.0, sin(w.x * 0.5) * sin(w.y * 0.5)));
          if (uStripe > 0.0) { float s = abs(fract(P.x / uStripe) - 0.5) * 2.0, e = fwidth(P.x / uStripe) * 2.0 + 0.02; c = mix(c, uSecond, smoothstep(0.86 - e, 0.86 + e, s)); c = mix(c, uSecond * 1.2, 0.8 * smoothstep(e, 0.0, abs(s - 0.7) - 0.025)); }
          if (uSprigs > 0.0) { vec3 N = abs(normalize(cross(dFdx(P), dFdy(P)) + 1e-12)); vec2 g = (N.y > 0.8 ? P.zx : vec2(N.z > N.x ? P.x : P.z, P.y)) / uSprigs; g.x += 0.5 * mod(floor(g.y), 2.0); vec2 q = fract(g) - 0.5; float a = atan(q.y, q.x), petal = smoothstep(0.02, -0.02, length(q) - 0.17 * (0.55 + 0.45 * abs(cos(a * 2.5)))); c = mix(c, uSecond, petal * 0.75); sBump += 0.0006 * petal; }
          if (uBorder > 0.0) { float b = smoothstep(uBorder, uBorder * 0.94, vHem); float lace = 0.5 + 0.5 * sin(P.x * 210.0) * sin(vHem * 260.0); c = mix(c, mix(uSecond, uSecond * 0.55 + c * 0.45, uLace * smoothstep(0.4, 0.6, lace)), b); sBump += uLace * b * lace * 0.0005; }
          if (uBands.x > 0.0) { float s = fract(vHem < 8.0 ? vHem / uBands.x : P.y / uBands.x), e = fwidth(vHem < 8.0 ? vHem / uBands.x : P.y / uBands.x) + 0.01; c = mix(c, uSecond, smoothstep(uBands.y + e, uBands.y - e, s)); }
          if (uChecks > 0.0) { vec2 q = vec2(P.z + P.x * 0.5, P.y) / uChecks, e = fwidth(q) + 0.02; vec2 k = smoothstep(0.5 - e, 0.5 + e, abs(fract(q) - 0.5) * 2.0); c = mix(c, uSecond, 0.42 * (k.x + k.y)); }
          if (uPlates > 0.0) {
            // Small plates, each row over the one below, tied with cord.
            float turn = atan(P.z, P.x) * 0.15, row = floor(P.y / uPlates), w = uPlates * 0.72; vec2 q = vec2(turn / w + 0.5 * mod(row, 2.0), P.y / uPlates), g = fract(q);
            float edge = smoothstep(0.0, 0.1, g.x) * smoothstep(1.0, 0.9, g.x), low = smoothstep(0.0, 0.12, g.y), show = smoothstep(0.4, 0.12, fwidth(q.x)), cord = smoothstep(0.16, 0.1, abs(g.x - 0.5)) * smoothstep(0.55, 0.62, g.y);
            c *= mix(0.78, (0.35 + 0.65 * edge * low) * (0.85 + 0.3 * h1(floor(q))), show); c = mix(c, uSecond, cord * show); sBump += show * (0.0016 * edge * low * (1.0 - 0.5 * g.y) + 0.0008 * cord); sRough += cord * 0.4; }
          if (uKind < 2.5) {
            c *= 0.9 + 0.17 * big; c *= 1.0 - 0.16 * seen * weave; c *= 0.96 + 0.08 * mid;
            // Soft creases, deeper in cotton than in silk.
            vec3 w3 = P + 0.05 * vec3(vn3(P * 9.0), vn3(P * 9.0 + 7.0), vn3(P * 9.0 + 13.0)); float crease = f3(w3 * vec3(16.0, 8.0, 16.0)), small = f3(w3 * vec3(48.0, 26.0, 48.0) + 3.0);
            sBump += (uKind > 1.5 ? 0.0022 : 0.0050) * crease + (uKind > 1.5 ? 0.0004 : 0.0011) * small + 0.00012 * weave * seen; sRough = 0.08 * (mid - 0.5);
            if (uKind > 0.5 && uKind < 1.5) c *= 1.0 + 0.06 * sin(P.y * 900.0) * seen;
          } else if (uKind < 3.5) { float grain = vn3(P * 700.0) * smoothstep(0.004, 0.001, px); c *= 0.82 + 0.3 * mid; sBump = 0.0003 * grain + 0.0006 * mid; sRough = 0.18 * (mid - 0.4); }
          else if (uKind < 4.5) {
            // Split cane woven over and under: x round, y down the slope.
            float r = max(0.02, length(P.xz)), a = atan(P.z, P.x); float n = 72.0; vec2 q = vec2(a / 6.2832 * n, vHem / 0.0085); float over = mod(floor(q.x) + floor(q.y), 2.0); vec2 e = abs(fract(q) - 0.5) * 2.0;
            float strand = mix(1.0 - e.x * e.x, 1.0 - e.y * e.y, over), show = smoothstep(0.012, 0.003, px);
            c *= mix(0.8, 0.55 + 0.6 * strand, show) * (0.85 + 0.3 * h1(floor(q) + over)) * (0.86 + 0.28 * big); sBump = 0.0011 * strand * show;
          } else if (uKind < 6.5) { c *= 0.85 + 0.3 * mid; sRough += 0.2 * (mid - 0.3); }
          else if (uKind < 9.5) {
            bool denim = uKind > 7.5 && uKind < 8.5; float twill = sin((P.y + P.z + P.x) * 5200.0) * 0.5 + 0.5, crease = f3((P + 0.04 * vn3(P * 8.0)) * vec3(15.0, 9.0, 15.0)), nap = vn3(P * 900.0) * smoothstep(0.003, 0.0008, px);
            c *= 0.88 + 0.2 * big; c *= 0.95 + 0.1 * mid; c *= 1.0 - 0.16 * seen * twill + 0.1 * (nap - 0.5);
            if (denim) c = mix(c, c * 1.5 + 0.06, 0.45 * smoothstep(0.52, 0.72, f3(P * vec3(9.0, 4.0, 9.0) + 2.0)));
            sBump += (uKind > 8.5 ? 0.0006 : 0.0042) * crease + 0.00014 * twill * seen + 0.0002 * nap;
          } else if (uKind < 10.5) { float tuft = vn3(P * vec3(240.0, 70.0, 240.0)), fine = vn3(P * vec3(900.0, 260.0, 900.0)) * smoothstep(0.003, 0.0008, px); c *= 0.62 + 0.5 * tuft + 0.2 * fine; sBump = 0.0032 * tuft + 0.0006 * fine; }
          else if (uKind < 11.5) {
            // Straw laid round and sewn: fine ribs with a darker one here and there.
            float show = smoothstep(0.005, 0.0012, px), rib = abs(fract(vHem / 0.006) - 0.5) * 2.0, one = h1(vec2(floor(vHem / 0.006), 3.0)), along = vn(vec2(atan(P.z, P.x) * 46.0, floor(vHem / 0.006) * 3.7));
            c *= (0.86 + 0.24 * one) * (0.84 + 0.3 * along) * mix(0.9, 1.06 - 0.34 * rib * rib, show); sBump = 0.0009 * (1.0 - rib * rib) * show; }
          else if (uKind < 12.5) { c *= 0.97 + 0.06 * mid; sRough = 0.05 * (mid - 0.5); }
          else if (uKind < 13.5) { float grain = vn3(P * vec3(190.0, 9.0, 190.0)); c *= 0.72 + 0.42 * grain; c *= 0.92 + 0.16 * big; sBump = 0.0002 * grain; }
          else { float vein = vn3(P * 260.0); c *= 0.75 + 0.45 * vein; }
          if (!gl_FrontFacing) c *= 0.55;
          diffuseColor.rgb = c; }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + sRough, 0.12, 1.0);")
      .replace("#include <normal_fragment_maps>", BUMP)
      .replace("#include <opaque_fragment>", SAFE);
  };
  return m;
}

/** Strands: `uv` is across and along a lock, `tone` tells one from the next. */
export function hairMaterial(colour: string, grey: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.6, metalness: 0, side: THREE.DoubleSide });
  const uniforms = { uGrey: { value: grey }, uSway: { value: new THREE.Vector3() } };
  m.userData.sway = uniforms.uSway.value;
  m.customProgramCacheKey = () => "person-hair";
  m.onBeforeCompile = p => {
    Object.assign(p.uniforms, uniforms);
    p.vertexShader = p.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 lock; attribute float tone, loose; uniform vec3 uSway; varying vec2 vLock; varying float vTone;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvLock = lock; vTone = tone;").replace("#include <skinning_vertex>", "#include <skinning_vertex>\ntransformed += uSway * loose;");
    p.fragmentShader = p.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec2 vLock; varying float vTone; uniform float uGrey; float sBump;\n${NOISE}${STEADY}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        { float a = vLock.x * 13.0 + vTone * 57.0, one = vn(vec2(a, vLock.y * 1.3 + vTone * 9.0)), fine = vn(vec2(a * 2.7, vLock.y * 2.0 + vTone * 31.0));
          // Strands end at different lengths, and thin out at the sides of a lock.
          float clear = smoothstep(1.4, 0.35, fwidth(a)); one = mix(0.5, one, 0.35 + 0.65 * clear); fine = mix(0.5, fine, clear); float edge = abs(vLock.x - 0.5) * 2.0; if (vTone < 1.5 && (one * 0.75 + fine * 0.25) < smoothstep(0.45, 1.05, vLock.y) * 0.8 + smoothstep(0.6, 1.0, edge) * 0.55) discard;
          vec3 c = diffuseColor.rgb * (0.55 + 0.75 * one) * (0.8 + 0.4 * fract(vTone * 7.7)); float turned = vTone > 2.15 && vTone < 2.25 ? 0.5 * one + 0.5 * fine : 0.45 * fract(vTone * 91.7) + 0.25 * one + 0.3 * fine; c = mix(c, vec3(0.30, 0.295, 0.285) * (0.6 + 0.5 * fine), smoothstep(-0.18, 0.18, uGrey * 1.3 - 0.15 - turned) * step(0.001, uGrey));
          diffuseColor.rgb = c; sBump = (0.0004 * one + 0.0001 * fine) * clear; }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + 0.25 * (vn(vec2(vLock.x * 30.0, vTone * 9.0)) - 0.5), 0.2, 1.0);")
      .replace("#include <normal_fragment_maps>", BUMP)
      .replace("#include <opaque_fragment>", SAFE);
  };
  return m;
}
