/**
 * Many small things drawn at once for the realistic look: billows of smoke and dust, and thin streaks for sparks, drops, rain
 * and lightning. Both take plain lists worked out from the time, so any frame can be drawn first.
 */
import React, { useLayoutEffect, useMemo, useRef } from "react";
import { GLOWS } from "../finish/lights";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { puffTexture } from "../engineering/volcanoMaterials";

const FINISH = "#include <tonemapping_fragment>\n#include <colorspace_fragment>";

export type Puff = { at: readonly [number, number, number]; size: number; turn: number; alpha: number; color: string; heat?: number; art?: number };
/** `glow`: gives off its own light, otherwise it is lit by the scene. */
export type Streak = { from: readonly [number, number, number]; to: readonly [number, number, number]; width: number; alpha: number; color: string };

const quad = () => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
};
/** Fills a per-copy attribute, making a longer one only when the list has outgrown it. */
const fill = (g: THREE.InstancedBufferGeometry, name: string, size: number, count: number, write: (out: Float32Array) => void) => {
  let a = g.getAttribute(name) as THREE.InstancedBufferAttribute | undefined;
  if (!a || a.count < count) {
    if (a) g.dispose();
    a = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(8, count) * size), size);
    a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(name, a);
  }
  write(a.array as Float32Array);
  a.needsUpdate = true;
};
const tint = new THREE.Color();

/** Reads the scene's own lights, so smoke is bright by day, dim at night and warm at sunset without being told. */
function readLight(scene: THREE.Scene, camera: THREE.Camera, u: { uSun: { value: THREE.Vector3 }; uKey: { value: THREE.Color }; uSky: { value: THREE.Color } }) {
  let best = -1;
  u.uSky.value.setRGB(0, 0, 0);
  scene.traverseVisible(o => {
    if (o instanceof THREE.DirectionalLight && o.intensity > best) {
      best = o.intensity;
      u.uKey.value.copy(o.color).multiplyScalar(o.intensity * 0.28);
      u.uSun.value.copy(o.position).sub(o.target.position).normalize().transformDirection(camera.matrixWorldInverse);
    } else if (o instanceof THREE.HemisphereLight || o instanceof THREE.AmbientLight) u.uSky.value.add(tint.copy(o.color).multiplyScalar(o.intensity * 0.3));
  });
}

