/** Planets, moon, sun, black hole, asteroid, comet and nebula of the realistic look. Same places and sizes as the drawn ones in `SpaceProps3D.tsx`. */
import React, { useMemo } from "react";
import * as THREE from "three";
import { NOISE_SIZE, noiseVolume, spaceRock } from "../../lib/cosmos";
import type { V3 } from "../../lib/scienceShapes";
import { Atmosphere, cached, PlanetRing, trackSun } from "../scienceMaterials";
import { getCityLightsTexture, getGlowTexture, getMoonSurfaceTexture, getPlanetaryRingTexture, getPlanetTexture, type PlanetStyle } from "../spaceMaterials";

export const volume = () => cached("cosmos-noise", () => {
  const t = new THREE.Data3DTexture(noiseVolume() as Uint8Array<ArrayBuffer>, NOISE_SIZE, NOISE_SIZE, NOISE_SIZE);
  t.format = THREE.RGBAFormat;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
});
export const N = "uniform sampler3D uNoise; vec4 nz(vec3 p){ return texture(uNoise, p); }";
/** Ends a shader that has `col` and `a`: colour over what is behind it, `veil` of which it hides. */
export const out = (veil: string) => `if (a < 0.003) discard; gl_FragColor = vec4(col, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor = vec4(gl_FragColor.rgb * a, a * ${veil});`;
export const OVER = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
export const INKLESS = { ink: false };

export type Values = Record<string, THREE.IUniform>;
/** One material kept between frames; `now` holds the values that change. */
export function useShader(make: () => THREE.ShaderMaterialParameters & { uniforms: Values }, deps: React.DependencyList, now: Record<string, unknown>): THREE.ShaderMaterial {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const m = useMemo(() => new THREE.ShaderMaterial(make()), deps);
  React.useEffect(() => () => m.dispose(), [m]);
  for (const [k, v] of Object.entries(now)) m.uniforms[k]!.value = v;
  return m;
}
export const rgb = (hex: string) => new THREE.Color(hex);
const sun = () => ({ value: new THREE.Vector3(0.5, 0.75, 0.45).normalize() });
/** Turns longitude `lon` to the default camera. */
const facing = (lon: number) => (-(lon + 90) * Math.PI) / 180;

