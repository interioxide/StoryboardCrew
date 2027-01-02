/** Surfaces of the cutaway toilet: glaze, cut clay, the layered floor, tiles, and water that is worked out along the passage. Metres. */
import * as THREE from "three";
import { NOISE } from "../realistic/glsl";
import { made } from "../realistic/made";

const SHARED = /* glsl */ `varying vec3 vAt; varying vec3 vFace;`;
type Uniforms = Record<string, THREE.IUniform>;

/** A lit material whose colour and shine a snippet may change; `vAt` is the place in the toilet's own metres. */
function lit(params: THREE.MeshPhysicalMaterialParameters, body: string, uniforms: Uniforms = {}, surface: Parameters<typeof made>[0] = "ceramic"): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial(params);
  m.userData = made(surface).userData;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${SHARED}`).replace("#include <begin_vertex>", "#include <begin_vertex>\n vAt = position; vFace = normal;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${SHARED}\n${NOISE}\n${Object.entries(uniforms).map(([k, u]) => `uniform ${typeof u.value === "number" ? "float" : "vec3"} ${k};`).join("\n")}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n { vec3 col = diffuseColor.rgb; float rough = roughnessFactor; ${body}\n diffuseColor.rgb = col; roughnessFactor = rough; }`);
  };
  m.customProgramCacheKey = () => `toilet:${body}`;
  return m;
}

const clay = `float g = fbm(vAt.xy * 420.0); float speck = smoothstep(0.72, 0.8, vn(vAt.xy * 900.0)); col *= 0.9 + 0.2 * g; col = mix(col, vec3(0.42, 0.33, 0.25), speck * 0.28);`;

export const glaze = () => lit({ color: "#EEF0EE", roughness: 0.13, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide }, `rough += 0.03 * vn(vAt.xz * 60.0);`);
/** The inside of the passage, darker the deeper it lies, so that its shape reads. */
export const innerGlaze = () => lit({ color: "#E6EAE8", roughness: 0.16, clearcoat: 0.8, clearcoatRoughness: 0.1, side: THREE.DoubleSide }, `col *= 0.72 + 0.28 * smoothstep(0.05, 0.36, vAt.y + 0.02);`);
export const hollow = () => lit({ color: "#A89C8C", roughness: 0.9, side: THREE.DoubleSide }, `col *= 0.55 + 0.25 * fbm3(vAt.xy * 30.0) + 0.3 * smoothstep(-0.2, 0.0, vAt.z);`);
/** Fired clay where the saw went through. */
export const cutClay = () => lit({ color: "#E8B48E", roughness: 0.82, side: THREE.DoubleSide }, clay, {}, "ceramic");
export const pipeCut = () => lit({ color: "#E27A3A", roughness: 0.55, side: THREE.DoubleSide }, `col *= 0.95 + 0.1 * vn(vAt.xy * 500.0);`, {}, "plastic");
export const pipeInside = () => lit({ color: "#B4774E", roughness: 0.6, side: THREE.DoubleSide }, `col *= 0.55 + 0.35 * fbm3(vAt.xz * vec2(14.0, 60.0));`, {}, "plastic");

