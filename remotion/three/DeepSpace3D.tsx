/** The universe at large: a galaxy, a deep field of them, the edge of what can be seen, the first light, the cosmic web and stretching light. Sizes are in `COSMIC_RADIUS`. */
import { made } from "./realistic/made";
import React, { useMemo } from "react";
import * as THREE from "three";
import { COSMIC_RADIUS, cosmicWeb, galaxyField, UNIVERSE_GLY } from "../lib/cosmos";
import { INKLESS, N, OVER, out, rgb, SPAN, useShader, volume, VOLUME_VERT } from "./realistic/Cosmos";
import { cached } from "./scienceMaterials";

const GLOW = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const;
const END = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";
const R = (type: string) => COSMIC_RADIUS[type]!;

const DISC: [number, number, number] = [2.4, 0.5, 2.4];
/** A barred spiral like the Milky Way, followed ray by ray: a warm middle, blue arms with pink clouds of newborn stars, and dark dust along them. */
export const Galaxy: React.FC<{ color?: string | undefined; tSec: number; seed: number }> = ({ color = "#8FB4FF", tSec, seed }) => {
  const m = useShader(() => ({
    ...OVER, side: THREE.BackSide, uniforms: { uNoise: { value: volume() }, uT: { value: 0 }, uC: { value: rgb(color) }, uSeed: { value: seed } }, vertexShader: VOLUME_VERT,
    fragmentShader: `${N} ${SPAN} varying vec3 vC, vR; uniform float uT, uSeed; uniform vec3 uC;
      const vec3 SIZE = vec3(${DISC.map(v => v.toFixed(2)).join(", ")});
      void main(){
        vec3 d = normalize(vR); vec2 t = span(vC, d, 0.99); if (t.y < 0.0 || t.x > t.y) discard;
        float step_ = (t.y - t.x) / 44.0, at = t.x + step_ * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        float metres = step_ * length(d * SIZE), left = 1.0; vec3 col = vec3(0.0);
        for (int i = 0; i < 44; i++, at += step_) {
          vec3 p = vC + d * at; float r = length(p.xz), h = p.y * SIZE.y;
          float ang = atan(p.z, p.x) + uT * 0.05 + uSeed, spin = uT * 0.05;
          vec2 q = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * p.xz;
          vec4 a = nz(vec3(q * 0.55, 0.2 + uSeed)), b = nz(vec3(q * 1.9, h * 0.8 + 0.6)), c = nz(vec3(q * 5.2, h * 2.0 + 0.1));
          float wind = 2.0 * (ang + 3.1 * log(r + 0.09)) + (a.r - 0.5) * 2.6;
          float arm = pow(0.5 + 0.5 * cos(wind), 2.2), minor = pow(0.5 + 0.5 * cos(wind + 3.14159), 5.0) * 0.45;
          float lane = pow(0.5 + 0.5 * cos(wind + 0.95), 7.0);
          float fade = smoothstep(0.98, 0.45, r + (a.g - 0.5) * 0.22), thin = exp(-pow(h / 0.045, 2.0)), thick = exp(-pow(h / 0.11, 2.0));
          float stars = (arm + minor) * (0.35 + 1.1 * b.g * b.r + 0.75 * smoothstep(0.5, 0.95, c.r)) * smoothstep(0.08, 0.26, r);
          float haze = exp(-r * 3.4) * 0.75 + 0.05;
          float bulge = exp(-dot(vec2(r * SIZE.x, h * 1.45), vec2(r * SIZE.x, h * 1.45)) / 0.085);
          float birth = smoothstep(0.66, 0.86, c.g * 0.55 + b.a * 0.5) * arm * smoothstep(0.2, 0.36, r);
          vec3 light = (mix(vec3(1.0, 0.86, 0.68), uC * 1.1, smoothstep(0.12, 0.5, r)) * stars * thin * 3.4
            + vec3(1.0, 0.82, 0.6) * haze * thick * 1.5 + vec3(1.0, 0.36, 0.5) * birth * thin * 3.0) * fade + vec3(1.0, 0.83, 0.58) * bulge * 7.0;
          float dust = lane * (0.3 + 1.2 * smoothstep(0.35, 0.75, b.g)) * exp(-pow(h / 0.03, 2.0)) * smoothstep(0.07, 0.2, r) * fade;
          col += left * light * metres * 1.35; left *= exp(-(dust * 11.0 + stars * thin * fade * 0.7 + bulge * 1.5) * metres); if (left < 0.02) break;
        }
        float bright = max(col.r, max(col.g, col.b)), a = clamp(max(1.0 - left, min(1.0, bright)), 0.0, 1.0);
        col /= max(a, 0.02);
        ${out("clamp((1.0 - left) / max(a, 0.02), 0.0, 1.0)")}
      }`,
  }), [color, seed], { uT: tSec });
  return <mesh material={m} scale={DISC} userData={INKLESS} renderOrder={3}><sphereGeometry args={[1.03, 48, 32]} /></mesh>;
};

