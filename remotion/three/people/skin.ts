/** Skin and eyes, shaded in code so that any tone, age and light works. Metres on the person at rest. */
import * as THREE from "three";
import { INK_PLACES, INK_STYLES } from "../../lib/people/settings.ts";
import { NOISE, NOISE_3D, SAFE, STEADY } from "../realistic/glsl.ts";

export type Ink = { place: (typeof INK_PLACES)[number]; style: (typeof INK_STYLES)[number]; colour: string; opacity: number };
export type SkinLook = {
  tone: string; lips: string;
  /** 0 young to 1 old. */
  age: number;
  /** 0 none to 1 a shadow of beard. */
  stubble: number; stubbleColour: string;
  /** Middle of the head at rest, and of the mouth. */
  head: THREE.Vector3; mouth: THREE.Vector3; eyes: readonly THREE.Vector3[]; knuckles: readonly THREE.Vector3[];
  /** 0 at first to 1 flushed. */
  flush: number;
  ink?: readonly Ink[] | undefined; neck: THREE.Vector3; arm: number;
};

/** Light goes a little way into skin, red furthest, so its shadows begin softly and warm. */
const SOFT = (chunk: string) => chunk.replace(
  "reflectedLight.directDiffuse += irradiance *",
  "vec3 soak = vec3(0.34, 0.17, 0.11); reflectedLight.directDiffuse += pow(saturate((dot(geometryNormal, directLight.direction) + soak) / (1.0 + soak)), 1.0 + soak) * directLight.color *",
);