const GLOBE_VERT = `varying vec3 vD, vW, vN; varying vec2 vUv; varying mat3 vM;
void main(){ vUv = uv; vD = normalize(position); vM = mat3(modelMatrix); vN = vM * normal; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
/** Ground lit by the sun alone: hard night, relief from `uHigh`, and for each `KIND` its own weather. */
const GLOBE_FRAG = `${N}
varying vec3 vD, vW, vN; varying vec2 vUv; varying mat3 vM;
uniform sampler2D uMap, uHigh, uCity, uRing; uniform vec3 uSun, uUp; uniform float uT, uRelief, uR, uRinged; uniform vec2 uTexel;
vec3 spun(vec3 d, vec3 c, float k){ float q = acos(clamp(dot(d, c), -1.0, 1.0)); float a = k * exp(-q * q * 26.0); return d * cos(a) + cross(c, d) * sin(a) + c * dot(c, d) * (1.0 - cos(a)); }
float clouds(vec3 d){
  d = spun(d, normalize(vec3(-0.35, 0.62, 0.7)), 5.0); d = spun(d, normalize(vec3(0.75, -0.6, 0.25)), -5.0); d = spun(d, normalize(vec3(-0.8, -0.5, -0.35)), -4.5); d = spun(d, normalize(vec3(0.2, 0.68, -0.7)), 4.5); d = spun(d, normalize(vec3(-0.72, 0.33, 0.6)), 6.0);
  vec3 w = nz(d * vec3(0.22, 0.34, 0.22) + 0.13).rga - 0.5;
  vec3 q = d * vec3(1.0, 1.5, 1.0) + w * 0.55;
  float big = nz(q * 0.3 + vec3(uT * 0.0012, 0.0, 0.0)).g, mid = nz(q * 0.95 + 0.4).r, small = nz(q * 3.1 + w).a;
  float lat = abs(d.y), wet = 0.1 * exp(-pow(lat / 0.12, 2.0)) - 0.14 * exp(-pow((lat - 0.4) / 0.14, 2.0)) + 0.09 * smoothstep(0.55, 0.85, lat);
  return smoothstep(0.47, 0.78, big * 0.52 + mid * 0.33 + small * 0.2 + wet) * (0.72 + 0.4 * small);
}
void main(){
  vec3 d = normalize(vD), n = normalize(vN), v = normalize(cameraPosition - vW); vec2 uv = vUv;
  float s = max(0.05, length(d.xz));
  vec3 east = vec3(d.z, 0.0, -d.x) / s, north = cross(d, east);
  #if KIND == 2
    vec3 w = nz(vec3(d.x * 0.5, d.y * 2.6, d.z * 0.5) + vec3(uT * 0.002, 0.0, 0.0)).rga - 0.5, w2 = nz(vec3(d.x, d.y * 4.0, d.z) * 1.4 + w * 0.5).rga - 0.5;
    uv += (w.xy * vec2(0.03, 0.018) + w2.xy * vec2(0.012, 0.009)) * uRelief;
  #endif
  vec3 c = texture2D(uMap, uv).rgb;
  vec4 f = nz(d * 2.7), g = nz(d * 9.0);
  #if KIND == 2
    c *= 0.93 + 0.16 * nz(vec3(d.x * 0.8, d.y * 9.0, d.z * 0.8) + w * 0.25).r;
  #else
    float h0 = texture2D(uHigh, uv).r;
    vec2 dh = vec2(texture2D(uHigh, uv + vec2(uTexel.x, 0.0)).r - texture2D(uHigh, uv - vec2(uTexel.x, 0.0)).r, texture2D(uHigh, uv + vec2(0.0, uTexel.y)).r - texture2D(uHigh, uv - vec2(0.0, uTexel.y)).r);
    float e = 0.012; float r0 = nz(d * 5.0).r;
    dh += 0.35 * vec2(nz((d + east * e) * 5.0).r - r0, nz((d + north * e) * 5.0).r - r0);
    c *= 0.86 + 0.2 * f.r + 0.12 * g.g;
  #endif
  float cloud = 0.0, water = 0.0;
  #if KIND == 1
    water = smoothstep(0.02, 0.14, c.b - c.r * 1.15);
    dh *= 1.0 - water; c = mix(c, c * vec3(0.62, 0.8, 1.05), water * 0.6);
    vec3 sl = transpose(vM) * uSun; sl = normalize(sl);
    cloud = clouds(d); c *= 1.0 - 0.5 * clouds(normalize(d + sl * 0.018)) * (1.0 - cloud);
  #endif
  vec3 nb = n;
  #if KIND != 2
    nb = normalize(n - (normalize(vM * east) * dh.x + normalize(vM * north) * dh.y) * uRelief * (1.0 - cloud));
  #endif
  float geo = dot(n, uSun), lit = max(0.0, dot(nb, uSun)) * smoothstep(-0.02, 0.1, geo);
  #if KIND == 3
    lit = pow(lit, 0.62); // Moon dust throws light straight back, so the disc stays bright to its edge.
  #elif KIND != 0
    lit = mix(lit, max(0.0, geo * 0.92 + 0.08), 0.5);
  #endif
  if (uRinged > 0.5) {
    // The rings' own shadow: where a ray to the sun meets their plane.
    float up = dot(uSun, uUp), t = -dot(n, uUp) / (abs(up) < 0.02 ? 0.02 : up);
    if (t > 0.0) { float at = length(n + uSun * t) * uR / 2.05; if (at < 1.0) lit *= 1.0 - 0.8 * texture2D(uRing, vec2(0.5 + 0.5 * at, 0.5)).a; }
  }
  vec3 dusk = mix(vec3(1.0, 0.55, 0.32), vec3(1.0), smoothstep(0.0, 0.32, geo));
  #if KIND == 1
    vec3 light = lit * dusk * 1.35;
    float glint = pow(max(0.0, dot(n, normalize(uSun + v))), 70.0) * water * (1.0 - cloud) * smoothstep(0.0, 0.2, geo);
    vec3 col = mix(c * light, vec3(0.93, 0.95, 0.98) * light * (0.82 + 0.3 * cloud), clamp(cloud * 1.05, 0.0, 0.96)) + glint * vec3(0.2, 0.17, 0.13);
    float night = 1.0 - smoothstep(-0.12, 0.06, geo);
    vec3 city = texture2D(uCity, vUv).rgb; col += city * city * night * (1.0 - 0.85 * cloud) * (1.0 - water * 0.7) * 0.85 + c * night * vec3(0.012, 0.018, 0.035);
    float edge = pow(1.0 - max(0.0, dot(n, v)), 3.2); col = mix(col, vec3(0.32, 0.55, 0.95) * light, edge * 0.55);
  #elif KIND == 2
    float mu = max(0.0, dot(n, v)); vec3 col = c * lit * 1.3 * mix(0.55, 1.0, pow(mu, 0.5)) + c * 0.006;
  #elif KIND == 3
    vec3 col = c * lit * 1.25 + c * 0.012;
  #else
    vec3 col = c * lit * 1.35 * mix(vec3(1.0), dusk, 0.5) + c * 0.008;
  #endif
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const RING_TILT = new THREE.Vector3(0, 0, 1).applyEuler(new THREE.Euler(Math.PI * 0.42, 0.1, 0));

const Globe: React.FC<{ kind: 0 | 1 | 2 | 3; map: THREE.Texture | null; high?: THREE.Texture | null; relief: number; radius: number; tSec?: number; ring?: boolean; tilt?: readonly [number, number, number] }> = ({ kind, map, high = null, relief, radius, tSec = 0, ring = false, tilt = [0, 0, 0] }) => {
  const m = useShader(() => ({
    vertexShader: GLOBE_VERT, fragmentShader: GLOBE_FRAG, defines: { KIND: kind },
    uniforms: {
      uNoise: { value: volume() }, uMap: { value: map }, uHigh: { value: high }, uCity: { value: kind === 1 ? getCityLightsTexture() : null }, uRing: { value: ring ? getPlanetaryRingTexture() : null },
      uSun: sun(), uUp: { value: RING_TILT.clone().applyEuler(new THREE.Euler(...tilt)) }, uT: { value: 0 }, uRelief: { value: relief }, uR: { value: radius }, uRinged: { value: ring ? 1 : 0 }, uTexel: { value: new THREE.Vector2(1 / 2048, 1 / 1024) },
    },
  }), [kind, map, high, relief, radius, ring], { uT: tSec });
  return <mesh material={m} onBeforeRender={trackSun} castShadow userData={INKLESS}><sphereGeometry args={[radius, 96, 64]} /></mesh>;
};

const AIR: Record<PlanetStyle, string> = { earth: "#5FA8FF", mars: "#E0A27C", "gas-giant": "#EBD2A8", ringed: "#E6D6A8", ice: "#86C2F2", exoplanet: "#B99AF0" };
const FRONT: Record<PlanetStyle, number> = { earth: 20, mars: -75, "gas-giant": 28, ringed: 0, ice: -20, exoplanet: 0 };
export const RealisticPlanet: React.FC<{ style: PlanetStyle; color?: string | undefined; ring: boolean; tSec: number; seed: number }> = ({ style, color, ring, tSec, seed }) => {
  const gas = style !== "earth" && style !== "mars";
  const tilt = [0.16, 0, style === "earth" ? -0.41 : -0.2] as const;
  const squash = style === "exoplanet" || !gas ? 1 : 0.94;
  return (
    <group position={[0, 1.45, 0]} rotation={[...tilt]}>
      <group rotation={[0, facing(FRONT[style]) + tSec * (gas ? 0.09 : 0.06) + seed, 0]} scale={[1, squash, 1]}>
        <Globe kind={style === "earth" ? 1 : gas ? 2 : 0} map={getPlanetTexture(style, color, 2)} high={gas ? null : getMoonSurfaceTexture(undefined, "height", 2)} relief={style === "mars" ? 1.1 : style === "earth" ? 1.2 : style === "ringed" ? 0.45 : 1} radius={0.92} tSec={tSec} ring={ring} tilt={tilt} />
      </group>
      <Atmosphere radius={0.92} color={style === "exoplanet" ? color ?? AIR.exoplanet : AIR[style]} strength={style === "mars" ? 0.3 : gas ? 0.35 : 0.85} />
      {ring && <PlanetRing map={getPlanetaryRingTexture()} planetRadius={0.92} />}
    </group>
  );
};
export const RealisticMoon: React.FC<{ color?: string | undefined; tSec: number; seed: number }> = ({ color, tSec, seed }) => (
  <group position={[0, 1.45, 0]} rotation={[0.05, facing(0) + tSec * 0.03 + seed, 0]}>
    <Globe kind={3} map={getMoonSurfaceTexture(color, "map", 2)} high={getMoonSurfaceTexture(color, "height", 2)} relief={2.6} radius={0.72} />
  </group>
);

/** A square that always faces the camera, `vP` in the object's own units. */
const CARD_VERT = "varying vec2 vP; void main(){ vP = position.xy; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * c; }";
export const RealisticSun: React.FC<{ color?: string | undefined; tSec: number; seed: number }> = ({ color = "#FFB02E", tSec, seed }) => {
  const face = useShader(() => ({
    uniforms: { uNoise: { value: volume() }, uT: { value: 0 }, uC: { value: rgb(color) } },
    vertexShader: GLOBE_VERT,
    fragmentShader: `${N} varying vec3 vD, vW, vN; uniform float uT; uniform vec3 uC;
      float spot(vec3 d, vec3 c, float r, float w){ return acos(clamp(dot(d, normalize(c)), -1.0, 1.0)) / r + w; }
      void main(){
        vec3 d = normalize(vD); float mu = clamp(dot(normalize(vN), normalize(cameraPosition - vW)), 0.0, 1.0);
        vec3 w = nz(d * 0.6 + uT * 0.004).rga - 0.5, q = d + w * 0.16;
        float cell = nz(q * 1.9 + vec3(0.0, uT * 0.006, 0.0)).b, fine = nz(q * 4.6 - uT * 0.01).b, big = nz(q * 0.42).r, mid = nz(q * 1.3 + 0.3 + uT * 0.003).g;
        float belt = exp(-pow((abs(d.y) - 0.32) / 0.2, 2.0));
        float hot = smoothstep(0.56, 0.86, big * 0.55 + mid * 0.45 + belt * 0.12);
        float k = 0.4 + 0.24 * cell + 0.16 * fine + 0.4 * (mid - 0.5) + 0.26 * hot;
        float r = (nz(d * 6.0).g - 0.5) * 0.7, s = min(min(spot(d, vec3(0.3, 0.3, 0.9), 0.05, r), spot(d, vec3(0.42, 0.27, 0.87), 0.032, r)), min(min(spot(d, vec3(-0.75, -0.32, 0.4), 0.055, r), spot(d, vec3(0.9, -0.25, -0.2), 0.05, r)), min(spot(d, vec3(-0.2, 0.36, -0.9), 0.055, r), spot(d, vec3(-0.93, 0.28, -0.1), 0.045, r))));
        k *= mix(0.12, 1.0, 0.55 * smoothstep(0.35, 0.6, s) + 0.45 * smoothstep(0.85, 1.2, s));
        k *= 0.34 + 0.76 * pow(mu, 0.62);
        vec3 deep = uC * uC * vec3(0.62, 0.32, 0.2), col = mix(deep, uC * vec3(1.05, 0.92, 0.8), smoothstep(0.08, 0.55, k)); col = mix(col, vec3(1.12, 0.95, 0.66), smoothstep(0.55, 1.1, k));
        col += uC * vec3(0.5, 0.16, 0.05) * pow(1.0 - mu, 4.0);
        gl_FragColor = vec4(col * 1.05, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }), [color], { uT: tSec });
  const air = useShader(() => ({
    ...OVER, uniforms: { uNoise: { value: volume() }, uT: { value: 0 }, uC: { value: rgb(color) } }, vertexShader: CARD_VERT,
    fragmentShader: `${N} varying vec2 vP; uniform float uT; uniform vec3 uC;
      // A loop of hot gas standing on the edge at angle \`at\`, \`wide\` across and \`tall\`.
      float arch(float th, float r, float at, float wide, float tall, vec4 n){
        float x = atan(sin(th - at), cos(th - at)) / wide + (n.r - 0.5) * 0.35, y = (r - 1.05) / tall + (n.g - 0.5) * 0.3;
        float e = abs(length(vec2(x, y * 0.95)) - 0.82); return exp(-pow(e / 0.15, 2.0)) * (0.35 + 0.9 * n.b) * step(1.0, r);
      }
      void main(){
        float r = length(vP), th = atan(vP.y, vP.x), h = r - 1.05; if (r < 1.0 || r > 2.55) discard;
        vec2 u = vP / r; vec4 n = nz(vec3(vP * 1.7, uT * 0.02)), ray = nz(vec3(u * 0.3, r * 0.12 - uT * 0.004)), thin = nz(vec3(u * 0.9, r * 0.2 - uT * 0.006));
        float fur = nz(vec3(u * 5.0, h * 1.2 - uT * 0.05)).r;
        float rim = exp(-max(0.0, h) / (0.012 + 0.03 * fur * fur));
        float loops = arch(th, r, 0.62, 0.16, 0.27, n) + 0.8 * arch(th, r, 2.75, 0.11, 0.17, n.gbra) + 0.7 * arch(th, r, -1.05, 0.13, 0.14, n.brga) + 0.5 * arch(th, r, -2.5, 0.09, 0.12, n);
        float wisp = pow(1.45 / (r + 0.4), 7.0) * (0.25 + 0.9 * ray.g * ray.g + 0.4 * thin.r * thin.r) * smoothstep(2.55, 1.5, r);
        vec3 col = uC * vec3(1.0, 0.42, 0.2) * (rim * 0.9 + loops * 0.85) + mix(uC, vec3(1.0, 0.9, 0.75), 0.35) * wisp * 0.3;
        float a = clamp(rim * 0.9 + loops * 0.75 + wisp * 0.3, 0.0, 1.0); col /= max(a, 0.02);
        ${out("0.7")}
      }`,
  }), [color], { uT: tSec });
  return (
    <group position={[0, 1.6, 0]}>
      <mesh material={face} rotation={[0, tSec * 0.04 + seed, 0]} userData={INKLESS}><sphereGeometry args={[1.05, 96, 64]} /></mesh>
      <mesh material={air} userData={INKLESS}><planeGeometry args={[5.1, 5.1]} /></mesh>
      <pointLight position={[0, 0, 0.8]} intensity={2.2} distance={30} color="#FEF3C7" />
    </group>
  );
};

/** A see-through body of gas or bent light inside a unit ball, sorted in depth by its middle. `vC` and `vR` are the eye and ray in the object's own space. */
export const VOLUME_VERT = `varying vec3 vC, vR; void main(){
  vC = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; vR = position - vC;
  vec4 mid = projectionMatrix * modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = mid.z / mid.w * gl_Position.w; }`;
/** Where the ray enters and leaves a ball of radius \`r\`. */
export const SPAN = "vec2 span(vec3 o, vec3 d, float r){ float b = dot(o, d), c = dot(o, o) - r * r, k = b * b - c; if (k < 0.0) return vec2(1.0, -1.0); k = sqrt(k); return vec2(max(0.0, -b - k), -b + k); }";

/** Light is followed along its curved path past the hole, so the far side of the disc shows over and under the shadow. */
export const RealisticBlackHole: React.FC<{ color?: string | undefined; tSec: number }> = ({ color = "#FF8A2B", tSec }) => {
  const m = useShader(() => ({
    ...OVER, side: THREE.BackSide, uniforms: { uNoise: { value: volume() }, uT: { value: 0 }, uC: { value: rgb(color) } }, vertexShader: VOLUME_VERT,
    fragmentShader: `${N} ${SPAN} varying vec3 vC, vR; uniform float uT; uniform vec3 uC;
      const float RS = 0.215, IN = 0.6, EDGE = 2.3;
      vec4 disc(vec3 p, vec3 d){
        float r = length(p.xz), u = (r - IN) / (EDGE - IN); if (u < 0.0 || u > 1.0) return vec4(0.0);
        float th = atan(p.z, p.x) - uT * 0.75 * pow(IN / r, 1.5) + 2.2 * u; vec2 s = vec2(cos(th), sin(th));
        float streak = 0.55 * nz(vec3(r * 1.5, s * 0.2)).r + 0.3 * nz(vec3(r * 4.6, s * 0.5 + 0.3)).g + 0.22 * nz(vec3(s * r * 0.9, 0.4)).a;
        float body = smoothstep(0.0, 0.05, u) * smoothstep(1.0, 0.25, u + 0.45 * (0.5 - streak));
        float a = clamp(body * smoothstep(0.24 + 0.2 * u, 0.7, streak) * 1.35, 0.0, 0.97);
        vec3 way = normalize(vec3(-p.z, 0.0, p.x)); float fast = 0.52 * sqrt(IN / r), beam = pow(1.0 / (1.0 + fast * dot(way, d)), 2.6);
        float heat = pow(1.0 - u, 1.7) * (0.45 + 0.75 * streak) * beam;
        vec3 c = mix(uC * uC * vec3(0.3, 0.16, 0.1), uC, smoothstep(0.02, 0.38, heat)); c = mix(c, vec3(1.0, 0.76, 0.44), smoothstep(0.35, 1.1, heat)); c = mix(c, vec3(1.0, 0.93, 0.8), smoothstep(0.85, 2.1, heat));
        return vec4(c * (0.55 + 0.5 * min(1.0, heat * 1.6)), a);
      }
      void main(){
        vec3 d = normalize(vR); vec2 t = span(vC, d, 2.45); if (t.y < 0.0) discard;
        vec3 p = vC + d * t.x; vec3 h3 = cross(p, d); float h = dot(h3, h3), near = 9.0; vec3 col = vec3(0.0); float left = 1.0; bool gone = false;
        for (int i = 0; i < 130; i++) {
          float r = length(p); near = min(near, r);
          if (r < RS) { gone = true; break; }
          if (r > 2.5 && dot(p, d) > 0.0) break;
          float dt = clamp(0.075 * r, 0.012, 0.12);
          d += -1.5 * RS * h * p / pow(r, 5.0) * dt; vec3 q = p + d * dt;
          if (p.y * q.y < 0.0) { vec4 c = disc(mix(p, q, p.y / (p.y - q.y)), normalize(d)); col += left * c.a * c.rgb; left *= 1.0 - c.a; if (left < 0.02) break; }
          p = q;
        }
        if (gone) left = 0.0;
        // Light that skims the hole piles up in a thin ring.
        float ring = gone ? 0.0 : exp(-pow((near - 1.5 * RS) / 0.012, 2.0)) * left; col += ring * mix(uC, vec3(1.0, 0.92, 0.8), 0.7) * 0.8; left *= 1.0 - 0.8 * ring;
        float a = 1.0 - left; col /= max(a, 0.02);
        ${out("1.0")}
      }`,
  }), [color], { uT: tSec });
  return <group position={[0, 1.55, 0]} rotation={[0.3, 0, -0.16]}><mesh material={m} userData={INKLESS} renderOrder={1}><sphereGeometry args={[2.55, 32, 24]} /></mesh></group>;
};

const rock = (seed: number, detail: [number, number], lobes = 0) => cached(`space-rock:${seed}:${lobes}`, () => spaceRock(seed, detail, lobes));
const Stone: React.FC<{ color: string }> = ({ color }) => <meshStandardMaterial color={color} vertexColors roughness={1} metalness={0} envMapIntensity={0.12} />;
export const RealisticAsteroid: React.FC<{ color?: string | undefined; tSec: number; seed: number }> = ({ color = "#857B70", tSec, seed }) => (
  <group position={[0, 1.4, 0]}>
    <mesh geometry={rock(1, [320, 200])} rotation={[tSec * 0.12 + seed, tSec * 0.2 + seed, 0.3]} castShadow receiveShadow userData={INKLESS}><Stone color={color} /></mesh>
    {([[1.05, 0.42, 0.2, 0.16], [-0.98, -0.36, 0.3, 0.12], [0.6, -0.72, -0.4, 0.09], [1.3, -0.2, -0.3, 0.05], [-1.2, 0.35, -0.1, 0.04], [0.2, 0.85, 0.2, 0.035]] as const).map(([x, y, z, s], i) => (
      <mesh key={i} geometry={rock(2 + (i % 3), [96, 64])} position={[x + tSec * 0.015 * (i % 3 - 1), y, z]} scale={s} rotation={[tSec * (0.3 + i * 0.1) + i, tSec * 0.25 + i * 1.4, 0]} castShadow userData={INKLESS}><Stone color={color} /></mesh>
    ))}
  </group>
);

/** A tail along +x that turns about its own length to face the camera. `vP.x` runs from 0 at the head to 1, `vP.y` from -1 to 1. */
const TAIL_VERT = `uniform vec2 uSize; varying vec2 vP; void main(){
  vP = vec2(uv.x, uv.y * 2.0 - 1.0); float s = length(modelMatrix[0].xyz); vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vec3 along = normalize(mat3(modelViewMatrix) * vec3(1.0, 0.0, 0.0)), side = normalize(cross(normalize(-c.xyz), along));
  c.xyz += (along * (uv.x * uSize.x - 0.12) + side * vP.y * uSize.y * 0.5) * s; gl_Position = projectionMatrix * c; }`;
const Tail: React.FC<{ dust: boolean; color: string; size: [number, number]; tSec: number }> = ({ dust, color, size, tSec }) => {
  const m = useShader(() => ({
    ...OVER, side: THREE.DoubleSide, defines: { DUST: dust ? 1 : 0 }, vertexShader: TAIL_VERT,
    uniforms: { uNoise: { value: volume() }, uT: { value: 0 }, uC: { value: rgb(color) }, uSize: { value: new THREE.Vector2(...size) } },
    fragmentShader: `${N} varying vec2 vP; uniform float uT; uniform vec3 uC;
      void main(){
        float x = max(0.0, vP.x - 0.03), y = vP.y;
        #if DUST == 1
          // A fan of dust that lags behind, combed into bands that each left the comet at one time.
          float mid = -0.8 * x * x, w = 0.05 + 0.42 * x, q = (y - mid) / w;
          float grain = nz(vec3(x * 0.9 - uT * 0.004, q * 0.22, 0.3)).r, comb = nz(vec3(x * 1.6 + q * 0.42, q * 0.05, 0.7)).g, fine = nz(vec3(x * 3.0 - uT * 0.01, y * 2.2, 0.1)).a;
          float a = exp(-q * q * (q > 0.0 ? 5.0 : 1.5)) * pow(1.0 - x, 1.9) * (0.4 + 0.55 * grain + 0.5 * smoothstep(0.35, 0.8, comb) * smoothstep(0.1, 0.4, x)) * (0.75 + 0.4 * fine) * 0.62;
          vec3 col = uC * (0.8 + 0.35 * exp(-x * 5.0));
        #else
          // Gas blown straight back in threads, with knots moving away from the head.
          float bend = (nz(vec3(x * 0.55 - uT * 0.02, 0.2, 0.5)).r - 0.5) * 0.3 * x, w = 0.035 + 0.4 * x, q = (y - bend) / w;
          float threads = nz(vec3(x * 0.16 - uT * 0.01, q * 0.55, 0.4)).r, thin = nz(vec3(x * 0.28 - uT * 0.02, q * 1.7, 0.9)).g, knot = nz(vec3(x * 1.5 - uT * 0.05, q * 0.3, 0.2)).a;
          float a = exp(-q * q * 1.9) * pow(1.0 - x, 1.35) * (0.12 + 1.15 * pow(smoothstep(0.3, 0.85, threads * 0.62 + thin * 0.42), 1.4)) * (0.6 + 0.7 * knot) * 0.8;
          vec3 col = mix(uC, vec3(0.8, 0.92, 1.0), 0.45 * exp(-x * 4.0) * exp(-q * q * 3.0));
        #endif
        a *= smoothstep(0.0, 0.05, vP.x) * smoothstep(1.0, 0.9, abs(y)); a = clamp(a, 0.0, 1.0);
        ${out("0.3")}
      }`,
  }), [dust, color, ...size], { uT: tSec });
  return <mesh material={m} userData={INKLESS} frustumCulled={false}><planeGeometry args={[1, 1]} /></mesh>;
};
const Coma: React.FC<{ tSec: number }> = ({ tSec }) => {
  const m = useShader(() => ({
    ...OVER, vertexShader: CARD_VERT, uniforms: { uNoise: { value: volume() }, uT: { value: 0 } },
    fragmentShader: `${N} varying vec2 vP; uniform float uT;
      void main(){
        // Swept back on the side away from the sun.
        vec2 p = vP; p.x *= p.x > 0.0 ? 0.72 : 1.25; float r = length(p), th = atan(vP.y, vP.x); vec2 u = vP / max(0.001, length(vP));
        float jets = pow(nz(vec3(u * 0.42, r * 0.3 - uT * 0.03)).r, 2.0), haze = nz(vec3(vP * 0.8 - vec2(uT * 0.02, 0.0), 0.6)).g;
        float a = (0.055 / (r + 0.06) - 0.066) * (0.55 + 0.35 * haze + 0.9 * jets * smoothstep(0.6, 0.05, r)); a = clamp(a, 0.0, 0.85);
        vec3 col = mix(vec3(0.42, 0.78, 0.68), vec3(1.0, 0.97, 0.88), smoothstep(0.42, 0.05, r));
        ${out("0.35")}
      }`,
  }), [], { uT: tSec });
  return <mesh material={m} userData={INKLESS}><planeGeometry args={[2.6, 2.6]} /></mesh>;
};
export const RealisticComet: React.FC<{ color?: string | undefined; tSec: number }> = ({ color = "#4F9DFF", tSec }) => (
  <group position={[-0.7, 1.6, 0]} rotation={[0, 0, 0.12]}>
    <mesh geometry={rock(7, [160, 100], 0.42)} scale={0.17} rotation={[tSec * 0.25, tSec * 0.18 + 0.5, 0.3]} castShadow userData={INKLESS}><Stone color="#5A534C" /></mesh>
    <group rotation={[0, 0, 0.16]}><Tail dust={false} color={color} size={[3.9, 1.1]} tSec={tSec} /></group>
    <group rotation={[0, 0, -0.1]}><Tail dust color="#E9D6B4" size={[3.4, 2.4]} tSec={tSec} /></group>
    <Coma tSec={tSec} />
  </group>
);

const STARS: ReadonlyArray<readonly [V3, number]> = [[[0.12, 0.1, 0.1], 1], [[-0.12, 0.22, 0.2], 0.7], [[0.3, -0.08, 0.25], 0.6], [[-0.02, -0.12, 0.3], 0.45], [[0.42, 0.24, 0], 0.5], [[-0.95, -0.12, 0.2], 0.55], [[0.95, 0.5, 0.1], 0.5], [[-0.5, 0.62, 0.2], 0.4], [[0.7, -0.62, 0.3], 0.4]];
/** A cloud with real depth: young stars have blown a hollow in it, whose walls glow, behind lanes of dark dust. */
export const RealisticNebula: React.FC<{ color?: string | undefined; tSec: number; seed: number }> = ({ color = "#8A5BD6", tSec, seed }) => {
  const m = useShader(() => ({
    ...OVER, side: THREE.BackSide, uniforms: { uNoise: { value: volume() }, uT: { value: 0 }, uC: { value: rgb(color) } }, vertexShader: VOLUME_VERT,
    fragmentShader: `${N} ${SPAN} varying vec3 vC, vR; uniform float uT; uniform vec3 uC;
      const vec3 SIZE = vec3(2.7, 2.05, 1.7);
      void main(){
        vec3 d = normalize(vR); vec2 t = span(vC, d, 0.98); if (t.y < 0.0 || t.x > t.y) discard;
        float step_ = (t.y - t.x) / 46.0, at = t.x + step_ * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        vec3 col = vec3(0.0); float left = 1.0, metres = step_ * length(d * SIZE);
        for (int i = 0; i < 46; i++, at += step_) {
          vec3 p = vC + d * at, q = p * SIZE; float r = length(p);
          vec4 a0 = nz(q * 0.13 + vec3(uT * 0.0008, 0.0, 0.0)); vec3 w = a0.rga - 0.5;
          float edge = 1.0 - smoothstep(0.42, 0.98, r + w.x * 0.62); if (edge < 0.01) continue;
          vec3 k = q + w * 1.5; vec4 n = nz(k * 0.21 + 0.31), f = nz(k * 0.66 + w * 0.3), g = nz(k * 2.0);
          vec3 c = q - vec3(0.12, 0.08, 0.1); float core = length(c) + (n.r - 0.5) * 0.9;
          float hollow = smoothstep(0.2, 0.7, core), wall = exp(-pow((core - 0.78) / 0.3, 2.0));
          float thread = pow(1.0 - abs(2.0 * f.g - 1.0), 5.0);
          float gas = edge * hollow * (smoothstep(0.44, 0.84, n.g * 0.52 + f.r * 0.38 + g.r * 0.2) + 0.4 * thread * smoothstep(0.3, 0.6, n.g)) + 0.025 * edge;
          float dust = edge * hollow * smoothstep(0.47, 0.68, n.a * 0.58 + f.a * 0.34 + g.g * 0.16);
          float lit = 0.85 / (0.6 + core * core * 0.9) + 0.14;
          vec3 hue = mix(vec3(0.2, 0.62, 0.72), mix(vec3(0.95, 0.3, 0.26), uC, 0.35 + 0.4 * n.b), smoothstep(0.55, 1.15, core)); hue = mix(hue, uC * vec3(0.75, 0.7, 1.1), smoothstep(1.2, 2.2, core));
          vec3 glow = hue * lit * (gas * 1.6 + wall * edge * thread * 0.9) + vec3(0.42, 0.24, 0.12) * dust * lit * 0.35;
          float block = (gas * 0.75 + dust * 5.5) * metres; col += left * glow * metres * 1.05; left *= exp(-block); if (left < 0.02) break;
        }
        float bright = max(col.r, max(col.g, col.b)), a = clamp(max(1.0 - left, min(1.0, bright)), 0.0, 1.0); a *= smoothstep(0.0, 0.25, t.y - t.x);
        col /= max(max(1.0 - left, min(1.0, bright)), 0.02);
        ${out("clamp((1.0 - left) / max(a, 0.02), 0.0, 1.0)")}
      }`,
  }), [color], { uT: tSec + seed * 40 });
  return (
    <group position={[0, 1.6, 0]}>
      <mesh material={m} scale={[2.7, 2.05, 1.7]} userData={INKLESS} renderOrder={1}><sphereGeometry args={[1.03, 40, 28]} /></mesh>
      {STARS.map(([p, k], i) => (
        <sprite key={i} position={p} scale={[0.15 * k + 0.03, 0.15 * k + 0.03, 1]} renderOrder={2}>
          <spriteMaterial map={getGlowTexture()} color={i % 3 === 1 ? "#FFE9D2" : "#D3E4FF"} transparent blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
        </sprite>
      ))}
    </group>
  );
};
