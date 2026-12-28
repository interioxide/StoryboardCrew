import React, { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";

import { seedGtaoNoise } from "../seedGtaoNoise";

/** Outdoor film look: firmer contrast, cool shade against warm light, and darker corners. */
const FILM = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv; void main(){
    vec4 t = texture2D(tDiffuse, vUv); vec3 c = t.rgb; float l = dot(c, vec3(0.3, 0.59, 0.11));
    c = mix(c, c * c * (3.0 - 2.0 * c), 0.38);
    c *= mix(vec3(0.93, 0.99, 1.07), vec3(1.05, 1.0, 0.93), smoothstep(0.15, 0.8, l));
    vec2 q = vUv - vec2(0.5, 0.54); c *= 1.0 - 0.42 * smoothstep(0.32, 0.86, length(q * vec2(1.0, 0.92)));
    gl_FragColor = vec4(c, t.a); }`,
};

const COPIED = [
  "side", "colorWrite", "depthWrite", "depthTest", "stencilWrite", "stencilFunc", "stencilRef",
  "stencilFail", "stencilZFail", "stencilZPass",
] as const;

/**
 * The stage's own composer: multisampled, with a stencil for cut faces, and crevice shading whose depth and normals
 * are drawn with each mesh's own clipping, so removed material leaves no shading behind.
 */
export const EngineeringPost: React.FC<{ samples: number; aoIntensity: number; shade: boolean; grade?: boolean }> = ({
  samples, aoIntensity, shade, grade = false,
}) => {
  const { gl, scene, camera, size } = useThree();
  const fx = useMemo(() => {
    const target = new THREE.WebGLRenderTarget(size.width, size.height, { type: THREE.HalfFloatType, stencilBuffer: true, samples });
    const composer = new EffectComposer(gl, target);
    composer.addPass(new RenderPass(scene, camera));
    const w = Math.round(size.width / 2);
    const h = Math.round(size.height / 2);
    const depth = new THREE.DepthTexture(w, h, THREE.UnsignedInt248Type);
    depth.format = THREE.DepthStencilFormat;
    const gbuffer = new THREE.WebGLRenderTarget(w, h, { depthTexture: depth, stencilBuffer: true });
    let gtao: GTAOPass | null = null;
    if (aoIntensity > 0) {
      gtao = new GTAOPass(scene, camera, w, h);
      seedGtaoNoise(gtao);
      gtao.setGBuffer(depth, gbuffer.texture);
      gtao.updateGtaoMaterial({ radius: 0.2, distanceExponent: 1.5, thickness: 1, scale: 1, samples: 8 });
      gtao.blendIntensity = aoIntensity;
      const pass = gtao;
      const setSize = pass.setSize.bind(pass);
      pass.setSize = () => setSize(w, h);
      composer.addPass(gtao);
    }
    composer.addPass(new OutputPass());
    if (grade) composer.addPass(new ShaderPass(FILM));
    return { composer, gtao, gbuffer, twins: new WeakMap<THREE.Material, THREE.Material>() };
  }, [gl, scene, camera, size.width, size.height, samples, aoIntensity, grade]);

  useEffect(() => () => {
    fx.gtao?.dispose();
    fx.gbuffer.dispose();
    fx.composer.dispose();
  }, [fx]);

  const drawGBuffer = () => {
    const swapped: [THREE.Mesh, THREE.Material][] = [];
    const hidden: THREE.Object3D[] = [];
    scene.traverse(o => {
      if ((o as THREE.Line).isLine && o.visible) {
        o.visible = false;
        hidden.push(o);
        return;
      }
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || Array.isArray(mesh.material)) return;
      const own = mesh.material;
      let twin = fx.twins.get(own);
      if (!twin) {
        twin = new THREE.MeshNormalMaterial();
        fx.twins.set(own, twin);
      }
      for (const key of COPIED) (twin as unknown as Record<string, unknown>)[key] = (own as unknown as Record<string, unknown>)[key];
      twin.clippingPlanes = own.clippingPlanes;
      swapped.push([mesh, own]);
      mesh.material = twin;
    });
    const background = scene.background;
    scene.background = null;
    const clear = gl.getClearColor(new THREE.Color()).clone();
    const alpha = gl.getClearAlpha();
    gl.setClearColor(0x7777ff, 1);
    gl.setRenderTarget(fx.gbuffer);
    gl.clear(true, true, true);
    gl.render(scene, camera);
    gl.setRenderTarget(null);
    gl.setClearColor(clear, alpha);
    scene.background = background;
    for (const [mesh, own] of swapped) mesh.material = own;
    for (const o of hidden) o.visible = true;
  };

  useFrame(() => {
    // Crevice shading would darken heat colours away from the legend.
    if (fx.gtao) {
      fx.gtao.enabled = shade;
      if (shade) drawGBuffer();
    }
    fx.composer.render();
  }, 1);
  return null;
};