const inkOf = (all: readonly Ink[]) => {
  const at = INK_PLACES.map(p => all.filter(i => i.place === p).at(-1));
  return { uInkStyle: { value: at.map(i => (i ? INK_STYLES.indexOf(i.style) + 1 : 0)) }, uInkColour: { value: at.map(i => new THREE.Color(i?.colour ?? "#000000")) }, uInkDepth: { value: at.map(i => i?.opacity ?? 0) } };
};
/** Patterns in metres: `u` round the limb or across, `v` along it. */
const INK = `
  varying vec4 vLimb; uniform float uInkStyle[6], uInkDepth[6], uArm; uniform vec3 uInkColour[6], uNeck;
  float line(float d, float w){ float e = max(fwidth(d), 0.0002); return smoothstep(w + e, w - e, abs(d)); }
  float tri(float x){ return abs(fract(x) - 0.5) * 2.0; }
  float inkBatok(vec2 p){
    // Rows of bands: teeth, crossed diamonds, ladders and plain lines, as in Cordilleran tattooing.
    float row = floor(p.y / 0.026), y = fract(p.y / 0.026) * 0.026, kind = mod(row, 4.0), a = max(line(y - 0.0012, 0.0009), line(y - 0.0042, 0.0006)), z = y - 0.0155, x = p.x / 0.016, t = tri(x) * 0.016;
    if (kind < 0.5) a = max(a, smoothstep(0.0006, -0.0006, z + 0.008 - t)); else if (kind < 1.5) a = max(a, max(line(abs(z) - t * 0.55, 0.0009), line(abs(z) - t * 0.55 + 0.0035, 0.0006)));
    else if (kind < 2.5) a = max(a, line((fract(p.x / 0.006) - 0.5) * 0.006, 0.0009) * step(abs(z), 0.007)); else a = max(a, max(line(z - t * 0.5 + 0.004, 0.0008), line(z - t * 0.5, 0.0008)));
    return a; }
  float inkTribal(vec2 p){ vec2 w = p + 0.007 * vec2(sin(p.y * 95.0), sin(p.x * 70.0 + 1.0)); float s = sin(w.y * 118.0 + 2.2 * sin(w.x * 62.0)), k = 0.35 + 0.45 * sin(w.y * 40.0 + w.x * 30.0); float e = max(fwidth(s), 0.02); return smoothstep(k - e, k + e, s); }
  float inkBlack(vec2 p){ float y = mod(p.y, 0.085), solid = step(y, 0.052), cut = line(tri(p.x / 0.03) * 0.012 - (y - 0.02), 0.0013); return max(solid * (1.0 - cut), line(y - 0.062, 0.0016)); }
  float inkSleeve(vec2 p){ vec2 g = p / 0.034; g.x += 0.5 * mod(floor(g.y), 2.0); vec2 c = fract(g) - 0.5; float r = length(c) * 0.034, a = atan(c.y, c.x); float petals = 0.0105 + 0.0035 * cos(a * 6.0); float flower = max(line(r - petals, 0.0008), max(line(r - petals * 0.55, 0.0006), smoothstep(0.0026, 0.0018, r))); float shade = (1.0 - smoothstep(petals, petals + 0.0045, r)) * step(petals, r); return max(flower, max(0.62 * shade, 0.45 * smoothstep(0.42, 0.6, vn(p * 210.0)) * step(petals + 0.001, r))); }
  float inkBand(vec2 p){ return max(max(line(p.y, 0.006), line(abs(p.y) - 0.0105, 0.0011)), line(p.y - 0.017 + tri(p.x / 0.012) * 0.004, 0.0009)); }
  float inkMinimal(vec2 p){ float r = length(p); return max(line(r - 0.0095, 0.0008), max(line(p.x, 0.0007) * step(abs(p.y), 0.016), smoothstep(0.0028, 0.002, length(p - vec2(0.0, -0.004))))); }
  float inkStyle(float style, vec2 p, vec2 one){ return style < 1.5 ? inkBlack(p) : style < 2.5 ? inkTribal(p) : style < 3.5 ? inkBatok(p) : style < 4.5 ? inkSleeve(p) : style < 5.5 ? inkBand(one) : inkMinimal(one); }
  vec4 inked(vec3 P, vec3 q, float side, float onHead){
    int at = -1; vec2 p = vec2(0.0), one = vec2(0.0); float here = 0.0; vec3 fromNeck = P - uNeck; float jaw = uMouth.y - 0.064 + 0.05 * smoothstep(uMouth.x - 0.04, uMouth.x - 0.105, P.x);
    if (abs(vLimb.w) > 0.55) { at = vLimb.w > 0.0 ? 1 : 2; p = vec2(atan(vLimb.z, vLimb.y) * 0.04, vLimb.x); one = p - vec2(0.0, uArm * 0.72); here = smoothstep(0.03, 0.05, vLimb.x) * smoothstep(uArm - 0.012, uArm - 0.03, vLimb.x); }
    else if (P.y > jaw && onHead > 0.02 && P.x > uHead.x) { at = 4; p = vec2(side, P.y - uMouth.y); one = vec2(side - 0.047, P.y - uMouth.y - 0.036); float mid = 0.5 * (uEye[0].y - 0.02 + uMouth.y) + 0.35 * (side - 0.054); vec2 cheek = vec2(side - 0.053, P.y - mid) / vec2(0.022, 0.024); here = smoothstep(1.0, 0.9, length(cheek)) * step(P.y, uEye[0].y - 0.02); }
    else if (fromNeck.y > 0.0 && P.y < jaw) { at = 0; p = vec2(atan(P.z, fromNeck.x) * 0.055, fromNeck.y); one = p - vec2(0.045, 0.045); if (uInkStyle[0] > 4.5 && uInkStyle[0] < 5.5) one = p - vec2(0.0, 0.045); here = smoothstep(0.0, 0.01, fromNeck.y) * smoothstep(jaw, jaw - 0.008, P.y); }
    else if (fromNeck.y < -0.03 && fromNeck.y > -0.3) { at = P.x > uNeck.x + 0.01 ? 3 : 5; p = vec2(P.z, fromNeck.y); one = p + vec2(0.0, 0.14); here = smoothstep(0.17, 0.15, side) * smoothstep(-0.03, -0.045, fromNeck.y) * smoothstep(-0.3, -0.28, fromNeck.y); }
    if (at < 0) return vec4(0.0); float style = uInkStyle[at]; if (style < 0.5) return vec4(0.0);
    // On a cheek, solid black is three bars along the bone.
    float mark = at == 4 && style < 1.5 ? smoothstep(0.42, 0.5, abs(fract((P.y - 0.45 * side) / 0.0135) - 0.5) * 2.0) : inkStyle(style, p, one);
    return vec4(uInkColour[at], here * uInkDepth[at] * mark); }`;

