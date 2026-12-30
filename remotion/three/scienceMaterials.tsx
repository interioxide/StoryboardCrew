import { useEffect, useMemo } from "react";
import React from "react";
import * as THREE from "three";

/** Geometry rebuilt when `deps` change (moving tentacles, fins, kelp), freeing the previous one. */
export function useLiveGeometry(build: () => THREE.BufferGeometry, deps: React.DependencyList): THREE.BufferGeometry {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const geo = useMemo(build, deps);
  useEffect(() => () => geo.dispose(), [geo]);
  return geo;
}

const once = new Map<string, unknown>();
/** Builds a static geometry (or anything else costly) once per page. */
export function cached<T>(key: string, build: () => T): T {
  if (!once.has(key)) once.set(key, build());
  return once.get(key) as T;
}

/** Points `uSun` at the scene's shadow-casting key light, so shader-lit parts agree with lit ones. */
export const trackSun = (_r: unknown, scene: THREE.Scene, _c: unknown, _g: unknown, material: THREE.Material) => {
  const sun = (material as THREE.ShaderMaterial).uniforms?.uSun;
  if (!sun) return;
  let key: THREE.DirectionalLight | undefined;
  scene.traverse(o => {
    const l = o as THREE.DirectionalLight;
    if (!key && l.isDirectionalLight && l.castShadow) key = l;
  });
  if (key) (sun.value as THREE.Vector3).setFromMatrixPosition(key.matrixWorld).sub(new THREE.Vector3().setFromMatrixPosition(key.target.matrixWorld)).normalize();
  (material as THREE.ShaderMaterial).uniformsNeedUpdate = true;
};

const VERT = /* glsl */ `
varying vec3 vN; varying vec3 vW; varying vec2 vUv;
void main() {
  vUv = uv;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const TAIL = /* glsl */ `
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;

/** Soft air glow: brightest at the planet's lit edge, fading to nothing outward and on the night side. */
export const Atmosphere: React.FC<{ radius: number; color: string; strength?: number }> = ({ radius, color, strength = 1 }) => {
  const uniforms = useMemo(() => ({
    uColor: { value: new THREE.Color(color) }, uSun: { value: new THREE.Vector3(0.5, 0.75, 0.45).normalize() }, uK: { value: strength },
  }), [color, strength]);
  return (
    <mesh onBeforeRender={trackSun}>
      <sphereGeometry args={[radius * 1.09, 64, 48]} />
      <shaderMaterial
        uniforms={uniforms} vertexShader={VERT} transparent depthWrite={false} blending={THREE.AdditiveBlending}
        fragmentShader={/* glsl */ `
uniform vec3 uColor; uniform vec3 uSun; uniform float uK; varying vec3 vN; varying vec3 vW;
void main() {
  vec3 n = normalize(vN);
  float c = dot(n, normalize(cameraPosition - vW));
  float b = sqrt(max(0.0, 1.0 - c * c)) * 1.09;
  float a = b < 1.0 ? pow(b, 7.0) * 0.55 : 0.55 * pow(clamp((1.09 - b) / 0.09, 0.0, 1.0), 2.2);
  float day = smoothstep(-0.25, 0.55, dot(n, uSun));
  gl_FragColor = vec4(uColor, a * day * uK);
  ${TAIL}
}`}
      />
    </mesh>
  );
};

/** Glassy see-through skin: clear facing the viewer, brighter at the edges. */
export const RimSkin: React.FC<{ color: string; core?: number; rim?: number; power?: number; side?: THREE.Side }> = ({
  color, core = 0.1, rim = 0.85, power = 2.2, side = THREE.FrontSide,
}) => {
  const uniforms = useMemo(() => ({
    uColor: { value: new THREE.Color(color) }, uCore: { value: core }, uRim: { value: rim }, uP: { value: power },
  }), [color, core, rim, power]);
  return (
    <shaderMaterial
      uniforms={uniforms} vertexShader={VERT} transparent depthWrite={false} side={side}
      fragmentShader={/* glsl */ `
uniform vec3 uColor; uniform float uCore; uniform float uRim; uniform float uP; varying vec3 vN; varying vec3 vW;
void main() {
  vec3 n = normalize(vN); vec3 v = normalize(cameraPosition - vW);
  float f = pow(1.0 - abs(dot(n, v)), uP);
  float s = pow(max(0.0, dot(n, normalize(v + vec3(0.4, 0.8, 0.3)))), 40.0) * 0.35;
  gl_FragColor = vec4(uColor * (0.75 + 0.5 * f) + s, clamp(uCore + (uRim - uCore) * f + s, 0.0, 1.0));
  ${TAIL}
}`}
    />
  );
};

