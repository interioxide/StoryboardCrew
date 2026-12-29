/**
 * Surfaces of the river and dam cutaways, worked out for each pixel so they stay sharp in any close-up: ground, river, sky and
 * weathered steel and concrete. Metres; colours are linear. Time comes in as a uniform, so a frame is always the same.
 */
import * as THREE from "three";
import type { PierSectionPlan } from "../../lib/model/pierSection";
import type { DamSectionPlan } from "../../lib/model/damSection";
import { hash2i } from "../../lib/noise";
import { NOISE } from "../realistic/glsl";

/** Toward the sun. */
const SUN = new THREE.Vector3(-0.8, 0.42, -0.42).normalize();
const HOLES = 8;

export type CutawayUniforms = ReturnType<typeof uniforms>;
/** One set for the whole picture, so everything moves and is opened up together. */
export const uniforms = (size: [depth: number, soil: number, half: number, block: number], feature: number, tide: number) => ({
  uT: { value: 0 },
  /** Stage to metres, the camera in metres, and the turn that faces painted trees to it. */
  uInv: { value: new THREE.Matrix4() },
  uEye: { value: new THREE.Vector3(0, 20, 100) },
  uYaw: { value: 0 },
  uUnit: { value: 1 },
  uSun: { value: SUN },
  uSize: { value: new THREE.Vector4(...size) },
  /** How much larger stones, ripples and stains are drawn, so they still show on something huge. */
  uFeature: { value: feature },
  /** Structures are damp up to here. */
  uTide: { value: tide },
  /** How far a storm has closed in, 0 to 1. */
  uStorm: { value: 0 },
  uScour: { value: 0 },
  /** Bored holes: middle, half width, foot in the ground, and the casing's lower end in the water. */
  uHole: { value: Array.from({ length: HOLES }, () => new THREE.Vector4(0, 0, 0, 1e4)) },
  /** Half width of the box and how high the water stands in it. */
  uBox: { value: new THREE.Vector2(0, size[0]) },
});
export const riverUniforms = (s: PierSectionPlan, half: number) => uniforms([s.depth, s.soil, half, s.pier.width], 1, s.depth);
/** For a dam, `half` is the width of its base. */
export const damUniforms = (s: DamSectionPlan) => uniforms([s.depth, 10, s.base, 1], 4.5, s.river.level);

const SHARED = /* glsl */ `
  uniform float uT, uScour, uUnit, uFeature, uTide, uStorm; uniform vec3 uSun, uEye; uniform vec4 uSize; uniform vec4 uHole[${HOLES}]; uniform vec2 uBox;
  float bedAt(float x){
    float near = max(0.0, abs(x) - uSize.w * 0.5) / (uSize.w * 1.2);
    return sin(x * 0.7) * 0.12 + sin(x * 0.23 + 1.0) * 0.2 - uScour * uSize.y * 0.35 * exp(-near * near);
  }
  float wave(vec2 p){ return 0.1 * sin(p.x * 0.9 - uT * 1.7 + p.y * 0.5) + 0.07 * sin(p.x * 1.9 + uT * 2.3 - p.y * 0.9) + 0.05 * sin(p.x * 0.37 + uT * 1.1); }`;

const PLACE = /* glsl */ `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/** Everything greys and darkens as a storm closes in. */
const GLOOM = "{ float g = dot(col, vec3(0.3, 0.59, 0.11)); col = mix(col, vec3(g) * vec3(0.6, 0.66, 0.74), uStorm * 0.6); }";

const shader = (u: CutawayUniforms, fragmentShader: string, { uniforms: own, ...more }: THREE.ShaderMaterialParameters = {}) =>
  new THREE.ShaderMaterial({ uniforms: { ...u, ...own } as unknown as Record<string, THREE.IUniform>, vertexShader: PLACE, fragmentShader: NOISE + SHARED + fragmentShader, ...more });

/** Where the land's surface and the rock's lie, in metres, and how shaded a spot is. */
const RIVER_BED = /* glsl */ `
    float ax = abs(p.x);
    float top = mix(bedAt(p.x), uSize.x + 2.4, smoothstep(uSize.z - 14.0, uSize.z + 8.0, ax));
    top += (fbm3(vec2(p.x * 1.7, 4.0)) - 0.5) * 0.22;
    if (p.y > top) discard;
    float shade = 1.0;
    for (int i = 0; i < ${HOLES}; i++) {
      vec4 h = uHole[i]; if (h.y <= 0.0) continue;
      float dx = abs(p.x - h.x) - h.y;
      if (dx < 0.0 && p.y > h.z) discard;
      vec2 out2 = max(vec2(dx, h.z - p.y), 0.0);
      shade *= 1.0 - 0.45 * exp(-length(out2) * 2.6) * step(h.z, -0.05);
    }
    float rockTop = -uSize.y + (fbm3(vec2(p.x * 0.11, 2.0)) - 0.5) * 3.6 + (fbm3(vec2(p.x * 0.9, 7.0)) - 0.5) * 0.9;