/** Water on the face: how wet the skin is, and how thick the water, in metres. */
const WATER = `
  #define way(k) (from + bend.x * smoothstep(0.0, 0.5, k) + bend.y * smoothstep(0.6, 1.0, k) + 0.005 * (vn(vec2((k) * 4.5 + seed, seed)) - 0.5) * smoothstep(0.0, 0.2, k))
  /** Drops and their trail, from \`top\` to \`low\` at \`from\` metres off the middle. */
  vec2 runs(vec3 P, float side, float px, float from, vec2 bend, float top, float low, float seed, float trail){
    int s = P.z > 0.0 ? 0 : 1; seed += s == 0 ? 3.1 : 9.7; float len = top - low, k = (top - P.y) / len; vec4 run = uCheek[s]; float last = s == 0 ? uTear.x : uTear.y;
    float d = side - way(k), e = clamp(px, 0.0004, 0.0014), w = max(0.0009 + 0.0013 * vn(vec2(k * 8.0 + seed, 2.0)) + 0.0028 * exp(-max(k, 0.0) * 22.0), min(px * 0.9, 0.0026));
    float film = smoothstep(w + e, w - e, abs(d)) * smoothstep(-0.03, 0.0, k) * smoothstep(run.x + 0.012, run.x - 0.006, k) * smoothstep(1.0, 0.9, k) * trail * mix(0.55, 1.0, max(smoothstep(0.25, 0.5, vn(vec2(k * 17.0 + seed, 5.0))), smoothstep(0.3, 0.1, k)));
    float wet = film, high = film * 0.0007 * max(0.0, 1.0 - d * d / (w * w * 1.6));
    for (int i = 0; i < 2; i++) {
      float at = i == 0 ? run.y : run.w, size = i == 0 ? run.z : last; if (size < 0.02) continue;
      // Round below, drawn out above.
      float y = P.y - (top - at * len), r = 0.0025 * size; vec2 v = vec2((side - way(at)) * (1.0 + max(y, 0.0) * 130.0), y > 0.0 ? y * 0.5 : y * 0.95); float q = length(v) / r;
      wet = max(wet, smoothstep(1.0 + e / r, 1.0 - e / r, q)); high = max(high, r * 0.62 * sqrt(max(0.0, 1.0 - q * q)));
    }
    return vec2(wet, high); }
  vec2 tears(vec3 P, float side, float px){
    float eye = abs(uEye[0].z); vec2 a = runs(P, side, px, eye + 0.001, vec2(0.0055, -0.004), uEye[0].y - 0.0068, uMouth.y - 0.046, 0.0, 1.0);
    // Water stands along the lower lid.
    float lid = (P.y - uEye[0].y + 0.0072) / 0.0013, pool = uCry * exp(-lid * lid) * smoothstep(0.0145, 0.009, abs(side - eye)); return max(a, vec2(pool * 0.9, pool * 0.0005)); }
  /** Beads of every size, each coming out in its own time. */
  vec2 beads(vec2 p, float cell, float share, float px, float seed){
    vec2 g = p / cell, c = floor(g), best = vec2(0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 i = c + vec2(x, y); float id = h1(i + seed); if (id > share) continue;
      float r = cell * (0.13 + 0.2 * h1(i + seed + 5.0)) * smoothstep(id / share * 0.7, id / share * 0.7 + 0.3, uSweat); if (r < 0.00005) continue;
      vec2 v = p - (i + 0.25 + 0.5 * h2(i + seed)) * cell; v.y *= v.y > 0.0 ? 0.8 : 1.0; float q = length(v) / r, e = clamp(px / r, 0.15, 0.9);
      best = max(best, vec2(smoothstep(1.0 + e, 1.0 - e, q), r * 0.6 * sqrt(max(0.0, 1.0 - q * q))));
    }
    return best; }
  vec2 sweat(vec3 P, float side, float px, out float damp){
    float eyeY = uEye[0].y, brow = smoothstep(eyeY + 0.026, eyeY + 0.034, P.y) * smoothstep(0.072, 0.06, side), temple = smoothstep(0.05, 0.056, side) * smoothstep(eyeY - 0.012, eyeY + 0.004, P.y) * smoothstep(0.078, 0.07, side);
    vec2 lip = vec2(P.y - uMouth.y - 0.0155, side) / vec2(0.0055, 0.024), nose = vec2(P.y - uMouth.y - 0.038, side) / vec2(0.013, 0.013), cheek = vec2(P.y - uMouth.y - 0.032, side - 0.048) / vec2(0.017, 0.014);
    float here = max(max(brow * smoothstep(0.072, 0.045, side), 0.45 * temple), max(smoothstep(1.0, 0.7, length(lip)), max(0.6 * smoothstep(1.0, 0.6, length(nose)), 0.3 * smoothstep(1.0, 0.5, length(cheek)))));
    damp = uSweat * max(here, 0.35); vec2 p = vec2(P.z, P.y);
    vec2 a = max(beads(p, 0.0066, 0.17 * here, px, 3.0), beads(p, 0.0036, 0.2 * here, px, 41.0));
    return max(a, runs(P, side, px, abs(uEye[0].z) + 0.0245, vec2(0.002, -0.007), eyeY + 0.036, uMouth.y - 0.03, 20.0, 0.45)); }`;

