/** Draws the tank, rocket and satellite of `lib/realisticMachines.ts`. */
import React, { useMemo } from "react";
import * as THREE from "three";
import { buildLaunchMount, buildRocket, buildSatellite, buildTank, ENGINES, MOUNT } from "../../lib/realisticMachines";
import { useRenderStyle } from "../RenderStyleContext";
import { NOISE } from "./glsl";
import { BuiltParts } from "./House";

export const RealisticTank: React.FC<{ color?: string | undefined }> = ({ color = "#5A6140" }) => <BuiltParts built={buildTank(color)} lit={useRenderStyle().dark ? 0.7 : 0.12} />;
export const RealisticSatellite: React.FC<{ color?: string | undefined }> = ({ color = "#D79A35" }) => <BuiltParts built={buildSatellite(color)} />;

/** Hot gas leaving a nozzle at the origin towards -x: pale at the mouth, with standing shocks, thinning to orange, or to blue when `cool`. */
export const Plume: React.FC<{ wide: number; long: number; t: number; seed: number; cool?: boolean }> = ({ wide, long, t, seed, cool = false }) => {
  const material = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.FrontSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uT: { value: 0 }, uCool: { value: cool ? 1 : 0 } },
    vertexShader: "varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }",
    fragmentShader: `${NOISE}
      varying vec2 vUv; varying vec3 vN, vV; uniform float uT, uCool;
      void main(){
        float k = vUv.y, face = abs(dot(normalize(vN), normalize(vV)));
        float lick = fbm(vec2(vUv.x * 9.0, k * 5.0 - uT * 7.0)), core = pow(face, 1.6);
        float shock = pow(0.5 + 0.5 * cos(k * 44.0), 4.0) * smoothstep(0.42, 0.04, k) * smoothstep(0.55, 0.95, face);
        float a = core * pow(1.0 - k, 1.35) * smoothstep(0.12, 0.62, lick + 0.55 * (1.0 - k)) + 0.35 * shock;
        vec3 col = mix(vec3(1.5, 1.2, 0.85), vec3(1.25, 0.5, 0.14), smoothstep(0.03, 0.6, k + 0.35 * (1.0 - face))); col = mix(col, mix(vec3(0.85, 1.0, 1.25), vec3(0.16, 0.4, 1.1), smoothstep(0.0, 0.45, k + 0.35 * (1.0 - face))), uCool); col += shock * vec3(0.5, 0.45, 0.4);
        a = clamp(a, 0.0, 1.0) * mix(0.85, 0.5, uCool); if (a < 0.004) discard; gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a * 0.6);
      }`,
  }), [cool]);
  material.uniforms.uT!.value = t + seed * 3.7;
  const geometry = useMemo(() => {
    const n = 40;
    const at = (k: number) => wide * (0.92 + 0.75 * Math.sin(Math.min(1, k * 2.2) * Math.PI / 2) - 0.75 * k * k);
    // From the tail up, so the outside is the front; `uv.y` is 0 at the nozzle.
    const g = new THREE.LatheGeometry(Array.from({ length: n + 1 }, (_, i) => new THREE.Vector2(Math.max(0.001, at(1 - i / n)), -long * (1 - i / n))), 32);
    const uv = g.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    return g.rotateZ(-Math.PI / 2);
  }, [wide, long]);
  return <mesh geometry={geometry} material={material} userData={{ ink: false }} renderOrder={2} />;
};

/** Above this height a rocket is flying and its engines burn. */
const FLYING = 1.5;
/** On the ground outdoors it waits on its launch mount; indoors it stands on its engines like a model. */
export const RealisticRocket: React.FC<{ color?: string | undefined; height: number; tSec: number }> = ({ color = "#E9EAE8", height, tSec }) => {
  const { dark, outdoors } = useRenderStyle();
  const flying = height >= FLYING;
  const waits = !flying && Boolean(outdoors) && height < 0.05;
  const push = 1 + 0.05 * Math.sin(tSec * 41) + 0.04 * Math.sin(tSec * 67 + 1);
  return (
    <>
      {waits && <BuiltParts built={buildLaunchMount()} lit={dark ? 0.8 : 0.15} />}
      <group position={[0, waits ? MOUNT - 0.02 : 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <BuiltParts built={buildRocket(color)} />
        {flying && ENGINES.map(([y, z, r], i) => <group key={i} position={[0.01, y, z]} scale={[push, 1, 1]}><Plume wide={r} long={r > 0.08 ? 1.7 : 1.2} t={tSec} seed={i} /></group>)}
        {flying && <pointLight position={[-0.6, 0, 0]} color="#FF9A4A" intensity={dark ? 5 : 2} distance={6} />}
      </group>
    </>
  );
};