/** Sun surface: its own light, darker and redder toward the edge like the real disc. */
export const SunSurface: React.FC<{ map: THREE.Texture | null }> = ({ map }) => {
  const uniforms = useMemo(() => ({ uMap: { value: map } }), [map]);
  return (
    <shaderMaterial
      uniforms={uniforms} vertexShader={VERT}
      fragmentShader={/* glsl */ `
uniform sampler2D uMap; varying vec3 vN; varying vec3 vW; varying vec2 vUv;
void main() {
  float mu = clamp(dot(normalize(vN), normalize(cameraPosition - vW)), 0.0, 1.0);
  vec3 limb = vec3(0.62, 0.36, 0.16) + vec3(0.38, 0.64, 0.84) * pow(mu, 0.55);
  gl_FragColor = vec4(texture2D(uMap, vUv).rgb * limb * 1.15, 1.0);
  ${TAIL}
}`}
    />
  );
};

/** Planet ring lit by the sun, with the planet's shadow falling across it. */
export const PlanetRing: React.FC<{ map: THREE.Texture | null; planetRadius: number }> = ({ map, planetRadius }) => {
  const uniforms = useMemo(() => ({
    uMap: { value: map }, uR: { value: planetRadius }, uSun: { value: new THREE.Vector3(0.5, 0.75, 0.45).normalize() },
  }), [map, planetRadius]);
  return (
    <mesh rotation={[Math.PI * 0.42, 0.1, 0]} onBeforeRender={trackSun}>
      <planeGeometry args={[4.1, 4.1]} />
      <shaderMaterial
        uniforms={uniforms} transparent depthWrite={false} side={THREE.DoubleSide}
        vertexShader={/* glsl */ `
varying vec2 vUv; varying vec3 vRel; varying float vS;
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vRel = w.xyz - modelMatrix[3].xyz; vS = length(modelMatrix[0].xyz);
  gl_Position = projectionMatrix * viewMatrix * w;
}`}
        fragmentShader={/* glsl */ `
uniform sampler2D uMap; uniform float uR; uniform vec3 uSun; varying vec2 vUv; varying vec3 vRel; varying float vS;
void main() {
  vec4 t = texture2D(uMap, vUv);
  float along = dot(vRel, uSun);
  float miss = length(vRel - uSun * along) / (uR * vS);
  float shade = along < 0.0 ? smoothstep(0.93, 1.05, miss) : 1.0;
  gl_FragColor = vec4(t.rgb * mix(0.06, 0.95, shade), t.a);
  ${TAIL}
}`}
      />
    </mesh>
  );
};

/**
 * Glowing gas around a black hole. The streaks orbit, faster near the hole; the bright (approaching) side
 * stays put. `billboard` draws the bent image of the far side, always facing the viewer.
 */
export const AccretionGas: React.FC<{ inner: number; outer: number; color: string; tSec: number; billboard?: boolean; gain?: number }> = ({
  inner, outer, color, tSec, billboard = false, gain = 1,
}) => {
  const uniforms = useMemo(() => ({
    uIn: { value: inner }, uOut: { value: outer }, uColor: { value: new THREE.Color(color) }, uT: { value: 0 }, uGain: { value: gain },
  }), [inner, outer, color, gain]);
  uniforms.uT.value = tSec;
  return (
    <mesh rotation={billboard ? [0, 0, 0] : [Math.PI * 0.46, 0, 0]}>
      <planeGeometry args={[outer * 2, outer * 2]} />
      <shaderMaterial
        uniforms={uniforms} transparent depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending}
        vertexShader={billboard
          ? /* glsl */ `varying vec2 vP; void main() { vP = position.xy; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * c; }`
          : /* glsl */ `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`}
        fragmentShader={/* glsl */ `
uniform float uIn; uniform float uOut; uniform vec3 uColor; uniform float uT; uniform float uGain; varying vec2 vP;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p, float w) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float y0 = mod(i.y, w), y1 = mod(i.y + 1.0, w);
  return mix(mix(h(vec2(i.x, y0)), h(vec2(i.x + 1.0, y0)), f.x), mix(h(vec2(i.x, y1)), h(vec2(i.x + 1.0, y1)), f.x), f.y);
}
void main() {
  float r = length(vP); float u = (r - uIn) / (uOut - uIn);
  if (u < 0.0 || u > 1.0) discard;
  float th = atan(vP.y, vP.x);
  float turn = (th - uT * 0.9 * pow(uIn / r, 1.5)) / 6.2831853;
  float s = 0.6 * n(vec2(u * 26.0, turn * 6.0), 6.0) + 0.4 * n(vec2(u * 60.0 + 9.0, turn * 14.0), 14.0);
  float beam = 1.0 - 0.55 * cos(th);
  float heat = pow(1.0 - u, 1.6);
  vec3 c = mix(uColor * 0.55, uColor, smoothstep(0.0, 0.35, heat));
  c = mix(c, vec3(1.0, 0.78, 0.42), smoothstep(0.35, 0.8, heat));
  c = mix(c, vec3(1.0, 0.96, 0.88), smoothstep(0.75, 1.0, heat));
  float a = smoothstep(0.0, 0.05, u) * pow(1.0 - u, 1.3) * (0.35 + 0.9 * s) * beam * uGain;
  gl_FragColor = vec4(c, clamp(a, 0.0, 1.0));
  ${TAIL}
}`}
      />
    </mesh>
  );
};
