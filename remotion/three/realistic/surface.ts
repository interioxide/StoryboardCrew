/**
 * The realistic look of ordinary 3D objects: grain, wear and shine worked out for each pixel from the object's own size in
 * metres, so nothing stretches and close-ups stay sharp. It is added to the standard lit materials, so scene lights,
 * shadows, fog and blur work as before. A frame depends only on the scene, never on what was drawn before it.
 */
import * as THREE from "three";
import type { SurfaceMaterialKind } from "../../lib/materials.ts";
import { patternFor, type SurfacePattern } from "../../lib/realisticSurface.ts";
import { NOISE, NOISE_3D, SAFE, STEADY, WOOD } from "./glsl.ts";

/**
 * Each sets `tint` (times the colour), `bump` (metres of relief) and `rough` (added). Given: `P` metres on the object, `s`
 * metres along and across its long side, `end` 1 on a sawn end, `near(x)` 1 while a detail x metres wide can still be seen.
 */
const GLSL: Record<SurfacePattern, string> = {
  wood: `Wood w = woodAt(end > 0.5 ? vec2(s.x * 0.2, length(s + 0.013)) : s, uSeed); float far = near(0.006);
    float board = f3(P * 1.3 + uSeed * 40.0);
    // Too far for the fine grain: broader streaks along the board take over, so wood never turns into plain brown.
    vec2 q = vec2(s.x, s.y + 0.03 * (vn(s * vec2(1.7, 5.0) + uSeed * 9.0) - 0.5)); float streak = vn(q * vec2(1.1, 34.0) + uSeed * 9.0) * 0.6 + vn(q * vec2(2.4, 85.0) + uSeed * 5.0) * 0.4, broad = (1.0 - far) * near(0.045) * (1.0 - end);
    tint = vec3(mix(1.0, mix(0.74, 1.22, w.grain) * mix(0.84, 1.1, w.fine) * w.dark, far)) * mix(0.8, 1.16, board); tint *= mix(vec3(0.93, 0.98, 1.06), vec3(1.04, 1.0, 0.96), w.grain * far + 0.5 * (1.0 - far)); tint *= mix(1.0, mix(0.7, 1.24, smoothstep(0.2, 0.8, streak)), broad); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))) * vec3(1.06, 1.0, 0.9), 0.3 + 0.25 * uWear);
    bump = (0.0009 * w.grain + 0.0004 * w.fine) * far; rough = 0.16 - 0.1 * w.grain;`,
  bark: `float ridge = abs(f3(P * vec3(16.0, 3.0, 16.0)) - 0.5) * 2.0, small = f3(P * vec3(60.0, 18.0, 60.0)); tint = vec3(mix(0.42, 1.25, smoothstep(0.02, 0.4, ridge)) * (0.75 + 0.5 * small)); bump = 0.018 * smoothstep(0.0, 0.45, ridge) * near(0.03) + 0.003 * small * near(0.012); rough = 0.1;`,
  metal: `float smear = f3(P * vec3(5.0, 2.2, 5.0)), spot = f3(P * 23.0), line = smoothstep(0.86, 0.95, vn(s * vec2(6.0, 420.0) + uSeed * 9.0)) * smoothstep(0.5, 0.75, vn(s * vec2(3.0, 30.0))) * near(0.004);
    tint = vec3(0.84 + 0.26 * smear + 0.22 * line); tint = mix(tint, tint * vec3(0.72, 0.58, 0.46), uWear * smoothstep(0.62, 0.8, 0.65 * smear + 0.35 * spot) * 0.7); rough = (smear - 0.45) * 0.42 + 0.1 * spot; bump = -0.0002 * line;`,
  brushed: `float hair = vn(s * vec2(14.0, 1500.0) + uSeed * 9.0), smear = f3(P * 4.0); tint = vec3((0.9 + 0.16 * hair * near(0.002) + 0.02) * (0.9 + 0.18 * smear)); rough = 0.12 * (smear - 0.3); bump = 0.00006 * hair * near(0.002);`,
  stone: `float big = f3(P * 1.7 + uSeed * 20.0), mid = f3(P * 9.0), small = f3(P * 47.0), vein = smoothstep(0.045, 0.0, abs(f3(P * 3.1 + 7.0) - 0.5)), pit = smoothstep(0.70, 0.86, vn3(P * 85.0)) * near(0.012);
    tint = vec3((0.62 + 0.5 * big) * (0.78 + 0.42 * mid) * mix(1.0, 0.72 + 0.56 * small, near(0.02)) * (1.0 - 0.3 * vein) * (1.0 - 0.4 * pit)); tint *= mix(vec3(1.05, 1.0, 0.93), vec3(0.94, 0.99, 1.05), big);
    bump = 0.012 * mid * near(0.1) + 0.003 * small * near(0.02) - 0.002 * pit - 0.004 * vein * near(0.02);`,
  plaster: `float big = f3(P * 1.1 + uSeed * 20.0), mid = f3(P * 7.0), small = f3(P * 70.0), run = smoothstep(0.55, 0.85, vn3(P * vec3(7.0, 0.7, 7.0))) * (1.0 - end); tint = vec3((0.84 + 0.24 * big) * (0.9 + 0.2 * mid) * mix(1.0, 0.92 + 0.16 * small, near(0.012)) * (1.0 - 0.22 * uWear * run)); bump = 0.0035 * mid * near(0.14) + 0.0008 * small * near(0.014); rough = 0.06;`,
  asphalt: `float chip = vn3(P * 95.0), big = f3(P * 0.8), patch1 = f3(P * 6.0), crack = smoothstep(0.012, 0.0, abs(f3(P * 1.6 + 3.0) - 0.5)) * near(0.03); tint = vec3((0.74 + 0.42 * big) * (0.86 + 0.24 * patch1) * mix(1.0, 0.62 + 0.76 * chip, near(0.01)) * (1.0 - 0.55 * crack)); bump = 0.0025 * chip * near(0.01) - 0.004 * crack;`,
  grains: `float dune = f3(P * 1.2), mid = f3(P * 8.0), speck = vn3(P * 420.0); tint = vec3((0.84 + 0.26 * dune) * (0.92 + 0.14 * mid) * mix(1.0, 0.84 + 0.3 * speck, near(0.003))); bump = 0.02 * dune * near(0.4) + 0.005 * mid * near(0.12);`,
  paper: `float fibre = vn3(P * vec3(300.0, 60.0, 300.0)) * 0.5 + vn3(P * vec3(80.0, 380.0, 90.0)) * 0.5, crease = f3(P * 14.0); tint = vec3(mix(1.0, 0.9 + 0.18 * fibre, near(0.004)) * (0.92 + 0.14 * crease)); bump = 0.0002 * fibre * near(0.004) + 0.0014 * crease * near(0.07);`,
  weave: `vec2 t = s * 620.0; float over = mod(floor(t.x) + floor(t.y), 2.0), thread = over > 0.5 ? sin(fract(t.x) * 3.1416) : sin(fract(t.y) * 3.1416), slub = vn(s * vec2(40.0, 700.0)) * 0.5 + vn(s * vec2(700.0, 40.0)) * 0.5, fold = f3(P * 3.2 + uSeed * 9.0), worn = f3(P * 11.0);
    tint = vec3((0.76 + 0.42 * fold) * (0.92 + 0.14 * worn) * mix(1.0, (0.72 + 0.38 * thread) * (0.86 + 0.28 * slub), near(0.0032))); bump = 0.0003 * thread * near(0.0032) + 0.009 * fold * near(0.3); rough = 0.05;`,
  leaf: `float big = f3(P * 2.6 + uSeed * 30.0), small = f3(P * 38.0); tint = mix(vec3(0.62, 0.74, 0.5), vec3(1.2, 1.12, 0.86), big) * mix(1.0, 0.76 + 0.48 * small, near(0.02)); bump = 0.003 * small * near(0.02); rough = 0.1 * small;`,
  sleek: `float smear = f3(P * 6.0), dust = f3(P * 60.0); tint = vec3(0.95 + 0.08 * smear); rough = 0.14 * smoothstep(0.45, 0.8, smear) + 0.06 * dust * near(0.016);`,
  plain: `float big = f3(P * 1.4 + uSeed * 20.0), mid = f3(P * 11.0), small = f3(P * 90.0); tint = vec3((0.86 + 0.22 * big) * (0.93 + 0.14 * mid) * mix(1.0, 0.94 + 0.12 * small, near(0.011))); bump = 0.0012 * mid * near(0.09) + 0.0003 * small * near(0.011); rough = 0.1 * (mid - 0.4);`,
};
/**
 * What the cinematic finish adds, from the same values: `rust` 0 bare metal to 1 rusted through, and `cave` 0 on raised
 * parts to 1 in a hollow, where light hardly reaches and rain stays longest.
 */