/** One small card per point, always facing the camera and never thinner than about a pixel. */
const spread = (count: number, attributes: Record<string, [Float32Array, number]>): THREE.InstancedBufferGeometry => {
  const card = new THREE.PlaneGeometry(2, 2), geo = new THREE.InstancedBufferGeometry();
  geo.index = card.index;
  // Said outright: three forgets the count it worked out itself once a shared geometry has been put away and drawn again.
  geo.instanceCount = count;
  geo.setAttribute("position", card.getAttribute("position"));
  for (const [name, [data, size]] of Object.entries(attributes)) geo.setAttribute(name, new THREE.InstancedBufferAttribute(data, size));
  return geo;
};
const CARD = (size: string) => `vec4 mid = modelViewMatrix * vec4(aPos * uR * uGrow, 1.0); float big = length(modelMatrix[0].xyz) * uR * (${size}), least = -mid.z * 0.0011;
  vThin = min(1.0, big / least); vThin *= vThin; vP = position.xy; mid.xy += position.xy * max(big, least); gl_Position = projectionMatrix * mid;`;

const FIELD_COUNT = 1500;
/** Galaxies of every kind through a ball. Space between them can grow (`expand`), and those past `reach` can turn to `color`. */
export const GalaxyField: React.FC<{ tSec: number; expand: number; reach: number; reachOn: number; hollow: number; color?: string | undefined }> = ({ tSec, expand, reach, reachOn, hollow, color = "#8F1D12" }) => {
  const geo = cached("galaxy-field", () => { const f = galaxyField(FIELD_COUNT); return spread(FIELD_COUNT, { aPos: [f.pos, 3], aLook: [f.look, 4], aTint: [f.tint, 1] }); });
  const m = useShader(() => ({
    ...GLOW, uniforms: { uR: { value: R("galaxy-field") }, uGrow: { value: 1 }, uReach: { value: 1 }, uOn: { value: 0 }, uHollow: { value: 0 }, uC: { value: rgb(color) } },
    vertexShader: `attribute vec3 aPos; attribute vec4 aLook; attribute float aTint; uniform float uR, uGrow, uReach, uOn, uHollow; uniform vec3 uC; varying vec2 vP; varying vec4 vLook; varying vec3 vC; varying float vThin, vNear;
      void main(){ ${CARD("aLook.x")}
        vLook = aLook; vNear = smoothstep(0.6, 3.0, -mid.z) * step(uHollow, length(aPos)); float r = length(aPos), lost = smoothstep(uReach - 0.02, uReach + 0.02, r) * uOn, red = clamp((uGrow - 1.0) * (0.35 + r) * 1.3, 0.0, 0.8);
        vec3 c = aTint < 0.45 ? mix(vec3(0.55, 0.72, 1.0), vec3(0.85, 0.92, 1.0), aTint / 0.45) : mix(vec3(1.0, 0.9, 0.72), vec3(1.0, 0.62, 0.36), (aTint - 0.45) / 0.55);
        c = mix(c, vec3(1.0, 0.33, 0.16), red); vC = mix(c * 1.5, uC * 1.3, lost); }`,
    fragmentShader: `varying vec2 vP; varying vec4 vLook; varying vec3 vC; varying float vThin, vNear;
      void main(){
        float s = sin(vLook.z), k = cos(vLook.z); vec2 p = mat2(k, s, -s, k) * vP; float edge = 1.0 - smoothstep(0.7, 1.0, length(vP)); p.y /= vLook.y; float r = length(p);
        float arms = vLook.w > 0.5 ? 0.35 + 0.95 * pow(0.5 + 0.5 * cos(2.0 * (atan(p.y, p.x) + 2.6 * log(r + 0.08))), 1.6) : 0.75;
        float core = exp(-r * r * 38.0), disc = exp(-r * 3.1) * mix(1.0, arms, smoothstep(0.06, 0.24, r));
        gl_FragColor = vec4(mix(vC, vec3(dot(vC, vec3(0.34))) * vec3(1.15, 1.0, 0.85), core * 0.55), clamp((core * 1.1 + disc * 0.95) * edge, 0.0, 1.0) * vThin * vNear);${END}}`,
  }), [color], { uGrow: 1 + expand * tSec, uReach: reach, uOn: reachOn, uHollow: hollow });
  return <mesh geometry={geo} material={m} userData={INKLESS} frustumCulled={false} renderOrder={2} dispose={null} />;
};