/** Tile, mortar, concrete, then gravel and soil. */
export const groundCut = () => lit({ color: "#FFFFFF", roughness: 0.95 }, `
  vec2 p = vAt.xy; float y = p.y + (fbm3(p * 9.0) - 0.5) * 0.008;
  vec3 tile = vec3(0.72, 0.74, 0.72) * (0.94 + 0.12 * vn(p * 300.0));
  tile *= 1.0 - 0.5 * smoothstep(0.0022, 0.0008, abs(fract(p.x / 0.2 + 0.5) - 0.5) * 0.2);
  vec3 mortar = vec3(0.42, 0.41, 0.39) * (0.8 + 0.4 * fbm(p * 130.0));
  vec3 concrete = vec3(0.33, 0.33, 0.32) * (0.85 + 0.3 * fbm(p * 50.0));
  vec4 st = stones(p * 46.0, 0.62); concrete = mix(concrete, mix(vec3(0.27, 0.25, 0.23), vec3(0.5, 0.47, 0.43), st.w) * (0.95 + st.y * 0.35), st.z);
  vec3 soil = mix(vec3(0.17, 0.10, 0.06), vec3(0.27, 0.17, 0.10), fbm(p * 16.0)) * (0.75 + 0.5 * fbm(p * 120.0));
  vec4 peb = stones(p * 34.0 + 9.0, 0.22 * smoothstep(0.35, 0.65, vn(p * 7.0))); soil = mix(soil, vec3(0.21, 0.165, 0.125) * (0.7 + 0.6 * peb.w + peb.y * 0.45), peb.z);
  vec4 rock = stones(p * 13.0 + 3.0, 0.045); soil = mix(soil, vec3(0.17, 0.135, 0.105) * (0.75 + 0.4 * rock.w + rock.y * 0.5 + 0.25 * fbm(p * 90.0)), rock.z);
  soil *= mix(0.45, 1.0, smoothstep(-0.75, -0.2, p.y));
  col = p.y > -0.012 ? tile : p.y > -0.032 ? mortar : mix(soil, concrete, smoothstep(-0.142, -0.137, y));
  rough = p.y > -0.012 ? 0.5 : 0.95;`, {}, "stone");

const tiles = (size: string, grout: string, tint: string) => `
  vec2 p = (abs(vFace.y) > 0.5 ? vAt.xz : abs(vFace.x) > 0.5 ? vAt.zy : vAt.xy) / ${size}; vec2 c = floor(p), f = fract(p);
  vec2 e = min(f, 1.0 - f) * ${size}; float line = 1.0 - smoothstep(0.0012, 0.0024, min(e.x, e.y));
  ${tint} col *= 0.94 + 0.1 * h1(c + 3.0); col = mix(col, ${grout}, line); rough = mix(rough, 0.9, line);`;
export const floorTiles = () => lit({ color: "#C9CDC8", roughness: 0.28, clearcoat: 0.3 }, tiles("vec2(0.2)", "vec3(0.42, 0.42, 0.40)", "col *= 0.9 + 0.16 * fbm3(p * 3.0);"));
/** White above, sea green below with one darker band. */
export const wallTiles = () => lit({ color: "#E7EAE4", roughness: 0.2, clearcoat: 0.5 }, tiles("vec2(0.15)", "vec3(0.62, 0.62, 0.58)",
  "col = vAt.y < 0.9 ? vec3(0.27, 0.43, 0.41) : vAt.y < 0.975 ? vec3(0.07, 0.19, 0.20) : col;"));

/** Numbers every water surface reads, set once a frame. */
export const waterUniforms = () => ({
  uTime: { value: 0 }, uRun: { value: 0 }, uTurn: { value: 0 }, uLevel: { value: 0.2 }, uTail: { value: 0 }, uFront: { value: 0 }, uCrest: { value: 0 }, uCrestY: { value: 0 }, uBore: { value: 0.058 }, uFilm: { value: 0 },
  uAir: { value: 0 }, uSpeed: { value: 0 }, uSwirl: { value: 0 }, uDrainS: { value: 0 }, uGas: { value: 0 }, uRinse: { value: 0 }, uEnd: { value: 2 },
});
export type WaterUniforms = ReturnType<typeof waterUniforms>;