export function skinMaterial(look: SkinLook): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: look.tone, roughness: 0.56, metalness: 0, side: THREE.DoubleSide, shadowSide: THREE.BackSide });
  const uniforms = {
    uLips: { value: new THREE.Color(look.lips) }, uAge: { value: look.age }, uStubble: { value: look.stubble }, uBeard: { value: new THREE.Color(look.stubbleColour) },
    uHead: { value: look.head }, uMouth: { value: look.mouth }, uEye: { value: look.eyes.map(e => e.clone()) }, uKnuckle: { value: look.knuckles.map(k => k.clone()) }, uFlush: { value: look.flush }, uBlush: { value: 0 }, uShade: { value: new THREE.Vector4() }, uCry: { value: 0 }, uCheek: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uTear: { value: new THREE.Vector2() }, uSweat: { value: 0 },
    uNeck: { value: look.neck }, uArm: { value: look.arm }, ...inkOf(look.ink ?? []),
  };
  m.userData.flush = look.flush; m.userData.uniforms = uniforms;
  m.customProgramCacheKey = () => "person-skin";
  m.onBeforeCompile = p => {
    Object.assign(p.uniforms, uniforms);
    p.vertexShader = p.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float lip, inner; attribute vec3 calm; attribute vec4 limb; varying vec3 vRest; varying vec4 vLimb; varying float vLip, vInner;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = calm; vLip = lip; vInner = inner; vLimb = limb;")
      // The lining of the mouth counts as a little further off: thin cheeks still cover it.
      .replace("#include <project_vertex>", "#include <project_vertex>\nif (inner > 0.5) { vec4 far = projectionMatrix * vec4(mvPosition.xy, mvPosition.z - 0.009, 1.0); gl_Position.z = far.z / far.w * gl_Position.w; }");
    p.fragmentShader = p.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vRest; varying float vLip, vInner; uniform vec3 uLips, uBeard, uHead, uMouth, uEye[2], uKnuckle[2]; uniform float uAge, uStubble, uFlush, uBlush; uniform vec4 uShade, uCheek[2]; uniform vec2 uTear; uniform float uCry, uSweat; float sBump, sRough, sWet;
        ${NOISE}${NOISE_3D}${STEADY}${INK}${WATER}`)
      .replace("#include <lights_physical_pars_fragment>", SOFT(THREE.ShaderChunk.lights_physical_pars_fragment))
      .replace("#include <color_fragment>", `#include <color_fragment>
        { vec3 P = vRest; float px = length(fwidth(P)) * 0.7;
          #define near(x) smoothstep((x), (x) * 0.3, px)
          vec3 q = P - uHead; float side = abs(q.z), onHead = smoothstep(-0.16, -0.11, q.y);
          float big = f3(P * 9.0), mid = f3(P * 55.0), pores = vn3(P * 1150.0) * near(0.0016), fine = f3(mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6) * P * 330.0) * near(0.004);
          vec3 c = diffuseColor.rgb; float dark = 1.0 - clamp(dot(c, vec3(0.3, 0.6, 0.1)) * 2.4, 0.0, 1.0);
          // Blood shows in cheeks, nose, ears and knuckles; less in darker skin.
          vec3 cheek = vec3(uEye[0].x + 0.004, uMouth.y + 0.036, 0.0); float blood = 0.0;
          blood += 0.9 * exp(-dot(vec3(P.xy - cheek.xy, side - 0.042) / vec3(0.045, 0.022, 0.026), vec3(P.xy - cheek.xy, side - 0.042) / vec3(0.045, 0.022, 0.026)));
          float hot = clamp(uBlush * blood * 1.1, 0.0, 1.0);
          vec3 tip = (P - vec3(uMouth.x + 0.017, uMouth.y + 0.037, 0.0)) / vec3(0.022, 0.017, 0.02); blood += 0.75 * exp(-dot(tip, tip));
          blood += 0.8 * onHead * smoothstep(0.066, 0.082, side) * smoothstep(-0.05, 0.0, q.y + 0.03) * smoothstep(0.05, 0.02, q.y);
          for (int i = 0; i < 2; i++) blood += 0.5 * exp(-dot(P - uKnuckle[i], P - uKnuckle[i]) / 0.0011);
          blood = blood * (0.75 + 0.5 * big) + uFlush * onHead * 0.8;
          c *= mix(vec3(1.0), vec3(1.07, 0.8, 0.76), blood * (0.42 - 0.24 * dark));
          c = mix(c, c * vec3(1.3, 0.6, 0.62) + vec3(0.05, 0.0, 0.006), hot * 0.85); c = mix(c, c * vec3(1.3, 0.62, 0.58) + vec3(0.035, 0.0, 0.0), clamp(uFlush, 0.0, 1.0) * onHead * step(uHead.x - 0.02, P.x) * (0.45 + 0.35 * big));
          c *= 0.9 + 0.2 * big; c *= mix(vec3(1.03, 0.98, 0.94), vec3(0.97, 1.0, 1.03), mid);
          c *= 1.0 - 0.10 * pores - 0.05 * fine;
          // Thinner, darker skin round the eyes.
          for (int i = 0; i < 2; i++) { vec2 e = (vec2(P.y, P.z) - uEye[i].yz) / vec2(0.013 + 0.006 * step(P.y, uEye[i].y), 0.021); c *= mix(vec3(1.0), vec3(0.85, 0.76, 0.76), exp(-dot(e, e) * 1.1) * onHead * step(uHead.x, P.x) * (0.55 + 0.4 * uAge)); }
          // Age: spots, and fine lines at the brow, beside the eyes and round the mouth.
          float lines = 0.0;
          if (uAge > 0.05) {
            float brow = smoothstep(uEye[0].y + 0.036, uEye[0].y + 0.05, P.y) * smoothstep(uEye[0].y + 0.088, uEye[0].y + 0.07, P.y) * smoothstep(0.055, 0.03, side) * step(uHead.x, P.x);
            lines += brow * smoothstep(0.72, 1.0, sin((P.y + 0.0022 * vn(vec2(P.z * 60.0, 3.0))) * 640.0));
            vec2 crow = vec2(P.y - uEye[0].y, side - abs(uEye[0].z) - 0.02); lines += 0.55 * smoothstep(0.019, 0.005, length(crow - vec2(0.0, 0.01))) * smoothstep(0.0, 0.004, crow.y) * smoothstep(0.6, 1.0, sin(atan(crow.x, crow.y + 0.004) * 11.0));
            c *= 1.0 - 0.34 * uAge * lines; c *= mix(vec3(1.0), vec3(0.8, 0.72, 0.66), uAge * smoothstep(0.66, 0.78, f3(P * 85.0)) * 0.55);
          }
          // A shaved beard.
          if (uStubble > 0.01) {
            float up = uMouth.y + 0.004 + 0.054 * pow(clamp((uMouth.x - 0.022 - P.x) / 0.066, 0.0, 1.1), 1.7) + 0.012 * (big - 0.5), low = uMouth.y - 0.06 + 0.05 * smoothstep(uMouth.x - 0.04, uMouth.x - 0.105, P.x);
            float jaw = smoothstep(up + 0.012, up - 0.01, P.y) * smoothstep(low - 0.012, low + 0.006, P.y) * smoothstep(uHead.x + 0.01, uHead.x + 0.028, P.x) * smoothstep(0.092, 0.08, side);
            vec2 lipUp = (vec2(P.y - uMouth.y - 0.016, side) ) / vec2(0.011, 0.03); jaw = max(jaw, smoothstep(1.0, 0.6, length(lipUp)) * step(uMouth.x - 0.03, P.x));
            float dots = mix(0.62, step(0.52, vn3(P * 900.0)), near(0.002)); c = mix(c, uBeard, jaw * (1.0 - vLip) * uStubble * (0.16 + 0.42 * dots));
          }
          // Anger and gloom darken the brow.
          c = mix(c, uShade.rgb, uShade.a * onHead * smoothstep(uEye[0].y - 0.012, uEye[0].y + 0.06, P.y) * step(uHead.x, P.x));
          // Tattoos lie under the skin's own light and dark.
          vec4 ink = inked(P, q, side, onHead); c = mix(c, ink.rgb * (0.7 + 0.5 * c), ink.a * (0.9 + 0.1 * mid) * (1.0 - vLip));
          float lip = smoothstep(0.2, 0.5, vLip), within = smoothstep(0.15, 0.7, vInner); vec3 lipc = uLips * (0.82 + 0.3 * vn3(vec3(P.x, P.y * 0.35, P.z) * 900.0) * near(0.003));
          c = mix(c, lipc, lip * 0.62); c = mix(c, vec3(0.055, 0.012, 0.01), within);
          // Weeping: red lids and nose, and water on the cheeks.
          vec2 water = vec2(0.0);
          if (uCry > 0.0 && P.x > uHead.x && onHead > 0.0) {
            vec2 e = (vec2(P.y - uEye[0].y + 0.002, side - abs(uEye[0].z))) / vec2(0.014, 0.022); float red = exp(-dot(e, e) * 1.2) + 0.7 * exp(-dot(tip, tip));
            c = mix(c, c * vec3(1.28, 0.66, 0.66) + vec3(0.03, 0.0, 0.003), uCry * min(red, 1.0) * 0.5);
            water = tears(P, side, px); c *= 1.0 - 0.07 * water.x;
          }
          float damp = 0.0; if (uSweat > 0.0 && P.x > uHead.x - 0.01 && onHead > 0.0) { water = sweat(P, side, px, damp) * onHead; c *= 1.0 - 0.05 * max(water.x, damp); }
          diffuseColor.rgb = c;
          float shiny = onHead * exp(-pow(side / 0.03, 2.0)) * smoothstep(-0.05, 0.06, q.y);
          sRough = (mid - 0.5) * 0.16 + 0.05 * pores - 0.09 * shiny - 0.13 * lip + 0.5 * within + 0.1 * uAge;
          sBump = 0.00009 * pores + 0.00010 * fine + 0.00012 * mid * near(0.02) - 0.0006 * uAge * lines - 0.0002 * lip * vn3(vec3(P.x, P.y * 0.3, P.z) * 1100.0) * near(0.002);
          sRough -= 0.2 * damp; sBump = mix(sBump, water.y, water.x); sWet = water.x; }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(clamp(roughnessFactor + sRough, 0.2, 1.0), 0.07, sWet);")
      .replace("#include <normal_fragment_maps>", BUMP)
      // A little light from nowhere, as a reflector gives on a film set, so that a face in shade still reads.
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.2 * smoothstep(-0.2, -0.1, vRest.y - uHead.y);")
      // Through an open mouth the far cheek is seen from within.
      .replace("#include <opaque_fragment>", `if (!gl_FrontFacing) outgoingLight = vec3(0.012, 0.003, 0.003);
      // Water shines with whatever light the face has, even in the shade of a hat.
      if (sWet > 0.0) { vec3 lit = vec3(dot(outgoingLight, vec3(0.3, 0.6, 0.1)) / max(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)), 0.02)), v = normalize(vViewPosition);
        float glint = pow(max(dot(normal, normalize(v + vec3(-0.45, 0.75, 0.5))), 0.0), 70.0), low = pow(max(dot(normal, normalize(v + vec3(0.5, -0.9, 0.25))), 0.0), 14.0), rim = pow(1.0 - max(dot(normal, v), 0.0), 3.0);
        outgoingLight += sWet * min(lit, vec3(1.3)) * vec3(0.93, 0.97, 1.0) * (0.03 + 0.95 * glint + 0.1 * low + 0.2 * min(rim, 0.5)); }
${SAFE}`);
  };
  return m;
}