const SHELL_VERT = "varying vec3 vD, vN, vW; void main(){ vD = normalize(position); vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
/** Opens like a bubble when it is revealed during a scene. */
const opening = (shown: number) => 0.6 + 0.4 * (1 - (1 - shown) ** 3);

/** The limit of what light has had time to show or reach: a clear bubble with a glowing rim and faint lines that give it roundness. */
export const HorizonSphere: React.FC<{ color?: string | undefined; tSec: number; shown: number }> = ({ color = "#6FB3E0", tSec, shown }) => {
  const m = useShader(() => ({
    ...GLOW, side: THREE.DoubleSide, uniforms: { uNoise: { value: volume() }, uT: { value: 0 }, uC: { value: rgb(color) }, uA: { value: 1 } }, vertexShader: SHELL_VERT,
    fragmentShader: `${N} varying vec3 vD, vN, vW; uniform float uT, uA; uniform vec3 uC;
      float line(float x, float w){ float d = abs(fract(x) - 0.5), f = fwidth(x); return f > 0.5 ? 0.0 : 1.0 - smoothstep(w, w + f * 1.4, 0.5 - d); }
      void main(){
        vec3 d = normalize(vD); float face = abs(dot(normalize(vN), normalize(cameraPosition - vW))), rim = 1.0 - face;
        float turn = atan(d.z, d.x) / 6.2831853 + uT * 0.006, net = max(line(turn * 12.0, 0.006) * smoothstep(0.98, 0.85, abs(d.y)), line(asin(clamp(d.y, -1.0, 1.0)) / 3.14159265 * 6.0 + 0.5, 0.006));
        float mist = nz(d * 0.55 + vec3(uT * 0.004, 0.0, 0.0)).g, back = gl_FrontFacing ? 1.0 : 0.55;
        float a = pow(rim, 5.0) * 0.85 + pow(rim, 2.0) * 0.1 + net * 0.13 * back + 0.035 * mist;
        gl_FragColor = vec4(mix(uC, vec3(1.0), pow(rim, 9.0) * 0.35), clamp(a, 0.0, 1.0) * uA);${END}}`,
  }), [color], { uT: tSec, uA: shown });
  return <mesh material={m} scale={R("horizon-sphere") * opening(shown)} userData={INKLESS} renderOrder={4}><sphereGeometry args={[1, 96, 64]} /></mesh>;
};

/** The first light, all around: the far inside wall of a ball, in the blotches the Planck telescope mapped. The near side is left open to look in. */
export const CmbSphere: React.FC<{ tSec: number; shown: number }> = ({ tSec, shown }) => {
  const m = useShader(() => ({
    transparent: true, depthWrite: false, side: THREE.BackSide, uniforms: { uNoise: { value: volume() }, uA: { value: 1 } }, vertexShader: SHELL_VERT,
    fragmentShader: `${N} varying vec3 vD, vN, vW; uniform float uA;
      void main(){
        vec3 d = normalize(vD); float face = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
        float v = nz(d * 0.42 + 0.1).r * 0.26 + nz(d * 1.05 + 0.37).g * 0.4 + nz(d * 2.3 + 0.71).a * 0.34;
        v = clamp((v - 0.5) * 3.0 + 0.5, 0.0, 1.0);
        vec3 col = mix(vec3(0.02, 0.09, 0.42), vec3(0.12, 0.42, 0.78), smoothstep(0.0, 0.32, v)); col = mix(col, vec3(0.93, 0.86, 0.66), smoothstep(0.3, 0.52, v));
        col = mix(col, vec3(0.96, 0.52, 0.12), smoothstep(0.52, 0.74, v)); col = mix(col, vec3(0.66, 0.13, 0.04), smoothstep(0.76, 1.0, v));
        // Shaded like the inside of a bowl, with a bright lip.
        col *= 0.13 + 0.62 * pow(1.0 - face, 0.75); col += vec3(1.0, 0.72, 0.4) * pow(1.0 - face, 7.0) * 0.9;
        gl_FragColor = vec4(col, uA);${END}}`,
  }), [], { uA: shown });
  return <group rotation={[0.2, tSec * 0.03, 0]}><mesh material={m} scale={R("cmb-sphere") * opening(shown)} userData={INKLESS} renderOrder={1}><sphereGeometry args={[1, 96, 64]} /></mesh></group>;
};