`;
/** Loose ground over the rock, stripped away where the dam is keyed in. */
const DAM_BED = /* glsl */ `
    float shade = 1.0, off = max(-p.x, p.x - uSize.z);
    float top = off < 0.0 ? 0.05 : (fbm3(vec2(p.x * 0.11, 4.0)) - 0.4) * 1.6 * smoothstep(0.0, 12.0, off);
    if (p.y > top) discard;
    float rockTop = off < 0.0 ? 1.0 : -(1.0 + 13.0 * fbm3(vec2(p.x * 0.045, 2.0))) * smoothstep(-1.0, 18.0, off);
    shade *= off < 0.0 ? mix(0.55, 1.0, smoothstep(0.0, 5.0, -p.y)) : 1.0;
`;

/** Sand, silt, gravel and bedded rock, sawn open; holes and what the current digs are left out. */
const ground = (u: CutawayUniforms, bed: string) => shader(u, /* glsl */ `
  varying vec3 vP;
  void main(){
    vec2 p = vP.xy;${bed}
    p /= uFeature; top /= uFeature; rockTop /= uFeature;
    float d = top - p.y;
    float bend = (fbm3(p * vec2(0.07, 0.16)) - 0.5) * 5.0;
    vec3 col; float h; vec2 slope = vec2(0.0); float px = length(vec2(dFdx(p.x), dFdy(p.y)));
    if (p.y > rockTop) {
      float grain = vn(p * 26.0) * 0.6 + vn(p * 61.0) * 0.4;
      float lay = p.y * 1.5 + bend * 0.8; float thin = vn(vec2(p.x * 0.12 + 3.0, lay * 2.4));
      vec3 sand = srgb(vec3(0.78, 0.67, 0.49)), silt = srgb(vec3(0.52, 0.41, 0.29)), clay = srgb(vec3(0.42, 0.36, 0.31)), loam = srgb(vec3(0.60, 0.45, 0.29));
      float k = d + bend;
      col = mix(sand, loam, smoothstep(2.6, 4.2, k));
      col = mix(col, silt, smoothstep(6.8, 8.0, k + thin));
      col = mix(col, clay, smoothstep(11.5, 12.4, k + thin * 1.4));
      col *= 0.78 + 0.34 * thin + (fbm(p * 0.7) - 0.5) * 0.5;
      col *= 0.8 + grain * 0.4;
      h = fbm(p * 2.6) * 0.16 + grain * 0.018 + thin * 0.05;
      float deep = smoothstep(9.0, 1.0, p.y - rockTop);
      vec4 small = stones(p * 1.9, 0.14 + 0.34 * deep), big = stones(p * 0.62 + 5.0, 0.06 + 0.5 * deep * deep);
      vec4 st = big.z > 0.0 ? big : small;
      vec3 stone = mix(srgb(vec3(0.56, 0.52, 0.47)), srgb(vec3(0.72, 0.64, 0.54)), st.w) * (0.8 + 0.4 * fbm3(p * 7.0));
      col = mix(col, stone, st.z); slope = -st.xy * st.z * 0.85;
      col *= mix(1.0, 0.72, st.z * smoothstep(0.55, 1.0, length(st.xy)));
      col *= mix(0.62, 1.0, smoothstep(0.0, 0.5, d));
    } else {
      vec2 q = p + (vec2(fbm3(p * 0.16), fbm3(p * 0.16 + 40.0)) - 0.5) * 5.0;
      float bed = q.y * 0.2 + q.x * 0.022 + (fbm3(vec2(q.x * 0.05, q.y * 0.12)) - 0.5) * 1.5; float id = floor(bed), f = fract(bed);
      float tone = h1(vec2(id, 5.0));
      float joint = q.x * (0.16 + 0.12 * h1(vec2(id, 9.0))) + h1(vec2(id, 2.0)) * 7.0 + (fbm3(p * 0.8) - 0.5) * 0.35;
      float seam = min(f, 1.0 - f) / 0.2, crack = abs(fract(joint) - 0.5);
      float rough = fbm(p * vec2(0.9, 1.7)), fine = fbm3(p * 9.0);
      float lam = vn(vec2(p.x * 0.3, bed * 13.0));
      col = mix(srgb(vec3(0.53, 0.49, 0.45)), srgb(vec3(0.63, 0.57, 0.50)), tone) * (0.66 + 0.5 * rough + 0.12 * lam + 0.3 * (fine - 0.5));
      col = mix(col, srgb(vec3(0.55, 0.38, 0.25)), 0.35 * smoothstep(0.55, 0.75, fbm3(p * 0.35 + 9.0)));
      float gap = min(smoothstep(0.0, 0.16, seam), smoothstep(0.0, 0.028, 0.5 - crack));
      col *= 0.6 + 0.4 * gap;
      h = rough * 0.6 + fine * 0.07 + lam * 0.05 + smoothstep(0.0, 0.4, seam) * 0.14 + smoothstep(0.0, 0.07, 0.5 - crack) * 0.12 + tone * 0.2;
      col *= mix(0.7, 1.0, smoothstep(0.0, 0.8, rockTop - p.y));
    }
    slope += clamp(-vec2(dFdx(h), dFdy(h)) / max(px, 1e-4), -1.6, 1.6) * smoothstep(0.35, 0.05, px);
    vec3 n = normalize(vec3(slope * vec2(-1.0, 1.0) * vec2(-1.0, 1.0), 1.0));
    float lit = max(dot(n, normalize(vec3(-0.62, 0.66, 0.55))), 0.0);
    col *= (vec3(0.42, 0.45, 0.5) + vec3(1.35, 1.2, 0.98) * lit) * shade;
    col *= mix(1.0, 0.62, smoothstep(6.0, 70.0, d));
    col *= 1.0 - 0.3 * uStorm;
    gl_FragColor = vec4(col, 1.0);
  }`);
export const groundMaterial = (u: CutawayUniforms) => ground(u, RIVER_BED);
export const bedrockMaterial = (u: CutawayUniforms) => ground(u, DAM_BED);

/** The river's cut side: light falling through silty water, thicker and darker toward the bed. */
const waterFace = (u: CutawayUniforms, tones: [string, string, string], silty: number, surface: string, own: Record<string, THREE.IUniform> = {}) => shader(u, /* glsl */ `
  uniform float uLevel, uRun; varying vec3 vP;
  void main(){
    vec2 p = vP.xy;
    ${surface}
    if (p.y > level) discard;
    float k = clamp((level - p.y) / uSize.x, 0.0, 1.4), low = (p.y - bed) / uFeature; p /= uFeature;
    float d = level / uFeature - p.y;
    vec3 col = mix(srgb(vec3(${tones[0]})), srgb(vec3(${tones[1]})), smoothstep(0.0, 0.45, k));
    col = mix(col, srgb(vec3(${tones[2]})), smoothstep(0.35, 1.2, k));
    float t = uT;
    float murk = fbm(vec2(p.x * 0.16 + t * 0.1 + fbm3(p * 0.3 - t * 0.12) * 1.4, p.y * 0.34 - t * 0.05));
    col *= 0.62 + 0.76 * murk;
    float ray = fbm3(vec2((p.x - p.y * 0.42) * 0.42 + t * 0.07, t * 0.13)) * 0.7 + fbm3(vec2((p.x - p.y * 0.42) * 1.5 - t * 0.1, 5.0 + t * 0.2)) * 0.3;
    col += srgb(vec3(0.78, 0.9, 0.72)) * smoothstep(0.46, 0.8, ray) * exp(-k * 2.3) * 0.55;
    // Light bent by the ripples dances just under the surface.
    vec2 c = p * 1.3 + vec2(t * 0.5, -t * 0.25); float net = abs(vn(c + fbm3(c * 0.8 + t * 0.4)) - 0.5);
    col += vec3(0.5, 0.62, 0.5) * smoothstep(0.09, 0.0, net) * exp(-d * 1.1) * 0.5;
    // Silt hangs over the bed and drifts by; more of it where the current digs.
    float cloud = fbm(vec2(p.x * 0.45 - t * 0.55, p.y * 0.8 + t * 0.16));
    col = mix(col, srgb(vec3(0.55, 0.47, 0.34)) * 0.62, clamp(exp(-max(low, 0.0) * (1.1 - 0.75 * uScour)) * (0.35 + cloud) * (0.6 + 0.7 * uScour), 0.0, 0.88) * ${silty.toFixed(2)});
    vec2 g = (p + vec2(-t * 0.5 + sin(p.y + t) * 0.1, sin(p.x * 0.7 + t * 0.6) * 0.2)) * 2.4; vec2 cell = floor(g);
    float mote = smoothstep(0.09, 0.02, length(fract(g) - 0.2 - 0.6 * h2(cell))) * step(0.72, h1(cell + 9.0));
    col += vec3(0.4, 0.42, 0.32) * mote * 0.45 * exp(-k);
    col = mix(col, srgb(vec3(0.86, 0.95, 0.92)), smoothstep(0.16, 0.02, d) * 0.75);
    ${GLOOM}
    gl_FragColor = vec4(col, 1.0);
  }`, { uniforms: own });

const HOLED = `for (int i = 0; i < ${HOLES}; i++) { vec4 h = uHole[i]; if (h.y > 0.0 && abs(p.x - h.x) < h.y && (p.y > h.w || p.y < bedAt(p.x))) discard; }
    float bed = bedAt(p.x);`;
export const riverFaceMaterial = (u: CutawayUniforms, still: boolean) => waterFace(u, ["0.44, 0.60, 0.52", "0.20, 0.38, 0.35", "0.07, 0.19, 0.2"], 1, `bool boxed = uBox.x > 0.0 && abs(p.x) < uBox.x;
    ${still ? "if (!boxed) discard; float level = uBox.y + wave(vec2(p.x * 1.6, 0.0)) * 0.35;" : "if (boxed) discard; float level = uSize.x + wave(vec2(p.x, 0.0));"}
    ${HOLED}`);

/** One stretch of a dam's water, with its own level and speed. */
export type Reach = { uLevel: { value: number }; uRun: { value: number } };
/** A deep lake is clear and blue; the river below it runs greener. */
export const lakeFaceMaterial = (u: CutawayUniforms, reach: Reach, lake: boolean) => waterFace(
  u, lake ? ["0.42, 0.66, 0.66", "0.13, 0.38, 0.45", "0.04, 0.15, 0.22"] : ["0.44, 0.64, 0.58", "0.18, 0.42, 0.42", "0.10, 0.28, 0.30"], 0.55,
  "float level = uLevel + wave(vec2(p.x, 0.0) / uFeature) * uFeature * 0.6; float bed = 0.0;", reach,
);

const SKY = /* glsl */ `
  /** Light from a direction: warm and pale low down, blue overhead, bright round the sun. */
  vec3 skyAt(vec3 r){
    float up = max(r.y, 0.0);
    vec3 c = mix(srgb(vec3(0.97, 0.87, 0.74)), srgb(vec3(0.66, 0.80, 0.91)), smoothstep(0.0, 0.16, up));
    c = mix(c, srgb(vec3(0.25, 0.47, 0.75)), smoothstep(0.1, 0.62, up));
    float s = max(dot(r, uSun), 0.0);
    return c + vec3(1.0, 0.72, 0.42) * (pow(s, 6.0) * 0.22 + pow(s, 48.0) * 0.3);
  }`;

/** The river from above, running toward the viewer: ripples mirror the sky, the banks and the sun. */
const waterTop = (u: CutawayUniforms, w: { pace: string; keep: string; banks: string; deep: [string, string]; lift: string; haze: string; chop: string }, own: Record<string, THREE.IUniform> = {}) => shader(u, SKY + /* glsl */ `
  uniform float uLevel, uRun; varying vec3 vP;
  float ripple(vec2 q, float far){
    float t = uT * ${w.pace};
    return fbm3(vec2(q.x * 0.5 + fbm3(q * 0.1) * 1.5, q.y * 0.2 - t * 0.75)) * 0.75 + (1.0 - far) * fbm3(vec2(q.x * 1.9 + t * 0.35, q.y * 0.95 - t * 1.7)) * 0.3;
  }
  void main(){
    vec2 q = vP.xz; ${w.keep}
    float side = ${w.banks}; q /= uFeature;
    vec3 v = normalize(vP - uEye); float dist = length(vP - uEye) / uFeature; float far = smoothstep(60.0, 420.0, dist);
    float e = 0.12 + dist * 0.0022, a = ripple(q, far);
    vec2 g = vec2(ripple(q + vec2(e, 0), far) - a, ripple(q + vec2(0, e), far) - a) / e;
    vec3 n = normalize(vec3(-g.x * ${w.chop}, 1.0, -g.y * ${w.chop}) * vec3(1.0 - far * 0.6, 1.0, 1.0 - far * 0.6));
    vec3 r = reflect(v, n); r.y = abs(r.y);
    float fres = 0.03 + 0.97 * pow(1.0 - max(dot(-v, n), 0.0), 5.0);
    vec3 deep = mix(srgb(vec3(${w.deep[0]})), srgb(vec3(${w.deep[1]})), fbm3(vec2(q.x * 0.07, q.y * 0.02 - uT * 0.05)) * 0.8);
    vec3 mirror = skyAt(r);
    // Wooded banks stand dark in the water at their feet.
    mirror = mix(mirror, srgb(vec3(0.62, 0.72, 0.76)), 0.55 * smoothstep(0.3, 0.02, r.y));
    mirror = mix(mirror, srgb(vec3(0.20, 0.30, 0.17)), clamp(side, 0.0, 0.85) * smoothstep(0.42, 0.08, r.y));
    vec3 col = mix(deep, mirror, clamp(fres * 0.92, 0.0, 0.85));
    col += vec3(1.0, 0.82, 0.55) * pow(max(dot(r, uSun), 0.0), 160.0) * 2.4;
    float streak = smoothstep(0.62, 0.78, fbm(vec2(q.x * 0.55, q.y * 0.07 - uT * 0.3)));
    col = mix(col, srgb(vec3(0.82, 0.87, 0.82)), streak * 0.16 * (1.0 - far));
    col = mix(col, srgb(vec3(0.83, 0.86, 0.85)), smoothstep(${w.haze}, dist * uFeature) * 0.6);
    ${GLOOM}
    gl_FragColor = vec4(col, 1.0);
  }`, {
  uniforms: own,
  vertexShader: NOISE + SHARED + `uniform float uLevel, uRun; varying vec3 vP; void main(){ vP = position; float near = smoothstep(-60.0, 0.0, position.z); vP.y += ${w.lift};
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.0); }`,
});
export const riverTopMaterial = (u: CutawayUniforms, still: boolean) => waterTop(u, {
  pace: still ? "0.25" : "1.0", keep: `bool boxed = abs(q.x) < uBox.x && q.y > -uBox.x * 2.0; if (${still ? "!boxed" : "boxed"}) discard;`,
  banks: "smoothstep(uSize.z * 0.35, uSize.z * 0.95, abs(q.x)) + smoothstep(120.0, 420.0, -q.y) * 0.6",
  deep: ["0.17, 0.31, 0.27", "0.38, 0.41, 0.30"], lift: still ? "wave(position.xz) * 0.35 * near" : "wave(position.xz) * near", haze: "200.0, 1100.0", chop: "0.34",
});
/** Drawn at height 0 and stood at its level by the shader. */
export const lakeTopMaterial = (u: CutawayUniforms, reach: Reach, lake: boolean) => waterTop(u, {
  pace: "(0.35 + uRun)", keep: "", banks: "smoothstep(90.0, 460.0, -q.y) * 0.8",
  deep: lake ? ["0.07, 0.27, 0.34", "0.14, 0.36, 0.38"] : ["0.15, 0.33, 0.31", "0.32, 0.42, 0.34"], lift: "uLevel + wave(position.xz / uFeature) * uFeature * 0.6 * near", haze: "2200.0, 8000.0", chop: "0.6",
}, reach);

/** Late-afternoon sky with heaped cloud drifting over, lit from the sun's side. */
export const skyMaterial = (u: CutawayUniforms) => shader(u, SKY + /* glsl */ `
  varying vec3 vP;
  float cover(vec2 c){ return fbm(c + fbm3(c * 0.6) * 0.5); }
  void main(){
    vec3 r = normalize(vP - vec3(0.0, 12.0, 90.0)); vec3 col = skyAt(r);
    float up = max(r.y, 0.0) + 0.09;
    vec2 c = vec2(r.x / up * 0.62 + uT * 0.02, 0.62 / up + uT * 0.006) + 11.0;
    float a = cover(c), toward = cover(c + vec2(-0.11, -0.06));
    float body = smoothstep(0.47 - 0.42 * uStorm, 0.68 - 0.35 * uStorm, a);
    float light = clamp(0.62 + (a - toward) * 3.4 - (a - 0.55) * 0.9, 0.0, 1.0);
    vec3 puff = mix(srgb(vec3(0.60, 0.65, 0.73)), srgb(vec3(1.0, 0.96, 0.89)), light);
    puff += vec3(0.5, 0.3, 0.14) * pow(max(dot(r, uSun), 0.0), 5.0) * light;
    puff = mix(puff, srgb(vec3(0.34, 0.38, 0.43)) * (0.35 + 1.5 * smoothstep(0.32, 0.68, a)), uStorm);
    col = mix(col, puff, body * smoothstep(0.015 - 0.1 * uStorm, 0.1, r.y) * mix(0.93, 1.0, uStorm));
    gl_FragColor = vec4(col, 1.0);
  }`, { depthWrite: false });

export type Finish = "concrete" | "cut" | "mass" | "rust" | "paint" | "wall";
const FINISH: Record<Finish, string> = {
  // Board marks, pores, blotches and rain stains.
  concrete: `float m = fbm(q * 0.55); float pore = 0.6 * smoothstep(0.93, 0.97, h1(floor(q * 9.0))) * smoothstep(0.3, 0.1, length(fract(q * 9.0) - 0.5)); float run = smoothstep(0.52, 0.8, fbm3(vec2(q.x * 1.7, q.y * 0.09)));
    vec2 b = abs(fract(vec2(q.x / 2.4, q.y / 2.4) + 0.5) - 0.5) * 2.4; float joint = 1.0 - smoothstep(0.0, 0.05, min(b.x, b.y));
    tint = (0.72 + 0.5 * m) * (1.0 - 0.28 * run) * (1.0 - 0.25 * pore) * (1.0 - 0.3 * joint) + (vn(q * 24.0) - 0.5) * 0.07; bump = m * 0.05 - pore * 0.03 - joint * 0.03;`,
  // Sawn through: stones of every size in grey paste.
  cut: `vec4 s1 = stones(q * 3.4, 0.62), s2 = stones(q * 7.5 + 3.0, 0.6); vec4 st = s1.z > 0.0 ? s1 : s2;
    tint = 0.78 + 0.32 * fbm(q * 0.8) + (vn(q * 30.0) - 0.5) * 0.1; tint = mix(tint, 0.62 + 0.6 * st.w, st.z * 0.75); bump = fbm3(q * 3.0) * 0.03;`,
  // A dam's concrete sawn through: big stones, and the seams between one day's pour and the next.
  mass: `vec4 s1 = stones(q * 2.1, 0.55), s2 = stones(q * 5.0 + 3.0, 0.6); vec4 st = s1.z > 0.0 ? s1 : s2;
    float seam = abs(fract(q.y / 1.7 + (fbm3(q * 0.3) - 0.5) * 0.12) - 0.5), pour = h1(vec2(floor(q.y / 1.7 + 0.5), 3.0));
    tint = 0.8 + 0.26 * fbm(q * 0.5) + (pour - 0.5) * 0.2 + (vn(q * 24.0) - 0.5) * 0.08; tint = mix(tint, 0.66 + 0.5 * st.w, st.z * 0.6);
    tint *= 1.0 - 0.42 * smoothstep(0.46, 0.5, seam); bump = fbm3(q * 2.4) * 0.03;`,
  // Rolled steel left in the weather: scale, rust blooms and runs.
  rust: `float m = fbm(q * 0.8), f = fbm3(q * 5.0); float run = fbm3(vec2(q.x * 2.6, q.y * 0.14)); float r = smoothstep(0.38, 0.66, m * 0.6 + run * 0.5);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(srgb(vec3(0.35, 0.19, 0.11)), srgb(vec3(0.63, 0.35, 0.17)), f), r * 0.85); tint = 0.7 + 0.5 * f; rusty = r; bump = f * 0.025 + m * 0.02;`,
  // Painted plant: grime low down, chips and rust runs.
  paint: `float m = fbm(q * 0.9), run = fbm3(vec2(q.x * 3.0, q.y * 0.25)); float chip = smoothstep(0.66, 0.72, fbm(q * 2.4));
    diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.33, 0.2, 0.13)), max(chip * 0.8, smoothstep(0.55, 0.85, run) * 0.4)); tint = 0.72 + 0.45 * m; rusty = chip; bump = -chip * 0.01;`,
  // The side of a bored hole: scraped earth and rock.
  wall: `tint = 0.6 + 0.7 * fbm(q * vec2(0.9, 2.4)); bump = fbm(q * 2.0) * 0.16;`,
};

/** A lit material carrying a finish that belongs to the object, wet up to the waterline. */
export function weathered(u: CutawayUniforms, finish: Finish, color: string, more: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  const metal = finish === "rust" ? 0.45 : finish === "paint" ? 0.15 : 0;
  const m = new THREE.MeshStandardMaterial({ color, roughness: finish === "paint" ? 0.55 : finish === "rust" ? 0.62 : 0.88, metalness: metal, envMapIntensity: 0.7, ...more });
  m.onBeforeCompile = p => {
    Object.assign(p.uniforms, u);
    p.vertexShader = p.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vL, vM, vFace; uniform mat4 uInv;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvL = position; vFace = abs(normal); vM = (uInv * modelMatrix * vec4(position, 1.0)).xyz;");
    p.fragmentShader = p.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vL, vM, vFace; float bump, rusty;\n${NOISE}\n${SHARED}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        { vec2 q = vFace.y > max(vFace.x, vFace.z) ? vL.xz : vFace.x > vFace.z ? vL.zy : vL.xy; q = q / uFeature + 50.0;
          float tint = 1.0; bump = 0.0; rusty = 0.0; ${FINISH[finish]}
          diffuseColor.rgb *= tint;
          // Damp and green a little above the water, darker below it.
          float tide = uTide + 0.7 + (fbm3(vL.xz * 1.3 + 50.0) - 0.5) * 0.8 - vM.y;
          float damp = smoothstep(0.0, 0.5, tide) * step(0.0, vM.y);
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.68, 0.58), damp * 0.8); }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.9, rusty * 0.8);")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - rusty * 0.8;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); float hx = dFdx(bump) * uUnit * uFeature, hy = dFdy(bump) * uUnit * uFeature;
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2)); }`);
  };
  m.customProgramCacheKey = () => `cutaway-${finish}`;
  return m;
}