const RICH: Record<SurfacePattern, string> = {
  wood: "cave = 0.55 * (1.0 - smoothstep(0.1, 0.5, w.grain)) * far + 0.35 * (1.0 - smoothstep(0.2, 0.6, streak)) * broad;",
  bark: "cave = 1.0 - smoothstep(0.02, 0.4, ridge);",
  metal: "rust = uWear * smoothstep(0.52, 0.68, 0.6 * smear + 0.4 * spot); tint = mix(tint, vec3(0.62, 0.36, 0.22) * (0.7 + 0.7 * spot), rust * 0.85); rough += 0.5 * rust; bump += 0.0006 * rust * spot * near(0.03); cave = rust * (1.0 - smoothstep(0.3, 0.6, spot)) * 0.7;",
  brushed: "cave = 0.0;",
  stone: "cave = clamp(0.35 * vein + 0.2 * pit + 0.45 * (1.0 - smoothstep(0.3, 0.55, mid)) * near(0.1), 0.0, 1.0);",
  plaster: "cave = 0.2 * (1.0 - smoothstep(0.3, 0.55, mid)) * near(0.14);",
  asphalt: "cave = clamp(0.5 * crack + 0.3 * (1.0 - chip) * near(0.01), 0.0, 1.0);",
  grains: "cave = 0.2 * (1.0 - smoothstep(0.3, 0.55, mid)) * near(0.12);",
  paper: "cave = 0.25 * (1.0 - smoothstep(0.3, 0.55, crease)) * near(0.07);",
  weave: "cave = 0.5 * (1.0 - thread) * near(0.0032) + 0.3 * (1.0 - smoothstep(0.3, 0.55, fold)) * near(0.3);",
  leaf: "cave = 0.35 * (1.0 - smoothstep(0.3, 0.55, small)) * near(0.02);",
  sleek: "cave = 0.0;",
  plain: "cave = 0.25 * (1.0 - smoothstep(0.3, 0.55, mid)) * near(0.09);",
};
/** For a surface that brings its own picture or laid pattern. */
const OVERLAY = `float big = f3(P * 1.2 + uSeed * 20.0), mid = f3(P * 9.0); tint = vec3((0.88 + 0.2 * big) * (0.94 + 0.12 * mid)); rough = 0.12 * (mid - 0.4);`;