const WEB_COUNT = 24000;
/** Threads and knots of galaxies with empty voids between them: the universe at its largest. */
export const CosmicWeb: React.FC<{ color?: string | undefined; tSec: number; expand: number }> = ({ color = "#7E8CFF", tSec, expand }) => {
  const geo = cached("cosmic-web", () => {
    const w = cosmicWeb(WEB_COUNT);
    return spread(WEB_COUNT, { aPos: [w.pos, 3], aHeat: [w.heat, 1], aKind: [Float32Array.from({ length: WEB_COUNT }, (_, i) => ((i * 0.6180339887) % 1)), 1] });
  });
  const m = useShader(() => ({
    ...GLOW, uniforms: { uR: { value: R("cosmic-web") }, uGrow: { value: 1 }, uC: { value: rgb(color) } },
    // One in seven is a soft puff of gas; the rest are points of light.
    vertexShader: `attribute vec3 aPos; attribute float aHeat, aKind; uniform float uR, uGrow; uniform vec3 uC; varying vec2 vP; varying vec4 vC; varying float vThin;
      void main(){ bool gas = aKind < 0.14; ${CARD("gas ? 0.038 : 0.0022 + 0.005 * pow(fract(aKind * 7.3), 6.0)")}
        vec3 c = mix(uC, vec3(1.0, 0.78, 0.55), aHeat * 0.8); vC = vec4(gas ? c : mix(c, vec3(1.0), 0.4), (gas ? 0.02 * smoothstep(1.0, 7.0, -mid.z) : 0.8 * smoothstep(2.5, 7.0, -mid.z))); if (gas) vThin = 1.0; }`,
    fragmentShader: `varying vec2 vP; varying vec4 vC; varying float vThin; void main(){ float r = dot(vP, vP); gl_FragColor = vec4(vC.rgb, vC.a * vThin * exp(-r * 3.2) * (1.0 - smoothstep(0.7, 1.0, r)));${END}}`,
  }), [color], { uGrow: 1 + expand * tSec });
  return <group rotation={[0, tSec * 0.012, 0]}><mesh geometry={geo} material={m} userData={INKLESS} frustumCulled={false} renderOrder={2} dispose={null} /></group>;
};