/** Billows that face the eye, far ones first. `floor`: the height they thin out against, so none is cut by the ground. */
export const Puffs: React.FC<{ puffs: readonly Puff[]; floor?: number; soft?: number }> = ({ puffs, floor = -1e3, soft = 0 }) => {
  const camera = useThree(s => s.camera);
  const mesh = useRef<THREE.Mesh>(null);
  const geometry = useMemo(quad, []);
  const material = useMemo(() => {
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uArt: { value: puffTexture() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uKey: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uFloor: { value: floor }, uSoft: { value: soft }, uLightOnly: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute vec4 aAt, aLook; attribute vec4 aTint; varying vec2 vUv; varying vec4 vLook, vTint; varying float vY, vSize;
        void main(){
          vUv = uv; vLook = aLook; vTint = aTint; float c = cos(aLook.x), s = sin(aLook.x); vec2 q = mat2(c, s, -s, c) * position.xy;
          vec4 eye = modelViewMatrix * vec4(aAt.xyz, 1.0); vSize = aAt.w * length(modelMatrix[0].xyz); eye.xy += q * vSize * 2.0;
          vY = (inverse(viewMatrix) * eye).y; gl_Position = projectionMatrix * eye;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uArt; uniform vec3 uSun, uKey, uSky; uniform float uFloor, uSoft, uLightOnly; varying vec2 vUv; varying vec4 vLook, vTint; varying float vY, vSize;
        void main(){
          vec4 t = texture2D(uArt, vec2((clamp(vUv.x, 0.004, 0.996) + floor(vLook.z * 4.0)) / 4.0, vUv.y)); float heat = vTint.a;
          float a = mix(t.a, t.a * t.a, uSoft) * vLook.y * smoothstep(uFloor - 0.02, uFloor + vSize * 0.7, vY); if (a < 0.006) discard;
          vec2 b = t.xy * 2.0 - 1.0; float c = cos(vLook.x), s = sin(vLook.x); b = mat2(c, s, -s, c) * b; vec3 n = normalize(mix(vec3(b, sqrt(max(0.05, 1.0 - dot(b, b)))), vec3(0.0, 0.0, 1.0), uSoft * 0.8));
          float fold = mix(smoothstep(0.3, 0.9, t.z), 1.0, uSoft * 0.7); vec3 col = vTint.rgb * (uSky * (0.55 + 0.45 * fold) + uKey * clamp(dot(n, uSun) * 0.7 + 0.4, 0.0, 1.2) * (0.35 + 0.75 * fold));
          float h = clamp(heat * 1.25 - (1.0 - t.z) * 0.8, 0.0, 1.0); vec3 fire = mix(vec3(0.55, 0.045, 0.004), mix(vec3(1.7, 0.42, 0.05), vec3(2.3, 1.55, 0.75), smoothstep(0.5, 1.0, h)), smoothstep(0.05, 0.5, h));
          gl_FragColor = vec4(mix(col * (1.0 - uLightOnly), fire, smoothstep(0.0, 0.25, h)), a);
          ${FINISH}
        }`,
    });
    return m;
  }, [floor, soft]);
  const hot = puffs.some(p => (p.heat ?? 0) > 0.02 && p.alpha > 0.004);
  if (hot) material.userData.lightOnly = material.uniforms.uLightOnly; else delete material.userData.lightOnly;
  useLayoutEffect(() => {
    const [p, m] = [new THREE.Vector3(), new THREE.Matrix4()];
    mesh.current!.updateWorldMatrix(true, false);
    camera.updateMatrixWorld();
    m.multiplyMatrices(camera.matrixWorldInverse, mesh.current!.matrixWorld);
    const sorted = puffs.filter(q => q.alpha > 0.004 && q.size > 0).map(q => ({ q, z: p.set(...q.at).applyMatrix4(m).z })).sort((a, b) => a.z - b.z);
    fill(geometry, "aAt", 4, sorted.length, out => sorted.forEach(({ q }, i) => out.set([...q.at, q.size], i * 4)));
    fill(geometry, "aLook", 4, sorted.length, out => sorted.forEach(({ q }, i) => out.set([q.turn, Math.min(1, q.alpha), (q.art ?? i % 4) / 4 + 0.01, 0], i * 4)));
    fill(geometry, "aTint", 4, sorted.length, out => sorted.forEach(({ q }, i) => { tint.set(q.color); out.set([tint.r, tint.g, tint.b, q.heat ?? 0], i * 4); }));
    geometry.instanceCount = sorted.length;
  });
  material.onBeforeRender = (_r, scene, cam) => {
    readLight(scene as THREE.Scene, cam, material.uniforms as unknown as Parameters<typeof readLight>[2]);
    material.uniformsNeedUpdate = true;
  };
  return <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} renderOrder={4} />;
};

/** Soft-ended lines that always turn their flat side to the eye. */
export const Streaks: React.FC<{ streaks: readonly Streak[]; glow?: boolean }> = ({ streaks, glow = true }) => {
  const geometry = useMemo(quad, []);
  const material = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uSun: { value: new THREE.Vector3(0, 1, 0) }, uKey: { value: new THREE.Color() }, uSky: { value: new THREE.Color() } },
    vertexShader: /* glsl */ `
      attribute vec4 aFrom, aTo, aTint; varying vec2 vQ; varying vec4 vTint; varying float vLong;
      void main(){
        vec4 a = modelViewMatrix * vec4(aFrom.xyz, 1.0), b = modelViewMatrix * vec4(aTo.xyz, 1.0); vec2 d = b.xy - a.xy; float l = length(d); d = l > 1e-5 ? d / l : vec2(0.0, 1.0);
        float w = aFrom.w * length(modelMatrix[0].xyz), t = position.y + 0.5; vec4 eye = mix(a, b, t); float least = -eye.z * 0.0009; vTint = aTint; vTint.a *= min(1.0, w / least); w = max(w, least);
        eye.xy += vec2(d.y, -d.x) * position.x * w * 2.0 + d * position.y * w * 2.0; vQ = vec2(position.x * 2.0, position.y * 2.0); vLong = (l * 0.5 + w) / w; gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vQ; varying vec4 vTint; varying float vLong; uniform vec3 uKey, uSky;
      void main(){
        float along = max(abs(vQ.y) * vLong - (vLong - 1.0), 0.0), d = length(vec2(vQ.x, along)); float a = exp(-d * d * 3.2) * smoothstep(1.0, 0.8, d) * vTint.a; if (a < 0.004) discard;
        ${glow ? "vec3 col = vTint.rgb * (1.0 + 1.3 * exp(-d * d * 9.0)); gl_FragColor = vec4(col, a);" : "gl_FragColor = vec4(vTint.rgb * (uSky + uKey) * 1.1, a);"}
        ${FINISH}
      }`,
  }), [glow]);
  useLayoutEffect(() => {
    const seen = streaks.filter(s => s.alpha > 0.004);
    fill(geometry, "aFrom", 4, seen.length, out => seen.forEach((s, i) => out.set([...s.from, s.width], i * 4)));
    fill(geometry, "aTo", 4, seen.length, out => seen.forEach((s, i) => out.set([...s.to, 0], i * 4)));
    fill(geometry, "aTint", 4, seen.length, out => seen.forEach((s, i) => { tint.set(s.color); out.set([tint.r, tint.g, tint.b, s.alpha], i * 4); }));
    geometry.instanceCount = seen.length;
  });
  material.onBeforeRender = (_r, scene, cam) => {
    if (glow) return;
    readLight(scene as THREE.Scene, cam, material.uniforms as unknown as Parameters<typeof readLight>[2]);
    material.uniformsNeedUpdate = true;
  };
  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={5} userData={glow ? GLOWS : {}} />;
};