const at = (n: number, seed: number) => hash2i(n, seed, 131);
export const PLANTS = ["broad", "round", "palm", "reed"] as const;
export type Plant = (typeof PLANTS)[number];
/** Trees seen close up in ordinary scenes, painted finer than the distant ones. */
export type TreeArt = Plant | "pine" | "coconut";

/** A tree painted leaf by leaf on clear ground, lit from the upper left. */
export function plantTexture(kind: TreeArt): THREE.DataTexture {
  const n = 512;
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d")!;
  const leaf = (x: number, y: number, light: number, size: number, turn: number, i: number) => {
    const l = Math.min(1, Math.max(0, light));
    g.fillStyle = `rgb(${Math.round(24 + l * 98 + at(i, 9) * 14)},${Math.round(38 + l * 92 + at(i, 8) * 12)},${Math.round(22 + l * 44)})`;
    g.beginPath();
    g.ellipse(x, y, size, size * 0.5, turn, 0, Math.PI * 2);
    g.fill();
  };
  g.lineCap = "round";
  if (kind === "palm") {
    g.strokeStyle = "#7A6A55";
    for (let i = 0; i < 60; i++) {
      const u = i / 60;
      g.lineWidth = 15 - u * 6;
      g.strokeStyle = i % 3 ? "#80705A" : "#594C3D";
      g.beginPath();
      g.moveTo(200 + 62 * u ** 1.7, n - u * 330);
      g.lineTo(200 + 62 * (u + 0.02) ** 1.7, n - (u + 0.02) * 330);
      g.stroke();
    }
    for (let f = 0; f < 19; f++) {
      const a = -Math.PI * (0.02 + 0.96 * (((f * 7) % 19) / 18));
      const long = 150 + at(f, 1) * 50;
      for (let k = 0; k < 46; k++) {
        const u = k / 46;
        const [x, y] = [262 + Math.cos(a) * long * u, 182 + Math.sin(a) * long * 0.62 * u + 150 * u * u * (0.55 + 0.45 * Math.abs(Math.cos(a)))];
        const light = 0.3 + 0.5 * (f / 19) + (Math.sin(a) < -0.6 ? 0.12 : 0) - 0.15 * u;
        [-1, 1].forEach(side => {
          const l = 34 * Math.sin(Math.PI * Math.min(0.96, u + 0.12));
          g.strokeStyle = `rgb(${Math.round(46 + light * 96)},${Math.round(70 + light * 110)},${Math.round(30 + light * 34)})`;
          g.lineWidth = 2.6;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + Math.cos(a) * l * 0.5 + side * l * 0.24, y + l * (side > 0 ? 0.92 : 0.5));
          g.stroke();
        });
      }
    }
  } else if (kind === "coconut") {
    // A slim, gently bent, ringed trunk.
    const trunk = (u: number) => [212 + 56 * u ** 1.6, n - u * 318] as const;
    for (let i = 0; i < 318; i++) {
      const [x, y] = trunk(i / 318);
      const half = 7.5 - 3 * (i / 318) + (i < 26 ? (26 - i) * 0.16 : 0);
      for (let k = -1; k <= 1; k += 0.125) {
        const l = 0.62 - 0.42 * k - (i % 11 < 2 ? 0.2 : 0) + (at(i * 17 + k * 8, 51) - 0.5) * 0.2;
        g.fillStyle = `rgb(${Math.round(48 + l * 92)},${Math.round(42 + l * 80)},${Math.round(34 + l * 64)})`;
        g.fillRect(x + k * half, y, 1.6, 1.8);
      }
    }
    // Fronds behind first: each a bent rib with narrow leaflets hanging from it, and gaps where the sky shows.
    for (let f = 0; f < 24; f++) {
      const a = -Math.PI * (-0.1 + 1.2 * (((f * 11) % 24) / 23));
      const [long, front] = [128 + at(f, 52) * 58, f / 24];
      const rib = (u: number) => [268 + Math.cos(a) * long * u, 194 + Math.sin(a) * long * 0.72 * u + 128 * u ** 2.2 * (0.5 + 0.5 * Math.abs(Math.cos(a)))] as const;
      for (let k = 3; k < 62; k++) {
        const u = k / 62;
        if (at(f * 90 + k, 53) < 0.07) continue;
        const [[x, y], [x2, y2]] = [rib(u), rib(u + 0.02)];
        const dir = Math.atan2(y2 - y, x2 - x);
        const reach = 40 * Math.sin(Math.PI * Math.min(0.97, 0.12 + u * 0.86)) ** 0.7;
        for (const side of [-1, 1]) {
          const l = Math.min(1, Math.max(0, 0.12 + 0.4 * front + (side < 0 ? 0.16 : -0.02) + 0.14 * -Math.cos(a) + (at(f * 90 + k, 54 + side) - 0.5) * 0.28));
          const t = dir + side * (0.62 + 0.25 * at(f * 90 + k, 57));
          g.strokeStyle = `rgb(${Math.round(26 + l * 104)},${Math.round(40 + l * 98)},${Math.round(20 + l * 40)})`;
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(x, y);
          g.quadraticCurveTo(x + Math.cos(t) * reach * 0.55, y + Math.sin(t) * reach * 0.55, x + Math.cos(t) * reach * 0.85, y + Math.sin(t) * reach * 0.8 + reach * 0.4);
          g.stroke();
        }
      }
      g.strokeStyle = `rgb(${Math.round(88 + front * 40)},${Math.round(92 + front * 36)},48)`;
      g.lineWidth = 1.8;
      g.beginPath();
      for (let k = 0; k <= 30; k++) g.lineTo(...rib(k / 31));
      g.stroke();
      if (f === 13) for (let k = 0; k < 6; k++) {
        const nut = g.createRadialGradient(258 + k * 4.5, 203 + (k % 3) * 6, 1, 260 + k * 4.5, 206 + (k % 3) * 6, 9);
        nut.addColorStop(0, "#8C7A4A");
        nut.addColorStop(1, "#3B3020");
        g.fillStyle = nut;
        g.beginPath();
        g.arc(260 + k * 4.5, 206 + (k % 3) * 6, 8, 0, 7);
        g.fill();
      }
    }
  } else if (kind === "pine") {
    g.strokeStyle = "#4A3B2E";
    g.lineWidth = 15;
    g.beginPath();
    g.moveTo(256, n);
    g.lineTo(256, 60);
    g.stroke();
    // Boughs from the bottom up, each a spray of needles hanging from a drooping branch.
    for (let b = 0; b < 74; b++) {
      const up = b / 73;
      const wide = (1 - up) ** 0.85 * 168 * (0.72 + 0.4 * at(b, 41)) + 9;
      const side = b % 2 ? 1 : -1;
      const y0 = n - 70 - up * 420;
      for (let k = 0; k < 70; k++) {
        const u = k / 70;
        const [x, y] = [256 + side * wide * u * (at(b, 44) < 0.25 ? 0.35 : 1), y0 + 34 * u * u * (1 - up * 0.6) - 8 * Math.sin(u * 3)];
        const l = Math.min(1, Math.max(0, 0.22 + 0.34 * (side < 0 ? 1 : 0.35) + 0.3 * u + (at(b * 71 + k, 42) - 0.5) * 0.35));
        g.strokeStyle = `rgb(${Math.round(20 + l * 62)},${Math.round(36 + l * 76)},${Math.round(26 + l * 44)})`;
        g.lineWidth = 2;
        for (let q = 0; q < 3; q++) {
          const t = Math.PI * (0.12 + 0.76 * at(b * 211 + k * 3 + q, 43));
          const long = 9 + 15 * (1 - up);
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + Math.cos(t) * long, y + Math.sin(t) * long);
          g.stroke();
        }
      }
    }
  } else if (kind === "reed") {
    for (let i = 0; i < 420; i++) {
      const x = 30 + at(i, 1) * (n - 60);
      const tall = (120 + at(i, 2) * 260) * (0.45 + 0.55 * Math.sin((Math.PI * x) / n));
      const l = 0.15 + (i / 420) * 0.6 + at(i, 3) * 0.2;
      g.strokeStyle = `rgb(${Math.round(60 + l * 110)},${Math.round(80 + l * 100)},${Math.round(34 + l * 40)})`;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x, n);
      g.quadraticCurveTo(x + (at(i, 4) - 0.5) * 20, n - tall * 0.6, x + (at(i, 4) - 0.5) * 120, n - tall);
      g.stroke();
    }
  } else {
    const tall = kind === "broad";
    g.strokeStyle = "#4B3D30";
    for (let b = 0; b < 7; b++) {
      g.lineWidth = b ? 8 : 24;
      g.beginPath();
      g.moveTo(256, n);
      g.quadraticCurveTo(256, 380, 256 + (b ? (b - 3.5) * 48 : 0), b ? 260 : 300);
      g.stroke();
    }
    const heaps = Array.from({ length: tall ? 17 : 13 }, (_, k) => {
      const [a, r] = [k * 2.399, Math.sqrt((k + 0.5) / (tall ? 17 : 13))];
      return { x: 256 + Math.cos(a) * r * (tall ? 140 : 172), y: (tall ? 200 : 255) + Math.sin(a) * r * (tall ? 142 : 96), r: 52 + at(k, 21) * 30 };
    }).sort((a, b) => a.y - b.y).reverse();
    heaps.sort((a, b) => Math.hypot(b.x - 256, b.y - 220) - Math.hypot(a.x - 256, a.y - 220));
    let i = 0;
    for (const heap of heaps) {
      for (let k = 0; k < 420; k++, i++) {
        const [a, r] = [at(i, 1) * Math.PI * 2, Math.sqrt(at(i, 2))];
        const [dx, dy] = [Math.cos(a) * r, Math.sin(a) * r];
        // Leaves laid later sit on top and catch more light.
        leaf(heap.x + dx * heap.r, heap.y + dy * heap.r * 0.8, 0.34 - dy * 0.34 - dx * 0.2 + (k / 420) * 0.22 - (heap.y - 210) / 620 + (at(i, 3) - 0.5) * 0.3, 5 + at(i, 4) * 5, at(i, 5) * 3.1, i);
      }
    }
  }
  const px = g.getImageData(0, 0, n, n).data;
  const out = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const [from, to] = [((n - 1 - y) * n + x) * 4, (y * n + x) * 4];
      // Clear ground is leaf green, so edges never pick up black.
      const clear = px[from + 3]! < 8;
      [62, 84, 40].forEach((v, k) => { out[to + k] = clear ? v : px[from + k]!; });
      out[to + 3] = px[from + 3]!;
    }
  }
  const t = new THREE.DataTexture(out, n, n);
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** Painted plants, turned to the camera and moving in the wind. */
export function plantMaterial(u: CutawayUniforms, kind: Plant): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ map: plantTexture(kind), alphaTest: 0.36, side: THREE.DoubleSide, toneMapped: false });
  m.onBeforeCompile = p => {
    Object.assign(p.uniforms, u);
    p.vertexShader = p.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uT, uYaw, uStorm;")
      .replace("#include <begin_vertex>", `vec3 transformed = position;
        vec2 root = instanceMatrix[3].xz;
        float gust = (1.0 + 1.6 * uStorm) * sin(uT * (1.5 + uStorm) + root.x * 0.07 + root.y * 0.05) + 0.5 * sin(uT * 3.7 + root.x * 0.9);
        transformed.x += gust * ${kind === "reed" ? "0.05" : kind === "palm" ? "0.028" : "0.013"} * position.y * position.y;
        transformed.xz = mat2(cos(uYaw), -sin(uYaw), sin(uYaw), cos(uYaw)) * transformed.xz;`);
    p.fragmentShader = p.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uStorm;")
      .replace("#include <opaque_fragment>", "#include <opaque_fragment>\n{ vec3 col = gl_FragColor.rgb; " + GLOOM + " gl_FragColor.rgb = col; }");
  };
  m.customProgramCacheKey = () => `cutaway-plant-${kind}`;

  return m;
}