/** Light crossing growing space, left to right along x: short blue waves drawn out into long red ones. */
export const LightWave: React.FC<{ tSec: number; shown: number }> = ({ tSec, shown }) => {
  const size = useMemo(() => [R("light-wave") * 2, 1.3] as const, []);
  const m = useShader(() => ({
    ...GLOW, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uA: { value: 1 } },
    vertexShader: "varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 vP; uniform float uT, uA;
      void main(){
        // Wavelength grows evenly from 0.16 to 1.5, so the phase is the sum of 1 / wavelength along the way.
        float x = vP.x / ${size[0].toFixed(1)} + 0.5, slope = 1.34 / ${size[0].toFixed(1)}, len = 0.16 + 1.34 * x, ph = 6.2831853 * (log(len / 0.16) / slope - uT * 0.55);
        float amp = 0.34 * smoothstep(0.0, 0.05, x) * smoothstep(1.0, 0.94, x), d = abs(vP.y - sin(ph) * amp) / sqrt(1.0 + pow(cos(ph) * amp * 6.2831853 / len, 2.0));
        vec3 c = mix(vec3(0.42, 0.62, 1.0), vec3(1.0, 0.95, 0.75), smoothstep(0.05, 0.38, x)); c = mix(c, vec3(1.0, 0.5, 0.18), smoothstep(0.38, 0.68, x)); c = mix(c, vec3(0.95, 0.16, 0.1), smoothstep(0.68, 0.95, x));
        float a = (1.0 - smoothstep(0.016, 0.03, d)) + 0.32 * exp(-d * 17.0); a *= smoothstep(0.0, 0.03, x) * smoothstep(1.0, 0.97, x) * smoothstep(0.65, 0.5, abs(vP.y));
        a *= step(x, uA * 1.02); gl_FragColor = vec4(c, clamp(a, 0.0, 1.0));${END}}`,
  }), [size], { uT: tSec, uA: shown });
  return <mesh material={m} userData={INKLESS} renderOrder={5}><planeGeometry args={[size[0], size[1]]} /></mesh>;
};

const gly = (d: number) => (d / UNIVERSE_GLY.particleHorizon).toFixed(4);
/**
 * The observable universe to scale: a ball round us, cut open. Looking out is looking back in time, so from the middle outward come
 * today's web of galaxies, ever younger and redder ones, the farthest yet seen, the first stars, the dark ages, and the first light
 * just inside the edge. No galaxy would be visible at this size; we are only a marked point.
 */
export const ObservableUniverse: React.FC<{ color?: string | undefined; tSec: number; cut: number; reach: number; reachOn: number }> = ({ color = "#6FB3E0", tSec, cut, reach, reachOn }) => {
  const m = useShader(() => ({
    transparent: true, side: THREE.BackSide,
    uniforms: { uNoise: { value: volume() }, uC: { value: rgb(color) }, uCut: { value: 0 }, uReach: { value: 1 }, uOn: { value: 0 } },
    vertexShader: "varying vec3 vC, vR; varying mat4 vClip; void main(){ vC = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; vR = position - vC; vClip = projectionMatrix * modelViewMatrix; gl_Position = vClip * vec4(position, 1.0); }",
    fragmentShader: `${N} ${SPAN} varying vec3 vC, vR; varying mat4 vClip; uniform vec3 uC; uniform float uCut, uReach, uOn;
      const float FAR = ${gly(UNIVERSE_GLY.farthestGalaxy)}, STARS = ${gly(UNIVERSE_GLY.firstStars)}, LIGHT = ${gly(UNIVERSE_GLY.firstLight)};
      vec3 firstLight(vec3 d){
        float v = clamp((nz(d * 0.42 + 0.1).r * 0.26 + nz(d * 1.05 + 0.37).g * 0.4 + nz(d * 2.3 + 0.71).a * 0.34 - 0.5) * 3.0 + 0.5, 0.0, 1.0);
        vec3 c = mix(vec3(0.02, 0.09, 0.42), vec3(0.12, 0.42, 0.78), smoothstep(0.0, 0.32, v)); c = mix(c, vec3(0.93, 0.86, 0.66), smoothstep(0.3, 0.52, v));
        c = mix(c, vec3(0.96, 0.52, 0.12), smoothstep(0.52, 0.74, v)); return mix(c, vec3(0.66, 0.13, 0.04), smoothstep(0.76, 1.0, v));
      }
      // Threads where the walls between voids meet; finer than the eye expects, as on the real scale.
      float web(vec3 p){
        vec3 w = nz(p * 2.3).rga - 0.5; vec4 a = nz(p * 3.7 + w * 0.09), b = nz(p * 8.3 + w * 0.12 + 0.3), c = nz(p * 1.1 + 0.6);
        float big = pow(1.0 - a.b, 5.0), small = pow(1.0 - b.b, 4.0); return (big * (0.25 + 1.5 * b.r * b.r) + small * 0.42 * a.g + 2.6 * big * small * b.g) * (0.55 + 0.9 * c.g);
      }
      vec3 inside(vec3 p){
        float r = length(p), old = smoothstep(0.0, STARS, r);
        vec3 hue = mix(vec3(0.72, 0.84, 1.0), vec3(1.0, 0.86, 0.62), smoothstep(0.04, 0.36, r)); hue = mix(hue, vec3(1.0, 0.52, 0.22), smoothstep(0.34, 0.62, r)); hue = mix(hue, vec3(0.85, 0.16, 0.08), smoothstep(0.6, FAR, r));
        // Matter had less time to gather the farther back we look, so the web softens; past the farthest galaxy only the first stars glimmer.
        float w = web(p), lit = mix(w, 0.16 + 0.35 * w, old * 0.6) * mix(1.3, 0.85, old) + 0.03;
        lit *= 1.0 - 0.72 * smoothstep(FAR - 0.03, FAR + 0.03, r); lit *= 1.0 - smoothstep(STARS - 0.03, STARS + 0.03, r);
        vec3 col = hue * lit; float lost = smoothstep(uReach - 0.006, uReach + 0.006, r) * uOn; col = mix(col, vec3(0.75, 0.07, 0.04) * lit * 1.1, lost);
        // Dark ages: only thin gas, cooling from the glow of the first light.
        col += vec3(0.5, 0.13, 0.04) * 0.4 * pow(smoothstep(LIGHT - 0.12, LIGHT, r), 2.5) * (0.6 + 0.6 * nz(p * 1.4).g);
        float line = uOn * exp(-pow((r - uReach) / 0.006, 2.0)); col = mix(col, vec3(1.0, 0.32, 0.2), line);
        float px = fwidth(r) * 1.3, band = smoothstep(LIGHT - 0.012 - px, LIGHT - 0.012, r);
        col = mix(col, firstLight(p / r) + vec3(0.25, 0.14, 0.04), band);
        return col;
      }
      void main(){
        vec3 d = normalize(vR); vec2 t = span(vC, d, 1.0); if (t.y < 0.0) discard;
        vec3 p = vC + d * t.x, col; float ang = uCut * 1.5708, at = t.x; bool face = false;
        if (uCut > 0.001 && abs(atan(p.x, p.z)) < ang) {
          at = 1e5;
          for (int i = 0; i < 2; i++) {
            float s = i == 0 ? ang : -ang; vec3 e = vec3(sin(s), 0.0, cos(s)), n = vec3(cos(s), 0.0, -sin(s)); float k = -dot(vC, n) / dot(d, n);
            vec3 q = vC + d * k; if (k > t.x && k < t.y && dot(q, e) > 0.0 && k < at) { at = k; }
          }
          if (at > 9e4) discard;
          face = true; p = vC + d * at;
        }
        float r = length(p);
        if (face) {
          col = inside(p);
          col += vec3(1.0, 0.95, 0.8) * (exp(-r * r * 5200.0) * 2.5 + 0.35 * exp(-r * 26.0));
          col = mix(col, uC * 1.3, smoothstep(0.9885, 0.993, r));
        } else {
          float look = abs(dot(p, d)), rim = 1.0 - look;
          col = firstLight(p) * (0.2 + 0.34 * look); col = mix(col, uC * 1.25, 0.12 + 0.88 * pow(rim, 3.0));
          float edge = ang - abs(atan(p.x, p.z)); col = mix(col, uC * 1.4, uCut > 0.001 ? smoothstep(0.014, 0.004, abs(edge) * length(p.xz)) : 0.0);
        }
        vec4 c = vClip * vec4(p, 1.0); gl_FragDepth = clamp(c.z / c.w * 0.5 + 0.5, 0.0, 1.0);
        gl_FragColor = vec4(col, 1.0);${END}}`,
  }), [color], { uCut: cut, uReach: reach, uOn: reachOn });
  return (
    <>
      <mesh material={m} scale={R("observable-universe")} userData={INKLESS} renderOrder={-1}><sphereGeometry args={[1.02, 96, 64]} /></mesh>
      {/* The clear shell keeps the whole ball in view where it is cut away. */}
      <HorizonSphere color={color} tSec={tSec} shown={1} />
    </>
  );
};

/** Evenly spread directions, so the galaxies on the balloon start the same distance apart. */
const DOTS = Array.from({ length: 34 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 34, r = Math.sqrt(1 - y * y), a = i * 2.39996;
  return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
});
/** The balloon picture of growing space: blown up from `blown` 0 to 1, its galaxies move apart but stay the same size. */
export const BalloonUniverse: React.FC<{ color?: string | undefined; tSec: number; blown: number }> = ({ color = "#3E7BD6", tSec, blown }) => {
  const size = R("balloon-universe") * (0.45 + 0.47 * blown), tall = 1.08;
  return (
    <group rotation={[0, tSec * 0.12, 0]}>
      <mesh scale={[size, size * tall, size]} userData={INKLESS}>
        <sphereGeometry args={[1, 64, 48]} />
        <meshPhysicalMaterial {...made("plastic")} color={color} roughness={0.28} clearcoat={0.8} clearcoatRoughness={0.15} emissive={color} emissiveIntensity={0.12} />
      </mesh>
      <mesh position={[0, -size * tall - 0.07, 0]} userData={INKLESS}>
        <coneGeometry args={[0.14, 0.2, 24]} />
        <meshPhysicalMaterial {...made("plastic")} color={color} roughness={0.35} />
      </mesh>
      {DOTS.map((d, i) => (
        <group key={i} position={[d.x * size * 1.015, d.y * size * tall * 1.015, d.z * size * 1.015]} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)} scale={0.13}>
          <Galaxy tSec={tSec} seed={i} color={i % 3 ? "#CFE0FF" : "#FFD9A8"} />
        </group>
      ))}
    </group>
  );
};