export const BUMP = `#include <normal_fragment_maps>
  { vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition); vec3 r1 = cross(b, normal), r2 = cross(normal, a); float det = dot(a, r1);
    normal = steady(abs(det) * normal - sign(det) * (dFdx(sBump) * r1 + dFdy(sBump) * r2), normal); }`;

/** One eyeball looking along its own +x. */
export function eyeMaterial(iris: string, age: number): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({ color: "#EFE9E3", roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.03 });
  const uniforms = { uIris: { value: new THREE.Color(iris) }, uAge: { value: age }, uCry: { value: 0 } };
  m.userData.uniforms = uniforms;
  m.customProgramCacheKey = () => "person-eye";
  m.onBeforeCompile = p => {
    Object.assign(p.uniforms, uniforms);
    p.vertexShader = p.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vEye;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvEye = normalize(position);");
    p.fragmentShader = p.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vEye; uniform vec3 uIris; uniform float uAge, uCry; ${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        { vec3 e = normalize(vEye); float r = acos(clamp(e.x, -1.0, 1.0)) / 0.57, a = atan(e.y, e.z), soft = max(fwidth(r), 0.02);
          vec3 white = diffuseColor.rgb * mix(vec3(1.0), vec3(1.0, 0.86, 0.8), smoothstep(1.2, 2.6, r) * 0.6) * (1.0 - 0.08 * uAge);
          float vein = smoothstep(0.62, 0.8, vn(vec2(a * 9.0, r * 2.0) + vn(vec2(a * 22.0, r * 7.0)))) * smoothstep(1.4, 2.4, r); white = mix(white, vec3(0.75, 0.28, 0.24), vein * (0.16 + 0.45 * uCry)); white *= mix(vec3(1.0), vec3(1.0, 0.8, 0.78), uCry * (0.45 + 0.55 * smoothstep(1.3, 2.4, r)));
          float ray = vn(vec2(a * 26.0, r * 2.2)) * 0.6 + vn(vec2(a * 60.0, r * 3.0)) * 0.4;
          vec3 iris = uIris * mix(0.6, 1.9, ray) * mix(1.35, 0.75, smoothstep(0.45, 0.95, r)); iris += uIris * 0.9 * smoothstep(0.25, -0.75, e.y / 0.5) * smoothstep(0.4, 0.8, r);
          iris *= mix(1.0, 0.22, smoothstep(0.8, 1.0, r)); iris = mix(iris, vec3(0.004), smoothstep(0.42 + soft, 0.42 - soft, r));
          diffuseColor.rgb = mix(iris, white, smoothstep(1.0 - soft, 1.0 + soft + 0.05, r));
          // The upper lid throws its shadow.
          diffuseColor.rgb *= mix(1.0, 0.42, smoothstep(0.05, 0.42, e.y)); }`)
      .replace("#include <opaque_fragment>", SAFE);
  };
  return m;
}
