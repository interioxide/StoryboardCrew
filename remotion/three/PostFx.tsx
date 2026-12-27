import React, { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { BokehPass } from "three/examples/jsm/postprocessing/BokehPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { seedGtaoNoise } from "./seedGtaoNoise";
import type { DofParams } from "../lib/postfx";

/**
 * Cinematic post-processing inside the ThreeCanvas: optional half-resolution crevice ambient occlusion
 * (GTAO), depth of field focused on the framed subject, and a soft bloom on bright practicals.
 * Takes over rendering (useFrame priority 1), so it also runs on Remotion's manual advance.
 */
export const PostFx: React.FC<{
  focusDistance: number;
  dof: DofParams;
  bloomStrength: number;
  bloomThreshold?: number;
  ambientOcclusion?: boolean;
  aoIntensity?: number;
}> = ({ focusDistance, dof, bloomStrength, bloomThreshold = 0.97, ambientOcclusion = false, aoIntensity = 0.45 }) => {
  const { gl, scene, camera, size } = useThree();
  const fx = useMemo(() => {
    const composer = new EffectComposer(gl);
    composer.addPass(new RenderPass(scene, camera));
    let gtao: GTAOPass | null = null;
    if (ambientOcclusion) {
      gtao = new GTAOPass(
        scene,
        camera,
        Math.max(1, Math.round(size.width / 2)),
        Math.max(1, Math.round(size.height / 2)),
      );
      seedGtaoNoise(gtao);
      gtao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.0, scale: 1.0, samples: 8 });
      gtao.output = GTAOPass.OUTPUT.Default;
      gtao.blendIntensity = aoIntensity;
      composer.addPass(gtao);
    }
    const bokeh = new BokehPass(scene, camera, { focus: focusDistance, aperture: dof.aperture, maxblur: dof.maxblur });
    composer.addPass(bokeh);
    const bloom = new UnrealBloomPass(new THREE.Vector2(size.width, size.height), bloomStrength, 0.15, bloomThreshold);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    return { composer, gtao, bokeh, bloom };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera, ambientOcclusion]);

  useEffect(() => {
    fx.composer.setPixelRatio(gl.getPixelRatio());
    fx.composer.setSize(size.width, size.height);
    if (fx.gtao) {
      fx.gtao.setSize(Math.max(1, Math.round(size.width / 2)), Math.max(1, Math.round(size.height / 2)));
    }
  }, [fx, gl, size.width, size.height]);
  useEffect(() => () => {
    fx.gtao?.dispose();
    fx.composer.dispose();
  }, [fx]);

  useFrame(() => {
    if (fx.gtao) {
      fx.gtao.enabled = ambientOcclusion && aoIntensity > 0;
      fx.gtao.blendIntensity = aoIntensity;
    }
    const u = fx.bokeh.uniforms as Record<string, { value: number }>;
    fx.bokeh.enabled = dof.enabled;
    u.focus!.value = focusDistance;
    u.aperture!.value = dof.aperture;
    u.maxblur!.value = dof.maxblur;
    fx.bloom.enabled = bloomStrength > 0;
    fx.bloom.strength = bloomStrength;
    fx.bloom.threshold = bloomThreshold;
    fx.composer.render();
  }, 1);
  return null;
};
