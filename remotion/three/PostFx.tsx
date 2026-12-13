import React, { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { BokehPass } from "three/examples/jsm/postprocessing/BokehPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import type { DofParams } from "../lib/postfx";

/**
 * Cinematic post-processing inside the ThreeCanvas: depth of field focused on the framed subject and a soft bloom
 * on bright practicals. Takes over rendering (useFrame priority 1), so it also runs on Remotion's manual advance.
 */
export const PostFx: React.FC<{ focusDistance: number; dof: DofParams; bloomStrength: number; bloomThreshold?: number }> = ({ focusDistance, dof, bloomStrength, bloomThreshold = 0.97 }) => {
  const { gl, scene, camera, size } = useThree();
  const fx = useMemo(() => {
    const composer = new EffectComposer(gl);
    composer.addPass(new RenderPass(scene, camera));
    const bokeh = new BokehPass(scene, camera, { focus: focusDistance, aperture: dof.aperture, maxblur: dof.maxblur });
    composer.addPass(bokeh);
    const bloom = new UnrealBloomPass(new THREE.Vector2(size.width, size.height), bloomStrength, 0.15, bloomThreshold);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    return { composer, bokeh, bloom };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera]);

  useEffect(() => {
    fx.composer.setPixelRatio(gl.getPixelRatio());
    fx.composer.setSize(size.width, size.height);
  }, [fx, gl, size.width, size.height]);
  useEffect(() => () => fx.composer.dispose(), [fx]);

  useFrame(() => {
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