type Patch = Pick<THREE.Material, "onBeforeCompile" | "customProgramCacheKey" | "onBeforeRender">;

/** A number for each place in the scene's tree: the same in every frame and every render, unlike an object's id. */
function placeOf(o: THREE.Object3D): number {
  let n = 17;
  for (let at: THREE.Object3D = o, k = 0; at.parent && k < 5; at = at.parent, k++) n = (n * 31 + at.parent.children.indexOf(at)) % 9973;
  return (n % 997) / 997;
}

/** `soak` 0 dry to 1 rained on, for the cinematic finish; a frame may change its value. */
export type Rich = { soak: THREE.IUniform<number> };

/** `laid`: the surface already has a picture or pattern, which stays. `wear`: 0 clean to 1 weathered. `seed`, 0 to 1, for things whose place in the tree changes. `rich`: metal, rust and hollows too, for the cinematic finish. */
export function realisticSurface(kind: SurfaceMaterialKind, laid: boolean, wear: number, seed?: number, rich?: Rich): Patch {
  const pattern = laid ? undefined : patternFor(kind);
  const own = { uSeed: { value: 0 }, uLong: { value: new THREE.Vector3(1, 0, 0) }, uWear: { value: wear }, ...(rich ? { uSoak: rich.soak } : {}) };
  const size = new THREE.Vector3();
  const scale = new THREE.Vector3();
  return {
    customProgramCacheKey: () => `realistic-${pattern ?? "laid"}${rich ? "-rich" : ""}`,
    onBeforeRender: (_r, _s, _c, geometry, object) => {
      own.uSeed.value = seed ?? placeOf(object);
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      geometry.boundingBox!.getSize(size).multiply(scale.setFromMatrixScale(object.matrixWorld));
      const [x, y, z] = [Math.abs(size.x), Math.abs(size.y), Math.abs(size.z)];
      own.uLong.value.set(+(x >= y && x >= z), +(y > x && y >= z), +(z > x && z > y));
    },
    onBeforeCompile: p => {
      Object.assign(p.uniforms, own);
      p.vertexShader = p.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vMetres, vSide;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          { mat4 all = modelMatrix;
            #ifdef USE_INSTANCING
              all = modelMatrix * instanceMatrix;
            #endif
            vMetres = position * vec3(length(all[0].xyz), length(all[1].xyz), length(all[2].xyz)); vSide = abs(normal); }`);
      p.fragmentShader = p.fragmentShader
        .replace("#include <common>", `#include <common>
          varying vec3 vMetres, vSide; uniform float uSeed, uWear; uniform vec3 uLong; float sBump, sRough;${rich ? " uniform float uSoak; float sRust, sCave;" : ""}
          ${NOISE}${NOISE_3D}${WOOD}${STEADY}`)
        .replace("#include <color_fragment>", `#include <color_fragment>
          { vec3 P = vMetres + uSeed * 13.0; float px = length(fwidth(vMetres)) * 0.7;
            #define near(x) smoothstep((x), (x) * 0.3, px)
            vec3 f = vSide.y > max(vSide.x, vSide.z) ? vec3(0, 1, 0) : vSide.x > vSide.z ? vec3(1, 0, 0) : vec3(0, 0, 1);
            float end = dot(f, uLong); vec3 along = end > 0.5 ? uLong.yzx : uLong, across = vec3(1.0) - f - along;
            vec2 s = vec2(dot(vMetres, along), dot(vMetres, across)); vec3 tint = vec3(1.0); float bump = 0.0, rough = 0.0;
            ${pattern ? GLSL[pattern] : OVERLAY}
            ${rich ? `float rust = 0.0, cave = 0.0; ${pattern ? RICH[pattern] : "cave = 0.2 * (1.0 - smoothstep(0.3, 0.55, mid)) * near(0.1);"} tint *= 1.0 - uSoak * (0.12 + 0.38 * cave); rough -= uSoak * ${pattern === "leaf" ? "0.04" : "(0.12 + 0.45 * cave)"}; sRust = rust; sCave = cave;` : ""}
            diffuseColor.rgb *= tint; sBump = bump; sRough = rough; }`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + sRough, 0.05, 1.0);")
        .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>${rich ? "\nmetalnessFactor *= 1.0 - sRust;" : ""}`)
        .replace("#include <aomap_fragment>", `#include <aomap_fragment>${rich ? "\nreflectedLight.indirectDiffuse *= 1.0 - 0.6 * sCave; reflectedLight.indirectSpecular *= 1.0 - 0.7 * sCave * (1.0 - uSoak); reflectedLight.directDiffuse *= 1.0 - 0.18 * sCave;" : ""}`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
          { vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition); vec3 r1 = cross(b, normal), r2 = cross(normal, a); float det = dot(a, r1);
            normal = steady(abs(det) * normal - sign(det) * (dFdx(sBump) * r1 + dFdy(sBump) * r2), normal); }`)
        .replace("#include <opaque_fragment>", SAFE);
    },
  };
}