const FLAT_VERTEX = /* glsl */ `attribute vec2 aRun; varying vec2 vRun; varying vec3 vP; varying vec3 vN; varying vec3 vEye;
  void main(){ vRun = aRun; vP = position; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vEye = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const NUMBERS = /* glsl */ `uniform float uTime, uRun, uTurn, uLevel, uTail, uFront, uCrest, uCrestY, uBore, uFilm, uAir, uSpeed, uSwirl, uDrainS, uGas, uRinse, uEnd;`;
const END = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/** Bubbles with a bright rim and a clear middle, in a field that moves. */
const BUBBLES = /* glsl */ `
  vec2 bubbles(vec2 p, float share){ vec2 c = floor(p); vec2 best = vec2(0.0);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = c + vec2(float(i), float(j)); float id = h1(g + 1.7); if (id > share) continue;
      vec2 o = p - g - 0.25 - 0.5 * h2(g); float r = 0.1 + 0.3 * h1(g + 9.0), l = length(o) / r; if (l > 1.0) continue;
      best = max(best, vec2(smoothstep(0.55, 0.92, l) * smoothstep(1.0, 0.94, l) + smoothstep(0.34, 0.1, length(o / r - vec2(-0.35, 0.4))), 1.0)); }
    return best; }`;

/** The cut face of the water in the passage: \`aRun\` is the distance along it and the share across it (0 back or upper wall, 1 front or lower). */
export const passageWater = (u: WaterUniforms) => new THREE.ShaderMaterial({
  uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: FLAT_VERTEX,
  fragmentShader: /* glsl */ `${NUMBERS} varying vec2 vRun; varying vec3 vP; ${NOISE} ${BUBBLES}
  void main(){
    float s = vRun.x, v = vRun.y; vec2 p = vP.xy;
    float busy = clamp(uSpeed + uSwirl + uRinse, 0.0, 1.0);
    float waves = (0.0012 + 0.006 * busy) * (sin(p.x * 46.0 - uTime * 5.0) * 0.5 + vn(vec2(p.x * 34.0, uTime * 3.2)) - 0.5);
    float top = uLevel + waves * (s < uCrest - 0.12 ? 1.0 : 0.35);
    // Water spilling over a crest sinks toward it and thins as it speeds up beyond, in one unbroken curve.
    float over = 0.74 * clamp((uLevel - uCrestY) / uBore, 0.0, 1.0), spills = smoothstep(0.0, 0.05, uFilm);
    top = mix(top, min(top, uCrestY + over * uBore), smoothstep(uCrest - 0.085, uCrest, s) * spills);
    float under = s < uCrest ? top - p.y : -1.0, past = smoothstep(uCrest, uCrest + 0.11, s);
    // A ragged nose where the column pushes on, and a ragged end where air has followed it.
    float ragged = (vn(vec2(v * 5.0, uTime * 6.0)) - 0.5) * 0.05 + 0.03 * sin(v * 3.14);
    float column = min(uFront + ragged - s, s - uTail - ragged * 0.6);
    if (uFront - uTail < 0.002) column = -1.0;
    // A thin stream: on the lower wall over the crest, falling free, then along the bottom of the drain.
    float side = mix(1.0, 0.0, smoothstep(uDrainS - 0.14, uDrainS - 0.02, s)), sway = (vn(vec2(s * 14.0 - uTime * 3.0, 2.0)) - 0.5) * 0.16 * past;
    float thick = mix(over, min(uFilm, over), past) * (1.0 + past * 0.5 * (vn(vec2(s * 22.0 - uRun * 9.0 - uTime * 2.0, 4.0)) - 0.5));
    float stream = s >= uCrest && uFilm > 0.002 ? thick - abs(v + sway * step(0.1, side) * step(side, 0.999) - side) : -1.0;
    float d = max(max(under * 30.0, column * 30.0), stream * 6.0);
    if (d < 0.0) {
      // Foul air stands in the pipe up to the water that holds it back.
      float reach = smoothstep(uCrest - 0.16, uCrest - 0.02, s) * uGas; if (reach < 0.01) discard;
      float w = fbm(vec2(s * 13.0 - uTime * 0.5 + 0.8 * vn(vec2(s * 20.0, v * 3.0 + uTime * 0.6)), v * 3.0 + 0.7 * sin(s * 15.0 - uTime))); float a = smoothstep(0.36, 0.78, w) * reach;
      gl_FragColor = vec4(mix(vec3(0.10, 0.13, 0.04), vec3(0.36, 0.42, 0.13), w), a * 0.7);
      ${END} return; }
    float deep = smoothstep(-0.05, 0.42, uLevel - p.y);
    vec3 col = mix(vec3(0.10, 0.50, 0.66), vec3(0.015, 0.19, 0.36), deep * 0.75 + 0.2 * smoothstep(0.5, 0.0, abs(v - 0.5)));
    // Light that folds through still water, and long streaks where it runs.
    vec2 q = p * 42.0 + vec2(uTime * 0.35, -uTime * 0.2); float web = pow(1.0 - abs(2.0 * fbm3(q + 1.6 * vec2(fbm3(q + 4.0), fbm3(q - 7.0))) - 1.0), 7.0);
    col += vec3(0.10, 0.22, 0.24) * web * (1.0 - 0.6 * deep) * (1.0 - 0.7 * busy);
    float inPipe = smoothstep(uCrest - 0.34, uCrest - 0.2, s) ;
    float run = vn(vec2(s * 15.0 - uRun * 11.0, v * 9.0)) * 0.6 + vn(vec2(s * 34.0 - uRun * 24.0, v * 20.0)) * 0.4;
    col += vec3(0.20, 0.34, 0.38) * smoothstep(0.58, 0.9, run) * uSpeed * inPipe * step(0.0, max(column, stream));
    vec2 turn = vec2(p.x * 12.0 + uTurn * 2.6 + p.y * 9.0, p.y * 44.0); col += vec3(0.16, 0.27, 0.3) * smoothstep(0.58, 0.92, fbm(turn)) * uSwirl * (1.0 - inPipe);
    // Most of the air is beaten in where the water falls.
    float airy = uAir * mix(max(0.3, smoothstep(0.5, 0.9, uAir)), 1.0, past);
    float lively = uAir * (0.35 + 0.65 * smoothstep(0.02, 0.0, abs(d)));
    vec2 air = max(bubbles(vec2(s * 74.0 - uRun * 30.0, v * 4.6 + uTime * 0.3), airy * 0.62), bubbles(vec2(s * 150.0 - uRun * 52.0 + 7.0, v * 9.0), airy * 0.5) * 0.8);
    col = mix(col, col * 1.5 + 0.10, air.y * 0.6) + vec3(0.62, 0.72, 0.74) * air.x;
    // The surface itself is a bright line.
    float skin = smoothstep(0.0042, 0.0012, abs(s < uCrest ? under : stream * uBore)) * step(0.0, max(under, stream)); col += vec3(0.5, 0.64, 0.66) * skin * step(column, 0.0);
    float foam = smoothstep(0.03, 0.0, under) * step(0.0, under) * smoothstep(0.35, 0.75, fbm(p * 120.0 + vec2(-uTime * 2.0, uTime))) * (uRinse * 0.9 + uAir * 0.4) * (1.0 - smoothstep(uCrest - 0.2, uCrest - 0.1, s)); col = mix(col, vec3(0.86, 0.93, 0.94), foam * 0.8);
    float wall = smoothstep(0.5, 0.46, abs(v - 0.5)); col *= 0.74 + 0.26 * wall;
    gl_FragColor = vec4(col, mix(0.72, 0.86, deep) * (1.0 - 0.25 * air.y) * smoothstep(uEnd + 0.4, uEnd, s));
    ${END}
  }`,
});

/** The top of still or turning water, seen from above. \`aRun\` is the place on a unit half disc. */
export const waterTop = (u: WaterUniforms, turning: boolean) => new THREE.ShaderMaterial({
  uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: FLAT_VERTEX,
  fragmentShader: /* glsl */ `${NUMBERS} varying vec2 vRun; varying vec3 vP; varying vec3 vEye; ${NOISE}
  void main(){
    float r = length(vRun), a = atan(vRun.y, vRun.x), busy = ${turning ? "clamp(uSwirl, 0.0, 1.0)" : "0.25"};
    vec2 still = vRun * 9.0 + vec2(uTime * 0.4, uTime * 0.25), spin = vec2(a * 2.2 + uTurn * 2.4 + r * 4.0, r * 8.0);
    vec2 q = mix(still, spin, busy * ${turning ? "1.0" : "0.0"}); float n0 = fbm(q), nx = fbm(q + vec2(0.12, 0.0)) - n0, ny = fbm(q + vec2(0.0, 0.12)) - n0;
    vec3 eye = normalize(vEye); float look = clamp(eye.y + 0.25 * (nx + ny) * (1.0 + 3.0 * busy), 0.02, 1.0), mirror = 0.04 + 0.9 * pow(1.0 - look, 4.0);
    vec3 col = mix(vec3(0.05, 0.34, 0.46), vec3(0.17, 0.58, 0.68), 0.5 + n0 * 0.5);
    col = mix(col, vec3(0.72, 0.84, 0.86), mirror * (0.7 + 2.0 * nx)); col += vec3(0.8) * smoothstep(0.10, 0.2, nx + ny * 0.5) * (0.25 + 0.6 * busy);
    float foam = smoothstep(0.52, 0.8, fbm(q * 2.6)) * busy * ${turning ? "1.0" : "0.0"}; col = mix(col, vec3(0.88, 0.94, 0.95), foam * 0.75);
    gl_FragColor = vec4(col, 0.78 + 0.18 * mirror); ${END} }`,
});

/** Water running down the glaze from under the rim: \`aRun\` is the way round and how far down. */
export const rinseWater = (u: WaterUniforms) => new THREE.ShaderMaterial({
  uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: FLAT_VERTEX,
  fragmentShader: /* glsl */ `${NUMBERS} varying vec2 vRun; varying vec3 vP; ${NOISE}
  void main(){ if (vP.y < uLevel || uRinse < 0.01) discard;
    float a = vRun.x * 30.0 + vRun.y * 3.5, n = vn(vec2(a, vRun.y * 5.0 - uTime * 6.0)) * 0.55 + vn(vec2(a * 2.7, vRun.y * 11.0 - uTime * 11.0)) * 0.45;
    float body = smoothstep(0.62 - 0.4 * uRinse, 0.95 - 0.2 * uRinse, n + 0.12); vec3 col = mix(vec3(0.24, 0.6, 0.7), vec3(0.9, 0.97, 0.98), smoothstep(0.55, 0.9, n));
    gl_FragColor = vec4(col, body * 0.72 * smoothstep(0.0, 0.12, uRinse)); ${END} }`,
});

/** A falling stream. \`aRun.x\` runs down it, \`aRun.y\` round it. */
export const streamWater = (u: WaterUniforms, strength: THREE.IUniform<number>) => new THREE.ShaderMaterial({
  uniforms: { ...u, uStrength: strength }, transparent: true, depthWrite: false, vertexShader: FLAT_VERTEX,
  fragmentShader: /* glsl */ `${NUMBERS} uniform float uStrength; varying vec2 vRun; varying vec3 vP; varying vec3 vN; varying vec3 vEye; ${NOISE}
  void main(){ float n = vn(vec2(vRun.y * 9.0, vRun.x * 9.0 - uTime * 12.0)) * 0.6 + vn(vec2(vRun.y * 20.0, vRun.x * 22.0 - uTime * 24.0)) * 0.4;
    float edge = pow(1.0 - abs(dot(normalize(vN), normalize(vEye))), 1.6); vec3 col = mix(vec3(0.10, 0.5, 0.64), vec3(0.88, 0.96, 0.98), clamp(smoothstep(0.55, 0.85, n) * 0.8 + edge * 0.6, 0.0, 1.0));
    gl_FragColor = vec4(col, uStrength * (0.62 + 0.3 * edge)); ${END} }`,
});

export const waste = () => lit({ color: "#5A3418", roughness: 0.62, clearcoat: 0.25, clearcoatRoughness: 0.5 }, `col *= 0.72 + 0.55 * fbm3(vAt.xy * 130.0 + vAt.z * 90.0);`, {}, "matte");
